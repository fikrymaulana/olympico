/**
 * Quiz Engine Schema
 * 
 * Handles practice sessions, quiz attempts, and response tracking.
 * Supports both practice mode and timed quiz sessions.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, integer, json, smallint } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { subjects, gradeLevels } from './academic';
import { questions } from './questions';

// Quiz session status enum
export const quizSessionStatusEnum = pgEnum('quiz_session_status', [
  'pending',
  'in_progress',
  'completed',
  'abandoned',
  'expired'
]);

// Practice mode enum
export const practiceModeEnum = pgEnum('practice_mode', [
  'topic_practice',      // Practice specific topics
  'random_practice',     // Random questions
  'adaptive_practice',   // Adaptive difficulty
  'review_mode'          // Review incorrect answers
]);

// ==================== Quiz Sessions Table ====================
export const quizSessions = pgTable('quiz_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Quiz configuration
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),
  
  // Session metadata
  sessionName: text('session_name'),
  totalQuestions: integer('total_questions').notNull(),
  timeLimitMinutes: integer('time_limit_minutes'), // null = no time limit
  
  // Status
  status: quizSessionStatusEnum('status').notNull().default('pending'),
  
  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  
  // Results (populated on completion)
  totalCorrect: integer('total_correct').default(0),
  totalIncorrect: integer('total_incorrect').default(0),
  totalSkipped: integer('total_skipped').default(0),
  scorePercentage: integer('score_percentage'), // 0-100
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: table.index('quiz_sessions_user_idx').on(table.userId),
  statusIdx: table.index('quiz_sessions_status_idx').on(table.status),
}));

// ==================== Quiz Attempts Table ====================
// Links quiz sessions to specific questions
export const quizAttempts = pgTable('quiz_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull().references(() => quizSessions.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'restrict' }),
  
  // Question ordering
  questionOrder: integer('question_order').notNull(),
  
  // User response
  selectedChoiceId: uuid('selected_choice_id'),
  textAnswer: text('text_answer'),
  
  // Result
  isCorrect: boolean('is_correct'),
  pointsEarned: integer('points_earned').default(0),
  
  // Timing
  firstViewedAt: timestamp('first_viewed_at', { withTimezone: true }),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  timeSpentSeconds: integer('time_spent_seconds'),
  
  // For review mode
  isBookmarked: boolean('is_bookmarked').default(false),
  userNotes: text('user_notes'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sessionIdx: table.index('quiz_attempts_session_idx').on(table.sessionId),
  uniqueQuestionIdx: table.index('quiz_attempts_unique_question_idx').on(table.sessionId, table.questionId),
}));

// ==================== Quiz Responses Table ====================
// Detailed response history for analytics
export const quizResponses = pgTable('quiz_responses', {
  id: uuid('id').defaultRandom().primaryKey(),
  attemptId: uuid('attempt_id').notNull().references(() => quizAttempts.id, { onDelete: 'cascade' }),
  
  // Response data
  responseData: json('response_data').notNull(), // { choices: ['A', 'B'], text: 'answer' }
  
  // Client metadata
  clientTimestamp: timestamp('client_timestamp', { withTimezone: true }),
  timeSpentMs: integer('time_spent_ms'),
  
  // Device context
  deviceType: text('device_type'), // 'desktop', 'tablet', 'mobile'
  userAgent: text('user_agent'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Practice Sessions Table ====================
export const practiceSessions = pgTable('practice_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Practice configuration
  mode: practiceModeEnum('mode').notNull(),
  subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').references(() => gradeLevels.id, { onDelete: 'restrict' }),
  
  // Topic filter for topic_practice mode
  topicIds: json('topic_ids').$type<string[]>(),
  
  // Session configuration
  questionsPerSession: integer('questions_per_session').default(10),
  difficultyFilter: text('difficulty_filter'), // 'easy', 'medium', 'hard', or comma-separated
  
  // Status
  status: quizSessionStatusEnum('status').notNull().default('pending'),
  
  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  
  // Statistics
  questionsAnswered: integer('questions_answered').default(0),
  correctAnswers: integer('correct_answers').default(0),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: table.index('practice_sessions_user_idx').on(table.userId),
  statusIdx: table.index('practice_sessions_status_idx').on(table.status),
}));

// ==================== Practice Attempts Table ====================
export const practiceAttempts = pgTable('practice_attempts', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull().references(() => practiceSessions.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'restrict' }),
  
  // Response
  selectedChoiceId: uuid('selected_choice_id'),
  textAnswer: text('text_answer'),
  isCorrect: boolean('is_correct'),
  
  // Timing
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  timeSpentSeconds: integer('time_spent_seconds'),
  
  // Feedback
  showExplanation: boolean('show_explanation').default(false),
  userRating: smallint('user_rating'), // 1-5, how helpful was the question
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  sessionIdx: table.index('practice_attempts_session_idx').on(table.sessionId),
}));

// ==================== Relations ====================
export const quizSessionsRelations = relations(quizSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [quizSessions.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [quizSessions.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [quizSessions.gradeLevelId],
    references: [gradeLevels.id],
  }),
  attempts: many(quizAttempts),
}));

export const quizAttemptsRelations = relations(quizAttempts, ({ one, many }) => ({
  session: one(quizSessions, {
    fields: [quizAttempts.sessionId],
    references: [quizSessions.id],
  }),
  question: one(questions, {
    fields: [quizAttempts.questionId],
    references: [questions.id],
  }),
  responses: many(quizResponses),
}));

export const quizResponsesRelations = relations(quizResponses, ({ one }) => ({
  attempt: one(quizAttempts, {
    fields: [quizResponses.attemptId],
    references: [quizAttempts.id],
  }),
}));

export const practiceSessionsRelations = relations(practiceSessions, ({ one, many }) => ({
  user: one(users, {
    fields: [practiceSessions.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [practiceSessions.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [practiceSessions.gradeLevelId],
    references: [gradeLevels.id],
  }),
  attempts: many(practiceAttempts),
}));

export const practiceAttemptsRelations = relations(practiceAttempts, ({ one }) => ({
  session: one(practiceSessions, {
    fields: [practiceAttempts.sessionId],
    references: [practiceSessions.id],
  }),
  question: one(questions, {
    fields: [practiceAttempts.questionId],
    references: [questions.id],
  }),
}));

// Types
export type QuizSession = typeof quizSessions.$inferSelect;
export type NewQuizSession = typeof quizSessions.$inferInsert;
export type QuizAttempt = typeof quizAttempts.$inferSelect;
export type NewQuizAttempt = typeof quizAttempts.$inferInsert;
export type QuizResponse = typeof quizResponses.$inferSelect;
export type PracticeSession = typeof practiceSessions.$inferSelect;
export type NewPracticeSession = typeof practiceSessions.$inferInsert;
export type PracticeAttempt = typeof practiceAttempts.$inferSelect;
