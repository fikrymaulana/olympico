/**
 * Password reset by email (T-304, US-1.1.3).
 *
 * - Asking for a link always gets the same answer, whether or not the email
 *   has an account (no enumeration). Only active parent and student accounts
 *   get an email; admins reset from the command line (KI-084).
 * - The link carries a random 256-bit token; only its SHA-256 hash is stored.
 *   It works once, for RESET_TTL_MINUTES, and asking again replaces it.
 * - Setting a new password signs the account out everywhere, because a reset
 *   often follows a suspected break-in.
 * - Using the link proves the person reads that inbox, so an unconfirmed
 *   email address becomes confirmed.
 */

import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { auditLogs, passwordResetTokens, sessions, users } from '@/lib/db/schema';
import { hashPassword } from './password';
import { generateToken, hashToken } from './tokens';
import { consumeRateLimit, RATE_LIMITS } from './rate-limit';
import { emailSchema, passwordSchema, type FieldErrors } from './validation';
import type { AuthContext, RequestMeta } from './service';

export const RESET_TTL_MINUTES = 60;
const now = (ctx: AuthContext) => (ctx.now ? ctx.now() : new Date());

export type RequestResetResult =
  | { ok: true }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

export async function requestPasswordReset(ctx: AuthContext, rawEmail: unknown, meta: RequestMeta): Promise<RequestResetResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: { email: parsed.error.issues[0]?.message } };
  const email = parsed.data;

  for (const [key, rule] of [
    [`reset:ip:${meta.ip}`, RATE_LIMITS.resetRequestPerIp],
    [`reset:email:${hashToken(email)}`, RATE_LIMITS.resetRequestPerEmail],
  ] as const) {
    const limit = await consumeRateLimit(ctx.db, key, rule);
    if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };
  }

  const user = await ctx.db.query.users.findFirst({ where: eq(users.email, email) });
  // With email turned off (ADR 0016) nothing is sent; the page tells people to ask an admin.
  if (ctx.mailer && user && user.isActive && user.passwordHash && (user.role === 'parent' || user.role === 'student')) {
    const token = generateToken();
    await ctx.db.transaction(async (tx) => {
      // One live link per account: an older link stops working.
      await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
      await tx.insert(passwordResetTokens).values({
        userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(now(ctx).getTime() + RESET_TTL_MINUTES * 60_000),
      });
    });
    const link = `${ctx.appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    await ctx.mailer.send({
      to: email,
      subject: 'Reset your Olympico password',
      text: [
        `Hi ${user.firstName},`,
        '',
        'Someone asked to reset the password for this Olympico account. Open this link to choose a new password:',
        link,
        '',
        `The link works once, for ${RESET_TTL_MINUTES} minutes. If you did not ask for this, ignore this email: your password stays the same.`,
      ].join('\n'),
    });
  }
  return { ok: true }; // same answer either way
}

async function findLiveToken(ctx: AuthContext, rawToken: unknown) {
  if (typeof rawToken !== 'string' || rawToken.length < 20 || rawToken.length > 100) return null;
  const record = await ctx.db.query.passwordResetTokens.findFirst({ where: eq(passwordResetTokens.tokenHash, hashToken(rawToken)) });
  if (!record) return null;
  if (record.expiresAt <= now(ctx)) {
    await ctx.db.delete(passwordResetTokens).where(eq(passwordResetTokens.id, record.id));
    return null;
  }
  const user = await ctx.db.query.users.findFirst({ where: eq(users.id, record.userId) });
  if (!user || !user.isActive) return null;
  return { record, user };
}

/** For the reset page: is this link still usable? Does not use it up. */
export async function checkResetToken(ctx: AuthContext, rawToken: unknown, meta: RequestMeta): Promise<{ ok: true } | { ok: false; code: 'INVALID_OR_EXPIRED' | 'RATE_LIMITED' }> {
  const limit = await consumeRateLimit(ctx.db, `reset-check:ip:${meta.ip}`, RATE_LIMITS.resetUsePerIp);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED' };
  return (await findLiveToken(ctx, rawToken)) ? { ok: true } : { ok: false, code: 'INVALID_OR_EXPIRED' };
}

export type ResetResult =
  | { ok: true; role: 'parent' | 'student' | 'admin' }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'INVALID_OR_EXPIRED' }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

export async function resetPassword(ctx: AuthContext, rawToken: unknown, rawInput: unknown, meta: RequestMeta): Promise<ResetResult> {
  const limit = await consumeRateLimit(ctx.db, `reset-use:ip:${meta.ip}`, RATE_LIMITS.resetUsePerIp);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };

  const found = await findLiveToken(ctx, rawToken);
  if (!found) return { ok: false, code: 'INVALID_OR_EXPIRED' };
  const parsed = z.object({ password: passwordSchema }).safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: { password: parsed.error.issues[0]?.message } };

  const { record, user } = found;
  const passwordHash = await hashPassword(parsed.data.password);
  const at = now(ctx);
  const used = await ctx.db.transaction(async (tx) => {
    // Delete first: if two requests race with the same link, only one finds the row.
    const deleted = await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.id, record.id)).returning({ id: passwordResetTokens.id });
    if (deleted.length === 0) return false;
    await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
    await tx.update(users).set({
      passwordHash, updatedAt: at,
      ...(user.emailVerified ? {} : { emailVerified: true, emailVerifiedAt: at }),
    }).where(eq(users.id, user.id));
    await tx.delete(sessions).where(eq(sessions.userId, user.id)); // sign out everywhere
    await tx.insert(auditLogs).values({
      actorId: user.id, actorType: 'user', action: 'user.password_reset', resourceType: 'user', resourceId: user.id,
      metadata: { via: 'email link', signedOutEverywhere: true }, ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
    });
    return true;
  });
  if (!used) return { ok: false, code: 'INVALID_OR_EXPIRED' };
  return { ok: true, role: user.role };
}

