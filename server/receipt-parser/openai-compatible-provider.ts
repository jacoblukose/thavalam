import { getCategoryParserSpec } from "./categories";
import { DEFAULT_MAX_PDF_PAGES, trimPdfBuffer } from "./pdf-trim";
import {
  ReceiptParseError,
  type ParseCategory,
  type ParseEntryResult,
  type ReceiptFileInput,
  type ReceiptParseLogEvent,
  type ReceiptParserProvider,
} from "./types";

export type PdfContentMode = "image_url" | "file";

export interface OpenAiCompatibleConfig {
  baseUrl: string;
  apiKey?: string;
  model: string;
  providerName: string;
  timeoutMs?: number;
  maxPdfPages?: number;
  pdfContentMode?: PdfContentMode;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  onLog?: (event: ReceiptParseLogEvent) => void;
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

function validateBaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ReceiptParseError("Invalid VISION_API_BASE_URL configuration", 503);
  }

  if (parsed.protocol === "https:") {
    return rawUrl.replace(/\/+$/, "");
  }
  // Permit plain HTTP only for local loopback models (e.g. Ollama on localhost)
  // so API keys and receipt images are never transmitted unencrypted over the network.
  if (parsed.protocol === "http:" && isLoopbackHost(parsed.hostname)) {
    return rawUrl.replace(/\/+$/, "");
  }
  throw new ReceiptParseError(
    "VISION_API_BASE_URL must use https:// (http:// is allowed only for localhost)",
    503,
  );
}

export function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const body = fenced ? fenced[1].trim() : trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new ReceiptParseError("Model did not return a JSON object", 502);
  }
  return body.slice(start, end + 1);
}

function defaultLogger(event: ReceiptParseLogEvent): void {
  // Operational metadata only — never log receipt images, base64, API keys, or extracted PII.
  console.info(JSON.stringify({ event: "receipt_parse", ...event }));
}

function isTimeoutError(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.name === "TimeoutError" || err.name === "AbortError")
  );
}

function sanitizePdfFilename(fileName?: string): string {
  const cleaned = (fileName || "document.pdf")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);
  if (!cleaned) return "document.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}

function buildMediaContentPart(
  input: ReceiptFileInput,
  dataUri: string,
  pdfContentMode: PdfContentMode,
) {
  if (input.mimeType === "application/pdf" && pdfContentMode === "file") {
    return {
      type: "file",
      file: {
        filename: sanitizePdfFilename(input.fileName),
        file_data: dataUri,
      },
    };
  }
  return { type: "image_url", image_url: { url: dataUri } };
}

function parseRetryAfterMs(headerValue: string | null): number {
  const DEFAULT_DELAY_MS = 1_500;
  const MAX_DELAY_MS = 5_000;
  if (!headerValue) return DEFAULT_DELAY_MS;
  const secs = Number(headerValue.trim());
  if (!Number.isFinite(secs) || secs <= 0) return DEFAULT_DELAY_MS;
  return Math.min(MAX_DELAY_MS, Math.max(500, Math.round(secs * 1_000)));
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Provider implementation for any OpenAI-compatible Chat Completions vision API:
 * - Azure OpenAI:     https://<resource>.openai.azure.com/openai/v1
 * - Google Gemini:    https://generativelanguage.googleapis.com/v1beta/openai
 * - OpenRouter:       https://openrouter.ai/api/v1  (e.g. qwen/qwen2.5-vl-72b-instruct:free)
 * - Local Ollama:     http://localhost:11434/v1     (e.g. qwen2.5vl:7b)
 * - vLLM / DeepInfra / Together / OpenAI
 *
 * Completely category-agnostic: delegates prompt selection and output
 * validation/normalization to CategoryParserSpec via getCategoryParserSpec().
 */
export class OpenAiCompatibleReceiptProvider implements ReceiptParserProvider {
  readonly name: string;
  readonly model: string;
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private readonly maxPdfPages: number;
  private readonly pdfContentMode: PdfContentMode;
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly onLog: (event: ReceiptParseLogEvent) => void;

  constructor(config: OpenAiCompatibleConfig) {
    this.name = config.providerName;
    this.model = config.model;
    this.baseUrl = validateBaseUrl(config.baseUrl);
    this.apiKey = config.apiKey;
    this.timeoutMs = config.timeoutMs ?? 25_000;
    this.maxPdfPages = config.maxPdfPages ?? DEFAULT_MAX_PDF_PAGES;
    this.pdfContentMode = config.pdfContentMode ?? "image_url";
    this.fetchImpl = config.fetchImpl ?? fetch;
    this.sleepImpl = config.sleepImpl ?? defaultSleep;
    this.onLog = config.onLog ?? defaultLogger;
  }

  async parse<C extends ParseCategory>(
    input: ReceiptFileInput,
    category: C,
  ): Promise<ParseEntryResult<C>> {
    const startedAt = Date.now();
    const spec = getCategoryParserSpec(category);

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    let scanBuffer = input.buffer;
    let trimWarning: string | null = null;
    if (input.mimeType === "application/pdf") {
      const trimmed = await trimPdfBuffer(input.buffer, this.maxPdfPages);
      scanBuffer = trimmed.buffer;
      if (trimmed.trimmed) {
        trimWarning = `Scanned first ${trimmed.scannedPageCount} of ${trimmed.originalPageCount} pages — please verify expiry date and totals.`;
      }
    }

    const dataUri = `data:${input.mimeType};base64,${scanBuffer.toString("base64")}`;
    const body = JSON.stringify({
      model: this.model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: spec.prompt },
            buildMediaContentPart(input, dataUri, this.pdfContentMode),
          ],
        },
      ],
    });

    try {
      let res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(this.timeoutMs),
        body,
      });

      if (res.status === 429) {
        const delayMs = parseRetryAfterMs(res.headers.get("retry-after"));
        await this.sleepImpl(delayMs);
        res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers,
          signal: AbortSignal.timeout(this.timeoutMs),
          body,
        });
      }

      if (res.status === 429) {
        throw new ReceiptParseError(
          "Scanner is busy — please wait a few seconds and try again.",
          429,
        );
      }

      if (!res.ok) {
        // Never forward raw provider response bodies to clients.
        throw new ReceiptParseError(`Vision provider error (HTTP ${res.status})`, 502);
      }

      const payload = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content || typeof content !== "string") {
        throw new ReceiptParseError("Vision provider returned an empty response", 502);
      }

      let decoded: unknown;
      try {
        decoded = JSON.parse(extractJsonObject(content));
      } catch (err) {
        if (err instanceof ReceiptParseError) throw err;
        throw new ReceiptParseError("Failed to parse JSON from vision provider", 502);
      }

      const normalized = spec.normalize(decoded);
      const warnings = trimWarning
        ? [trimWarning, ...normalized.warnings]
        : normalized.warnings;

      this.onLog({
        category,
        provider: this.name,
        model: this.model,
        durationMs: Date.now() - startedAt,
        outcome: "ok",
        status: 200,
        warningCount: warnings.length,
      });

      return {
        category,
        provider: this.name,
        model: this.model,
        fields: normalized.fields,
        warnings,
      };
    } catch (err) {
      const mapped =
        err instanceof ReceiptParseError
          ? err
          : isTimeoutError(err)
            ? new ReceiptParseError("Vision provider request timed out", 504)
            : new ReceiptParseError("Vision provider request failed", 502);

      this.onLog({
        category,
        provider: this.name,
        model: this.model,
        durationMs: Date.now() - startedAt,
        outcome: "error",
        status: mapped.status,
      });
      throw mapped;
    }
  }
}
