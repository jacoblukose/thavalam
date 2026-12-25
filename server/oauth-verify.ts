import crypto, { type JsonWebKey as NodeJsonWebKey } from "crypto";

const APPLE_JWKS_URL = "https://appleid.apple.com/auth/keys";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const APPLE_ISSUER = "https://appleid.apple.com";
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const DEFAULT_JWKS_CACHE_MS = 60 * 60 * 1000;
const CLOCK_SKEW_SECONDS = 30;

interface JwkWithMeta extends NodeJsonWebKey {
  kid?: string;
  use?: string;
  alg?: string;
}

interface JwksResponse {
  keys: JwkWithMeta[];
}

interface JwtHeader {
  alg?: string;
  kid?: string;
  typ?: string;
}

export interface JwtPayload {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  iat?: number;
  email?: string;
  email_verified?: boolean | string;
  is_private_email?: boolean | string;
  name?: string;
  picture?: string;
  [key: string]: unknown;
}

export interface VerifiedGoogleIdentity {
  googleId: string;
  email: string;
  name: string;
  picture: string | null;
}

export interface VerifiedAppleIdentity {
  appleId: string;
  email: string | null;
  emailVerified: boolean;
  isPrivateEmail: boolean;
}

export interface VerifyOptions {
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

class OAuthTokenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "OAuthTokenError";
  }
}

export { OAuthTokenError };

const jwksCache = new Map<string, { keys: JwkWithMeta[]; expiresAt: number }>();

export function clearJwksCache(): void {
  jwksCache.clear();
}

function parseBase64UrlJson<T>(segment: string, label: string): T {
  try {
    const raw = Buffer.from(segment, "base64url").toString("utf8");
    return JSON.parse(raw) as T;
  } catch {
    throw new OAuthTokenError(`Invalid JWT ${label}`);
  }
}

function parseMaxAgeMs(cacheControl: string | null): number {
  if (!cacheControl) return DEFAULT_JWKS_CACHE_MS;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return DEFAULT_JWKS_CACHE_MS;
  const seconds = parseInt(match[1], 10);
  if (!Number.isFinite(seconds) || seconds <= 0) return DEFAULT_JWKS_CACHE_MS;
  return Math.min(seconds * 1000, 24 * 60 * 60 * 1000);
}

async function fetchJwksKeys(
  jwksUrl: string,
  fetchImpl: typeof fetch,
  nowMs: number,
  forceRefresh = false,
): Promise<JwkWithMeta[]> {
  const cached = jwksCache.get(jwksUrl);
  if (!forceRefresh && cached && cached.expiresAt > nowMs) {
    return cached.keys;
  }

  const res = await fetchImpl(jwksUrl);
  if (!res.ok) {
    throw new OAuthTokenError(`Failed to fetch JWKS (${res.status})`);
  }
  const data = (await res.json()) as JwksResponse;
  if (!data || !Array.isArray(data.keys)) {
    throw new OAuthTokenError("Invalid JWKS response");
  }

  const ttlMs = parseMaxAgeMs(res.headers.get("cache-control"));
  jwksCache.set(jwksUrl, { keys: data.keys, expiresAt: nowMs + ttlMs });
  return data.keys;
}

function matchesAudience(aud: string | string[] | undefined, allowedAudiences: string[]): boolean {
  if (!aud || allowedAudiences.length === 0) return false;
  const tokenAudiences = Array.isArray(aud) ? aud : [aud];
  return tokenAudiences.some((a) => allowedAudiences.includes(a));
}

function parseBooleanClaim(value: unknown): boolean {
  return value === true || value === "true";
}

async function verifyRs256Jwt(
  token: string,
  jwksUrl: string,
  allowedIssuers: string[],
  allowedAudiences: string[],
  options: VerifyOptions = {},
): Promise<JwtPayload> {
  if (!token || typeof token !== "string") {
    throw new OAuthTokenError("Missing identity token");
  }

  if (allowedAudiences.length === 0) {
    throw new OAuthTokenError("OAuth client ID not configured");
  }

  const parts = token.split(".");
  if (parts.length !== 3) {
    throw new OAuthTokenError("Malformed JWT");
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = parseBase64UrlJson<JwtHeader>(headerB64, "header");
  if (header.alg !== "RS256" || !header.kid) {
    throw new OAuthTokenError("Unsupported JWT algorithm or missing key ID");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const nowMs = options.nowMs ?? Date.now();

  let keys = await fetchJwksKeys(jwksUrl, fetchImpl, nowMs, false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    // Handle provider key rotation with a single forced refresh
    keys = await fetchJwksKeys(jwksUrl, fetchImpl, nowMs, true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new OAuthTokenError("Signing key not found in JWKS");
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, "utf8");
  const signature = Buffer.from(signatureB64, "base64url");

  const validSignature = crypto.verify("RSA-SHA256", signingInput, publicKey, signature);
  if (!validSignature) {
    throw new OAuthTokenError("Invalid JWT signature");
  }

  const payload = parseBase64UrlJson<JwtPayload>(payloadB64, "payload");
  const nowSeconds = Math.floor(nowMs / 1000);

  if (typeof payload.exp !== "number" || nowSeconds >= payload.exp + CLOCK_SKEW_SECONDS) {
    throw new OAuthTokenError("Token expired");
  }
  if (typeof payload.iat === "number" && payload.iat > nowSeconds + CLOCK_SKEW_SECONDS) {
    throw new OAuthTokenError("Token issued in the future");
  }
  if (!payload.iss || !allowedIssuers.includes(payload.iss)) {
    throw new OAuthTokenError("Invalid token issuer");
  }
  if (!matchesAudience(payload.aud, allowedAudiences)) {
    throw new OAuthTokenError("Invalid token audience");
  }
  if (!payload.sub || typeof payload.sub !== "string") {
    throw new OAuthTokenError("Missing subject claim");
  }

  return payload;
}

export async function verifyGoogleIdToken(
  idToken: string,
  allowedAudiences: string[],
  options: VerifyOptions = {},
): Promise<VerifiedGoogleIdentity> {
  const payload = await verifyRs256Jwt(
    idToken,
    GOOGLE_JWKS_URL,
    GOOGLE_ISSUERS,
    allowedAudiences,
    options,
  );

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!email || !parseBooleanClaim(payload.email_verified)) {
    throw new OAuthTokenError("Google email is missing or not verified");
  }

  return {
    googleId: payload.sub!,
    email,
    name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : email.split("@")[0],
    picture: typeof payload.picture === "string" ? payload.picture : null,
  };
}

export async function verifyAppleIdentityToken(
  identityToken: string,
  allowedAudiences: string[],
  options: VerifyOptions = {},
): Promise<VerifiedAppleIdentity> {
  const payload = await verifyRs256Jwt(
    identityToken,
    APPLE_JWKS_URL,
    [APPLE_ISSUER],
    allowedAudiences,
    options,
  );

  const email = typeof payload.email === "string" && payload.email.trim()
    ? payload.email.trim().toLowerCase()
    : null;

  return {
    appleId: payload.sub!,
    email,
    emailVerified: parseBooleanClaim(payload.email_verified),
    isPrivateEmail: parseBooleanClaim(payload.is_private_email),
  };
}
