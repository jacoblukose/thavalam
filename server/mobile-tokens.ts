import crypto from "crypto";

export const MOBILE_TOKEN_TTL_DAYS = 90;

export function generateOpaqueToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function getTokenExpiryDate(days = MOBILE_TOKEN_TTL_DAYS): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export function extractBearerToken(authHeader?: string | string[]): string | null {
  if (!authHeader || Array.isArray(authHeader)) return null;
  const match = authHeader.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  return token.length > 0 ? token : null;
}

export function isRequestAuthenticated(req: {
  authTokenHash?: string;
  user?: unknown;
  isAuthenticated?: () => boolean;
}): boolean {
  if (req.authTokenHash && req.user) return true;
  if (typeof req.isAuthenticated === "function" && req.isAuthenticated()) return true;
  return false;
}
