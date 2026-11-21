/**
 * Practice Engine Schema
 *
 * Replaces the scaffold's quiz_* and practice_* tables (T-203, 2026-11-21),
 * which duplicated each other and could not express the confirmed options:
 * - modes: random, topic, year, subject, weak-question (mock exams live in exams.ts)
 * - lengths: 5, 10, 20, 30 (enforced by a check constraint)
 * - feedback: immediate or end of session
 * - difficulty: easy, medium, hard, or adaptive
 * - hints, explanations and step-by-step tutorials, with usage recorded
 */

import {
  pgTable, pgEnum, uuid, text, timestamp, boolean, integer, smallint, jsonb,
  index, uniqueIndex, check,
} from 'drizzle-orm/pg-core';
import { relations, sql } from 'drizzle-orm';
import { users } from './users';
import { subjects, gradeLevels, topics } from './academic';
import { questions, difficultyLevelEnum } from './questions';
import { locales } from './i18n';

export const PRACTICE_LENGTHS = [5, 10, 20, 30] as const;

export const practiceModeEnum = pgEnum('practice_mode', ['random', 'topic', 'year', 'subject', 'weak']);
export const difficultyModeEnum = pgEnum('difficulty_mode', ['easy', 'medium', 'hard', 'adaptive']);
export const feedbackModeEnum = pgEnum('feedback_mode', ['immediate', 'end_of_session']);
export const practiceStatusEnum = pgEnum('practice_status', ['in_progress', 'completed', 'abandoned', 'expired']);

// ==================== Practice Sessions ====================
export const practiceSessions = pgTable('practice_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  locale: text('locale').notNull().default('en').references(() => locales.code, { onDelete: 'restrict' }),

  // What to practise
  mode: practiceModeEnum('mode').notNull(),
  // Null only for random mode, which mixes all subjects offered at the grade.
  subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'restrict' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),
  topicId: uuid('topic_id').references(() => topics.id, { onDelete: 'set null' }), // mode = topic
  paperYear: smallint('paper_year'), // mode = year

  // How to practise
  questionCount: smallint('question_count').notNull(),
  difficultyMode: difficultyModeEnum('difficulty_mode').notNull().default('adaptive'),
  feedbackMode: feedbackModeEnum('feedback_mode').notNull().default('immediate'),
  hintsEnabled: boolean('hints_enabled').notNull().default(true),

  // Progress and result
  status: practiceStatusEnum('status').notNull().default('in_progress'),
  correctCount: smallint('correct_count').notNull().default(0),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  expiresAt: timestamp('expires_at', { withTimezone: true }), // see spec: inactivity expiry
}, (table) => ({
  lengthCheck: check('practice_sessions_length_check', sql`${table.questionCount} in (5, 10, 20, 30)`),
  topicModeCheck: check('practice_sessions_topic_mode_check', sql`${table.mode} <> 'topic' or ${table.topicId} is not null`),
  yearModeCheck: check('practice_sessions_year_mode_check', sql`${table.mode} <> 'year' or ${table.paperYear} is not null`),
  subjectModeCheck: check('practice_sessions_subject_mode_check', sql`${table.mode} = 'random' or ${table.subjectId} is not null`),
  userStatusIdx: index('practice_sessions_user_status_idx').on(table.userId, table.status),
}));

// ==================== Practice Session Items ====================
// One row per question in the session, created when the session starts so the
// question order is fixed and resumable.
export const practiceSessionItems = pgTable('practice_session_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  sessionId: uuid('session_id').notNull().references(() => practiceSessions.id, { onDelete: 'cascade' }),
  position: smallint('position').notNull(), // 1-based
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'restrict' }),
  questionVersion: integer('question_version').notNull(), // version shown, for fair review later
  difficultyAtSelection: difficultyLevelEnum('difficulty_at_selection'),

  // Response
  response: jsonb('response'), // { choiceLabels: ['C'] } or { value: '39' }
  isCorrect: boolean('is_correct'),
  answeredAt: timestamp('answered_at', { withTimezone: true }),
  timeSpentMs: integer('time_spent_ms'),

  // Learning support used
  hintsUsed: smallint('hints_used').notNull().default(0),
  explanationViewed: boolean('explanation_viewed').notNull().default(false),
  tutorialStepsViewed: smallint('tutorial_steps_viewed').notNull().default(0),
}, (table) => ({
  positionIdx: uniqueIndex('practice_session_items_position_unique_idx').on(table.sessionId, table.position),
  questionIdx: uniqueIndex('practice_session_items_question_unique_idx').on(table.sessionId, table.questionId),
}));

// ==================== Relations ====================
export const practiceSessionsRelations = relations(practiceSessions, ({ one, many }) => ({
  user: one(users, { fields: [practiceSessions.userId], references: [users.id] }),
  subject: one(subjects, { fields: [practiceSessions.subjectId], references: [subjects.id] }),
  gradeLevel: one(gradeLevels, { fields: [practiceSessions.gradeLevelId], references: [gradeLevels.id] }),
  topic: one(topics, { fields: [practiceSessions.topicId], references: [topics.id] }),
  items: many(practiceSessionItems),
}));

export const practiceSessionItemsRelations = relations(practiceSessionItems, ({ one }) => ({
  session: one(practiceSessions, { fields: [practiceSessionItems.sessionId], references: [practiceSessions.id] }),
  question: one(questions, { fields: [practiceSessionItems.questionId], references: [questions.id] }),
}));

export type PracticeSession = typeof practiceSessions.$inferSelect;
export type NewPracticeSession = typeof practiceSessions.$inferInsert;
export type PracticeSessionItem = typeof practiceSessionItems.$inferSelect;
