/**
 * Parent account service (T-301): registration, email verification,
 * sign-in and server-side sessions.
 *
 * Framework-free: every function takes its dependencies (database, mailer,
 * app URL), so the same code runs in Next.js and in tests against PGlite.
 *
 * Security choices (see docs/SECURITY_AND_PRIVACY.md):
 * - Passwords: argon2id (ADR 0003).
 * - Tokens: random 256-bit secrets; only SHA-256 hashes are stored.
 * - Registration refuses an email that already has an account with a plain
 *   error (owner decision 2026-11-21, ADR 0012, US-1.1.1 #6). This tells a
 *   visitor that the address is registered; the per-IP sign-up limit slows
 *   anyone trying many addresses. Resend still answers the same either way.
 * - Sign-in errors do not say whether the email exists; unknown emails still
 *   run a password hash so timing does not leak it either.
 * - Rate limits are kept in PostgreSQL.
 */

import { and, eq, gt, lt } from 'drizzle-orm';
import type { Database } from '@/lib/db/types';
import { users, sessions, emailVerificationTokens } from '@/lib/db/schema';
import type { Mailer } from '@/lib/email/mailer';
import { hashPassword, verifyPassword } from './password';
import { generateToken, hashToken } from './tokens';
import { consumeRateLimit, RATE_LIMITS } from './rate-limit';
import { claimInviteCode, isInviteCodeUsable } from './signup-invitations';
import { registerSchema, signInSchema, emailSchema, fieldErrors, type FieldErrors } from './validation';

// US-1.1.2: a session ends after 7 days without activity, or 30 with "Remember me".
// Each request moves the end forward; the database is written at most once per
// SESSION_RENEW_AFTER_MINUTES per session so busy pages do not write every time.
export const SESSION_TTL_DAYS = 7;
export const REMEMBER_TTL_DAYS = 30;
export const SESSION_RENEW_AFTER_MINUTES = 60;
const sessionWindowHours = (remember: boolean) => (remember ? REMEMBER_TTL_DAYS : SESSION_TTL_DAYS) * 24;
export const VERIFICATION_TTL_HOURS = 24; // US-1.1.1

export type AuthContext = {
  db: Database;
  /** null when email is turned off (MAIL_TRANSPORT=off, ADR 0016). */
  mailer: Mailer | null;
  appUrl: string;
  /** Parents need a sign-up code from an admin (ADR 0016). Off unless set. */
  inviteRequired?: boolean;
  now?: () => Date;
};

export type RequestMeta = { ip: string; userAgent?: string };

const now = (ctx: AuthContext) => (ctx.now ? ctx.now() : new Date());
const addHours = (date: Date, hours: number) => new Date(date.getTime() + hours * 3600_000);

// Hash of a random password, used when the email is unknown so sign-in takes
// the same time either way.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword(`no-account-${generateToken()}`));

// ==================== Registration ====================

export type RegisterResult =
  | { ok: true; userId: string; emailConfirmed: boolean }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'INVITE_INVALID' }
  | { ok: false; code: 'EMAIL_IN_USE' }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

class InviteTaken extends Error {}

/**
 * Sign-up codes (ADR 0016): when ctx.inviteRequired is set, or a code is given,
 * the code is checked before anything else, so a visitor without one learns
 * nothing (not even whether an email is registered). With email turned off
 * (ctx.mailer null) the account is confirmed straight away: the code, handed
 * over by an admin, stands in for the confirmation email.
 */
