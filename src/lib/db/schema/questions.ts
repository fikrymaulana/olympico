/**
 * Question Bank Schema
 *
 * Shared question bank managed by platform administrators.
 * Redesigned 2026-11-21 (T-203) for the confirmed requirements:
 * - question types that fit JISMO papers (mostly A to D single choice, some
 *   with picture choices) plus numeric and short text for custom content
 * - difficulty Easy / Medium / Hard (adaptive is a session mode, not a level)
 * - publication workflow: nothing reaches students until it is 'published'
 *   by an admin AND its source paper has a rights grant for that scope
 * - hints, explanations and step-by-step tutorials as reviewable, per-locale
 *   learning content
 * - no PDF paths on questions (they live on source_papers, admin-only)
 */

import {
  pgTable, pgEnum, uuid, text, timestamp, boolean, integer, smallint, jsonb,
  index, uniqueIndex, primaryKey,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { subjects, gradeLevels, topics } from './academic';
import { sourcePapers } from './content';
import { locales, type LocalizedText } from './i18n';
import { users } from './users';

// ==================== Enums ====================
export const questionTypeEnum = pgEnum('question_type', [
  'single_choice', // one correct option (most JISMO questions)
  'multiple_select', // several correct options
  'numeric', // typed number, compared numerically
  'short_text', // typed word or phrase, compared to accepted answers
]);

export const difficultyLevelEnum = pgEnum('difficulty_level', ['easy', 'medium', 'hard']);

export const answerVerificationStateEnum = pgEnum('answer_verification_state', [
  'unknown',
  'suggested',
  'imported',
  'under_review',
  'verified',
  'rejected',
]);

export const assetTypeEnum = pgEnum('asset_type', ['image', 'diagram', 'table', 'graph']);

export const publicationStatusEnum = pgEnum('publication_status', [
  'draft',
  'in_review',
  'approved', // content approved, not yet visible
  'published', // visible to students, subject to rights scope
  'withdrawn',
]);

export const learningContentKindEnum = pgEnum('learning_content_kind', ['hint', 'explanation', 'tutorial_step']);

export const contentOriginEnum = pgEnum('content_origin', ['human', 'ai_assisted', 'imported']);

export const contentReviewStatusEnum = pgEnum('content_review_status', ['draft', 'approved', 'rejected']);

// ==================== Question Contexts ====================
// Shared story or diagram that several questions refer to.
export const questionContexts = pgTable('question_contexts', {
  id: uuid('id').defaultRandom().primaryKey(),
  sourcePaperId: uuid('source_paper_id').references(() => sourcePapers.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const questionContextTranslations = pgTable('question_context_translations', {
  contextId: uuid('context_id').notNull().references(() => questionContexts.id, { onDelete: 'cascade' }),
  locale: text('locale').notNull().references(() => locales.code, { onDelete: 'restrict' }),
  bodyMd: text('body_md').notNull(),
  origin: contentOriginEnum('origin').notNull().default('human'),
  reviewStatus: contentReviewStatusEnum('review_status').notNull().default('draft'),
}, (table) => ({
  pk: primaryKey({ columns: [table.contextId, table.locale] }),
}));

// ==================== Questions ====================
export const questions = pgTable('questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),

  // Provenance. Null source paper = custom or sample content.
  sourcePaperId: uuid('source_paper_id').references(() => sourcePapers.id, { onDelete: 'restrict' }),
  sourceSectionNumber: smallint('source_section_number'),
  sourceQuestionNumber: smallint('source_question_number'), // numbering restarts per section
  importerQuestionId: text('importer_question_id'), // e.g. 'section-01-q001', for idempotent import
  contextId: uuid('context_id').references(() => questionContexts.id, { onDelete: 'set null' }),

  questionType: questionTypeEnum('question_type').notNull().default('single_choice'),
  difficulty: difficultyLevelEnum('difficulty'), // null until classified
  points: smallint('points').notNull().default(1),

  // Publication workflow
  publicationStatus: publicationStatusEnum('publication_status').notNull().default('draft'),
  approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
  approvedAt: timestamp('approved_at', { withTimezone: true }),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  withdrawnReason: text('withdrawn_reason'),

  // Made-up content for development and demos (ADR 0001). Never mixed with real content in reports.
  isSample: boolean('is_sample').notNull().default(false),

  currentVersion: integer('current_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sourcePositionIdx: uniqueIndex('questions_source_position_unique_idx').on(
    table.sourcePaperId, table.sourceSectionNumber, table.sourceQuestionNumber,
  ),
  importerIdx: uniqueIndex('questions_importer_unique_idx').on(table.sourcePaperId, table.importerQuestionId),
  subjectGradeIdx: index('questions_subject_grade_idx').on(table.subjectId, table.gradeLevelId),
  publicationIdx: index('questions_publication_status_idx').on(table.publicationStatus),
}));

// ==================== Question Translations ====================
export const questionTranslations = pgTable('question_translations', {
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  locale: text('locale').notNull().references(() => locales.code, { onDelete: 'restrict' }),
  stemMd: text('stem_md').notNull(), // Markdown; maths may use $...$
  origin: contentOriginEnum('origin').notNull().default('human'),
  reviewStatus: contentReviewStatusEnum('review_status').notNull().default('draft'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.questionId, table.locale] }),
}));

