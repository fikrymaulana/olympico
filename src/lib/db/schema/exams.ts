/**
 * Mock Exam Engine Schema
 * 
 * Handles exam papers, sections, timed sessions, and full exam simulation.
 * Mirrors the JISMO exam experience with proper timing and scoring.
 */

import { pgTable, index, uniqueIndex, pgEnum, uuid, text, timestamp, boolean, integer, json, smallint, check } from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import { users } from './users';
import { subjects, gradeLevels } from './academic';
import { questions } from './questions';
import { sourcePapers } from './content';

// Original-paper and custom mock exams (confirmed requirement).
export const examKindEnum = pgEnum('exam_kind', ['original_paper', 'custom']);
// Configurable timer and pause rules.
export const examTimerModeEnum = pgEnum('exam_timer_mode', ['countdown', 'untimed']);
export const examPausePolicyEnum = pgEnum('exam_pause_policy', ['not_allowed', 'limited', 'unlimited']);
// Configurable review after the exam.
export const examReviewModeEnum = pgEnum('exam_review_mode', [
  'score_only', // total score only
  'answers', // which were right or wrong, with correct answers
  'answers_and_explanations', // plus approved explanations and tutorials
]);

// Exam paper status enum
export const examPaperStatusEnum = pgEnum('exam_paper_status', ['draft', 'published', 'archived']);

// Exam session status enum
export const examSessionStatusEnum = pgEnum('exam_session_status', [
  'registered',
  'in_progress',
  'completed',
  'abandoned',
  'expired'
]);

// Section type enum
export const sectionTypeEnum = pgEnum('section_type', ['multiple_choice', 'short_answer', 'mixed']);

// ==================== Exam Papers Table ====================
export const examPapers = pgTable('exam_papers', {
  id: uuid('id').defaultRandom().primaryKey(),
  
  // Paper identification
  title: text('title').notNull(),
  description: text('description'),
  
  // Academic context
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),
  
  // Kind and provenance. original_paper mirrors one source paper; custom is assembled.
  kind: examKindEnum('kind').notNull(),
  sourcePaperId: uuid('source_paper_id').references(() => sourcePapers.id, { onDelete: 'restrict' }),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),

  // Timer, pause and review rules
  timerMode: examTimerModeEnum('timer_mode').notNull().default('countdown'),
  pausePolicy: examPausePolicyEnum('pause_policy').notNull().default('not_allowed'),
  maxPauses: smallint('max_pauses'), // pause_policy = limited
  maxPauseSecondsTotal: integer('max_pause_seconds_total'), // pause_policy = limited
  reviewMode: examReviewModeEnum('review_mode').notNull().default('answers_and_explanations'),
  
  // Timing
  totalDurationMinutes: integer('total_duration_minutes'), // required when timer_mode = countdown
  totalQuestions: integer('total_questions').notNull(),
  totalPoints: integer('total_points').notNull(),
  
  // Configuration
  passingScore: integer('passing_score'), // Percentage needed to pass
  instructions: text('instructions'),
  instructionsHtml: text('instructions_html'),
  
  // Status
  status: examPaperStatusEnum('status').notNull().default('draft'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  
  // Access control
  isPublic: boolean('is_public').default(false),
  accessCode: text('access_code'), // Optional access code for private exams
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  subjectGradeIdx: index('exam_papers_subject_grade_idx').on(table.subjectId, table.gradeLevelId),
  originalSourceCheck: check('exam_papers_original_source_check', sql`${table.kind} <> 'original_paper' or ${table.sourcePaperId} is not null`),
  durationCheck: check('exam_papers_duration_check', sql`${table.timerMode} <> 'countdown' or ${table.totalDurationMinutes} > 0`),
  pauseLimitCheck: check('exam_papers_pause_limit_check', sql`${table.pausePolicy} <> 'limited' or (${table.maxPauses} is not null or ${table.maxPauseSecondsTotal} is not null)`),
  statusIdx: index('exam_papers_status_idx').on(table.status),
}));

