export type ParseCategory = "fuel";

export const SUPPORTED_PARSE_CATEGORIES: readonly ParseCategory[] = ["fuel"];

export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB max upload

export interface ReceiptFileInput {
  buffer: Buffer;
  mimeType: string;
  fileName?: string;
}

export interface ParsedFuelFields {
  date: string | null;     // ISO YYYY-MM-DD
  amount: string | null;   // decimal quantity string (liters / kWh / kg)
  cost: number | null;     // minor currency units (paise / cents)
  odoKm: number | null;    // integer km
  fullTank: boolean | null;
  station: string | null;
  notes: string | null;
}

export interface ParseEntryResult<TFields = ParsedFuelFields> {
  category: ParseCategory;
  provider: string;
  model: string;
  fields: TFields;
  warnings: string[];
}

/**
 * Pluggable vision-model contract. Implement this interface to swap between
 * Gemini, OpenRouter (Qwen2.5-VL), local Ollama, vLLM, or any custom OCR pipeline
 * without changing route handlers or mobile screens.
 */
export interface ReceiptParserProvider {
  readonly name: string;
  readonly model: string;
  parse(input: ReceiptFileInput, category: ParseCategory): Promise<ParseEntryResult>;
}

export class ReceiptParseError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "ReceiptParseError";
    this.status = status;
  }
}
