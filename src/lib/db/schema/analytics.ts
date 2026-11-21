/**
 * Analytics Schema
 * 
 * Tracks study sessions, topic performance, and summary statistics
 * for student learning analytics and parent dashboards.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, integer, json, real, date } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { subjects, gradeLevels, topics } from './academic';

// Session type enum
export const sessionTypeEnum = pgEnum('session_type', [
  'practice',
  'quiz',
  'mock_exam',
  'review'
]);

// ==================== Study Sessions Table ====================
export const studySessions = pgTable('study_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Session metadata
  sessionType: sessionTypeEnum('session_type').notNull(),
  subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  
  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  durationSeconds: integer('duration_seconds'),
  
  // Activity counts
  questionsAnswered: integer('questions_answered').notNull().default(0),
  questionsCorrect: integer('questions_correct').notNull().default(0),
  questionsIncorrect: integer('questions_incorrect').notNull().default(0),
  
  // Session results
  scorePercentage: real('score_percentage'),
  
  // Device context
  deviceType: text('device_type'), // 'desktop', 'tablet', 'mobile'
  platform: text('platform'), // 'web', 'ios', 'android'
  
  // Session state (for resuming)
  sessionData: json('session_data'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: table.index('study_sessions_user_idx').on(table.userId),
  startedAtIdx: table.index('study_sessions_started_at_idx').on(table.startedAt),
}));

// ==================== Topic Analytics Table ====================
// Aggregated analytics per topic per user
export const topicAnalytics = pgTable('topic_analytics', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  
  // Performance metrics
  totalQuestions: integer('total_questions').notNull().default(0),
  correctAnswers: integer('correct_answers').notNull().default(0),
  incorrectAnswers: integer('incorrect_answers').notNull().default(0),
  skippedAnswers: integer('skipped_answers').notNull().default(0),
  
  // Accuracy
  accuracy: real('accuracy').notNull().default(0), // 0-100%
  
  // Time metrics
  totalTimeSeconds: integer('total_time_seconds').default(0),
  averageTimeSeconds: real('average_time_seconds'),
  
  // Improvement tracking
  firstAttemptAccuracy: real('first_attempt_accuracy'),
  recentAccuracy: real('recent_accuracy'), // Last 10 attempts
  improvementTrend: real('improvement_trend'), // Positive = improving, negative = declining
  
  // Session count
  sessionCount: integer('session_count').notNull().default(0),
  
  // Last activity
  lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserTopicIdx: table.index('topic_analytics_unique_idx').on(table.userId, table.topicId),
  userIdx: table.index('topic_analytics_user_idx').on(table.userId),
}));

// ==================== Daily Summaries Table ====================
export const dailySummaries = pgTable('daily_summaries', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  date: date('date').notNull(),
  subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  
  // Time tracking
  totalStudySeconds: integer('total_study_seconds').notNull().default(0),
  sessionCount: integer('session_count').notNull().default(0),
  
  // Questions
  questionsAnswered: integer('questions_answered').notNull().default(0),
  questionsCorrect: integer('questions_correct').notNull().default(0),
  questionsIncorrect: integer('questions_incorrect').notNull().default(0),
  
  // Performance
  averageScore: real('average_score'),
  bestScore: real('best_score'),
  
  // Goals (if any)
  dailyGoalMet: boolean('daily_goal_met').default(false),
  dailyGoalSeconds: integer('daily_goal_seconds'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserDateIdx: table.index('daily_summaries_unique_idx').on(table.userId, table.date),
}));

// ==================== Weekly Summaries Table ====================
export const weeklySummaries = pgTable('weekly_summaries', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  weekStartDate: date('week_start_date').notNull(), // Monday of the week
  weekEndDate: date('week_end_date').notNull(), // Sunday of the week
  subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  
  // Time tracking
  totalStudySeconds: integer('total_study_seconds').notNull().default(0),
  totalSessions: integer('total_sessions').notNull().default(0),
  activeDays: integer('active_days').notNull().default(0), // Days with at least one session
  
  // Questions
  totalQuestions: integer('total_questions').notNull().default(0),
  totalCorrect: integer('total_correct').notNull().default(0),
  totalIncorrect: integer('total_correct').notNull().default(0),
  
  // Performance
  averageScore: real('average_score'),
  bestScore: real('best_score'),
  improvementPercentage: real('improvement_percentage'), // Compared to previous week
  
  // Streaks
  currentStreak: integer('current_streak').default(0), // Consecutive days studied
  longestStreak: integer('longest_streak').default(0),
  
  // Goals
  weeklyGoalMet: boolean('weekly_goal_met').default(false),
  weeklyGoalSeconds: integer('weekly_goal_seconds'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserWeekIdx: table.index('weekly_summaries_unique_idx').on(table.userId, table.weekStartDate),
}));

// ==================== User Activity Log Table ====================
// Detailed activity log for audit and analysis
export const userActivityLog = pgTable('user_activity_log', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  
  // Activity details
  activityType: text('activity_type').notNull(), // 'login', 'answer_question', 'complete_quiz', etc.
  activityCategory: text('activity_category'), // 'authentication', 'learning', 'social', etc.
  
  // Context
  subjectId: uuid('subject_id').references(() => subjects.id, { onDelete: 'set null' }),
  resourceId: uuid('resource_id'), // ID of related resource (question, quiz, etc.)
  resourceType: text('resource_type'), // 'question', 'quiz', 'exam', etc.
  
  // Activity data
  activityData: json('activity_data'),
  
  // Device/Session context
  sessionId: text('session_id'),
  deviceId: text('device_id'),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: table.index('user_activity_log_user_idx').on(table.userId),
  activityTypeIdx: table.index('user_activity_log_activity_type_idx').on(table.activityType),
  createdAtIdx: table.index('user_activity_log_created_at_idx').on(table.createdAt),
}));

// ==================== Relations ====================
export const studySessionsRelations = relations(studySessions, ({ one }) => ({
  user: one(users, {
    fields: [studySessions.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [studySessions.subjectId],
    references: [subjects.id],
  }),
}));

export const topicAnalyticsRelations = relations(topicAnalytics, ({ one }) => ({
  user: one(users, {
    fields: [topicAnalytics.userId],
    references: [users.id],
  }),
  topic: one(topics, {
    fields: [topicAnalytics.topicId],
    references: [topics.id],
  }),
  subject: one(subjects, {
    fields: [topicAnalytics.subjectId],
    references: [subjects.id],
  }),
}));

export const dailySummariesRelations = relations(dailySummaries, ({ one }) => ({
  user: one(users, {
    fields: [dailySummaries.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [dailySummaries.subjectId],
    references: [subjects.id],
  }),
}));

export const weeklySummariesRelations = relations(weeklySummaries, ({ one }) => ({
  user: one(users, {
    fields: [weeklySummaries.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [weeklySummaries.subjectId],
    references: [subjects.id],
  }),
}));

export const userActivityLogRelations = relations(userActivityLog, ({ one }) => ({
  user: one(users, {
    fields: [userActivityLog.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [userActivityLog.subjectId],
    references: [subjects.id],
  }),
}));

// Types
export type StudySession = typeof studySessions.$inferSelect;
export type NewStudySession = typeof studySessions.$inferInsert;
export type TopicAnalytics = typeof topicAnalytics.$inferSelect;
export type DailySummary = typeof dailySummaries.$inferSelect;
export type WeeklySummary = typeof weeklySummaries.$inferSelect;
export type UserActivityLogEntry = typeof userActivityLog.$inferSelect;