// ==================== Exam Sections Table ====================
export const examSections = pgTable('exam_sections', {
  id: uuid('id').defaultRandom().primaryKey(),
  paperId: uuid('paper_id').notNull().references(() => examPapers.id, { onDelete: 'cascade' }),
  
  // Section details
  title: text('title').notNull(),
  description: text('description'),
  sectionType: sectionTypeEnum('section_type').notNull(),
  
  // Timing (if section has separate timing)
  durationMinutes: integer('duration_minutes'), // null = use remaining time from paper
  
  // Questions
  questionCount: integer('question_count').notNull(),
  totalPoints: integer('total_points').notNull(),
  
  // Ordering
  sortOrder: integer('sort_order').notNull().default(0),
  
  // Instructions
  instructions: text('instructions'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  paperIdx: index('exam_sections_paper_idx').on(table.paperId),
}));

// ==================== Exam Questions Table ====================
export const examQuestions = pgTable('exam_questions', {
  id: uuid('id').defaultRandom().primaryKey(),
  sectionId: uuid('section_id').notNull().references(() => examSections.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'restrict' }),
  
  // Question ordering
  sortOrder: integer('sort_order').notNull().default(0),
  
  // Points (can override question default)
  points: integer('points').notNull(),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueQuestionIdx: uniqueIndex('exam_questions_unique_idx').on(table.sectionId, table.questionId),
}));

// ==================== Exam Sessions Table ====================
export const examSessions = pgTable('exam_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  paperId: uuid('paper_id').notNull().references(() => examPapers.id, { onDelete: 'restrict' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Status
  status: examSessionStatusEnum('status').notNull().default('registered'),
  
  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  
  // Current progress
  currentSectionId: uuid('current_section_id'),
  currentQuestionOrder: integer('current_question_order'),
  
  // Results
  totalCorrect: integer('total_correct').default(0),
  totalIncorrect: integer('total_incorrect').default(0),
  totalSkipped: integer('total_skipped').default(0),
  pointsEarned: integer('points_earned').default(0),
  totalPoints: integer('total_points'),
  scorePercentage: integer('score_percentage'),
  passed: boolean('passed'),
  
  // Device info
  deviceType: text('device_type'),
  userAgent: text('user_agent'),
  ipAddress: text('ip_address'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: index('exam_sessions_user_idx').on(table.userId),
  paperIdx: index('exam_sessions_paper_idx').on(table.paperId),
  statusIdx: index('exam_sessions_status_idx').on(table.status),
}));

// ==================== Exam Attempts Table ====================
export const examAttempts = pgTable('exam_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull().references(() => examSessions.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'restrict' }),
  
  // Question context
  sectionId: uuid('section_id').notNull().references(() => examSections.id, { onDelete: 'cascade' }),
  questionOrder: integer('question_order').notNull(),
  
  // Response
  selectedChoiceId: uuid('selected_choice_id'),
  textAnswer: text('text_answer'),
  
  // Result
  isCorrect: boolean('is_correct'),
  pointsEarned: integer('points_earned').default(0),
  
  // Timing
  firstViewedAt: timestamp('first_viewed_at', { withTimezone: true }),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  timeSpentSeconds: integer('time_spent_seconds'),
  
  // Flags
  isFlagged: boolean('is_flagged').default(false), // Student flagged for review
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sessionIdx: index('exam_attempts_session_idx').on(table.sessionId),
  uniqueQuestionIdx: uniqueIndex('exam_attempts_unique_idx').on(table.sessionId, table.questionId),
}));

