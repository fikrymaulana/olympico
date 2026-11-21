/**
 * Source Papers and Content Rights
 *
 * Confirmed requirements: students never get original PDFs; public content
 * needs publication rights AND admin approval (docs/CONTENT_RIGHTS.md,
 * ADR 0002). A question is student-visible only when its publication status
 * is 'published' and a current rights grant for its source allows the scope.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, smallint, date, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { subjects, gradeLevels } from './academic';
import { users } from './users';

export const paperSeasonEnum = pgEnum('paper_season', ['spring', 'autumn']);

export const rightsGrantTypeEnum = pgEnum('rights_grant_type', [
  'unknown', // default: nothing recorded
  'owned',
  'licensed',
  'written_permission',
]);

// How far content may travel. Ordered from narrowest to widest.
export const rightsScopeEnum = pgEnum('rights_scope', [
  'internal_review', // admins and reviewers only
  'enrolled_students', // signed-in pupils and parents
  'public', // anyone, including signed-out visitors
]);

// ==================== Source Papers Table ====================
// One row per original paper (e.g. "MA3 JISMO Autumn 2024 English").
// The PDF itself lives in private object storage and is admin-only.
export const sourcePapers = pgTable('source_papers', {
  id: uuid('id').defaultRandom().primaryKey(),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),
  year: smallint('year').notNull(),
  season: paperSeasonEnum('season').notNull(),
  editionLocale: text('edition_locale').notNull().default('en'), // language of the printed paper
  title: text('title').notNull(),
  isPracticePaper: boolean('is_practice_paper').notNull().default(false), // official practice paper, not a past exam
  // Private, admin-only. Never returned to student or parent roles.
  pdfStorageKey: text('pdf_storage_key'),
  pdfSha256: text('pdf_sha256'),
  // Reference to the importer's paper id, for idempotent imports.
  importerPaperId: text('importer_paper_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  editionIdx: uniqueIndex('source_papers_edition_unique_idx').on(
    table.subjectId, table.gradeLevelId, table.year, table.season, table.editionLocale, table.isPracticePaper,
  ),
  importerIdx: uniqueIndex('source_papers_importer_unique_idx').on(table.importerPaperId),
}));

// ==================== Content Rights Grants Table ====================
// Evidence that content from a source paper may be shown, and to whom.
export const contentRightsGrants = pgTable('content_rights_grants', {
  id: uuid('id').defaultRandom().primaryKey(),
  sourcePaperId: uuid('source_paper_id').notNull().references(() => sourcePapers.id, { onDelete: 'cascade' }),
  grantType: rightsGrantTypeEnum('grant_type').notNull().default('unknown'),
  scope: rightsScopeEnum('scope').notNull().default('internal_review'),
  rightsHolder: text('rights_holder'),
  validFrom: date('valid_from'),
  validTo: date('valid_to'), // null = no end date
  evidenceStorageKey: text('evidence_storage_key'), // private document (letter, licence)
  notes: text('notes'),
  recordedBy: uuid('recorded_by').notNull().references(() => users.id, { onDelete: 'restrict' }),
  recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
}, (table) => ({
  paperIdx: index('content_rights_grants_paper_idx').on(table.sourcePaperId),
}));

// ==================== Relations ====================
export const sourcePapersRelations = relations(sourcePapers, ({ one, many }) => ({
  subject: one(subjects, { fields: [sourcePapers.subjectId], references: [subjects.id] }),
  gradeLevel: one(gradeLevels, { fields: [sourcePapers.gradeLevelId], references: [gradeLevels.id] }),
  rightsGrants: many(contentRightsGrants),
}));

export const contentRightsGrantsRelations = relations(contentRightsGrants, ({ one }) => ({
  sourcePaper: one(sourcePapers, { fields: [contentRightsGrants.sourcePaperId], references: [sourcePapers.id] }),
  recorder: one(users, { fields: [contentRightsGrants.recordedBy], references: [users.id] }),
}));

export type SourcePaper = typeof sourcePapers.$inferSelect;
export type ContentRightsGrant = typeof contentRightsGrants.$inferSelect;
export type RightsScope = typeof rightsScopeEnum.enumValues[number];
