export const DEFAULT_DAILY_SCAN_LIMIT = 4;
const DEFAULT_ADMIN_BYPASS_EMAILS = ["jacoblukose373@gmail.com"];

function resolveBypassEmails(rawEnv = process.env.VISION_DAILY_LIMIT_BYPASS_EMAILS): Set<string> {
  const source =
    rawEnv !== undefined && rawEnv.trim() !== ""
      ? rawEnv.split(",")
      : DEFAULT_ADMIN_BYPASS_EMAILS;
  return new Set(
    source
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isDailyScanLimitBypassed(
  email?: string | null,
  rawEnv = process.env.VISION_DAILY_LIMIT_BYPASS_EMAILS,
): boolean {
  if (!email) return false;
  return resolveBypassEmails(rawEnv).has(email.trim().toLowerCase());
}

interface UserDailyBucket {
  dayKey: string;
  count: number;
}

const buckets = new Map<string, UserDailyBucket>();

function getUtcDayKey(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/**
 * Resolves the per-user UTC daily scan limit from VISION_DAILY_LIMIT_PER_USER.
 * Set to "0" to disable the cap explicitly.
 */
export function resolveDailyScanLimit(rawEnv = process.env.VISION_DAILY_LIMIT_PER_USER): number {
  if (rawEnv === undefined || rawEnv.trim() === "") return DEFAULT_DAILY_SCAN_LIMIT;
  const parsed = Number(rawEnv);
  if (!Number.isFinite(parsed) || parsed < 0) return DEFAULT_DAILY_SCAN_LIMIT;
  return Math.floor(parsed);
}

export interface DailyLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
}

/**
 * Checks and consumes one scan slot for a user for the current UTC day.
 * In-memory per-instance guard to protect Azure OpenAI credits against abuse/spikes.
 */
export function consumeDailyScanLimit(
  userId: string,
  options?: { limit?: number; nowMs?: number; email?: string | null },
): DailyLimitResult {
  if (isDailyScanLimitBypassed(options?.email)) {
    return { allowed: true, limit: 0, remaining: Number.POSITIVE_INFINITY };
  }
  const limit = options?.limit ?? resolveDailyScanLimit();
  if (limit === 0) {
    return { allowed: true, limit: 0, remaining: Number.POSITIVE_INFINITY };
  }

  const nowMs = options?.nowMs ?? Date.now();
  const dayKey = getUtcDayKey(nowMs);

  // Opportunistically prune stale entries if map grows.
  if (buckets.size > 500) {
    buckets.forEach((entry, key) => {
      if (entry.dayKey !== dayKey) buckets.delete(key);
    });
  }

  const current = buckets.get(userId);
  if (!current || current.dayKey !== dayKey) {
    buckets.set(userId, { dayKey, count: 1 });
    return { allowed: true, limit, remaining: Math.max(0, limit - 1) };
  }

  if (current.count >= limit) {
    return { allowed: false, limit, remaining: 0 };
  }

  current.count += 1;
  return { allowed: true, limit, remaining: Math.max(0, limit - current.count) };
}

export function resetDailyScanLimits(): void {
  buckets.clear();
}
