import { describe, it, expect } from "vitest";
import { extractObjectPath, normalizeSignedUrl } from "../server/supabase-storage";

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
});
