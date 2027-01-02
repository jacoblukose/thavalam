import { format } from "date-fns";

export type ParseCategory =
  | "fuel"
  | "service"
  | "insurance"
  | "pollution"
  | "warranty"
  | "odometer";

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
const SKIP_COMPRESSION_BYTES = 2 * 1024 * 1024;
const MAX_IMAGE_DIM = 1600;
const JPEG_QUALITY = 0.78;

export const ALLOWED_RECEIPT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export interface ParsedFuelFields {
  date: string | null;
  amount: string | null;
  cost: number | null;
  odoKm: number | null;
  fullTank: boolean | null;
  station: string | null;
  notes: string | null;
}

export interface ParsedServiceFields {
  title: string | null;
  date: string | null;
  odometerKm: number | null;
  amount: number | null;
  workshop: string | null;
  items: string[];
  isPeriodicService?: boolean | null;
  registrationNumber?: string | null;
  vehicleModel?: string | null;
  invoiceNumber?: string | null;
}

export interface ParsedDocumentFields {
  label: string | null;
  expiryDate: string | null;
  notes: string | null;
}

export interface ParsedOdometerFields {
  odoKm: number | null;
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

export interface AutoFillSummary {
  fields: string[];
  warnings: string[];
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDateToLocalDate(iso: string | null | undefined): Date | undefined {
  if (!iso) return undefined;
  const trimmed = iso.trim();
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T00:00:00`)
    : new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function formatServiceDateFromIso(iso: string | null | undefined): string {
  const parsed = parseIsoDateToLocalDate(iso) ?? new Date();
  return format(parsed, "dd MMM yyyy");
}

function replaceExtension(filename: string, ext: string): string {
  const dot = filename.lastIndexOf(".");
  const base = dot > 0 ? filename.slice(0, dot) : filename || "receipt";
  return `${base}${ext}`;
}

function isHeicLike(file: File): boolean {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function isImageByExtension(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png") ||
    name.endsWith(".webp") ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImage(file: File): Promise<DecodedImage> {
  const heic = isHeicLike(file);
  try {
    return await new Promise<DecodedImage>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () =>
        resolve({
          source: img,
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          cleanup: () => URL.revokeObjectURL(url),
        });
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("img_decode_failed"));
      };
      img.src = url;
    });
  } catch {
    if (typeof createImageBitmap === "function") {
      try {
        const bitmap = await createImageBitmap(file);
        return {
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          cleanup: () => bitmap.close(),
        };
      } catch {
        // Fall through to user-friendly error below.
      }
    }
    throw new Error(
      heic
        ? "This HEIC photo couldn't be converted in your browser. Please pick it from Photos (auto-converts to JPG) or upload a JPG, PNG, WebP, or PDF."
        : "Could not read this image. Please try a JPEG, PNG, WebP, or PDF file.",
    );
  }
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to compress image."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

/**
 * Validates MIME type and size, and downsamples oversized or HEIC images on-device
 * before sending them to POST /api/parse-entry. PDFs pass through unchanged.
 */
export async function prepareReceiptFile(file: File): Promise<File> {
  if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    if (file.size > RECEIPT_MAX_BYTES) {
      throw new Error("PDF exceeds the 10 MB limit. Please upload a smaller file.");
    }
    return file.type === "application/pdf"
      ? file
      : new File([file], file.name || "document.pdf", { type: "application/pdf" });
  }

  const isAllowedImage = (ALLOWED_RECEIPT_MIME_TYPES as readonly string[]).includes(file.type) &&
    file.type.startsWith("image/");
  if (!isAllowedImage && !file.type.startsWith("image/") && !isHeicLike(file) && !isImageByExtension(file)) {
    throw new Error("Unsupported file type. Please choose a PDF, JPEG, PNG, or WebP file.");
  }

  const decoded = await decodeImage(file);
  try {
    const { source, width, height } = decoded;
    const largest = Math.max(width, height);
    const needsResize = largest > MAX_IMAGE_DIM;
    const needsConvert = !isAllowedImage || isHeicLike(file);

    if (!needsResize && !needsConvert && file.size <= SKIP_COMPRESSION_BYTES) {
      return file;
    }

    const scale = needsResize ? MAX_IMAGE_DIM / largest : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not prepare image in this browser.");
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const blob = await canvasToJpegBlob(canvas, JPEG_QUALITY);
    if (blob.size > RECEIPT_MAX_BYTES) {
      throw new Error("Image is still larger than 10 MB after compression. Try a closer crop.");
    }
    return new File([blob], replaceExtension(file.name, ".jpg"), { type: "image/jpeg" });
  } finally {
    decoded.cleanup();
  }
}

export function buildAutoFillSummary<C extends ParseCategory>(
  result: ParseEntryResult<C>,
): AutoFillSummary {
  const fields: string[] = [];
  if (result.category === "service") {
    const f = result.fields as ParsedServiceFields;
    if (f.title) fields.push("title");
    if (f.date) fields.push("date");
    if (f.odometerKm != null) fields.push("odometer");
    if (f.amount != null) fields.push("amount");
    if (f.workshop) fields.push("workshop");
    if (f.items.length > 0) fields.push(`${f.items.length} item${f.items.length === 1 ? "" : "s"}`);
    if (typeof f.isPeriodicService === "boolean") {
      fields.push(f.isPeriodicService ? "periodic service" : "misc / top-up");
    }
  } else if (result.category === "fuel") {
    const f = result.fields as ParsedFuelFields;
    if (f.date) fields.push("date");
    if (f.amount) fields.push("quantity");
    if (f.cost != null) fields.push("cost");
    if (f.odoKm != null) fields.push("odometer");
    if (f.fullTank != null) fields.push("tank status");
    if (f.station) fields.push("station");
    if (f.notes) fields.push("notes");
  } else if (result.category === "odometer") {
    const f = result.fields as ParsedOdometerFields;
    if (f.odoKm != null) fields.push("odometer");
    if (f.notes) fields.push("notes");
  } else {
    const f = result.fields as ParsedDocumentFields;
    if (f.label) fields.push("label");
    if (f.expiryDate) fields.push("expiry date");
    if (f.notes) fields.push("notes");
  }
  return { fields, warnings: result.warnings };
}

export const NO_USEFUL_SCAN_DETAILS_MSG =
  "No usable details were found in this file, so it wasn't attached. Try a clearer photo or PDF, or enter and attach manually.";

/**
 * Returns true only when the scan extracted at least one real data field
 * (ignores boolean-only defaults like isPeriodicService or fullTank).
 */
export function hasUsefulParsedFields<C extends ParseCategory>(
  result: ParseEntryResult<C>,
): boolean {
  if (result.category === "service") {
    const f = result.fields as ParsedServiceFields;
    return Boolean(
      f.title ||
        f.date ||
        f.odometerKm != null ||
        f.amount != null ||
        f.workshop ||
        f.items.length > 0,
    );
  }
  if (result.category === "fuel") {
    const f = result.fields as ParsedFuelFields;
    return Boolean(
      f.date || f.amount || f.cost != null || f.odoKm != null || f.station || f.notes,
    );
  }
  if (result.category === "odometer") {
    const f = result.fields as ParsedOdometerFields;
    return f.odoKm != null;
  }
  const f = result.fields as ParsedDocumentFields;
  return Boolean(f.label || f.expiryDate || f.notes);
}
