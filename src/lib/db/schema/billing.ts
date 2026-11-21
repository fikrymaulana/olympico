/**
 * Plans and Entitlements (payment-ready, no payment provider)
 *
 * Confirmed requirement: payment-ready architecture without payment
 * integration. Features are checked against a family's active entitlement,
 * never against "has paid". Today every family gets the free plan, granted
 * manually or at sign-up. A payment provider can later create entitlements
 * with source 'payment_provider' and an external reference, with no change
 * to feature checks.
 */

import { pgTable, pgEnum, uuid, text, timestamp, integer, boolean, index, primaryKey } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { families } from './families';

export const entitlementStatusEnum = pgEnum('entitlement_status', ['active', 'expired', 'cancelled']);
export const entitlementSourceEnum = pgEnum('entitlement_source', ['manual', 'signup_default', 'promo', 'payment_provider']);

// ==================== Plans Table ====================
export const plans = pgTable('plans', {
  code: text('code').primaryKey(), // e.g. 'free'
  name: text('name').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ==================== Plan Features Table ====================
// Feature flags and limits per plan, e.g. ('free', 'max_children', 4).
export const planFeatures = pgTable('plan_features', {
  planCode: text('plan_code').notNull().references(() => plans.code, { onDelete: 'cascade' }),
  featureKey: text('feature_key').notNull(),
  limitValue: integer('limit_value'), // null = unlimited / boolean on
}, (table) => ({
  pk: primaryKey({ columns: [table.planCode, table.featureKey] }),
}));

// ==================== Entitlements Table ====================
export const entitlements = pgTable('entitlements', {
  id: uuid('id').defaultRandom().primaryKey(),
  familyId: uuid('family_id').notNull().references(() => families.id, { onDelete: 'cascade' }),
  planCode: text('plan_code').notNull().references(() => plans.code, { onDelete: 'restrict' }),
  status: entitlementStatusEnum('status').notNull().default('active'),
  source: entitlementSourceEnum('source').notNull(),
  startsAt: timestamp('starts_at', { withTimezone: true }).notNull().defaultNow(),
  endsAt: timestamp('ends_at', { withTimezone: true }), // null = open-ended
  externalRef: text('external_ref'), // provider subscription id, later
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => ({
  familyStatusIdx: index('entitlements_family_status_idx').on(table.familyId, table.status),
}));

export const plansRelations = relations(plans, ({ many }) => ({
  features: many(planFeatures),
  entitlements: many(entitlements),
}));

export const planFeaturesRelations = relations(planFeatures, ({ one }) => ({
  plan: one(plans, { fields: [planFeatures.planCode], references: [plans.code] }),
}));

export const entitlementsRelations = relations(entitlements, ({ one }) => ({
  family: one(families, { fields: [entitlements.familyId], references: [families.id] }),
  plan: one(plans, { fields: [entitlements.planCode], references: [plans.code] }),
}));

export type Plan = typeof plans.$inferSelect;
export type Entitlement = typeof entitlements.$inferSelect;
