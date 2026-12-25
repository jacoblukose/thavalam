import { describe, it, expect, beforeEach } from "vitest";
import crypto from "crypto";
import {
  extractBearerToken,
  generateOpaqueToken,
  getTokenExpiryDate,
  hashToken,
  isRequestAuthenticated,
} from "../server/mobile-tokens";
import {
  clearJwksCache,
  verifyAppleIdentityToken,
  verifyGoogleIdToken,
} from "../server/oauth-verify";

function makeRsaKeypair(kid: string) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const jwk = {
    ...publicKey.export({ format: "jwk" }),
    kid,
    use: "sig",
    alg: "RS256",
  };
  return { jwk, privateKey };
}

function signJwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  header: Record<string, unknown>,
): string {
  const h = Buffer.from(JSON.stringify(header)).toString("base64url");
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .sign("RSA-SHA256", Buffer.from(`${h}.${p}`), privateKey)
    .toString("base64url");
  return `${h}.${p}.${sig}`;
}

function mockJwksFetch(keys: unknown[]) {
  return async () =>
    new Response(JSON.stringify({ keys }), {
      status: 200,
      headers: { "content-type": "application/json", "cache-control": "max-age=300" },
    });
}

describe("mobile-tokens helpers", () => {
  it("generates unique high-entropy tokens and deterministic SHA-256 hashes", () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    expect(hashToken(t1)).toBe(hashToken(t1));
    expect(hashToken(t1)).not.toBe(hashToken(t2));
    expect(hashToken(t1)).toHaveLength(64);
  });

  it("extracts Bearer tokens case-insensitively and rejects malformed headers", () => {
    expect(extractBearerToken("Bearer abc123")).toBe("abc123");
    expect(extractBearerToken("bearer xyz_456-789")).toBe("xyz_456-789");
    expect(extractBearerToken("Basic abc123")).toBeNull();
    expect(extractBearerToken("Bearer ")).toBeNull();
    expect(extractBearerToken("Bearer a b")).toBeNull();
    expect(extractBearerToken(undefined)).toBeNull();
    expect(extractBearerToken(["Bearer a", "Bearer b"])).toBeNull();
  });

  it("checks authentication for both Bearer and session requests", () => {
    expect(isRequestAuthenticated({ authTokenHash: "h", user: { id: "u1" } })).toBe(true);
    expect(isRequestAuthenticated({ isAuthenticated: () => true })).toBe(true);
    expect(isRequestAuthenticated({ authTokenHash: "h", user: undefined })).toBe(false);
    expect(isRequestAuthenticated({ isAuthenticated: () => false })).toBe(false);
  });

  it("computes token expiry dates in the future", () => {
    const before = Date.now();
    const expiry = getTokenExpiryDate(10);
    const deltaDays = (expiry.getTime() - before) / (24 * 60 * 60 * 1000);
    expect(deltaDays).toBeGreaterThan(9.9);
    expect(deltaDays).toBeLessThan(10.1);
  });
});

