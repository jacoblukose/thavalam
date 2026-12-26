import { z } from "zod";
import {
  ReceiptParseError,
  type ParseCategory,
  type ParseEntryResult,
  type ParsedFuelFields,
  type ReceiptFileInput,
  type ReceiptParserProvider,
} from "./types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const rawFuelResponseSchema = z.object({
  date: z.string().nullable().optional(),
  quantity: z.union([z.number(), z.string()]).nullable().optional(),
  totalAmount: z.union([z.number(), z.string()]).nullable().optional(),
  odometerKm: z.union([z.number(), z.string()]).nullable().optional(),
  fullTank: z.boolean().nullable().optional(),
  station: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  warnings: z.array(z.string()).optional(),
});

const FUEL_PROMPT = `You extract structured data from a vehicle fuel or charging receipt image/PDF.
Return ONLY valid JSON with these keys (use null when not clearly visible):
{
  "date": "YYYY-MM-DD or null",
  "quantity": number_in_liters_or_kWh_or_kg_or_null,
  "totalAmount": final_total_paid_in_major_currency_units_or_null,
  "odometerKm": integer_odometer_km_or_null,
  "fullTank": boolean_or_null,
  "station": "station name/brand or null (max 120 chars)",
  "notes": "short extra detail like fuel grade or receipt number or null (max 300 chars)",
  "warnings": ["short uncertainty notes if blurry or ambiguous"]
}
Rules:
- Never guess missing values; return null.
- For totalAmount, use the final net payable amount (not unit rate per liter).
- Convert dates like "26/12/2026" or "26 Dec 2026" to ISO "2026-12-26".
- Do not include markdown fences or extra text.`;

export interface OpenAiCompatibleConfig {
  baseUrl: string;
  apiKey?: string;
  model: string;
  providerName: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function toFiniteNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const cleaned = typeof value === "string" ? value.replace(/,/g, "").trim() : value;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : null;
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

export function normalizeFuelPayload(raw: unknown): {
  fields: ParsedFuelFields;
  warnings: string[];
} {
  const parsed = rawFuelResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ReceiptParseError("Model returned invalid fuel receipt schema", 502);
  }

  const data = parsed.data;
  const warnings: string[] = Array.isArray(data.warnings)
    ? data.warnings.map((w) => w.trim()).filter(Boolean).slice(0, 5)
    : [];

  let date: string | null = null;
  if (data.date && ISO_DATE_RE.test(data.date.trim())) {
    date = data.date.trim();
  } else if (data.date) {
    warnings.push("Could not verify receipt date format.");
  }

  const quantityNum = toFiniteNumber(data.quantity);
  const totalNum = toFiniteNumber(data.totalAmount);
  const odoNum = toFiniteNumber(data.odometerKm);

  const station = data.station?.trim() ? data.station.trim().slice(0, 120) : null;
  const notes = data.notes?.trim() ? data.notes.trim().slice(0, 300) : null;

  return {
    fields: {
      date,
      amount: quantityNum !== null && quantityNum > 0 ? String(Number(quantityNum.toFixed(3))) : null,
      cost: totalNum !== null && totalNum > 0 ? Math.round(totalNum * 100) : null,
      odoKm: odoNum !== null && odoNum > 0 ? Math.round(odoNum) : null,
      fullTank: typeof data.fullTank === "boolean" ? data.fullTank : null,
      station,
      notes,
    },
    warnings,
  };
}

/**
 * Provider implementation for any OpenAI-compatible Chat Completions vision API:
 * - Google Gemini:    https://generativelanguage.googleapis.com/v1beta/openai
 * - OpenRouter:       https://openrouter.ai/api/v1  (e.g. qwen/qwen2.5-vl-72b-instruct:free)
 * - Local Ollama:     http://localhost:11434/v1     (e.g. qwen2.5vl:7b)
 * - vLLM / DeepInfra / Together / OpenAI
 */
export class OpenAiCompatibleReceiptProvider implements ReceiptParserProvider {
  readonly name: string;
  readonly model: string;
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OpenAiCompatibleConfig) {
    this.name = config.providerName;
    this.model = config.model;
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.timeoutMs = config.timeoutMs ?? 25_000;
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async parse(input: ReceiptFileInput, category: ParseCategory): Promise<ParseEntryResult> {
    if (category !== "fuel") {
      throw new ReceiptParseError(`Unsupported category: ${category}`, 400);
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }

    const dataUri = `data:${input.mimeType};base64,${input.buffer.toString("base64")}`;

    const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: FUEL_PROMPT },
              { type: "image_url", image_url: { url: dataUri } },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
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

    const normalized = normalizeFuelPayload(decoded);
    return {
      category,
      provider: this.name,
      model: this.model,
      fields: normalized.fields,
      warnings: normalized.warnings,
    };
  }
}
