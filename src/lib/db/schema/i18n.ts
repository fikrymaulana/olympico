/**
 * Internationalisation
 *
 * English first, more languages later (confirmed requirement). Two patterns:
 * - Short labels (subject names, choice text, alt text) use a LocalizedText
 *   jsonb map keyed by locale code, so adding a language needs no migration.
 * - Long, reviewable content (question stems, hints, explanations, tutorial
 *   steps) uses translation tables with one row per locale, so each row can be
 *   reviewed and approved on its own.
 */

import { pgTable, text, boolean, timestamp, integer } from 'drizzle-orm/pg-core';

/** Map of locale code to text, e.g. { en: 'Fractions' }. `en` is always present. */
export type LocalizedText = { en: string } & Partial<Record<string, string>>;

export const DEFAULT_LOCALE = 'en';

// ==================== Locales Table ====================
export const locales = pgTable('locales', {
  code: text('code').primaryKey(), // BCP 47, e.g. 'en', 'id'
  name: text('name').notNull(), // English name, e.g. 'Indonesian'
  nativeName: text('native_name').notNull(), // e.g. 'Bahasa Indonesia'
  isEnabled: boolean('is_enabled').notNull().default(false),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Locale = typeof locales.$inferSelect;
