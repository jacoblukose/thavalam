export type ParseCategory =
  | "fuel"
  | "service"
  | "insurance"
  | "pollution"
  | "warranty"
  | "odometer";

export const SUPPORTED_PARSE_CATEGORIES: readonly ParseCategory[] = [
  "fuel",
  "service",
  "insurance",
  "pollution",
  "warranty",
  "odometer",
];

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024; // 10 MB max upload (images compressed on-device first)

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

export interface ParsedServiceFields {
  title: string | null;
  date: string | null;       // ISO YYYY-MM-DD
  odometerKm: number | null; // integer km
  amount: number | null;     // whole major currency units (matches serviceRecords.amount)
  workshop: string | null;
  items: string[];
  isPeriodicService: boolean | null; // true for periodic/annual/major service; false for misc/top-up/repair
  registrationNumber?: string | null;
  vehicleModel?: string | null;
  invoiceNumber?: string | null;
}

export interface ParsedDocumentFields {
  label: string | null;      // policy/certificate number or short identifier
  expiryDate: string | null; // ISO YYYY-MM-DD
  notes: string | null;      // insurer/test-center summary, coverage, pass status, etc.
}

export interface ParsedOdometerFields {
  odoKm: number | null; // integer km read from main odometer
  notes: string | null;
}

export interface ParseFieldsByCategory {
  fuel: ParsedFuelFields;
  service: ParsedServiceFields;
  insurance: ParsedDocumentFields;
  pollution: ParsedDocumentFields;
  warranty: ParsedDocumentFields;
  odometer: ParsedOdometerFields;
}

export interface ParseEntryResult<C extends ParseCategory = ParseCategory> {
  category: C;
  provider: string;
  model: string;
  fields: ParseFieldsByCategory[C];
  warnings: string[];
}

/**
 * Category-specific extraction contract (prompt + schema validation/normalization).
 * Adding a new category requires only registering a new CategoryParserSpec —
 * providers, route handlers, and unrelated mobile screens stay untouched.
 */
export interface CategoryParserSpec<C extends ParseCategory = ParseCategory> {
  readonly category: C;
  readonly prompt: string;
  normalize(raw: unknown): {
    fields: ParseFieldsByCategory[C];
    warnings: string[];
  };
}

/**
 * Pluggable vision-model contract. Implement this interface to swap between
 * Gemini, OpenRouter (Qwen2.5-VL), local Ollama, vLLM, or any custom OCR pipeline
 * without changing route handlers or mobile screens.
 */
export interface ReceiptParserProvider {
  readonly name: string;
  readonly model: string;
  parse<C extends ParseCategory>(
    input: ReceiptFileInput,
    category: C,
  ): Promise<ParseEntryResult<C>>;
}

export interface ReceiptParseLogEvent {
  category: ParseCategory;
  provider: string;
  model: string;
  durationMs: number;
  outcome: "ok" | "error";
  status: number;
  warningCount?: number;
}

export class ReceiptParseError extends Error {
  status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "ReceiptParseError";
    this.status = status;
  }
}
