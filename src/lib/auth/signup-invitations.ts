/**
 * Sign-up codes for invited families (T-705, ADR 0016).
 *
 * - An admin makes one code per family. It works once, until it expires or
 *   an admin cancels it.
 * - Codes are 12 characters from an alphabet without look-alikes (no 0/O,
 *   1/I/L), shown as XXXX-XXXX-XXXX: about 59 bits, read out or typed easily.
 *   Only the SHA-256 hash is stored; the admin sees the code once.
 * - Typing is forgiving: case, spaces and dashes do not matter.
 * - Guessing is slowed by the sign-up limit per address (5 an hour).
 * - Using a code is one conditional UPDATE, so two sign-ups racing with the
 *   same code cannot both succeed.
 */

import { randomInt } from 'node:crypto';
import { and, desc, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import { auditLogs, signupInvitations, users } from '@/lib/db/schema';
import { hashToken } from './tokens';
import type { AuthContext, RequestMeta, SessionUser } from './service';

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;
export const INVITE_VALID_DAYS = [7, 14, 30] as const;
export const DEFAULT_INVITE_DAYS = 14;

const now = (ctx: { now?: () => Date }) => (ctx.now ? ctx.now() : new Date());

export function generateInviteCode(): string {
  let raw = '';
  for (let i = 0; i < CODE_LENGTH; i++) raw += ALPHABET[randomInt(ALPHABET.length)];
  return raw.match(/.{4}/g)!.join('-');
}

/** The code as stored (hashed): upper case, without spaces or dashes. */
export function normalizeInviteCode(input: string): string {
  return input.toUpperCase().replace(/[\s-]/g, '');
}

export const hashInviteCode = (input: string) => hashToken(`signup:${normalizeInviteCode(input)}`);

const looksLikeCode = (input: string) => new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(normalizeInviteCode(input));

const usable = (ctx: { now?: () => Date }) => and(
  isNull(signupInvitations.usedAt), isNull(signupInvitations.cancelledAt), gt(signupInvitations.expiresAt, now(ctx)),
);

/** Is this code usable right now? Does not use it up. */
export async function isInviteCodeUsable(ctx: Pick<AuthContext, 'db' | 'now'>, input: string): Promise<boolean> {
  if (!looksLikeCode(input)) return false;
  const [row] = await ctx.db.select({ id: signupInvitations.id }).from(signupInvitations)
    .where(and(eq(signupInvitations.codeHash, hashInviteCode(input)), usable(ctx))).limit(1);
  return Boolean(row);
}

/** Marks the code used by this new account. False if it was not usable (any more). */
export async function claimInviteCode(db: Database, ctx: { now?: () => Date }, input: string, userId: string): Promise<boolean> {
  if (!looksLikeCode(input)) return false;
  const claimed = await db.update(signupInvitations)
    .set({ usedAt: now(ctx), usedBy: userId })
    .where(and(eq(signupInvitations.codeHash, hashInviteCode(input)), usable(ctx)))
    .returning({ id: signupInvitations.id });
  return claimed.length === 1;
}

// ==================== Admin ====================

const createSchema = z.object({
  note: z.string().trim().max(80, 'Use 80 characters or fewer.').optional(),
  validDays: z.coerce.number().refine((d) => (INVITE_VALID_DAYS as readonly number[]).includes(d), 'Choose how long the code works.'),
});

export type CreateInviteResult =
  | { ok: true; code: string; expiresAt: Date }
  | { ok: false; code: 'NOT_ADMIN' }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: Partial<Record<string, string>> };

export async function createSignupInvitation(ctx: AuthContext, admin: SessionUser, rawInput: unknown, meta: RequestMeta): Promise<CreateInviteResult> {
  if (admin.role !== 'admin') return { ok: false, code: 'NOT_ADMIN' };
  const parsed = createSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fields: Partial<Record<string, string>> = {};
    for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
    return { ok: false, code: 'VALIDATION_FAILED', fields };
  }
  const code = generateInviteCode();
  const expiresAt = new Date(now(ctx).getTime() + parsed.data.validDays * 24 * 3600_000);
  await ctx.db.transaction(async (tx) => {
    const [row] = await tx.insert(signupInvitations).values({
      codeHash: hashInviteCode(code), note: parsed.data.note || null, createdBy: admin.id, expiresAt,
    }).returning({ id: signupInvitations.id });
    await tx.insert(auditLogs).values({
      actorId: admin.id, actorType: 'admin', action: 'signup_invitation.create', resourceType: 'signup_invitation', resourceId: row.id,
      newValue: { note: parsed.data.note || null, expiresAt: expiresAt.toISOString() }, ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
    });
  });
  return { ok: true, code, expiresAt };
}

export type InviteStatus = 'waiting' | 'used' | 'expired' | 'cancelled';
export type InviteRow = {
  id: string; note: string | null; status: InviteStatus; createdAt: Date; expiresAt: Date;
  usedAt: Date | null; usedByEmail: string | null; createdByEmail: string | null;
};

export async function listSignupInvitations(ctx: AuthContext, admin: SessionUser): Promise<InviteRow[] | null> {
  if (admin.role !== 'admin') return null;
  const rows = await ctx.db.select().from(signupInvitations).orderBy(desc(signupInvitations.createdAt)).limit(200);
  const ids = [...new Set(rows.flatMap((r) => [r.usedBy, r.createdBy]).filter((id): id is string => Boolean(id)))];
  const emails = new Map<string, string>();
  for (const id of ids) {
    const user = await ctx.db.query.users.findFirst({ where: eq(users.id, id), columns: { email: true } });
    if (user) emails.set(id, user.email);
  }
  const at = now(ctx);
  return rows.map((r) => ({
    id: r.id,
    note: r.note,
    status: r.usedAt ? 'used' : r.cancelledAt ? 'cancelled' : r.expiresAt <= at ? 'expired' : 'waiting',
    createdAt: r.createdAt,
    expiresAt: r.expiresAt,
    usedAt: r.usedAt,
    usedByEmail: r.usedBy ? emails.get(r.usedBy) ?? null : null,
    createdByEmail: r.createdBy ? emails.get(r.createdBy) ?? null : null,
  }));
}

export async function cancelSignupInvitation(ctx: AuthContext, admin: SessionUser, id: string, meta: RequestMeta): Promise<{ ok: boolean }> {
  if (admin.role !== 'admin' || !z.string().uuid().safeParse(id).success) return { ok: false };
  return ctx.db.transaction(async (tx) => {
    const cancelled = await tx.update(signupInvitations).set({ cancelledAt: now(ctx) })
      .where(and(eq(signupInvitations.id, id), usable(ctx))).returning({ id: signupInvitations.id });
    if (cancelled.length === 0) return { ok: false };
    await tx.insert(auditLogs).values({
      actorId: admin.id, actorType: 'admin', action: 'signup_invitation.cancel', resourceType: 'signup_invitation', resourceId: id,
      ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
    });
    return { ok: true };
  });
}
