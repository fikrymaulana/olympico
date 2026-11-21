/**
 * Rate limiting in PostgreSQL (ADR 0004: no Redis).
 *
 * One row per limited key, e.g. 'register:ip:203.0.113.9' or
 * 'signin:email:<sha256>'. A fixed window counter updated atomically with
 * INSERT ... ON CONFLICT, see src/lib/auth/rate-limit.ts.
 */

import { pgTable, text, integer, timestamp, index } from 'drizzle-orm/pg-core';

export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull().defaultNow(),
  count: integer('count').notNull().default(0),
}, (table) => ({
  windowIdx: index('rate_limits_window_idx').on(table.windowStart),
}));

export type RateLimit = typeof rateLimits.$inferSelect;
