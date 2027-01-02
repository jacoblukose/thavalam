import { describe, it, expect, vi, afterEach } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  DEFAULT_DAILY_SCAN_LIMIT,
  DEFAULT_MAX_PDF_PAGES,
  OpenAiCompatibleReceiptProvider,
  ReceiptParseError,
  consumeDailyScanLimit,
  getCategoryParserSpec,
  getReceiptParserProvider,
  isSupportedParseCategory,
  parseReceiptEntry,
  resetDailyScanLimits,
  resolveDailyScanLimit,
  resolveMaxPdfPages,
  setReceiptParserProvider,
  trimPdfBuffer,
} from "../server/receipt-parser";
import {
  fuelParserSpec,
  insuranceParserSpec,
  odometerParserSpec,
  pollutionParserSpec,
  serviceParserSpec,
  warrantyParserSpec,
} from "../server/receipt-parser/categories";
import { extractJsonObject } from "../server/receipt-parser/openai-compatible-provider";

const origEnv = { ...process.env };

afterEach(() => {
  setReceiptParserProvider(null);
  resetDailyScanLimits();
  process.env = { ...origEnv };
});

describe("receipt-parser", () => {
  it("extracts JSON from plain text or fenced markdown", () => {
    expect(extractJsonObject('{"totalAmount": 500}')).toBe('{"totalAmount": 500}');
    expect(extractJsonObject('```json\n{"totalAmount": 500}\n```')).toBe('{"totalAmount": 500}');
    expect(() => extractJsonObject("not json at all")).toThrow(ReceiptParseError);
  });

  it("normalizes fuel payload into minor currency units, validates calendar dates, and caps out-of-range values", () => {
    const ok = fuelParserSpec.normalize({
      date: "2026-12-26",
      quantity: "12.500",
      totalAmount: "1,234.56",
      odometerKm: "42000",
      fullTank: true,
      station: "  IndianOil  ",
      notes: "XP95",
      warnings: ["  slightly blurry  "],
    });
    expect(ok.fields).toEqual({
      date: "2026-12-26",
      amount: "12.5",
      cost: 123456,
      odoKm: 42000,
      fullTank: true,
      station: "IndianOil",
      notes: "XP95",
    });
    expect(ok.warnings).toEqual(["slightly blurry"]);

    const bad = fuelParserSpec.normalize({
      date: "2026-02-31", // invalid calendar date
      quantity: -5,
      totalAmount: 999_999_999_999, // exceeds max cap
      odometerKm: "abc",
      station: "   ",
    });
    expect(bad.fields.date).toBeNull();
    expect(bad.fields.amount).toBeNull();
    expect(bad.fields.cost).toBeNull();
    expect(bad.fields.odoKm).toBeNull();
    expect(bad.fields.station).toBeNull();
    expect(bad.warnings).toContain("Could not verify receipt date format.");
    expect(bad.warnings).toContain("Ignored out-of-range total amount.");

    expect(() => fuelParserSpec.normalize({ warnings: "bad" })).toThrow(ReceiptParseError);
  });

  it("normalizes service bills in whole major currency units with bounded items", () => {
    const res = serviceParserSpec.normalize({
      title: "  10,000 km Periodic Service  ",
      date: "2026-12-20",
      odometerKm: "10250",
      totalAmount: "4,599.60",
      workshop: "Authorized Moto Care",
      items: ["Engine oil", "   ", "Oil filter", "Chain lube"],
      isPeriodicService: true,
      warnings: [],
    });
    expect(res.fields).toEqual({
      title: "10,000 km Periodic Service",
      date: "2026-12-20",
      odometerKm: 10250,
      amount: 4600, // whole major units (matches serviceRecords.amount)
      workshop: "Authorized Moto Care",
      items: ["Engine oil", "Oil filter", "Chain lube"],
      isPeriodicService: true,
    });
    expect(res.warnings).toEqual([]);

    const misc = serviceParserSpec.normalize({
      title: "Coolant top-up",
      date: "2026-12-21",
      totalAmount: 450,
      items: ["Coolant 500ml"],
      isPeriodicService: false,
    });
    expect(misc.fields.isPeriodicService).toBe(false);

    const emptyItems = serviceParserSpec.normalize({
      title: "Inspection",
      date: "2026-13-01",
      totalAmount: 0,
      items: null,
    });
    expect(emptyItems.fields.date).toBeNull();
    expect(emptyItems.fields.amount).toBe(0);
    expect(emptyItems.fields.items).toEqual([]);
    expect(emptyItems.fields.isPeriodicService).toBeNull();
    expect(emptyItems.warnings).toContain("Could not verify service date format.");

    const partnerFields = serviceParserSpec.normalize({
      title: "40k Periodic Service",
      date: "2027-01-02",
      odometerKm: 39840,
      totalAmount: 9250,
      workshop: "TorqueWorks",
      registrationNumber: "ka 05 ab 7788",
      vehicleModel: "Hyundai Creta SX",
      invoiceNumber: "TW-27-1234",
      items: ["Oil change"],
      isPeriodicService: true,
    });
    expect(partnerFields.fields.registrationNumber).toBe("KA 05 AB 7788");
    expect(partnerFields.fields.vehicleModel).toBe("Hyundai Creta SX");
    expect(partnerFields.fields.invoiceNumber).toBe("TW-27-1234");

    expect(() => serviceParserSpec.normalize({ items: "not-an-array" })).toThrow(ReceiptParseError);
  });

  it("normalizes insurance and pollution certificates and warns when expiry date is missing", () => {
    const ins = insuranceParserSpec.normalize({
      label: "HDFC Ergo #23110099",
      expiryDate: "2027-12-25",
      notes: "Comprehensive, IDV 120000",
    });
    expect(ins.fields).toEqual({
      label: "HDFC Ergo #23110099",
      expiryDate: "2027-12-25",
      notes: "Comprehensive, IDV 120000",
    });
    expect(ins.warnings).toEqual([]);

    const pucMissing = pollutionParserSpec.normalize({
      label: "PUC #KL01-9988",
      expiryDate: null,
      notes: "Pass, CO 0.12%",
    });
    expect(pucMissing.fields.expiryDate).toBeNull();
    expect(pucMissing.warnings).toContain("Expiry date not clearly detected — please verify manually.");

    // Caps warnings at 5 even when expiry date is missing
    const capped = insuranceParserSpec.normalize({
      warnings: ["w1", "w2", "w3", "w4", "w5", "w6"],
    });
    expect(capped.warnings).toHaveLength(5);

    expect(() => pollutionParserSpec.normalize({ expiryDate: 12345 })).toThrow(ReceiptParseError);
  });

  it("normalizes odometer readings and warns when missing or invalid", () => {
    expect(isSupportedParseCategory("odometer")).toBe(true);
    expect(getCategoryParserSpec("odometer")).toBe(odometerParserSpec);

    const ok = odometerParserSpec.normalize({
      odometerKm: "15,420.6",
      notes: "  ODO km display  ",
    });
    expect(ok.fields).toEqual({
      odoKm: 15421,
      notes: "ODO km display",
    });
    expect(ok.warnings).toEqual([]);

    const missing = odometerParserSpec.normalize({
      odometerKm: null,
      notes: "Shown in miles",
    });
    expect(missing.fields.odoKm).toBeNull();
    expect(missing.warnings).toContain("Odometer reading not clearly detected — please enter it manually.");

    expect(() => odometerParserSpec.normalize({ odometerKm: {} })).toThrow(ReceiptParseError);
  });

  it("trims multi-page PDFs to configurable max pages and warns in parse result", async () => {
    expect(DEFAULT_MAX_PDF_PAGES).toBe(2);
    expect(resolveMaxPdfPages(undefined)).toBe(2);
    expect(resolveMaxPdfPages("invalid")).toBe(2);
    expect(resolveMaxPdfPages("0")).toBe(2);
    expect(resolveMaxPdfPages("4")).toBe(4);
    expect(resolveMaxPdfPages("99")).toBe(20);

    const makePdf = async (pageCount: number) => {
      const doc = await PDFDocument.create();
      for (let i = 0; i < pageCount; i += 1) {
        doc.addPage([200, 200]);
      }
      return Buffer.from(await doc.save());
    };

    const twoPage = await makePdf(2);
    const untouched = await trimPdfBuffer(twoPage, 2);
    expect(untouched.trimmed).toBe(false);
    expect(untouched.originalPageCount).toBe(2);
    expect(untouched.scannedPageCount).toBe(2);

    const fourPage = await makePdf(4);
    const trimmed = await trimPdfBuffer(fourPage, 2);
    expect(trimmed.trimmed).toBe(true);
    expect(trimmed.originalPageCount).toBe(4);
    expect(trimmed.scannedPageCount).toBe(2);
    expect((await PDFDocument.load(trimmed.buffer)).getPageCount()).toBe(2);

    const trimmedCustom = await trimPdfBuffer(fourPage, 3);
    expect(trimmedCustom.trimmed).toBe(true);
    expect(trimmedCustom.scannedPageCount).toBe(3);
    expect((await PDFDocument.load(trimmedCustom.buffer)).getPageCount()).toBe(3);

    const badLimit = await trimPdfBuffer(fourPage, 0);
    expect(badLimit.scannedPageCount).toBe(2);

    const corrupt = await trimPdfBuffer(Buffer.from("not-a-pdf"), 2);
    expect(corrupt.trimmed).toBe(false);
    expect(corrupt.originalPageCount).toBe(0);

    let sentDataUri = "";
    const provider = new OpenAiCompatibleReceiptProvider({
      baseUrl: "http://localhost:11434/v1",
      model: "qwen2.5vl:7b",
      providerName: "ollama",
      pdfContentMode: "file",
      maxPdfPages: 2,
      onLog: () => {},
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body));
        sentDataUri = body.messages[0].content[1].file.file_data;
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    label: "Policy #123",
                    expiryDate: "2027-12-31",
                    notes: "Comprehensive",
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      },
    });
    const res = await provider.parse(
      { buffer: fourPage, mimeType: "application/pdf", fileName: "policy.pdf" },
      "insurance",
    );
    const sentBytes = Buffer.from(sentDataUri.replace(/^data:application\/pdf;base64,/, ""), "base64");
    expect((await PDFDocument.load(sentBytes)).getPageCount()).toBe(2);
    expect(res.warnings[0]).toBe("Scanned first 2 of 4 pages — please verify expiry date and totals.");
  });

  it("normalizes warranty certificates with label, expiryDate, and notes", () => {
    const res = warrantyParserSpec.normalize({
      label: "  VW Extended Warranty #EW9981  ",
      expiryDate: "2029-02-28",
      notes: "2+2 yr / 100,000 km coverage",
    });
    expect(res.fields).toEqual({
      label: "VW Extended Warranty #EW9981",
      expiryDate: "2029-02-28",
      notes: "2+2 yr / 100,000 km coverage",
    });
    expect(res.warnings).toEqual([]);
  });

  it("calls OpenAI-compatible endpoint for all categories and emits PII-free operational logs", async () => {
    const logs: unknown[] = [];
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer test-key");
      const body = JSON.parse(String(init?.body));
      expect(body.model).toBe("qwen/qwen2.5-vl-72b-instruct:free");
      expect(body.messages[0].content[1].image_url.url).toContain("data:image/jpeg;base64,");
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  label: "Tata AIG #9988",
                  expiryDate: "2027-11-30",
                  notes: "Third-party",
                }),
              },
            },
          ],
        }),
        { status: 200 },
      );
    });

    const provider = new OpenAiCompatibleReceiptProvider({
      baseUrl: "https://openrouter.ai/api/v1/",
      apiKey: "test-key",
      model: "qwen/qwen2.5-vl-72b-instruct:free",
      providerName: "openrouter",
      fetchImpl: fetchMock as unknown as typeof fetch,
      onLog: (event) => logs.push(event),
    });

    const result = await provider.parse(
      { buffer: Buffer.from([0xff, 0xd8, 0xff]), mimeType: "image/jpeg" },
      "insurance",
    );
    expect(result.category).toBe("insurance");
    expect(result.fields.expiryDate).toBe("2027-11-30");
    expect(result.fields.label).toBe("Tata AIG #9988");
    expect(logs).toHaveLength(1);
    const logStr = JSON.stringify(logs[0]);
    expect(logStr).toContain('"outcome":"ok"');
    expect(logStr).not.toContain("Tata AIG"); // no PII in logs
    expect(logStr).not.toContain("test-key"); // no secrets in logs
  });

  it("enforces HTTPS for remote URLs, handles errors/timeouts cleanly, and avoids leaking provider bodies", async () => {
    expect(
      () => new OpenAiCompatibleReceiptProvider({ baseUrl: "http://example.com/v1", model: "m", providerName: "x" }),
    ).toThrow(/https/i);
    expect(
      () => new OpenAiCompatibleReceiptProvider({ baseUrl: "not-a-url", model: "m", providerName: "x" }),
    ).toThrow(/Invalid VISION_API_BASE_URL/i);

    const silentLog = () => {};
    const base = {
      baseUrl: "http://localhost:11434/v1",
      model: "qwen2.5vl:7b",
      providerName: "ollama",
      onLog: silentLog,
    };

    const unsupported = new OpenAiCompatibleReceiptProvider(base);
    await expect(
      unsupported.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "unknown" as any),
    ).rejects.toThrow(/unsupported/i);

    const sleepSpy = vi.fn(async () => {});
    const errRateLimit = new OpenAiCompatibleReceiptProvider({
      ...base,
      sleepImpl: sleepSpy,
      fetchImpl: async () => new Response("secret-internal-provider-detail", { status: 429 }),
    });
    await expect(errRateLimit.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "fuel")).rejects.toMatchObject({
      status: 429,
      message: "Scanner is busy — please wait a few seconds and try again.",
    });
    expect(sleepSpy).toHaveBeenCalledTimes(1);
    expect(sleepSpy).toHaveBeenCalledWith(1500);

    const errHttp500 = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () => new Response("secret-internal-provider-detail", { status: 500 }),
    });
    await expect(errHttp500.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "fuel")).rejects.toThrow(
      "Vision provider error (HTTP 500)",
    );

    // Retries once on transient 429 honoring Retry-After and succeeds
    let attempts = 0;
    const retrySleeps: number[] = [];
    const retryOk = new OpenAiCompatibleReceiptProvider({
      ...base,
      sleepImpl: async (ms) => { retrySleeps.push(ms); },
      fetchImpl: async () => {
        attempts += 1;
        if (attempts === 1) {
          return new Response("slow down", { status: 429, headers: { "retry-after": "3" } });
        }
        return new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify({ odometerKm: 42000 }) } }],
          }),
          { status: 200 },
        );
      },
    });
    const retryRes = await retryOk.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "odometer");
    expect(retryRes.fields.odoKm).toBe(42000);
    expect(attempts).toBe(2);
    expect(retrySleeps).toEqual([3000]);

    const emptyRes = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () => new Response(JSON.stringify({ choices: [] }), { status: 200 }),
    });
    await expect(emptyRes.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "fuel")).rejects.toThrow(/empty/i);

    const badJson = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: "{bad}" } }] }), { status: 200 }),
    });
    await expect(badJson.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "fuel")).rejects.toThrow(/parse json/i);

    const noJson = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () =>
        new Response(JSON.stringify({ choices: [{ message: { content: "no json here" } }] }), { status: 200 }),
    });
    await expect(noJson.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "fuel")).rejects.toThrow(/json object/i);

    const timeoutProvider = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () => {
        const err = new Error("aborted");
        err.name = "TimeoutError";
        throw err;
      },
    });
    await expect(
      timeoutProvider.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "service"),
    ).rejects.toMatchObject({ status: 504 });

    const netErrProvider = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () => {
        throw new TypeError("socket hang up");
      },
    });
    await expect(
      netErrProvider.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "pollution"),
    ).rejects.toMatchObject({ status: 502 });
  });

  it("selects provider from env vars, validates category specs, and supports custom provider injection", async () => {
    delete process.env.VISION_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.VISION_API_BASE_URL;
    delete process.env.VISION_PROVIDER_NAME;
    delete process.env.VISION_TIMEOUT_MS;

    expect(() => getReceiptParserProvider()).toThrow(/VISION_API_KEY/);

    process.env.VISION_API_BASE_URL = "http://localhost:11434/v1";
    process.env.VISION_TIMEOUT_MS = "120000"; // clamped to 60s
    expect(getReceiptParserProvider().name).toBe("ollama");

    process.env.VISION_API_BASE_URL = "https://openrouter.ai/api/v1";
    process.env.VISION_API_KEY = "sk-test";
    process.env.VISION_TIMEOUT_MS = "1000"; // clamped to 5s
    expect(getReceiptParserProvider().name).toBe("openrouter");

    process.env.VISION_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    expect(getReceiptParserProvider().name).toBe("gemini");

    process.env.VISION_API_BASE_URL = "https://thavalam-openai.openai.azure.com/openai/v1";
    expect(getReceiptParserProvider().name).toBe("azure-openai");

    process.env.VISION_PROVIDER_NAME = "custom-vllm";
    expect(getReceiptParserProvider().name).toBe("custom-vllm");

    process.env.VISION_API_BASE_URL = "https://my-vllm.example.com/v1";
    delete process.env.VISION_PROVIDER_NAME;
    expect(getReceiptParserProvider().name).toBe("openai-compatible");

    process.env.VISION_API_BASE_URL = "not-a-url";
    expect(() => getReceiptParserProvider()).toThrow(/Invalid VISION_API_BASE_URL/i);

    for (const cat of ["fuel", "service", "insurance", "pollution"] as const) {
      expect(isSupportedParseCategory(cat)).toBe(true);
      expect(getCategoryParserSpec(cat).category).toBe(cat);
    }
    expect(isSupportedParseCategory("other")).toBe(false);

    const customResult = {
      category: "service" as const,
      provider: "mock",
      model: "mock-vl",
      fields: { title: "Oil change", date: "2026-12-26", odometerKm: 5000, amount: 2500, workshop: "ABC", items: ["Oil"] },
      warnings: [],
    };
    setReceiptParserProvider({
      name: "mock",
      model: "mock-vl",
      parse: async () => customResult as any,
    });
    expect(await parseReceiptEntry({ buffer: Buffer.from("a"), mimeType: "image/png" }, "service")).toEqual(customResult);
  });

  it("sends PDFs using native file content part for Azure OpenAI and sanitizes filenames", async () => {
    const capturedBodies: any[] = [];
    const provider = new OpenAiCompatibleReceiptProvider({
      baseUrl: "https://thavalam-openai.openai.azure.com/openai/v1",
      apiKey: "azure-test-key",
      model: "gpt-4.1-mini",
      providerName: "azure-openai",
      pdfContentMode: "file",
      onLog: () => {},
      fetchImpl: async (_url, init) => {
        capturedBodies.push(JSON.parse(String(init?.body)));
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    label: "HDFC #123",
                    expiryDate: "2027-12-25",
                    notes: null,
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        );
      },
    });

    const result = await provider.parse(
      { buffer: Buffer.from("%PDF-1.4"), mimeType: "application/pdf", fileName: "../my policy (1)" },
      "insurance",
    );
    expect(result.fields.expiryDate).toBe("2027-12-25");
    expect(capturedBodies[0].messages[0].content[1]).toMatchObject({
      type: "file",
      file: {
        filename: ".._my_policy__1_.pdf",
        file_data: expect.stringContaining("data:application/pdf;base64,"),
      },
    });

    await provider.parse(
      { buffer: Buffer.from("%PDF-1.4"), mimeType: "application/pdf" },
      "insurance",
    );
    expect(capturedBodies[1].messages[0].content[1].file.filename).toBe("document.pdf");

    await provider.parse(
      { buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47]), mimeType: "image/png" },
      "insurance",
    );
    expect(capturedBodies[2].messages[0].content[1].type).toBe("image_url");
  });

  it("enforces per-user UTC daily scan limit", () => {
    expect(resolveDailyScanLimit(undefined)).toBe(DEFAULT_DAILY_SCAN_LIMIT);
    expect(resolveDailyScanLimit("")).toBe(DEFAULT_DAILY_SCAN_LIMIT);
    expect(resolveDailyScanLimit("-5")).toBe(DEFAULT_DAILY_SCAN_LIMIT);
    expect(resolveDailyScanLimit("0")).toBe(0);
    expect(resolveDailyScanLimit("10.9")).toBe(10);

    const day1 = Date.parse("2026-12-30T10:00:00Z");
    const day2 = Date.parse("2026-12-31T00:00:01Z");

    expect(consumeDailyScanLimit("user-a", { limit: 2, nowMs: day1 })).toEqual({
      allowed: true,
      limit: 2,
      remaining: 1,
    });
    expect(consumeDailyScanLimit("user-a", { limit: 2, nowMs: day1 })).toEqual({
      allowed: true,
      limit: 2,
      remaining: 0,
    });
    expect(consumeDailyScanLimit("user-a", { limit: 2, nowMs: day1 })).toEqual({
      allowed: false,
      limit: 2,
      remaining: 0,
    });

    // Separate user is unaffected
    expect(consumeDailyScanLimit("user-b", { limit: 2, nowMs: day1 }).allowed).toBe(true);

    // Next UTC day resets count
    expect(consumeDailyScanLimit("user-a", { limit: 2, nowMs: day2 })).toEqual({
      allowed: true,
      limit: 2,
      remaining: 1,
    });

    // Limit 0 disables cap
    expect(consumeDailyScanLimit("user-a", { limit: 0, nowMs: day2 }).allowed).toBe(true);

    // Super-admin email bypasses cap regardless of count (case-insensitive)
    for (let i = 0; i < 6; i++) {
      expect(
        consumeDailyScanLimit("admin-user", {
          limit: 2,
          nowMs: day2,
          email: "  JacobLukose373@Gmail.com ",
        }).allowed,
      ).toBe(true);
    }
    expect(consumeDailyScanLimit("user-a", { limit: 2, nowMs: day2, email: "other@example.com" }).allowed).toBe(true);
    expect(consumeDailyScanLimit("user-a", { limit: 2, nowMs: day2, email: "other@example.com" }).allowed).toBe(false);
  });
});