export async function registerParent(ctx: AuthContext, rawInput: unknown, meta: RequestMeta): Promise<RegisterResult> {
  const parsed = registerSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;
  const rawCode = (rawInput as { inviteCode?: unknown } | null)?.inviteCode;
  const inviteCode = typeof rawCode === 'string' ? rawCode.trim().slice(0, 40) : '';
  const needsCode = Boolean(ctx.inviteRequired) || inviteCode !== '';
  if (ctx.inviteRequired && !inviteCode) return { ok: false, code: 'VALIDATION_FAILED', fields: { inviteCode: 'Enter the sign-up code you were given.' } };

  const limit = await consumeRateLimit(ctx.db, `register:ip:${meta.ip}`, RATE_LIMITS.registerPerIp);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };

  if (needsCode && !(await isInviteCodeUsable(ctx, inviteCode))) return { ok: false, code: 'INVITE_INVALID' };

  const existing = await ctx.db.query.users.findFirst({ where: eq(users.email, input.email) });

  // Any existing account (parent, student or admin, confirmed or not): refuse, send nothing (ADR 0012).
  if (existing) return { ok: false, code: 'EMAIL_IN_USE' };

  const passwordHash = await hashPassword(input.password);
  const emailConfirmed = ctx.mailer === null;
  let created: { userId: string; token: string | null };
  try {
    created = await ctx.db.transaction(async (tx) => {
      const db = tx as unknown as Database;
      const [user] = await db
        .insert(users)
        .values({
          email: input.email,
          passwordHash,
          role: 'parent',
          firstName: input.firstName,
          lastName: input.lastName,
          emailVerified: emailConfirmed,
          emailVerifiedAt: emailConfirmed ? now(ctx) : null,
        })
        .returning({ id: users.id });
      // Another sign-up used the code a moment ago: undo this account.
      if (needsCode && !(await claimInviteCode(db, ctx, inviteCode, user.id))) throw new InviteTaken();
      const token = emailConfirmed ? null : await issueVerificationToken({ ...ctx, db }, user.id);
      return { userId: user.id, token };
    });
  } catch (error) {
    if (error instanceof InviteTaken) return { ok: false, code: 'INVITE_INVALID' };
    throw error;
  }

  if (ctx.mailer && created.token) await ctx.mailer.send(verificationEmail(ctx, input.email, input.firstName, created.token));
  return { ok: true, userId: created.userId, emailConfirmed };
}

async function issueVerificationToken(ctx: AuthContext, userId: string): Promise<string> {
  const token = generateToken();
  // One live link per user: older links stop working when a new one is sent.
  await ctx.db.delete(emailVerificationTokens).where(eq(emailVerificationTokens.userId, userId));
  await ctx.db.insert(emailVerificationTokens).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: addHours(now(ctx), VERIFICATION_TTL_HOURS),
  });
  return token;
}

// ==================== Email verification ====================

export type VerifyResult = { ok: true } | { ok: false; code: 'INVALID_OR_EXPIRED' | 'RATE_LIMITED' };

export async function verifyEmail(ctx: AuthContext, rawToken: unknown, meta: RequestMeta): Promise<VerifyResult> {
  const limit = await consumeRateLimit(ctx.db, `verify:ip:${meta.ip}`, RATE_LIMITS.verifyPerIp);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED' };
  if (typeof rawToken !== 'string' || rawToken.length < 20 || rawToken.length > 100) {
    return { ok: false, code: 'INVALID_OR_EXPIRED' };
  }

  const record = await ctx.db.query.emailVerificationTokens.findFirst({
    where: eq(emailVerificationTokens.tokenHash, hashToken(rawToken)),
  });
  if (!record) return { ok: false, code: 'INVALID_OR_EXPIRED' };
  if (record.expiresAt <= now(ctx)) {
    await ctx.db.delete(emailVerificationTokens).where(eq(emailVerificationTokens.id, record.id));
    return { ok: false, code: 'INVALID_OR_EXPIRED' };
  }

  await ctx.db.transaction(async (tx) => {
    await tx
      .update(users)
      .set({ emailVerified: true, emailVerifiedAt: now(ctx), updatedAt: now(ctx) })
      .where(eq(users.id, record.userId));
    await tx.delete(emailVerificationTokens).where(eq(emailVerificationTokens.userId, record.userId));
  });
  return { ok: true };
}

export type ResendResult =
  | { ok: true }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

export async function resendVerification(ctx: AuthContext, rawEmail: unknown): Promise<ResendResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: { email: parsed.error.issues[0]?.message } };
  const email = parsed.data;

  const limit = await consumeRateLimit(ctx.db, `resend:email:${hashToken(email)}`, RATE_LIMITS.resendPerEmail);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };

  const user = await ctx.db.query.users.findFirst({ where: eq(users.email, email) });
  if (ctx.mailer && user && !user.emailVerified && user.isActive) {
    const token = await issueVerificationToken(ctx, user.id);
    await ctx.mailer.send(verificationEmail(ctx, email, user.firstName, token));
  }
  return { ok: true }; // same answer either way
}

