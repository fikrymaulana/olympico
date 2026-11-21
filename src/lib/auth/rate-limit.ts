/**
 * Fixed-window rate limiting stored in PostgreSQL (ADR 0004).
 *
 * One atomic statement per check: the counter for a key resets when its
 * window has passed, otherwise it increments. Safe under concurrent requests.
 */

import { sql } from 'drizzle-orm';
import type { Database } from '@/lib/db/types';

export type RateLimitRule = { limit: number; windowSeconds: number };

export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

// Limits from the product specification (US-1.1.1, US-1.1.2).
export const RATE_LIMITS = {
  registerPerIp: { limit: 5, windowSeconds: 60 * 60 },
  signInPerEmail: { limit: 5, windowSeconds: 60 },
  signInPerIp: { limit: 20, windowSeconds: 60 },
  resendPerEmail: { limit: 3, windowSeconds: 60 * 60 },
  verifyPerIp: { limit: 20, windowSeconds: 60 * 60 },
  invitePerParent: { limit: 20, windowSeconds: 60 * 60 },
  acceptInvitePerIp: { limit: 20, windowSeconds: 60 * 60 },
  resetRequestPerIp: { limit: 10, windowSeconds: 60 * 60 },
  resetRequestPerEmail: { limit: 3, windowSeconds: 60 * 60 },
  resetUsePerIp: { limit: 20, windowSeconds: 60 * 60 },
} as const satisfies Record<string, RateLimitRule>;

export async function consumeRateLimit(db: Database, key: string, rule: RateLimitRule): Promise<RateLimitResult> {
  const window = `${rule.windowSeconds} seconds`;
  const result = await db.execute(sql`
    insert into rate_limits (key, window_start, count)
    values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start <= now() - ${window}::interval then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start <= now() - ${window}::interval then now() else rate_limits.window_start end
    returning count, greatest(0, ceil(extract(epoch from (window_start + ${window}::interval - now()))))::int as retry_after
  `);
  const rows = (result as unknown as { rows?: unknown[] }).rows ?? (result as unknown as unknown[]);
  const row = rows[0] as { count: number; retry_after: number };
  const allowed = Number(row.count) <= rule.limit;
  return { allowed, retryAfterSeconds: allowed ? 0 : Number(row.retry_after) };
}