describe("oauth-verify", () => {
  const nowMs = Date.UTC(2026, 11, 25, 12, 0, 0);
  const nowSec = Math.floor(nowMs / 1000);

  beforeEach(() => {
    clearJwksCache();
  });

  it("verifies a valid Google ID token", async () => {
    const { jwk, privateKey } = makeRsaKeypair("google-k1");
    const token = signJwt(
      {
        iss: "https://accounts.google.com",
        aud: "ios-client-id.apps.googleusercontent.com",
        sub: "google-sub-123",
        email: "Driver@Example.com",
        email_verified: true,
        name: "Test Driver",
        picture: "https://example.com/pic.png",
        iat: nowSec - 10,
        exp: nowSec + 3600,
      },
      privateKey,
      { alg: "RS256", kid: "google-k1", typ: "JWT" },
    );

    const identity = await verifyGoogleIdToken(
      token,
      ["ios-client-id.apps.googleusercontent.com"],
      { fetchImpl: mockJwksFetch([jwk]), nowMs },
    );

    expect(identity).toEqual({
      googleId: "google-sub-123",
      email: "driver@example.com",
      name: "Test Driver",
      picture: "https://example.com/pic.png",
    });
  });

  it("rejects Google ID token with unverified email", async () => {
    const { jwk, privateKey } = makeRsaKeypair("google-k2");
    const token = signJwt(
      {
        iss: "https://accounts.google.com",
        aud: "ios-client-id",
        sub: "g1",
        email: "driver@example.com",
        email_verified: false,
        exp: nowSec + 600,
      },
      privateKey,
      { alg: "RS256", kid: "google-k2" },
    );

    await expect(
      verifyGoogleIdToken(token, ["ios-client-id"], { fetchImpl: mockJwksFetch([jwk]), nowMs }),
    ).rejects.toThrow(/not verified/i);
  });

  it("rejects expired tokens, wrong audience, wrong issuer, and alg=none", async () => {
    const { jwk, privateKey } = makeRsaKeypair("k1");
    const expired = signJwt(
      { iss: "https://appleid.apple.com", aud: "club.pocketgarage.app", sub: "a1", exp: nowSec - 120 },
      privateKey,
      { alg: "RS256", kid: "k1" },
    );
    await expect(
      verifyAppleIdentityToken(expired, ["club.pocketgarage.app"], { fetchImpl: mockJwksFetch([jwk]), nowMs }),
    ).rejects.toThrow(/expired/i);

    const wrongAud = signJwt(
      { iss: "https://appleid.apple.com", aud: "other.app", sub: "a1", exp: nowSec + 600 },
      privateKey,
      { alg: "RS256", kid: "k1" },
    );
    await expect(
      verifyAppleIdentityToken(wrongAud, ["club.pocketgarage.app"], { fetchImpl: mockJwksFetch([jwk]), nowMs }),
    ).rejects.toThrow(/audience/i);

    const wrongIss = signJwt(
      { iss: "https://evil.example", aud: "club.pocketgarage.app", sub: "a1", exp: nowSec + 600 },
      privateKey,
      { alg: "RS256", kid: "k1" },
    );
    await expect(
      verifyAppleIdentityToken(wrongIss, ["club.pocketgarage.app"], { fetchImpl: mockJwksFetch([jwk]), nowMs }),
    ).rejects.toThrow(/issuer/i);

    const algNoneHeader = Buffer.from(JSON.stringify({ alg: "none", kid: "k1" })).toString("base64url");
    const payload = Buffer.from(JSON.stringify({ sub: "a1" })).toString("base64url");
    await expect(
      verifyAppleIdentityToken(`${algNoneHeader}.${payload}.`, ["club.pocketgarage.app"], {
        fetchImpl: mockJwksFetch([jwk]),
        nowMs,
      }),
    ).rejects.toThrow(/algorithm/i);
  });

  it("verifies a valid Apple token with private relay email and handles key rotation", async () => {
    const oldKey = makeRsaKeypair("apple-old");
    const newKey = makeRsaKeypair("apple-new");
    let fetchCount = 0;

    const rotatingFetch = async () => {
      fetchCount += 1;
      const keys = fetchCount === 1 ? [oldKey.jwk] : [newKey.jwk];
      return new Response(JSON.stringify({ keys }), {
        status: 200,
        headers: { "content-type": "application/json", "cache-control": "max-age=3600" },
      });
    };

    const oldToken = signJwt(
      {
        iss: "https://appleid.apple.com",
        aud: "club.pocketgarage.app",
        sub: "apple-sub-1",
        exp: nowSec + 600,
      },
      oldKey.privateKey,
      { alg: "RS256", kid: "apple-old" },
    );

    const first = await verifyAppleIdentityToken(oldToken, ["club.pocketgarage.app"], {
      fetchImpl: rotatingFetch,
      nowMs,
    });
    expect(first).toEqual({
      appleId: "apple-sub-1",
      email: null,
      emailVerified: false,
      isPrivateEmail: false,
    });

    const newToken = signJwt(
      {
        iss: "https://appleid.apple.com",
        aud: "club.pocketgarage.app",
        sub: "apple-sub-2",
        email: "xyz@privaterelay.appleid.com",
        email_verified: "true",
        is_private_email: "true",
        exp: nowSec + 600,
      },
      newKey.privateKey,
      { alg: "RS256", kid: "apple-new" },
    );

    const second = await verifyAppleIdentityToken(newToken, ["club.pocketgarage.app"], {
      fetchImpl: rotatingFetch,
      nowMs,
    });
    expect(fetchCount).toBe(2);
    expect(second).toEqual({
      appleId: "apple-sub-2",
      email: "xyz@privaterelay.appleid.com",
      emailVerified: true,
      isPrivateEmail: true,
    });
  });

  it("rejects tampered signatures", async () => {
    const { jwk, privateKey } = makeRsaKeypair("sig-k1");
    const token = signJwt(
      {
        iss: "https://appleid.apple.com",
        aud: "club.pocketgarage.app",
        sub: "apple-sub-1",
        exp: nowSec + 600,
      },
      privateKey,
      { alg: "RS256", kid: "sig-k1" },
    );
    const [h, , s] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        iss: "https://appleid.apple.com",
        aud: "club.pocketgarage.app",
        sub: "admin-user",
        exp: nowSec + 600,
      }),
    ).toString("base64url");

    await expect(
      verifyAppleIdentityToken(`${h}.${tamperedPayload}.${s}`, ["club.pocketgarage.app"], {
        fetchImpl: mockJwksFetch([jwk]),
        nowMs,
      }),
    ).rejects.toThrow(/signature/i);
  });

  it("handles malformed tokens, missing config, invalid JWKS, unknown kid, future iat, and missing sub", async () => {
    const { jwk, privateKey } = makeRsaKeypair("edge-k1");

    await expect(verifyAppleIdentityToken("", ["club.pocketgarage.app"])).rejects.toThrow(/missing/i);
    await expect(verifyAppleIdentityToken("a.b.c", [])).rejects.toThrow(/not configured/i);
    await expect(verifyAppleIdentityToken("not-a-jwt", ["club.pocketgarage.app"])).rejects.toThrow(/malformed/i);
    await expect(
      verifyAppleIdentityToken("!!!.payload.sig", ["club.pocketgarage.app"]),
    ).rejects.toThrow(/invalid jwt header/i);

    const validShape = signJwt(
      { iss: "https://appleid.apple.com", aud: "club.pocketgarage.app", sub: "a1", exp: nowSec + 600 },
      privateKey,
      { alg: "RS256", kid: "missing-kid" },
    );

    await expect(
      verifyAppleIdentityToken(validShape, ["club.pocketgarage.app"], {
        fetchImpl: async () => new Response("err", { status: 500 }),
        nowMs,
      }),
    ).rejects.toThrow(/500/);

    await expect(
      verifyAppleIdentityToken(validShape, ["club.pocketgarage.app"], {
        fetchImpl: async () => new Response(JSON.stringify({ nope: true }), { status: 200 }),
        nowMs,
      }),
    ).rejects.toThrow(/invalid jwks/i);

    await expect(
      verifyAppleIdentityToken(validShape, ["club.pocketgarage.app"], {
        fetchImpl: mockJwksFetch([jwk]),
        nowMs,
      }),
    ).rejects.toThrow(/signing key not found/i);

    const futureIat = signJwt(
      { iss: "https://appleid.apple.com", aud: "club.pocketgarage.app", sub: "a1", iat: nowSec + 600, exp: nowSec + 1200 },
      privateKey,
      { alg: "RS256", kid: "edge-k1" },
    );
    await expect(
      verifyAppleIdentityToken(futureIat, ["club.pocketgarage.app"], {
        fetchImpl: mockJwksFetch([jwk]),
        nowMs,
      }),
    ).rejects.toThrow(/future/i);

    const missingSub = signJwt(
      { iss: "https://appleid.apple.com", aud: "club.pocketgarage.app", exp: nowSec + 600 },
      privateKey,
      { alg: "RS256", kid: "edge-k1" },
    );
    await expect(
      verifyAppleIdentityToken(missingSub, ["club.pocketgarage.app"], {
        fetchImpl: mockJwksFetch([jwk]),
        nowMs,
      }),
    ).rejects.toThrow(/subject/i);
  });

  it("handles Google token defaults without cache-control, name, or picture", async () => {
    const { jwk, privateKey } = makeRsaKeypair("g-min");
    const token = signJwt(
      {
        iss: "accounts.google.com",
        aud: "ios-client-id",
        sub: "g-sub-min",
        email: "rider@example.com",
        email_verified: "true",
        exp: nowSec + 600,
      },
      privateKey,
      { alg: "RS256", kid: "g-min" },
    );

    const identity = await verifyGoogleIdToken(token, ["ios-client-id"], {
      fetchImpl: async () => new Response(JSON.stringify({ keys: [jwk] }), { status: 200 }),
      nowMs,
    });
    expect(identity).toEqual({
      googleId: "g-sub-min",
      email: "rider@example.com",
      name: "rider",
      picture: null,
    });

    const badCacheHeader = await verifyGoogleIdToken(token, ["ios-client-id"], {
      fetchImpl: async () =>
        new Response(JSON.stringify({ keys: [jwk] }), {
          status: 200,
          headers: { "cache-control": "no-store" },
        }),
      nowMs,
    });
    expect(badCacheHeader.googleId).toBe("g-sub-min");
  });
});