// ==================== Sign-in ====================

export type SignInResult =
  | { ok: true; userId: string; role: SessionUser['role'] }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'INVALID_CREDENTIALS' | 'EMAIL_NOT_VERIFIED' | 'ACCOUNT_DISABLED' }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

export async function authenticate(ctx: AuthContext, rawInput: unknown, meta: RequestMeta): Promise<SignInResult> {
  const parsed = signInSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const { email, password } = parsed.data;

  for (const [key, rule] of [
    [`signin:ip:${meta.ip}`, RATE_LIMITS.signInPerIp],
    [`signin:email:${hashToken(email)}`, RATE_LIMITS.signInPerEmail],
  ] as const) {
    const limit = await consumeRateLimit(ctx.db, key, rule);
    if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };
  }

  const user = await ctx.db.query.users.findFirst({ where: eq(users.email, email) });
  const passwordOk = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !passwordOk) return { ok: false, code: 'INVALID_CREDENTIALS' };

  // Only reached with the correct password, so these do not leak to strangers.
  if (!user.isActive) return { ok: false, code: 'ACCOUNT_DISABLED' };
  if (!user.emailVerified) return { ok: false, code: 'EMAIL_NOT_VERIFIED' };

  return { ok: true, userId: user.id, role: user.role };
}

// ==================== Sessions ====================

export async function createSession(
  ctx: AuthContext, userId: string, meta: RequestMeta, options: { remember?: boolean } = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = generateToken();
  const startedAt = now(ctx);
  const expiresAt = addHours(startedAt, sessionWindowHours(Boolean(options.remember)));
  await ctx.db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt,
    ipAddress: meta.ip,
    userAgent: meta.userAgent?.slice(0, 300),
  });
  // Every way in (sign-in form, sign-up with a code, joining, after a reset) starts a session here (KI-099).
  await ctx.db.update(users).set({ lastLoginAt: startedAt }).where(eq(users.id, userId));
  return { token, expiresAt };
}

export type SessionUser = {
  id: string;
  email: string;
  role: 'parent' | 'student' | 'admin';
  firstName: string;
  lastName: string;
};

/**
 * The signed-in user for a session token, or null. A valid session is renewed:
 * its end moves to now + its window (7 days, or 30 with remember). `remember`
 * comes from the sealed cookie, which the browser cannot change.
 */
export async function getSessionUser(
  ctx: AuthContext, token: string | undefined, options: { remember?: boolean } = {},
): Promise<SessionUser | null> {
  if (!token) return null;
  const rows = await ctx.db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: users.id,
      email: users.email,
      role: users.role,
      firstName: users.firstName,
      lastName: users.lastName,
      isActive: users.isActive,
      emailVerified: users.emailVerified,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, now(ctx))))
    .limit(1);
  const row = rows[0];
  if (!row || !row.isActive || !row.emailVerified) return null;

  const at = now(ctx);
  const newEnd = addHours(at, sessionWindowHours(Boolean(options.remember)));
  if (newEnd.getTime() - row.expiresAt.getTime() >= SESSION_RENEW_AFTER_MINUTES * 60_000) {
    // Only ever moves the end later (never shortens a session).
    await ctx.db.update(sessions).set({ expiresAt: newEnd }).where(and(eq(sessions.id, row.sessionId), lt(sessions.expiresAt, newEnd)));
  }
  return { id: row.id, email: row.email, role: row.role, firstName: row.firstName, lastName: row.lastName };
}

export async function revokeSession(ctx: AuthContext, token: string | undefined): Promise<void> {
  if (!token) return;
  await ctx.db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
}

export async function deleteExpiredSessions(ctx: AuthContext): Promise<void> {
  await ctx.db.delete(sessions).where(lt(sessions.expiresAt, now(ctx)));
}

// ==================== Emails ====================

function verificationEmail(ctx: AuthContext, to: string, firstName: string, token: string) {
  const link = `${ctx.appUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return {
    to,
    subject: 'Confirm your email for Olympico',
    text: [
      `Hi ${firstName},`,
      '',
      'Open this link to confirm your email address and finish setting up your Olympico parent account:',
      link,
      '',
      `The link works for ${VERIFICATION_TTL_HOURS} hours. If you did not create an account, you can ignore this email.`,
    ].join('\n'),
  };
}
