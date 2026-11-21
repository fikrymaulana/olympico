/**
 * Administration Schema
 * 
 * Platform administration, audit logging, feedback, and correction workflows.
 * Supports content moderation and system management.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, integer, json } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { questions, answerKeys } from './questions';

// Admin action type enum
export const adminActionTypeEnum = pgEnum('admin_action_type', [
  'user_create',
  'user_update',
  'user_suspend',
  'user_delete',
  'question_create',
  'question_update',
  'question_delete',
  'answer_verify',
  'answer_reject',
  'feedback_review',
  'correction_approve',
  'correction_reject',
  'system_config',
  'other'
]);

// Feedback status enum
export const feedbackStatusEnum = pgEnum('feedback_status', [
  'pending',
  'reviewed',
  'resolved',
  'dismissed'
]);

// Feedback type enum
export const feedbackTypeEnum = pgEnum('feedback_type', [
  'bug_report',
  'content_error',
  'suggestion',
  'complaint',
  'compliment',
  'other'
]);

// Correction status enum
export const correctionStatusEnum = pgEnum('correction_status', [
  'pending',
  'under_review',
  'approved',
  'rejected',
  'applied'
]);

// ==================== Admin Actions Table ====================
export const adminActions = pgTable('admin_actions', {
  id: uuid('id').defaultRandom().primaryKey(),
  adminId: uuid('admin_id').notNull().references(() => users.id, { onDelete: 'set null' }),
  
  // Action details
  actionType: adminActionTypeEnum('action_type').notNull(),
  targetType: text('target_type').notNull(), // 'user', 'question', 'answer', etc.
  targetId: uuid('target_id'),
  
  // Action data
  previousData: json('previous_data'), // State before action
  newData: json('new_data'), // State after action
  actionData: json('action_data'), // Additional action metadata
  
  // Reason and notes
  reason: text('reason'),
  notes: text('notes'),
  
  // Metadata
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  adminIdx: table.index('admin_actions_admin_idx').on(table.adminId),
  actionTypeIdx: table.index('admin_actions_action_type_idx').on(table.actionType),
  targetIdx: table.index('admin_actions_target_idx').on(table.targetType, table.targetId),
}));

// ==================== Audit Logs Table ====================
// Comprehensive audit trail for all system changes
export const auditLogs = pgTable('audit_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
  actorType: text('actor_type').notNull(), // 'user', 'admin', 'system', 'api'
  
  // Action details
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: uuid('resource_id'),
  
  // Changes
  previousValue: json('previous_value'),
  newValue: json('new_value'),
  
  // Context
  metadata: json('metadata'),
  
  // Request context
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  sessionId: text('session_id'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  actorIdx: table.index('audit_logs_actor_idx').on(table.actorId),
  resourceIdx: table.index('audit_logs_resource_idx').on(table.resourceType, table.resourceId),
  createdAtIdx: table.index('audit_logs_created_at_idx').on(table.createdAt),
}));

// ==================== Feedback Submissions Table ====================
export const feedbackSubmissions = pgTable('feedback_submissions', {
  id: uuid('id').defaultRandom().primaryKey(),
  submittedBy: uuid('submitted_by').references(() => users.id, { onDelete: 'set null' }),
  
  // Feedback details
  type: feedbackTypeEnum('type').notNull(),
  subject: text('subject').notNull(),
  description: text('description').notNull(),
  
  // Context
  relatedQuestionId: uuid('related_question_id').references(() => questions.id, { onDelete: 'set null' }),
  relatedAnswerKeyId: uuid('related_answer_key_id').references(() => answerKeys.id, { onDelete: 'set null' }),
  pageUrl: text('page_url'),
  userAgent: text('user_agent'),
  
  // Attachments
  attachments: json('attachments').$type<{ url: string; name: string; type: string }[]>(),
  
  // Status
  status: feedbackStatusEnum('status').notNull().default('pending'),
  
  // Review
  reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewNotes: text('review_notes'),
  
  // Resolution
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  resolution: text('resolution'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  statusIdx: table.index('feedback_submissions_status_idx').on(table.status),
  submittedByIdx: table.index('feedback_submissions_submitted_by_idx').on(table.submittedBy),
}));

// ==================== Correction Requests Table ====================
// Requests to correct questions or answers
export const correctionRequests = pgTable('correction_requests', {
  id: uuid('id').defaultRandom().primaryKey(),
  requestedBy: uuid('requested_by').notNull().references(() => users.id, { onDelete: 'set null' }),
  
  // Target
  questionId: uuid('question_id').references(() => questions.id, { onDelete: 'set null' }),
  answerKeyId: uuid('answer_key_id').references(() => answerKeys.id, { onDelete: 'set null' }),
  
  // Correction details
  correctionType: text('correction_type').notNull(), // 'question_text', 'choice', 'answer', 'explanation'
  proposedChange: json('proposed_change').notNull(), // The proposed change
  reason: text('reason').notNull(), // Why this change is needed
  
  // Evidence
  evidence: text('evidence'), // Supporting evidence for the change
  attachments: json('attachments').$type<{ url: string; name: string; type: string }[]>(),
  
  // Status
  status: correctionStatusEnum('status').notNull().default('pending'),
  
  // Review
  reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewNotes: text('review_notes'),
  rejectionReason: text('rejection_reason'),
  
  // Application (if approved)
  appliedAt: timestamp('applied_at', { withTimezone: true }),
  appliedBy: uuid('applied_by').references(() => users.id, { onDelete: 'set null' }),
  appliedChange: json('applied_change'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  statusIdx: table.index('correction_requests_status_idx').on(table.status),
  questionIdx: table.index('correction_requests_question_idx').on(table.questionId),
}));

// ==================== Relations ====================
export const adminActionsRelations = relations(adminActions, ({ one }) => ({
  admin: one(users, {
    fields: [adminActions.adminId],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, {
    fields: [auditLogs.actorId],
    references: [users.id],
  }),
}));

export const feedbackSubmissionsRelations = relations(feedbackSubmissions, ({ one }) => ({
  submittedByUser: one(users, {
    fields: [feedbackSubmissions.submittedBy],
    references: [users.id],
  }),
  reviewedByUser: one(users, {
    fields: [feedbackSubmissions.reviewedBy],
    references: [users.id],
  }),
  relatedQuestion: one(questions, {
    fields: [feedbackSubmissions.relatedQuestionId],
    references: [questions.id],
  }),
  relatedAnswerKey: one(answerKeys, {
    fields: [feedbackSubmissions.relatedAnswerKeyId],
    references: [answerKeys.id],
  }),
}));

export const correctionRequestsRelations = relations(correctionRequests, ({ one }) => ({
  requestedByUser: one(users, {
    fields: [correctionRequests.requestedBy],
    references: [users.id],
  }),
  reviewedByUser: one(users, {
    fields: [correctionRequests.reviewedBy],
    references: [users.id],
  }),
  appliedByUser: one(users, {
    fields: [correctionRequests.appliedBy],
    references: [users.id],
  }),
  question: one(questions, {
    fields: [correctionRequests.questionId],
    references: [questions.id],
  }),
  answerKey: one(answerKeys, {
    fields: [correctionRequests.answerKeyId],
    references: [answerKeys.id],
  }),
}));

// Types
export type AdminAction = typeof adminActions.$inferSelect;
export type AuditLogEntry = typeof auditLogs.$inferSelect;
export type FeedbackSubmission = typeof feedbackSubmissions.$inferSelect;
export type NewFeedbackSubmission = typeof feedbackSubmissions.$inferInsert;
export type CorrectionRequest = typeof correctionRequests.$inferSelect;
export type NewCorrectionRequest = typeof correctionRequests.$inferInsert;
