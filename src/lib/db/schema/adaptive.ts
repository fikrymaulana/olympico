/**
 * Adaptive Learning Schema
 * 
 * Implements personalized learning paths, spaced repetition,
 * and difficulty adjustments for optimal learning outcomes.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, integer, json, real } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from './users';
import { subjects, gradeLevels, topics } from './academic';
import { questions } from './questions';

// Mastery level enum
export const masteryLevelEnum = pgEnum('mastery_level', [
  'novice',      // 0-20%
  'beginner',    // 20-40%
  'developing',  // 40-60%
  'proficient',  // 60-80%
  'advanced',    // 80-95%
  'expert'       // 95-100%
]);

// Learning path status enum
export const learningPathStatusEnum = pgEnum('learning_path_status', [
  'not_started',
  'in_progress',
  'completed',
  'paused'
]);

// Recommendation type enum
export const recommendationTypeEnum = pgEnum('recommendation_type', [
  'practice_topic',
  'review_weak_area',
  'take_mock_exam',
  'spaced_review',
  'new_topic'
]);

// ==================== User Mastery Table ====================
// Tracks mastery level per topic per user
export const userMastery = pgTable('user_mastery', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  
  // Mastery metrics
  masteryLevel: masteryLevelEnum('mastery_level').notNull().default('novice'),
  masteryScore: real('mastery_score').notNull().default(0), // 0-100
  
  // Statistics
  totalAttempts: integer('total_attempts').notNull().default(0),
  correctAttempts: integer('correct_attempts').notNull().default(0),
  incorrectAttempts: integer('incorrect_attempts').notNull().default(0),
  
  // Timing
  totalTimeSpentSeconds: integer('total_time_spent_seconds').default(0),
  lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
  
  // Confidence metrics
  confidenceScore: real('confidence_score'), // Algorithm's confidence in mastery assessment
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserTopicIdx: table.index('user_mastery_unique_idx').on(table.userId, table.topicId),
}));

// ==================== Spaced Repetition Schedules Table ====================
export const spacedRepetitionSchedules = pgTable('spaced_repetition_schedules', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  topicId: uuid('topic_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  
  // SM-2 algorithm parameters
  easeFactor: real('ease_factor').notNull().default(2.5),
  interval: integer('interval').notNull().default(1), // Days until next review
  repetitions: integer('repetitions').notNull().default(0), // Consecutive correct answers
  
  // Scheduling
  nextReviewAt: timestamp('next_review_at', { withTimezone: true }).notNull(),
  lastReviewAt: timestamp('last_review_at', { withTimezone: true }),
  
  // Performance history
  reviewCount: integer('review_count').notNull().default(0),
  lapses: integer('lapses').notNull().default(0), // Times forgotten after being learned
  
  // Status
  isActive: boolean('is_active').notNull().default(true),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserQuestionIdx: table.index('spaced_repetition_unique_idx').on(table.userId, table.questionId),
  nextReviewIdx: table.index('spaced_repetition_next_review_idx').on(table.nextReviewAt),
}));

// ==================== Difficulty Adjustments Table ====================
export const difficultyAdjustments = pgTable('difficulty_adjustments', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'cascade' }),
  
  // Adjustment settings
  baseDifficulty: text('base_difficulty').notNull().default('medium'), // Starting difficulty
  currentDifficulty: text('current_difficulty').notNull(), // Adjusted difficulty
  
  // Performance metrics used for adjustment
  recentAccuracy: real('recent_accuracy'), // Last N questions accuracy
  recentSpeed: real('recent_speed'), // Average time per question
  streakCorrect: integer('streak_correct').default(0),
  streakIncorrect: integer('streak_incorrect').default(0),
  
  // Adjustment parameters
  adjustmentFactor: real('adjustment_factor').default(0), // How much to adjust
  adjustmentReason: text('adjustment_reason'),
  
  // History
  adjustmentHistory: json('adjustment_history').$type<{
    from: string;
    to: string;
    reason: string;
    timestamp: string;
  }[]>(),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  uniqueUserGradeIdx: table.index('difficulty_adjustments_unique_idx').on(table.userId, table.subjectId, table.gradeLevelId),
}));

// ==================== Learning Paths Table ====================
export const learningPaths = pgTable('learning_paths', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'cascade' }),
  
  // Path configuration
  name: text('name').notNull(),
  description: text('description'),
  status: learningPathStatusEnum('status').notNull().default('not_started'),
  
  // Path structure (ordered list of milestones)
  milestones: json('milestones').$type<{
    id: string;
    topicId: string;
    order: number;
    isCompleted: boolean;
    completedAt?: string;
  }[]>(),
  
  // Progress
  totalMilestones: integer('total_milestones').notNull().default(0),
  completedMilestones: integer('completed_milestones').notNull().default(0),
  progressPercentage: real('progress_percentage').notNull().default(0),
  
  // Estimated completion
  estimatedHours: real('estimated_hours'),
  spentHours: real('spent_hours').default(0),
  
  // Timing
  startedAt: timestamp('started_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  targetCompletionAt: timestamp('target_completion_at', { withTimezone: true }),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: table.index('learning_paths_user_idx').on(table.userId),
  statusIdx: table.index('learning_paths_status_idx').on(table.status),
}));

// ==================== Learning Path Recommendations Table ====================
export const learningPathRecommendations = pgTable('learning_path_recommendations', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  learningPathId: uuid('learning_path_id').references(() => learningPaths.id, { onDelete: 'set null' }),
  topicId: uuid('topic_id').references(() => topics.id, { onDelete: 'cascade' }),
  
  // Recommendation details
  type: recommendationTypeEnum('type').notNull(),
  title: text('title').notNull(),
  description: text('description'),
  
  // Priority and scoring
  priority: integer('priority').notNull().default(0), // Higher = more important
  relevanceScore: real('relevance_score').notNull(), // 0-1, how relevant
  
  // Context
  reason: text('reason'), // Why this recommendation
  contextData: json('context_data'), // Additional context for the recommendation
  
  // Status
  isShown: boolean('is_shown').default(false),
  isDismissed: boolean('is_dismissed').default(false),
  isCompleted: boolean('is_completed').default(false),
  
  // Timing
  shownAt: timestamp('shown_at', { withTimezone: true }),
  dismissedAt: timestamp('dismissed_at', { withTimezone: true }),
  completedAt: timestamp('completed_at', { withTimezone: true }),
  
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  userIdx: table.index('learning_path_recommendations_user_idx').on(table.userId),
  typeIdx: table.index('learning_path_recommendations_type_idx').on(table.type),
  priorityIdx: table.index('learning_path_recommendations_priority_idx').on(table.priority),
}));

// ==================== Relations ====================
export const userMasteryRelations = relations(userMastery, ({ one }) => ({
  user: one(users, {
    fields: [userMastery.userId],
    references: [users.id],
  }),
  topic: one(topics, {
    fields: [userMastery.topicId],
    references: [topics.id],
  }),
  subject: one(subjects, {
    fields: [userMastery.subjectId],
    references: [subjects.id],
  }),
}));

export const spacedRepetitionSchedulesRelations = relations(spacedRepetitionSchedules, ({ one }) => ({
  user: one(users, {
    fields: [spacedRepetitionSchedules.userId],
    references: [users.id],
  }),
  question: one(questions, {
    fields: [spacedRepetitionSchedules.questionId],
    references: [questions.id],
  }),
  topic: one(topics, {
    fields: [spacedRepetitionSchedules.topicId],
    references: [topics.id],
  }),
}));

export const difficultyAdjustmentsRelations = relations(difficultyAdjustments, ({ one }) => ({
  user: one(users, {
    fields: [difficultyAdjustments.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [difficultyAdjustments.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [difficultyAdjustments.gradeLevelId],
    references: [gradeLevels.id],
  }),
}));

export const learningPathsRelations = relations(learningPaths, ({ one, many }) => ({
  user: one(users, {
    fields: [learningPaths.userId],
    references: [users.id],
  }),
  subject: one(subjects, {
    fields: [learningPaths.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [learningPaths.gradeLevelId],
    references: [gradeLevels.id],
  }),
  recommendations: many(learningPathRecommendations),
}));

export const learningPathRecommendationsRelations = relations(learningPathRecommendations, ({ one }) => ({
  user: one(users, {
    fields: [learningPathRecommendations.userId],
    references: [users.id],
  }),
  learningPath: one(learningPaths, {
    fields: [learningPathRecommendations.learningPathId],
    references: [learningPaths.id],
  }),
  topic: one(topics, {
    fields: [learningPathRecommendations.topicId],
    references: [topics.id],
  }),
}));

// Types
export type UserMastery = typeof userMastery.$inferSelect;
export type NewUserMastery = typeof userMastery.$inferInsert;
export type SpacedRepetitionSchedule = typeof spacedRepetitionSchedules.$inferSelect;
export type DifficultyAdjustment = typeof difficultyAdjustments.$inferSelect;
export type LearningPath = typeof learningPaths.$inferSelect;
export type NewLearningPath = typeof learningPaths.$inferInsert;
export type LearningPathRecommendation = typeof learningPathRecommendations.$inferSelect;