// ==================== Exam Responses Table ====================
export const examResponses = pgTable('exam_responses', {
  id: uuid('id').defaultRandom().primaryKey(),
  attemptId: uuid('attempt_id').notNull().references(() => examAttempts.id, { onDelete: 'cascade' }),
  
  // Response data
  responseData: json('response_data').notNull(),
  
  // Timing
  clientTimestamp: timestamp('client_timestamp', { withTimezone: true }),
  timeSpentMs: integer('time_spent_ms'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Exam Timers Table ====================
// Tracks time spent per section and overall
export const examTimers = pgTable('exam_timers', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull().references(() => examSessions.id, { onDelete: 'cascade' }),
  
  // Timer scope
  scope: text('scope').notNull(), // 'overall', 'section'
  sectionId: uuid('section_id'),
  
  // Time tracking
  totalSeconds: integer('total_seconds').notNull().default(0),
  remainingSeconds: integer('remaining_seconds'),
  
  // Pause tracking
  isPaused: boolean('is_paused').default(false),
  pausedAt: timestamp('paused_at', { withTimezone: true }),
  totalPausedSeconds: integer('total_paused_seconds').default(0),
  pauseCount: smallint('pause_count').notNull().default(0),
  
  // Last update
  lastUpdatedAt: timestamp('last_updated_at', { withTimezone: true }).notNull().defaultNow(),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sessionIdx: index('exam_timers_session_idx').on(table.sessionId),
}));

// ==================== Relations ====================
export const examPapersRelations = relations(examPapers, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [examPapers.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [examPapers.gradeLevelId],
    references: [gradeLevels.id],
  }),
  sections: many(examSections),
  sessions: many(examSessions),
}));

export const examSectionsRelations = relations(examSections, ({ one, many }) => ({
  paper: one(examPapers, {
    fields: [examSections.paperId],
    references: [examPapers.id],
  }),
  questions: many(examQuestions),
}));

export const examQuestionsRelations = relations(examQuestions, ({ one }) => ({
  section: one(examSections, {
    fields: [examQuestions.sectionId],
    references: [examSections.id],
  }),
  question: one(questions, {
    fields: [examQuestions.questionId],
    references: [questions.id],
  }),
}));

export const examSessionsRelations = relations(examSessions, ({ one, many }) => ({
  paper: one(examPapers, {
    fields: [examSessions.paperId],
    references: [examPapers.id],
  }),
  user: one(users, {
    fields: [examSessions.userId],
    references: [users.id],
  }),
  currentSection: one(examSections, {
    fields: [examSessions.currentSectionId],
    references: [examSections.id],
  }),
  attempts: many(examAttempts),
  timers: many(examTimers),
}));

export const examAttemptsRelations = relations(examAttempts, ({ one, many }) => ({
  session: one(examSessions, {
    fields: [examAttempts.sessionId],
    references: [examSessions.id],
  }),
  section: one(examSections, {
    fields: [examAttempts.sectionId],
    references: [examSections.id],
  }),
  question: one(questions, {
    fields: [examAttempts.questionId],
    references: [questions.id],
  }),
  responses: many(examResponses),
}));

export const examResponsesRelations = relations(examResponses, ({ one }) => ({
  attempt: one(examAttempts, {
    fields: [examResponses.attemptId],
    references: [examAttempts.id],
  }),
}));

export const examTimersRelations = relations(examTimers, ({ one }) => ({
  session: one(examSessions, {
    fields: [examTimers.sessionId],
    references: [examSessions.id],
  }),
}));

// Types
export type ExamPaper = typeof examPapers.$inferSelect;
export type NewExamPaper = typeof examPapers.$inferInsert;
export type ExamSection = typeof examSections.$inferSelect;
export type NewExamSection = typeof examSections.$inferInsert;
export type ExamQuestion = typeof examQuestions.$inferSelect;
export type ExamSession = typeof examSessions.$inferSelect;
export type NewExamSession = typeof examSessions.$inferInsert;
export type ExamAttempt = typeof examAttempts.$inferSelect;
export type NewExamAttempt = typeof examAttempts.$inferInsert;
export type ExamTimer = typeof examTimers.$inferSelect;
