import { afterEach, describe, expect, it, vi } from "vitest";
import { normalizePlateKey } from "@shared/schema";

vi.mock("../server/db", () => ({ db: {}, pool: {} }));

import { sanitizeOAuthReturnTo } from "../server/auth";
import { verifyPartnerInviteCode } from "../server/partner-routes";

describe("partner onboarding helpers", () => {
  const originalCode = process.env.PARTNER_INVITE_CODE;

  afterEach(() => {
    if (originalCode === undefined) {
      delete process.env.PARTNER_INVITE_CODE;
    } else {
      process.env.PARTNER_INVITE_CODE = originalCode;
    }
  });

  it("normalizes varied number plate formats into uppercase alphanumeric keys", () => {
    expect(normalizePlateKey("ka 05 ab 7788")).toBe("KA05AB7788");
    expect(normalizePlateKey("KA-03-MN-4829")).toBe("KA03MN4829");
    expect(normalizePlateKey("22 BH 1234 aa")).toBe("22BH1234AA");
  });

  it("allowlists OAuth returnTo targets and blocks open redirects", () => {
    expect(sanitizeOAuthReturnTo("/partners")).toBe("/partners");
    expect(sanitizeOAuthReturnTo("/garage")).toBe("/garage");
    expect(sanitizeOAuthReturnTo("/claim/PG7788-AB12CD")).toBe("/claim/PG7788-AB12CD");
    expect(sanitizeOAuthReturnTo("https://evil.example")).toBe("/garage");
    expect(sanitizeOAuthReturnTo("//evil.example/partners")).toBe("/garage");
    expect(sanitizeOAuthReturnTo("/claim/../admin")).toBe("/garage");
  });

  it("enforces PARTNER_INVITE_CODE strictly via constant-time check", () => {
    delete process.env.PARTNER_INVITE_CODE;
    expect(verifyPartnerInviteCode("anything")).toEqual({
      configured: false,
      valid: false,
    });

    process.env.PARTNER_INVITE_CODE = "PILOT-SECRET-2027";
    expect(verifyPartnerInviteCode("")).toEqual({
      configured: true,
      valid: false,
    });
    expect(verifyPartnerInviteCode("wrong-code")).toEqual({
      configured: true,
      valid: false,
    });
    expect(verifyPartnerInviteCode("  PILOT-SECRET-2027  ")).toEqual({
      configured: true,
      valid: true,
    });
  });
});
