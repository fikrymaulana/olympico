/**
 * Question Bank Schema
 * 
 * Central repository for all JISMO past-paper questions.
 * Includes versioning, choices, assets, answer keys, and verification workflow.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, integer, json, smallint } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { subjects, gradeLevels } from './academic';

// Question type enum
export const questionTypeEnum = pgEnum('question_type', ['multiple_choice', 'short_answer', 'essay']);

// Difficulty level enum
export const difficultyLevelEnum = pgEnum('difficulty_level', ['easy', 'medium', 'hard', 'challenge']);

// Answer verification state enum
export const answerVerificationStateEnum = pgEnum('answer_verification_state', [
  'unknown',
  'suggested',
  'imported',
  'under_review',
  'verified',
  'rejected'
]);

// Asset type enum
export const assetTypeEnum = pgEnum('asset_type', ['image', 'diagram', 'table', 'graph']);

// ==================== Questions Table ====================
export const questions = pgTable('questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),
  
  // JISMO paper reference
  paperYear: integer('paper_year').notNull(), // e.g., 2023, 2024
  paperSeason: text('paper_season').notNull(), // 'Spring', 'Autumn'
  paperCode: text('paper_code').notNull(), // e.g., 'MA1', 'SC2'
  questionNumber: smallint('question_number').notNull(), // 1, 2, 3, etc.
  
  // Question content
  questionType: questionTypeEnum('question_type').notNull(),
  questionText: text('question_text'),
  questionTextHtml: text('question_text_html'),
  difficulty: difficultyLevelEnum('difficulty'),
  
  // Points and scoring
  points: integer('points').notNull().default(1),
  
  // Metadata
  sourceFilePath: text('source_file_path'), // Original PDF path
  sourcePageNumber: integer('source_page_number'),
  
  // Current version reference
  currentVersionId: uuid('current_version_id'),
  
  // Status
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueCodeIdx: table.index('questions_unique_code_idx').on(
    table.subjectId, table.gradeLevelId, table.paperYear, table.paperSeason, table.paperCode, table.questionNumber
  ),
}));

// ==================== Question Versions Table ====================
export const questionVersions = pgTable('question_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull(),
  
  // Content
  questionText: text('question_text'),
  questionTextHtml: text('question_text_html'),
  
  // Change tracking
  changedBy: uuid('changed_by'), // User who made the change
  changeReason: text('change_reason'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueVersionIdx: table.index('question_versions_unique_idx').on(table.questionId, table.versionNumber),
}));

// ==================== Question Choices Table ====================
export const questionChoices = pgTable('question_choices', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  
  label: text('label').notNull(), // 'A', 'B', 'C', 'D', 'E'
  choiceText: text('choice_text'),
  choiceTextHtml: text('choice_text_html'),
  sortOrder: integer('sort_order').notNull().default(0),
  
  // For questions with images as choices
  imageUrl: text('image_url'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueChoiceIdx: table.index('question_choices_unique_idx').on(table.questionId, table.label),
}));

// ==================== Question Assets Table ====================
export const questionAssets = pgTable('question_assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  
  assetType: assetTypeEnum('asset_type').notNull(),
  storageKey: text('storage_key').notNull(), // MinIO object key
  originalFileName: text('original_file_name'),
  mimeType: text('mime_type'),
  fileSizeBytes: integer('file_size_bytes'),
  
  // Image dimensions if applicable
  width: integer('width'),
  height: integer('height'),
  
  // Alt text for accessibility
  altText: text('alt_text'),
  altTextId: text('alt_text_id'), // Indonesian translation
  
  // Position in question
  position: text('position'), // 'top', 'after_text', 'inline'
  sortOrder: integer('sort_order').notNull().default(0),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Answer Keys Table ====================
export const answerKeys = pgTable('answer_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  
  // For multiple choice: the correct choice label(s)
  correctChoiceLabel: text('correct_choice_label'), // 'A', or 'A,B' for multiple
  
  // For short answer / essay: the correct answer text
  correctAnswerText: text('correct_answer_text'),
  
  // Answer explanation (solution walkthrough)
  explanation: text('explanation'),
  explanationHtml: text('explanation_html'),
  explanationId: text('explanation_id'), // Indonesian translation
  
  // Current version reference
  currentVersionId: uuid('current_version_id'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  questionIdx: table.index('answer_keys_question_idx').on(table.questionId),
}));

// ==================== Answer Key Versions Table ====================
export const answerKeyVersions = pgTable('answer_key_versions', {
  id: uuid('id').defaultRandom().primaryKey(),
  answerKeyId: uuid('answer_key_id').notNull().references(() => answerKeys.id, { onDelete: 'cascade' }),
  versionNumber: integer('version_number').notNull(),
  
  // Content snapshot
  correctChoiceLabel: text('correct_choice_label'),
  correctAnswerText: text('correct_answer_text'),
  explanation: text('explanation'),
  explanationHtml: text('explanation_html'),
  
  // Change tracking
  changedBy: uuid('changed_by'),
  changeReason: text('change_reason'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueVersionIdx: table.index('answer_key_versions_unique_idx').on(table.answerKeyId, table.versionNumber),
}));

// ==================== Answer Verification Table ====================
export const answerVerification = pgTable('answer_verification', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  
  // Current verification state
  state: answerVerificationStateEnum('state').notNull().default('unknown'),
  
  // Source of the answer
  provenanceSource: text('provenance_source'), // 'pdf_marking', 'human_verified', 'ai_suggested', etc.
  provenanceDetails: json('provenance_details'), // Additional metadata about source
  
  // Confidence score for AI-suggested answers (0-1)
  confidenceScore: json('confidence_score'), // { score: 0.85, model: 'gpt-4' }
  
  // Verification workflow
  submittedBy: uuid('submitted_by'), // Who submitted this verification
  reviewedBy: uuid('reviewed_by'), // Admin who reviewed
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewNotes: text('review_notes'),
  rejectionReason: text('rejection_reason'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  questionIdx: table.index('answer_verification_question_idx').on(table.questionId),
  stateIdx: table.index('answer_verification_state_idx').on(table.state),
}));

// ==================== Question Topics Table ====================
// Many-to-many relationship between questions and topics
export const questionTopics = pgTable('question_topics', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  topicId: uuid('topic_id').notNull(), // Reference to topics table
  
  // Relevance/similarity score
  relevanceScore: integer('relevance_score'), // 0-100, how strongly related
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueQtIdx: table.index('question_topics_unique_idx').on(table.questionId, table.topicId),
}));

// ==================== Question Eligibility Table ====================
// Defines which grade levels and papers a question is eligible for
export const questionEligibility = pgTable('question_eligibility', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'cascade' }),
  
  // Eligibility rules
  isEligible: boolean('is_eligible').notNull().default(true),
  reason: text('reason'), // Why eligible or not
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueEligIdx: table.index('question_eligibility_unique_idx').on(table.questionId, table.subjectId, table.gradeLevelId),
}));

// ==================== Relations ====================
export const questionsRelations = relations(questions, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [questions.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [questions.gradeLevelId],
    references: [gradeLevels.id],
  }),
  versions: many(questionVersions),
  choices: many(questionChoices),
  assets: many(questionAssets),
  answerKey: one(answerKeys, {
    fields: [questions.id],
    references: [answerKeys.questionId],
  }),
  verification: one(answerVerification, {
    fields: [questions.id],
    references: [answerVerification.questionId],
  }),
  questionTopics: many(questionTopics),
  eligibility: many(questionEligibility),
}));

export const questionVersionsRelations = relations(questionVersions, ({ one }) => ({
  question: one(questions, {
    fields: [questionVersions.questionId],
    references: [questions.id],
  }),
}));

export const questionChoicesRelations = relations(questionChoices, ({ one }) => ({
  question: one(questions, {
    fields: [questionChoices.questionId],
    references: [questions.id],
  }),
}));

export const questionAssetsRelations = relations(questionAssets, ({ one }) => ({
  question: one(questions, {
    fields: [questionAssets.questionId],
    references: [questions.id],
  }),
}));

export const answerKeysRelations = relations(answerKeys, ({ one, many }) => ({
  question: one(questions, {
    fields: [answerKeys.questionId],
    references: [questions.id],
  }),
  versions: many(answerKeyVersions),
}));

export const answerKeyVersionsRelations = relations(answerKeyVersions, ({ one }) => ({
  answerKey: one(answerKeys, {
    fields: [answerKeyVersions.answerKeyId],
    references: [answerKeys.id],
  }),
}));

export const answerVerificationRelations = relations(answerVerification, ({ one }) => ({
  question: one(questions, {
    fields: [answerVerification.questionId],
    references: [questions.id],
  }),
}));

export const questionTopicsRelations = relations(questionTopics, ({ one }) => ({
  question: one(questions, {
    fields: [questionTopics.questionId],
    references: [questions.id],
  }),
}));

export const questionEligibilityRelations = relations(questionEligibility, ({ one }) => ({
  question: one(questions, {
    fields: [questionEligibility.questionId],
    references: [questions.id],
  }),
  subject: one(subjects, {
    fields: [questionEligibility.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [questionEligibility.gradeLevelId],
    references: [gradeLevels.id],
  }),
}));

// Types
export type Question = typeof questions.$inferSelect;
export type NewQuestion = typeof questions.$inferInsert;
export type QuestionVersion = typeof questionVersions.$inferSelect;
export type QuestionChoice = typeof questionChoices.$inferSelect;
export type QuestionAsset = typeof questionAssets.$inferSelect;
export type AnswerKey = typeof answerKeys.$inferSelect;
export type AnswerKeyVersion = typeof answerKeyVersions.$inferSelect;
export type AnswerVerification = typeof answerVerification.$inferSelect;
export type QuestionTopic = typeof questionTopics.$inferSelect;
export type QuestionEligibility = typeof questionEligibility.$inferSelect;
export type AnswerVerificationState = typeof answerVerificationStateEnum.enumValues[number];
