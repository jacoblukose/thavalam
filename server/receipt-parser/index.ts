import { OpenAiCompatibleReceiptProvider } from "./openai-compatible-provider";
import {
  ReceiptParseError,
  SUPPORTED_PARSE_CATEGORIES,
  type ParseCategory,
  type ParseEntryResult,
  type ReceiptFileInput,
  type ReceiptParserProvider,
} from "./types";

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_MODEL = "gemini-2.5-flash";

function isLocalUrl(url: string): boolean {
  try {
    const host = new URL(url).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

function inferProviderName(baseUrl: string): string {
  if (process.env.VISION_PROVIDER_NAME?.trim()) {
    return process.env.VISION_PROVIDER_NAME.trim();
  }
  if (baseUrl.includes("generativelanguage.googleapis.com")) return "gemini";
  if (baseUrl.includes("openrouter.ai")) return "openrouter";
  if (isLocalUrl(baseUrl)) return "ollama";
  return "openai-compatible";
}

let overrideProvider: ReceiptParserProvider | null = null;

/**
 * Allows injecting a custom or mock provider (e.g., local open-source adapter or tests).
 */
export function setReceiptParserProvider(provider: ReceiptParserProvider | null): void {
  overrideProvider = provider;
}

export function getReceiptParserProvider(): ReceiptParserProvider {
  if (overrideProvider) return overrideProvider;

  const baseUrl = process.env.VISION_API_BASE_URL?.trim() || DEFAULT_BASE_URL;
  const apiKey = process.env.VISION_API_KEY?.trim() || process.env.GEMINI_API_KEY?.trim() || undefined;
  const model = process.env.VISION_MODEL?.trim() || DEFAULT_MODEL;

  if (!apiKey && !isLocalUrl(baseUrl)) {
    throw new ReceiptParseError(
      "Receipt scanning is not configured on the server (set VISION_API_KEY).",
      503,
    );
  }

  return new OpenAiCompatibleReceiptProvider({
    baseUrl,
    apiKey,
    model,
    providerName: inferProviderName(baseUrl),
  });
}

export function isSupportedParseCategory(value: unknown): value is ParseCategory {
  return typeof value === "string" && (SUPPORTED_PARSE_CATEGORIES as readonly string[]).includes(value);
}

export async function parseReceiptEntry(
  input: ReceiptFileInput,
  category: ParseCategory,
): Promise<ParseEntryResult> {
  const provider = getReceiptParserProvider();
  return provider.parse(input, category);
}

export * from "./types";
export { OpenAiCompatibleReceiptProvider } from "./openai-compatible-provider";