// ==================== Question Versions ====================
// Immutable snapshots of a question (stems, choices, answer) per edit.
export const questionVersions = pgTable('question_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull(),
  snapshot: jsonb('snapshot').notNull(),
  changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
  changeReason: text('change_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  versionIdx: uniqueIndex('question_versions_unique_idx').on(table.questionId, table.versionNumber),
}));

// ==================== Question Assets ====================
// Images live in private object storage; served through short-lived URLs.
export const questionAssets = pgTable('question_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  assetType: assetTypeEnum('asset_type').notNull(),
  storageKey: text('storage_key').notNull(),
  mimeType: text('mime_type'),
  fileSizeBytes: integer('file_size_bytes'),
  width: integer('width'),
  height: integer('height'),
  altText: jsonb('alt_text').$type<LocalizedText>(),
  position: text('position'), // 'before_stem', 'after_stem'
  sortOrder: smallint('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  questionIdx: index('question_assets_question_idx').on(table.questionId),
}));

// ==================== Question Choices ====================
export const questionChoices = pgTable('question_choices', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  label: text('label').notNull(), // 'A', 'B', 'C', 'D'
  text: jsonb('text').$type<LocalizedText>(), // null when the choice is a picture
  imageAssetId: uuid('image_asset_id').references(() => questionAssets.id, { onDelete: 'set null' }),
  sortOrder: smallint('sort_order').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  labelIdx: uniqueIndex('question_choices_unique_idx').on(table.questionId, table.label),
}));

// ==================== Answer Keys ====================
// Never sent to a student before their response is submitted.
export const answerKeys = pgTable('answer_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  correctChoiceLabels: text('correct_choice_labels').array(), // choice types
  acceptedAnswers: text('accepted_answers').array(), // numeric / short_text
  currentVersion: integer('current_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  questionIdx: uniqueIndex('answer_keys_question_unique_idx').on(table.questionId),
}));

export const answerKeyVersions = pgTable('answer_key_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  answerKeyId: uuid('answer_key_id').notNull().references(() => answerKeys.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull(),
  correctChoiceLabels: text('correct_choice_labels').array(),
  acceptedAnswers: text('accepted_answers').array(),
  changedBy: uuid('changed_by').references(() => users.id, { onDelete: 'set null' }),
  changeReason: text('change_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  versionIdx: uniqueIndex('answer_key_versions_unique_idx').on(table.answerKeyId, table.versionNumber),
}));

// ==================== Answer Verification ====================
// An answer is 'verified' only from a trusted key or explicit human review.
export const answerVerification = pgTable('answer_verification', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  state: answerVerificationStateEnum('state').notNull().default('unknown'),
  provenanceSource: text('provenance_source'), // 'official_answer_key', 'human_review', 'imported_external_key'
  provenanceReference: text('provenance_reference'),
  reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewNotes: text('review_notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  questionIdx: uniqueIndex('answer_verification_question_unique_idx').on(table.questionId),
  stateIdx: index('answer_verification_state_idx').on(table.state),
}));

// ==================== Learning Content ====================
// Hints, the explanation, and step-by-step tutorial steps, per locale.
// Shown to students only when review_status = 'approved'. AI-assisted
// content never changes the answer key (same rule as the importer).
export const questionLearningContent = pgTable('question_learning_content', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  locale: text('locale').notNull().references(() => locales.code, { onDelete: 'restrict' }),
  kind: learningContentKindEnum('kind').notNull(),
  position: smallint('position').notNull().default(1), // hint 1, hint 2, tutorial step 1...
  bodyMd: text('body_md').notNull(),
  origin: contentOriginEnum('origin').notNull().default('human'),
  aiModel: text('ai_model'),
  aiPromptVersion: text('ai_prompt_version'),
  reviewStatus: contentReviewStatusEnum('review_status').notNull().default('draft'),
  reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  slotIdx: uniqueIndex('question_learning_content_slot_unique_idx').on(
    table.questionId, table.locale, table.kind, table.position,
  ),
}));

