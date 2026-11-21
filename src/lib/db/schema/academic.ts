/**
 * Academic Structure Schema
 * 
 * Defines subjects, grade levels, topics, and their hierarchical relationships.
 * Maps to JISMO's Mathematics (MA) and Science (SC) structure.
 */

import { pgTable, index, primaryKey, pgEnum, uuid, text, timestamp, boolean, integer, serial } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Subject code enum
export const subjectCodeEnum = pgEnum('subject_code', ['MA', 'SC']);

// Grade level code enum (Primary 1-6)
export const gradeCodeEnum = pgEnum('grade_code', ['P1', 'P2', 'P3', 'P4', 'P5', 'P6']);

// ==================== Subjects Table ====================
export const subjects = pgTable('subjects', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: subjectCodeEnum('code').notNull().unique(),
  name: text('name').notNull(), // 'Mathematics', 'Science'
  nameId: text('name_id'), // Indonesian translation
  description: text('description'),
  iconUrl: text('icon_url'),
  color: text('color'), // Hex color for UI theming
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Grade Levels Table ====================
export const gradeLevels = pgTable('grade_levels', {
  id: uuid('id').defaultRandom().primaryKey(),
  code: gradeCodeEnum('code').notNull().unique(),
  name: text('name').notNull(), // 'Primary 1', 'Primary 2', etc.
  nameId: text('name_id'), // Indonesian: 'SD Kelas 1', etc.
  level: integer('level').notNull(), // 1, 2, 3, 4, 5, 6
  description: text('description'),
  ageRange: text('age_range'), // '6-7 years'
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Topics Table ====================
export const topics = pgTable('topics', {
  id: uuid('id').defaultRandom().primaryKey(),
  subjectId: uuid('subject_id').notNull().references(() => subjects.id, { onDelete: 'cascade' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'cascade' }),
  parentId: uuid('parent_id'), // For hierarchical topics (null for root)
  code: text('code').notNull(), // e.g., 'MA-P1-NUM-001'
  name: text('name').notNull(),
  nameId: text('name_id'), // Indonesian translation
  description: text('description'),
  descriptionId: text('description_id'),
  level: integer('level').notNull().default(0), // 0 = root, 1 = first level, etc.
  path: text('path'), // Materialized path: 'mathematics/primary-1/numbers'
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Topic Hierarchy Table ====================
// Closure table for efficient hierarchical queries
export const topicHierarchy = pgTable('topic_hierarchy', {
  ancestorId: uuid('ancestor_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  descendantId: uuid('descendant_id').notNull().references(() => topics.id, { onDelete: 'cascade' }),
  depth: integer('depth').notNull(), // 0 for self, 1 for direct parent, etc.
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  pk: primaryKey({ columns: [table.ancestorId, table.descendantId] }),
  depthIdx: index('topic_hierarchy_depth_idx').on(table.depth),
}));

// ==================== Relations ====================
export const subjectsRelations = relations(subjects, ({ many }) => ({
  topics: many(topics),
}));

export const gradeLevelsRelations = relations(gradeLevels, ({ many }) => ({
  topics: many(topics),
}));

export const topicsRelations = relations(topics, ({ one, many }) => ({
  subject: one(subjects, {
    fields: [topics.subjectId],
    references: [subjects.id],
  }),
  gradeLevel: one(gradeLevels, {
    fields: [topics.gradeLevelId],
    references: [gradeLevels.id],
  }),
  parent: one(topics, {
    fields: [topics.parentId],
    references: [topics.id],
    relationName: 'topic_hierarchy',
  }),
  children: many(topics, {
    relationName: 'topic_hierarchy',
  }),
}));

// Types
export type Subject = typeof subjects.$inferSelect;
export type NewSubject = typeof subjects.$inferInsert;
export type GradeLevel = typeof gradeLevels.$inferSelect;
export type NewGradeLevel = typeof gradeLevels.$inferInsert;
export type Topic = typeof topics.$inferSelect;
export type NewTopic = typeof topics.$inferInsert;
export type TopicHierarchyEntry = typeof topicHierarchy.$inferSelect;
