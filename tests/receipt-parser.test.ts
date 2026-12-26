import { describe, it, expect, vi, afterEach } from "vitest";
import {
  OpenAiCompatibleReceiptProvider,
  ReceiptParseError,
  getReceiptParserProvider,
  isSupportedParseCategory,
  parseReceiptEntry,
  setReceiptParserProvider,
} from "../server/receipt-parser";
import {
  extractJsonObject,
  normalizeFuelPayload,
} from "../server/receipt-parser/openai-compatible-provider";

const origEnv = { ...process.env };

afterEach(() => {
  setReceiptParserProvider(null);
  process.env = { ...origEnv };
});

describe("receipt-parser", () => {
  it("extracts JSON from plain text or fenced markdown", () => {
    expect(extractJsonObject('{"totalAmount": 500}')).toBe('{"totalAmount": 500}');
    expect(extractJsonObject('```json\n{"totalAmount": 500}\n```')).toBe('{"totalAmount": 500}');
    expect(() => extractJsonObject("not json at all")).toThrow(ReceiptParseError);
  });

  it("normalizes fuel payload into minor currency units and warns on invalid dates", () => {
    const ok = normalizeFuelPayload({
      date: "2026-12-26",
      quantity: "12.500",
      totalAmount: "1,234.56",
      odometerKm: "42000",
      fullTank: true,
      station: "  IndianOil  ",
      notes: "XP95",
      warnings: ["slightly blurry"],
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

    const badDate = normalizeFuelPayload({
      date: "26/12/2026",
      quantity: -5,
      totalAmount: "abc",
    });
    expect(badDate.fields.date).toBeNull();
    expect(badDate.fields.amount).toBeNull();
    expect(badDate.fields.cost).toBeNull();
    expect(badDate.warnings).toContain("Could not verify receipt date format.");

    expect(() => normalizeFuelPayload({ warnings: "bad" })).toThrow(ReceiptParseError);
  });

  it("calls OpenAI-compatible chat completions endpoint and returns structured fields", async () => {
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
                  date: "2026-12-26",
                  quantity: 5.2,
                  totalAmount: 550.25,
                  odometerKm: 18400,
                  fullTank: true,
                  station: "Shell",
                  notes: "V-Power",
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
    });

    const result = await provider.parse(
      { buffer: Buffer.from([0xff, 0xd8, 0xff]), mimeType: "image/jpeg" },
      "fuel",
    );
    expect(result.provider).toBe("openrouter");
    expect(result.model).toBe("qwen/qwen2.5-vl-72b-instruct:free");
    expect(result.fields.cost).toBe(55025);
    expect(result.fields.amount).toBe("5.2");
    expect(result.fields.station).toBe("Shell");
  });

  it("handles provider HTTP errors, empty content, invalid JSON, and unsupported category", async () => {
    const base = { baseUrl: "http://localhost:11434/v1", model: "qwen2.5vl:7b", providerName: "ollama" };

    const unsupported = new OpenAiCompatibleReceiptProvider(base);
    await expect(
      unsupported.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "unknown" as any),
    ).rejects.toThrow(/unsupported/i);

    const errHttp = new OpenAiCompatibleReceiptProvider({
      ...base,
      fetchImpl: async () => new Response("err", { status: 429 }),
    });
    await expect(errHttp.parse({ buffer: Buffer.from("x"), mimeType: "image/png" }, "fuel")).rejects.toThrow(/429/);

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
  });

  it("selects provider from env vars, allows local Ollama without key, and supports custom provider injection", async () => {
    delete process.env.VISION_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.VISION_API_BASE_URL;
    delete process.env.VISION_PROVIDER_NAME;

    expect(() => getReceiptParserProvider()).toThrow(/VISION_API_KEY/);

    process.env.VISION_API_BASE_URL = "http://localhost:11434/v1";
    const localProvider = getReceiptParserProvider();
    expect(localProvider.name).toBe("ollama");

    process.env.VISION_API_BASE_URL = "https://openrouter.ai/api/v1";
    process.env.VISION_API_KEY = "sk-test";
    expect(getReceiptParserProvider().name).toBe("openrouter");

    process.env.VISION_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    expect(getReceiptParserProvider().name).toBe("gemini");

    process.env.VISION_PROVIDER_NAME = "custom-vllm";
    expect(getReceiptParserProvider().name).toBe("custom-vllm");

    process.env.VISION_API_BASE_URL = "not-a-url";
    delete process.env.VISION_PROVIDER_NAME;
    expect(getReceiptParserProvider().name).toBe("openai-compatible");

    expect(isSupportedParseCategory("fuel")).toBe(true);
    expect(isSupportedParseCategory("other")).toBe(false);

    const customResult = {
      category: "fuel" as const,
      provider: "mock",
      model: "mock-vl",
      fields: { date: "2026-12-26", amount: "10", cost: 100000, odoKm: 5000, fullTank: true, station: "HP", notes: null },
      warnings: [],
    };
    setReceiptParserProvider({
      name: "mock",
      model: "mock-vl",
      parse: async () => customResult,
    });
    expect(await parseReceiptEntry({ buffer: Buffer.from("a"), mimeType: "image/png" }, "fuel")).toEqual(customResult);
  });
});
