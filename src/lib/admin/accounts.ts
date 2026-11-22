/**
 * Admin account maintenance from the command line (KI-084).
 *
 * Admins cannot use the email reset (only parents and students can), so the
 * only way to recover an admin password is on the server itself. Setting a
 * new password signs that admin out everywhere and is written to audit_logs.
 */

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import { auditLogs, passwordResetTokens, sessions, users } from '@/lib/db/schema';
import { hashPassword } from '@/lib/auth/password';
import { emailSchema, passwordSchema } from '@/lib/auth/validation';
import { generateToken, hashToken } from '@/lib/auth/tokens';

export type ResetAdminResult =
  | { ok: true }
  | { ok: false; code: 'VALIDATION_FAILED'; message: string }
  | { ok: false; code: 'NOT_AN_ADMIN' };

export async function resetAdminPassword(db: Database, rawEmail: unknown, rawPassword: unknown): Promise<ResetAdminResult> {
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success) return { ok: false, code: 'VALIDATION_FAILED', message: email.error.issues[0]?.message ?? 'Enter a valid email address.' };
  const password = passwordSchema.safeParse(rawPassword);
  if (!password.success) return { ok: false, code: 'VALIDATION_FAILED', message: password.error.issues[0]?.message ?? 'Choose a stronger password.' };

  // Only admins: parents and students reset by email, so this cannot be used to take over their accounts.
  const user = await db.query.users.findFirst({ where: eq(users.email, email.data) });
  if (!user || user.role !== 'admin') return { ok: false, code: 'NOT_AN_ADMIN' };

  const passwordHash = await hashPassword(password.data);
  await db.transaction(async (tx) => {
    await tx.update(users).set({ passwordHash, updatedAt: new Date() }).where(eq(users.id, user.id));
    await tx.delete(sessions).where(eq(sessions.userId, user.id));
    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
    await tx.insert(auditLogs).values({
      actorType: 'system', action: 'admin.password_reset', resourceType: 'user', resourceId: user.id,
      metadata: { via: 'command line', signedOutEverywhere: true },
    });
  });
  return { ok: true };
}

// ==================== Pilot without email (T-705, ADR 0016) ====================

export const ADMIN_RESET_TTL_HOURS = 24;

export type AccountSummary = {
  id: string; email: string; role: 'parent' | 'student' | 'admin'; firstName: string; lastName: string;
  isActive: boolean; emailVerified: boolean; createdAt: Date; lastLoginAt: Date | null;
};

/** One account by its exact email address. Admins look accounts up one at a time; there is no list of all families. */
export async function findAccountByEmail(db: Database, admin: { role: string }, rawEmail: unknown): Promise<AccountSummary | null> {
  if (admin.role !== 'admin') return null;
  const email = emailSchema.safeParse(rawEmail);
  if (!email.success) return null;
  const user = await db.query.users.findFirst({ where: eq(users.email, email.data) });
  if (!user) return null;
  return {
    id: user.id, email: user.email, role: user.role, firstName: user.firstName, lastName: user.lastName,
    isActive: user.isActive, emailVerified: user.emailVerified, createdAt: user.createdAt, lastLoginAt: user.lastLoginAt,
  };
}

export type AdminResetLinkResult =
  | { ok: true; link: string; expiresAt: Date }
  | { ok: false; code: 'NOT_FOUND' | 'NOT_ALLOWED' };

/**
 * A password reset link an admin passes on to a parent or student (by phone or
 * in person) when email is turned off. It works once, for ADMIN_RESET_TTL_HOURS,
 * and replaces any older link. Admin accounts are reset on the server only.
 * Making a link is written to audit_logs; the link itself is never stored.
 */
export async function createAdminResetLink(
  db: Database, admin: { id: string; role: string }, userId: string,
  options: { appUrl: string; ip?: string; userAgent?: string; now?: () => Date },
): Promise<AdminResetLinkResult> {
  if (admin.role !== 'admin') return { ok: false, code: 'NOT_ALLOWED' };
  if (!z.string().uuid().safeParse(userId).success) return { ok: false, code: 'NOT_FOUND' };
  const user = await db.query.users.findFirst({ where: eq(users.id, userId) });
  if (!user) return { ok: false, code: 'NOT_FOUND' };
  if (user.role === 'admin' || !user.isActive) return { ok: false, code: 'NOT_ALLOWED' };

  const token = generateToken();
  const expiresAt = new Date((options.now ? options.now() : new Date()).getTime() + ADMIN_RESET_TTL_HOURS * 3600_000);
  await db.transaction(async (tx) => {
    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
    await tx.insert(passwordResetTokens).values({ userId: user.id, tokenHash: hashToken(token), expiresAt });
    await tx.insert(auditLogs).values({
      actorId: admin.id, actorType: 'admin', action: 'user.password_reset_link', resourceType: 'user', resourceId: user.id,
      metadata: { via: 'admin', validHours: ADMIN_RESET_TTL_HOURS }, ipAddress: options.ip, userAgent: options.userAgent?.slice(0, 300),
    });
  });
  return { ok: true, link: `${options.appUrl}/reset-password?token=${encodeURIComponent(token)}`, expiresAt };
}
