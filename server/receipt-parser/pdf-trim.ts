import { PDFDocument } from "pdf-lib";

/** Default maximum number of PDF pages sent to the vision model. */
export const DEFAULT_MAX_PDF_PAGES = 2;
const MIN_PDF_PAGES = 1;
const MAX_PDF_PAGES_LIMIT = 20;

/**
 * Resolves the max PDF pages to scan from `VISION_MAX_PDF_PAGES` (defaults to 2,
 * clamped to [1, 20]).
 */
export function resolveMaxPdfPages(
  rawValue: string | undefined = process.env.VISION_MAX_PDF_PAGES,
): number {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_PDF_PAGES;
  }
  return Math.min(MAX_PDF_PAGES_LIMIT, Math.max(MIN_PDF_PAGES, Math.floor(parsed)));
}

export interface TrimPdfResult {
  buffer: Buffer;
  originalPageCount: number;
  scannedPageCount: number;
  trimmed: boolean;
}

/**
 * Trims a PDF buffer to at most `maxPages` pages for AI scanning without mutating
 * the original file stored in object storage. Falls back gracefully to the original
 * buffer if the PDF cannot be parsed (e.g., encrypted or non-standard encoding).
 */
export async function trimPdfBuffer(
  buffer: Buffer,
  maxPages: number = DEFAULT_MAX_PDF_PAGES,
): Promise<TrimPdfResult> {
  const limit =
    Number.isFinite(maxPages) && maxPages >= MIN_PDF_PAGES
      ? Math.min(MAX_PDF_PAGES_LIMIT, Math.floor(maxPages))
      : DEFAULT_MAX_PDF_PAGES;

  try {
    const src = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const originalPageCount = src.getPageCount();
    if (originalPageCount <= limit) {
      return {
        buffer,
        originalPageCount,
        scannedPageCount: originalPageCount,
        trimmed: false,
      };
    }

    const out = await PDFDocument.create();
    const indices = Array.from({ length: limit }, (_, idx) => idx);
    const pages = await out.copyPages(src, indices);
    for (const page of pages) {
      out.addPage(page);
    }
    const bytes = await out.save();
    return {
      buffer: Buffer.from(bytes),
      originalPageCount,
      scannedPageCount: limit,
      trimmed: true,
    };
  } catch {
    return {
      buffer,
      originalPageCount: 0,
      scannedPageCount: 0,
      trimmed: false,
    };
  }
}
