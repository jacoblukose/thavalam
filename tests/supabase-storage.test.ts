import { describe, it, expect, vi, afterEach } from "vitest";
import { deleteFromSupabase, downloadFromSupabase, extractObjectPath, normalizeSignedUrl } from "../server/supabase-storage";

const origEnv = { ...process.env };
const origFetch = globalThis.fetch;

afterEach(() => {
  process.env = { ...origEnv };
  globalThis.fetch = origFetch;
});

describe("supabase-storage helpers", () => {
  it("extracts raw private object paths", () => {
    expect(extractObjectPath("u1/v1/123-abc.pdf")).toBe("u1/v1/123-abc.pdf");
  });

  it("extracts object paths from legacy public URLs", () => {
    expect(
      extractObjectPath(
        "https://abc.supabase.co/storage/v1/object/public/vehicle-documents/u1/v1/123-abc.pdf",
      ),
    ).toBe("u1/v1/123-abc.pdf");
  });

  it("extracts object paths from signed URLs and strips query string", () => {
    expect(
      extractObjectPath(
        "https://abc.supabase.co/storage/v1/object/sign/vehicle-documents/u1/v1/123-abc.pdf?token=secret",
      ),
    ).toBe("u1/v1/123-abc.pdf");
  });

  it("rejects traversal, leading slashes, empty strings, and unrelated external URLs", () => {
    expect(extractObjectPath("")).toBeNull();
    expect(extractObjectPath("/u1/v1/file.pdf")).toBeNull();
    expect(extractObjectPath("u1/../other/file.pdf")).toBeNull();
    expect(extractObjectPath("https://evil.example/file.pdf")).toBeNull();
  });

  it("normalizes Supabase signed URLs across response formats", () => {
    expect(
      normalizeSignedUrl("https://abc.supabase.co/", "/object/sign/vehicle-documents/a.pdf?token=x"),
    ).toBe("https://abc.supabase.co/storage/v1/object/sign/vehicle-documents/a.pdf?token=x");
    expect(
      normalizeSignedUrl("https://abc.supabase.co", "/storage/v1/object/sign/vehicle-documents/a.pdf?token=x"),
    ).toBe("https://abc.supabase.co/storage/v1/object/sign/vehicle-documents/a.pdf?token=x");
    expect(
      normalizeSignedUrl("https://abc.supabase.co", "https://cdn.example/signed.pdf"),
    ).toBe("https://cdn.example/signed.pdf");
  });

  it("downloads private objects via Supabase service key and rejects invalid paths/errors", async () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co/";
    process.env.SUPABASE_SERVICE_KEY = "svc-test-key";

    await expect(downloadFromSupabase("../bad.pdf")).rejects.toThrow(/Invalid document storage path/);

    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://abc.supabase.co/storage/v1/object/vehicle-documents/u1/v1/doc.pdf");
      expect((init?.headers as Record<string, string>).Authorization).toBe("Bearer svc-test-key");
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "content-type": "application/pdf; charset=utf-8" },
      });
    }) as typeof fetch;

    const ok = await downloadFromSupabase("u1/v1/doc.pdf");
    expect(ok.contentType).toBe("application/pdf");
    expect(Array.from(ok.buffer)).toEqual([1, 2, 3]);

    globalThis.fetch = vi.fn(async () => new Response("nope", { status: 404 })) as typeof fetch;
    await expect(downloadFromSupabase("u1/v1/missing.pdf")).rejects.toThrow(/404/);
  });

  it("deleteFromSupabase ignores 404 and throws on server errors", async () => {
    process.env.SUPABASE_URL = "https://abc.supabase.co";
    process.env.SUPABASE_SERVICE_KEY = "svc-test-key";

    globalThis.fetch = vi.fn(async () => new Response("gone", { status: 404 })) as typeof fetch;
    await expect(deleteFromSupabase("u1/v1/missing.pdf")).resolves.toBeUndefined();

    globalThis.fetch = vi.fn(async () => new Response("err", { status: 500 })) as typeof fetch;
    await expect(deleteFromSupabase("u1/v1/doc.pdf")).rejects.toThrow(/500/);
  });
});
