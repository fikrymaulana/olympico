/**
 * AI Integration Schema
 * 
 * Manages AI enrichment requests, reviews, and integration with the question bank.
 * Supports human review workflow for AI-generated content.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, integer, json, real } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { questions, answerKeys } from './questions';

// AI enrichment status enum
export const aiEnrichmentStatusEnum = pgEnum('ai_enrichment_status', [
  'pending',
  'processing',
  'completed',
  'failed',
  'cancelled'
]);

// AI review status enum
export const aiReviewStatusEnum = pgEnum('ai_review_status', [
  'pending',
  'approved',
  'rejected',
  'needs_revision'
]);

// AI task type enum
export const aiTaskTypeEnum = pgEnum('ai_task_type', [
  'answer_suggestion',
  'explanation_generation',
  'translation',
  'topic_classification',
  'difficulty_assessment',
  'alt_text_generation'
]);

// ==================== AI Enrichment Requests Table ====================
export const aiEnrichmentRequests = pgTable('ai_enrichment_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  answerKeyId: uuid('answer_key_id').references(() => answerKeys.id, { onDelete: 'set null' }),
  
  // Task details
  taskType: aiTaskTypeEnum('task_type').notNull(),
  
  // Input
  inputPrompt: text('input_prompt'),
  inputContext: json('input_context'), // Question data, choices, etc.
  
  // Configuration
  modelName: text('model_name').notNull(), // e.g., 'gpt-4', 'claude-3'
  modelParameters: json('model_parameters'), // Temperature, max_tokens, etc.
  
  // Output
  outputData: json('output_data'),
  outputTokens: integer('output_tokens'),
  
  // Status
  status: aiEnrichmentStatusEnum('status').notNull().default('pending'),
  errorMessage: text('error_message'),
  
  // Confidence
  confidenceScore: real('confidence_score'), // 0-1
  
  // Timing
  processingStartedAt: timestamp('processing_started_at', { withTimezone: true }),
  processingCompletedAt: timestamp('processing_completed_at', { withTimezone: true }),
  processingTimeMs: integer('processing_time_ms'),
  
  // Cost tracking
  estimatedCost: real('estimated_cost'), // In USD
  
  // Requested by
  requestedBy: uuid('requested_by').references(() => users.id, { onDelete: 'set null' }),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  questionIdx: table.index('ai_enrichment_requests_question_idx').on(table.questionId),
  statusIdx: table.index('ai_enrichment_requests_status_idx').on(table.status),
  taskTypeIdx: table.index('ai_enrichment_requests_task_type_idx').on(table.taskType),
}));

// ==================== AI Enrichment Reviews Table ====================
export const aiEnrichmentReviews = pgTable('ai_enrichment_reviews', {
  id: uuid('id').defaultRandom().primaryKey(),
  requestId: uuid('request_id').notNull().references(() => aiEnrichmentRequests.id, { onDelete: 'cascade' }),
  
  // Reviewer
  reviewedBy: uuid('reviewed_by').notNull().references(() => users.id, { onDelete: 'set null' }),
  
  // Status
  status: aiReviewStatusEnum('status').notNull().default('pending'),
  
  // Review details
  reviewNotes: text('review_notes'),
  
  // Quality assessment
  accuracyScore: integer('accuracy_score'), // 1-5
  relevanceScore: integer('relevance_score'), // 1-5
  clarityScore: integer('clarity_score'), // 1-5
  
  // Feedback
  feedback: text('feedback'),
  
  // Revision request
  revisionRequest: json('revision_request'),
  
  // Timing
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }).notNull(),
  
  // Application (if approved)
  isApplied: boolean('is_applied').default(false),
  appliedAt: timestamp('applied_at', { withTimezone: true }),
  appliedBy: uuid('applied_by').references(() => users.id, { onDelete: 'set null' }),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  requestIdx: table.index('ai_enrichment_reviews_request_idx').on(table.requestId),
  statusIdx: table.index('ai_enrichment_reviews_status_idx').on(table.status),
  reviewedByIdx: table.index('ai_enrichment_reviews_reviewed_by_idx').on(table.reviewedBy),
}));

// ==================== AI Configuration Table ====================
// System-wide AI configuration and model settings
export const aiConfiguration = pgTable('ai_configuration', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Configuration name
  name: text('name').notNull().unique(),
  displayName: text('display_name').notNull(),
  description: text('description'),
  
  // Model settings
  provider: text('provider').notNull(), // 'openai', 'anthropic', 'local'
  modelName: text('model_name').notNull(),
  modelVersion: text('model_version'),
  
  // Default parameters
  defaultParameters: json('default_parameters'),
  
  // Usage limits
  dailyLimit: integer('daily_limit'),
  monthlyLimit: integer('monthly_limit'),
  
  // Cost
  costPer1kInputTokens: real('cost_per_1k_input_tokens'),
  costPer1kOutputTokens: real('cost_per_1k_output_tokens'),
  
  // Status
  isActive: boolean('is_active').notNull().default(true),
  
  // Health
  lastHealthCheck: timestamp('last_health_check', { withTimezone: true }),
  healthStatus: text('health_status'), // 'healthy', 'degraded', 'unavailable'
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== AI Usage Log Table ====================
// Tracks AI API usage for billing and monitoring
export const aiUsageLog = pgTable('ai_usage_log', {
  id: uuid('id').defaultRandom().primaryKey(),
  requestId: uuid('request_id').references(() => aiEnrichmentRequests.id, { onDelete: 'set null' }),
  configurationId: uuid('configuration_id').references(() => aiConfiguration.id, { onDelete: 'set null' }),
  
  // Usage metrics
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  totalTokens: integer('total_tokens').notNull().default(0),
  
  // Cost
  cost: real('cost'), // Calculated cost in USD
  
  // Status
  success: boolean('success').notNull().default(true),
  errorMessage: text('error_message'),
  
  // Timing
  processingTimeMs: integer('processing_time_ms'),
  
  // Context
  userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
  questionId: uuid('question_id').references(() => questions.id, { onDelete: 'set null' }),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  configIdx: table.index('ai_usage_log_config_idx').on(table.configurationId),
  createdAtIdx: table.index('ai_usage_log_created_at_idx').on(table.createdAt),
}));

// ==================== Relations ====================
export const aiEnrichmentRequestsRelations = relations(aiEnrichmentRequests, ({ one, many }) => ({
  question: one(questions, {
    fields: [aiEnrichmentRequests.questionId],
    references: [questions.id],
  }),
  answerKey: one(answerKeys, {
    fields: [aiEnrichmentRequests.answerKeyId],
    references: [answerKeys.id],
  }),
  requestedByUser: one(users, {
    fields: [aiEnrichmentRequests.requestedBy],
    references: [users.id],
  }),
  reviews: many(aiEnrichmentReviews),
}));

export const aiEnrichmentReviewsRelations = relations(aiEnrichmentReviews, ({ one }) => ({
  request: one(aiEnrichmentRequests, {
    fields: [aiEnrichmentReviews.requestId],
    references: [aiEnrichmentRequests.id],
  }),
  reviewedByUser: one(users, {
    fields: [aiEnrichmentReviews.reviewedBy],
    references: [users.id],
  }),
  appliedByUser: one(users, {
    fields: [aiEnrichmentReviews.appliedBy],
    references: [users.id],
  }),
}));

export const aiConfigurationRelations = relations(aiConfiguration, ({ many }) => ({
  usageLogs: many(aiUsageLog),
}));

export const aiUsageLogRelations = relations(aiUsageLog, ({ one }) => ({
  request: one(aiEnrichmentRequests, {
    fields: [aiUsageLog.requestId],
    references: [aiEnrichmentRequests.id],
  }),
  configuration: one(aiConfiguration, {
    fields: [aiUsageLog.configurationId],
    references: [aiConfiguration.id],
  }),
  user: one(users, {
    fields: [aiUsageLog.userId],
    references: [users.id],
  }),
  question: one(questions, {
    fields: [aiUsageLog.questionId],
    references: [questions.id],
  }),
}));

// Types
export type AIEnrichmentRequest = typeof aiEnrichmentRequests.$inferSelect;
export type NewAIEnrichmentRequest = typeof aiEnrichmentRequests.$inferInsert;
export type AIEnrichmentReview = typeof aiEnrichmentReviews.$inferSelect;
export type NewAIEnrichmentReview = typeof aiEnrichmentReviews.$inferInsert;
export type AIConfiguration = typeof aiConfiguration.$inferSelect;
export type AIUsageLogEntry = typeof aiUsageLog.$inferSelect;
