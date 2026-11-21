/**
 * Admin account maintenance from the command line (KI-084).
 *
 * Admins cannot use the email reset (only parents and students can), so the
 * only way to recover an admin password is on the server itself. Setting a
 * new password signs that admin out everywhere and is written to audit_logs.
 */

import { eq } from 'drizzle-orm';
import type { Database } from '@/lib/db/types';
import { auditLogs, passwordResetTokens, sessions, users } from '@/lib/db/schema';
import { hashPassword } from '@/lib/auth/password';
import { emailSchema, passwordSchema } from '@/lib/auth/validation';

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
