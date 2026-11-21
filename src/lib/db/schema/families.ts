/**
 * Family Management Schema
 * 
 * Handles family creation, parent-child relationships,
 * invitations, and parental consent workflows.
 */

import { pgTable, pgEnum, uuid, text, timestamp, boolean, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { gradeLevels } from './academic';
import { users } from './users';

// Family member role enum
export const familyMemberRoleEnum = pgEnum('family_member_role', ['parent', 'child']);

// Invitation status enum
export const invitationStatusEnum = pgEnum('invitation_status', ['pending', 'accepted', 'rejected', 'expired', 'cancelled']);

// Consent status enum
export const consentStatusEnum = pgEnum('consent_status', ['pending', 'granted', 'revoked']);

// ==================== Families Table ====================
export const families = pgTable('families', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  createdBy: uuid('created_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Family Memberships Table ====================
export const familyMemberships = pgTable('family_memberships', {
  id: uuid('id').defaultRandom().primaryKey(),
  familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  role: familyMemberRoleEnum('role').notNull(),
  joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  isActive: boolean('is_active').notNull().default(true),
}, (table) => ({
  memberIdx: uniqueIndex('family_memberships_unique_idx').on(table.familyId, table.userId),
}));

// ==================== Child Invitations Table ====================
export const childInvitations = pgTable('child_invitations', {
  id: uuid('id').defaultRandom().primaryKey(),
  familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
  invitedBy: uuid('invited_by').notNull().references(() => users.id, { onDelete: 'cascade' }),
  childEmail: text('child_email').notNull(),
  childFirstName: text('child_first_name').notNull(),
  childLastName: text('child_last_name').notNull(),
  gradeLevelId: uuid('grade_level_id').references(() => gradeLevels.id, { onDelete: 'set null' }),
  status: invitationStatusEnum('status').notNull().default('pending'),
  // Only a hash of the emailed token is stored, so a database leak cannot be
  // used to accept invitations.
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  respondedAt: timestamp('responded_at', { withTimezone: true }),
  // Parental consent is given by the parent when inviting. The child's user
  // does not exist yet, so it is held here and copied into parental_consent
  // rows when the child accepts (docs/SECURITY_AND_PRIVACY.md 2a).
  consentFormVersion: text('consent_form_version'),
  consentPurposes: text('consent_purposes').array(),
  consentGivenAt: timestamp('consent_given_at', { withTimezone: true }),
  consentIpAddress: text('consent_ip_address'),
  consentUserAgent: text('consent_user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  familyStatusIdx: index('child_invitations_family_status_idx').on(table.familyId, table.status),
}));

// ==================== Parental Consent Table ====================
export const parentalConsent = pgTable('parental_consent', {
  id: uuid('id').defaultRandom().primaryKey(),
  childId: uuid('child_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  parentId: uuid('parent_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
  consentType: text('consent_type').notNull(), // 'data_collection', 'learning_analytics', etc.
  consentFormVersion: text('consent_form_version').notNull(), // exact wording the parent agreed to
  status: consentStatusEnum('status').notNull().default('pending'),
  grantedAt: timestamp('granted_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Student Profiles Table ====================
// A student exists only through an accepted invitation (confirmed requirement:
// children cannot register independently). invitation_id is NOT NULL, so the
// database rejects a student profile created any other way.
export const studentProfiles = pgTable('student_profiles', {
  userId: uuid('user_id').primaryKey().references(() => users.id, { onDelete: 'cascade' }),
  familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
  gradeLevelId: uuid('grade_level_id').notNull().references(() => gradeLevels.id, { onDelete: 'restrict' }),
  invitationId: uuid('invitation_id').notNull().references(() => childInvitations.id, { onDelete: 'restrict' }),
  displayName: text('display_name'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  invitationIdx: uniqueIndex('student_profiles_invitation_unique_idx').on(table.invitationId),
  familyIdx: index('student_profiles_family_idx').on(table.familyId),
}));

// ==================== Relations ====================
export const familiesRelations = relations(families, ({ one, many }) => ({
  createdByUser: one(users, {
    fields: [families.createdBy],
    references: [users.id],
  }),
  memberships: many(familyMemberships),
  invitations: many(childInvitations),
  consents: many(parentalConsent),
}));

export const studentProfilesRelations = relations(studentProfiles, ({ one }) => ({
  user: one(users, { fields: [studentProfiles.userId], references: [users.id] }),
  family: one(families, { fields: [studentProfiles.familyId], references: [families.id] }),
  gradeLevel: one(gradeLevels, { fields: [studentProfiles.gradeLevelId], references: [gradeLevels.id] }),
  invitation: one(childInvitations, { fields: [studentProfiles.invitationId], references: [childInvitations.id] }),
}));

export const familyMembershipsRelations = relations(familyMemberships, ({ one }) => ({
  family: one(families, {
    fields: [familyMemberships.familyId],
    references: [families.id],
  }),
  user: one(users, {
    fields: [familyMemberships.userId],
    references: [users.id],
  }),
}));

export const childInvitationsRelations = relations(childInvitations, ({ one }) => ({
  family: one(families, {
    fields: [childInvitations.familyId],
    references: [families.id],
  }),
  invitedByUser: one(users, {
    fields: [childInvitations.invitedBy],
    references: [users.id],
  }),
}));

export const parentalConsentRelations = relations(parentalConsent, ({ one }) => ({
  child: one(users, {
    fields: [parentalConsent.childId],
    references: [users.id],
  }),
  parent: one(users, {
    fields: [parentalConsent.parentId],
    references: [users.id],
  }),
  family: one(families, {
    fields: [parentalConsent.familyId],
    references: [families.id],
  }),
}));

// Types
export type Family = typeof families.$inferSelect;
export type NewFamily = typeof families.$inferInsert;
export type FamilyMembership = typeof familyMemberships.$inferSelect;
export type NewFamilyMembership = typeof familyMemberships.$inferInsert;
export type ChildInvitation = typeof childInvitations.$inferSelect;
export type NewChildInvitation = typeof childInvitations.$inferInsert;
export type ParentalConsent = typeof parentalConsent.$inferSelect;
export type NewParentalConsent = typeof parentalConsent.$inferInsert;
export type StudentProfile = typeof studentProfiles.$inferSelect;
