import { describe, expect, it } from "vitest";
import {
  buildAutoFillSummary,
  formatServiceDateFromIso,
  hasUsefulParsedFields,
  parseIsoDateToLocalDate,
  prepareReceiptFile,
  RECEIPT_MAX_BYTES,
  todayIsoDate,
} from "../client/src/lib/receipt-scan";

describe("client receipt-scan helpers", () => {
  it("formats today as ISO yyyy-mm-dd", () => {
    expect(todayIsoDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("parses ISO dates in local time without shifting day", () => {
    const d = parseIsoDateToLocalDate("2026-12-27");
    expect(d).toBeInstanceOf(Date);
    expect(d?.getFullYear()).toBe(2026);
    expect(d?.getMonth()).toBe(11);
    expect(d?.getDate()).toBe(27);
    expect(parseIsoDateToLocalDate(null)).toBeUndefined();
    expect(parseIsoDateToLocalDate("not-a-date")).toBeUndefined();
  });

  it("formats service date consistently as dd MMM yyyy", () => {
    expect(formatServiceDateFromIso("2026-03-09")).toBe("09 Mar 2026");
  });

  it("summarizes detected service fields and warnings", () => {
    const summary = buildAutoFillSummary({
      category: "service",
      provider: "azure-openai",
      model: "gpt-4.1-mini",
      fields: {
        title: "Periodic Service",
        date: "2026-01-15",
        odometerKm: 12000,
        amount: 3500,
        workshop: "Apex Motors",
        items: ["Engine oil", "Oil filter"],
      },
      warnings: ["Verify odometer reading"],
    });
    expect(summary.fields).toEqual([
      "title",
      "date",
      "odometer",
      "amount",
      "workshop",
      "2 items",
    ]);
    expect(summary.warnings).toEqual(["Verify odometer reading"]);
  });

  it("summarizes detected fuel fields", () => {
    const summary = buildAutoFillSummary({
      category: "fuel",
      provider: "azure-openai",
      model: "gpt-4.1-mini",
      fields: {
        date: "2026-02-01",
        amount: "12.50",
        cost: 125000,
        odoKm: 14500,
        fullTank: true,
        station: "IndianOil",
        notes: null,
      },
      warnings: [],
    });
    expect(summary.fields).toEqual([
      "date",
      "quantity",
      "cost",
      "odometer",
      "tank status",
      "station",
    ]);
  });

  it("summarizes detected document fields", () => {
    const summary = buildAutoFillSummary({
      category: "insurance",
      provider: "azure-openai",
      model: "gpt-4.1-mini",
      fields: {
        label: "POL-9988",
        expiryDate: "2027-06-30",
        notes: "Zero dep",
      },
      warnings: [],
    });
    expect(summary.fields).toEqual(["label", "expiry date", "notes"]);
  });

  it("summarizes detected odometer fields", () => {
    const summary = buildAutoFillSummary({
      category: "odometer",
      provider: "azure-openai",
      model: "gpt-4.1-mini",
      fields: {
        odoKm: 15420,
        notes: "Digital cluster km",
      },
      warnings: [],
    });
    expect(summary.fields).toEqual(["odometer", "notes"]);
  });

  it("passes small PDFs through unchanged and rejects oversized PDFs", async () => {
    const smallPdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "policy.pdf", {
      type: "application/pdf",
    });
    await expect(prepareReceiptFile(smallPdf)).resolves.toBe(smallPdf);

    const bigPdf = new File([new Uint8Array(RECEIPT_MAX_BYTES + 1)], "huge.pdf", {
      type: "application/pdf",
    });
    await expect(prepareReceiptFile(bigPdf)).rejects.toThrow(/10 MB/);
  });

  it("rejects unsupported file types", async () => {
    const txt = new File(["hello"], "notes.txt", { type: "text/plain" });
    await expect(prepareReceiptFile(txt)).rejects.toThrow(/Unsupported file type/);
  });

  it("detects whether a scan extracted at least one useful field", () => {
    expect(
      hasUsefulParsedFields({
        category: "service",
        provider: "test",
        model: "m",
        fields: { title: null, date: null, odometerKm: null, amount: null, workshop: null, items: [], isPeriodicService: false },
        warnings: [],
      }),
    ).toBe(false);
    expect(
      hasUsefulParsedFields({
        category: "service",
        provider: "test",
        model: "m",
        fields: { title: null, date: null, odometerKm: 42000, amount: null, workshop: null, items: [], isPeriodicService: null },
        warnings: [],
      }),
    ).toBe(true);
    expect(
      hasUsefulParsedFields({
        category: "fuel",
        provider: "test",
        model: "m",
        fields: { date: null, amount: null, cost: null, odoKm: null, fullTank: true, station: null, notes: null },
        warnings: [],
      }),
    ).toBe(false);
    expect(
      hasUsefulParsedFields({
        category: "odometer",
        provider: "test",
        model: "m",
        fields: { odoKm: null, notes: "blurry" },
        warnings: [],
      }),
    ).toBe(false);
    expect(
      hasUsefulParsedFields({
        category: "odometer",
        provider: "test",
        model: "m",
        fields: { odoKm: 12345, notes: null },
        warnings: [],
      }),
    ).toBe(true);
    expect(
      hasUsefulParsedFields({
        category: "insurance",
        provider: "test",
        model: "m",
        fields: { label: null, expiryDate: null, notes: null },
        warnings: [],
      }),
    ).toBe(false);
  });
});