// ==================== Question Topics ====================
export const questionTopics = pgTable('question_topics', {
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  isPrimary: boolean('is_primary').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.questionId, table.topicId] }),
  topicIdx: index('question_topics_topic_idx').on(table.topicId),
}));

// ==================== Relations ====================
export const questionContextsRelations = relations(questionContexts, ({ one, many }) => ({
  sourcePaper: one(sourcePapers, { fields: [questionContexts.sourcePaperId], references: [sourcePapers.id] }),
  translations: many(questionContextTranslations),
  questions: many(questions),
}));

export const questionContextTranslationsRelations = relations(questionContextTranslations, ({ one }) => ({
  context: one(questionContexts, { fields: [questionContextTranslations.contextId], references: [questionContexts.id] }),
}));

export const questionsRelations = relations(questions, ({ one, many }) => ({
  subject: one(subjects, { fields: [questions.subjectId], references: [subjects.id] }),
  gradeLevel: one(gradeLevels, { fields: [questions.gradeLevelId], references: [gradeLevels.id] }),
  sourcePaper: one(sourcePapers, { fields: [questions.sourcePaperId], references: [sourcePapers.id] }),
  context: one(questionContexts, { fields: [questions.contextId], references: [questionContexts.id] }),
  translations: many(questionTranslations),
  versions: many(questionVersions),
  choices: many(questionChoices),
  assets: many(questionAssets),
  answerKey: one(answerKeys, { fields: [questions.id], references: [answerKeys.questionId] }),
  verification: one(answerVerification, { fields: [questions.id], references: [answerVerification.questionId] }),
  learningContent: many(questionLearningContent),
  questionTopics: many(questionTopics),
}));

export const questionTranslationsRelations = relations(questionTranslations, ({ one }) => ({
  question: one(questions, { fields: [questionTranslations.questionId], references: [questions.id] }),
}));

export const questionVersionsRelations = relations(questionVersions, ({ one }) => ({
  question: one(questions, { fields: [questionVersions.questionId], references: [questions.id] }),
}));

export const questionAssetsRelations = relations(questionAssets, ({ one }) => ({
  question: one(questions, { fields: [questionAssets.questionId], references: [questions.id] }),
}));

export const questionChoicesRelations = relations(questionChoices, ({ one }) => ({
  question: one(questions, { fields: [questionChoices.questionId], references: [questions.id] }),
  imageAsset: one(questionAssets, { fields: [questionChoices.imageAssetId], references: [questionAssets.id] }),
}));

export const answerKeysRelations = relations(answerKeys, ({ one, many }) => ({
  question: one(questions, { fields: [answerKeys.questionId], references: [questions.id] }),
  versions: many(answerKeyVersions),
}));

export const answerKeyVersionsRelations = relations(answerKeyVersions, ({ one }) => ({
  answerKey: one(answerKeys, { fields: [answerKeyVersions.answerKeyId], references: [answerKeys.id] }),
}));

export const answerVerificationRelations = relations(answerVerification, ({ one }) => ({
  question: one(questions, { fields: [answerVerification.questionId], references: [questions.id] }),
}));

export const questionLearningContentRelations = relations(questionLearningContent, ({ one }) => ({
  question: one(questions, { fields: [questionLearningContent.questionId], references: [questions.id] }),
}));

export const questionTopicsRelations = relations(questionTopics, ({ one }) => ({
  question: one(questions, { fields: [questionTopics.questionId], references: [questions.id] }),
  topic: one(topics, { fields: [questionTopics.topicId], references: [topics.id] }),
}));

// ==================== Types ====================
export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
export type QuestionTranslation = typeof questionTranslations.$inferSelect;
export type QuestionVersion = typeof questionVersions.$inferSelect;
export type QuestionChoice = typeof questionChoices.$inferSelect;
export type QuestionAsset = typeof questionAssets.$inferSelect;
export type AnswerKey = typeof answerKeys.$inferSelect;
export type AnswerKeyVersion = typeof answerKeyVersions.$inferSelect;
export type AnswerVerification = typeof answerVerification.$inferSelect;
export type QuestionLearningContent = typeof questionLearningContent.$inferSelect;
export type QuestionTopic = typeof questionTopics.$inferSelect;
export type AnswerVerificationState = typeof answerVerificationStateEnum.enumValues[number];
export type PublicationStatus = typeof publicationStatusEnum.enumValues[number];
