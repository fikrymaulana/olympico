/**
 * Families, child invitations and parental consent (T-302).
 *
 * Confirmed requirements: a parent invites each child by email; the child
 * accepts and chooses their own password; children cannot register on their
 * own (a student profile can only be created from an invitation, enforced by
 * the database). The parent gives consent when inviting (ADR 0009); it is held
 * on the invitation and becomes parental_consent rows when the child joins.
 *
 * The consent wording is a draft pending Indonesian legal review.
 */

import { and, eq, gt, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import {
  families,
  familyMemberships,
  childInvitations,
  parentalConsent,
  studentProfiles,
  users,
  gradeLevels,
  entitlements,
  subjects,
  subjectGradeAvailability,
} from '@/lib/db/schema';
import type { AuthContext, RequestMeta, SessionUser } from '@/lib/auth/service';
import { hashPassword } from '@/lib/auth/password';
import { generateToken, hashToken } from '@/lib/auth/tokens';
import { consumeRateLimit, RATE_LIMITS } from '@/lib/auth/rate-limit';
import { emailSchema, passwordSchema, fieldErrors, type FieldErrors } from '@/lib/auth/validation';
import { SUBJECT_AVAILABILITY } from '@/lib/db/seeds/reference';

/** 'Maths' or 'Maths and Science', following ADR 0005 (Science from Primary 2). */
export function subjectsForGrade(gradeCode: string): string {
  return SUBJECT_AVAILABILITY.SC.includes(gradeCode as never) ? 'Maths and Science' : 'Maths';
}

export const INVITATION_TTL_DAYS = 7; // US-1.2.2
export const MAX_PENDING_INVITATIONS = 10; // US-1.2.2
export const CONSENT_FORM_VERSION = '2026-11-21-draft';
export const CONSENT_PURPOSES = ['data_collection', 'learning_analytics', 'progress_reports'] as const;

const now = (ctx: AuthContext) => (ctx.now ? ctx.now() : new Date());

const nameSchema = (label: string) =>
  z.string().trim().min(1, `Enter your child's ${label}.`).max(60, `Keep the ${label} under 60 characters.`);

export const inviteSchema = z.object({
  firstName: nameSchema('first name'),
  lastName: nameSchema('last name'),
  email: emailSchema,
  gradeCode: z.enum(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], { errorMap: () => ({ message: "Choose your child's grade." }) }),
  consent: z.literal('on', { errorMap: () => ({ message: 'Please give consent so your child can use Olympico.' }) }),
});

export const acceptSchema = z.object({ password: passwordSchema });

// ==================== Family ====================

/** The parent's family, created on first use with the free plan. */
export async function ensureParentFamily(db: Database, parent: Pick<SessionUser, 'id' | 'lastName'>): Promise<string> {
  const existing = await db
    .select({ familyId: familyMemberships.familyId })
    .from(familyMemberships)
    .where(and(eq(familyMemberships.userId, parent.id), eq(familyMemberships.role, 'parent')))
    .limit(1);
  if (existing[0]) return existing[0].familyId;

  return db.transaction(async (tx) => {
    const [family] = await tx
      .insert(families)
      .values({ name: `${parent.lastName} family`, createdBy: parent.id })
      .returning({ id: families.id });
    await tx.insert(familyMemberships).values({ familyId: family.id, userId: parent.id, role: 'parent' });
    await tx.insert(entitlements).values({ familyId: family.id, planCode: 'free', source: 'signup_default' });
    return family.id;
  });
}

export type FamilyOverview = {
  children: { userId: string; firstName: string; lastName: string; email: string; grade: string }[];
  pending: { id: string; firstName: string; lastName: string; email: string; grade: string | null; expiresAt: Date }[];
};

export async function getFamilyOverview(ctx: AuthContext, parentId: string): Promise<FamilyOverview> {
  const membership = await ctx.db
    .select({ familyId: familyMemberships.familyId })
    .from(familyMemberships)
    .where(and(eq(familyMemberships.userId, parentId), eq(familyMemberships.role, 'parent')))
    .limit(1);
  if (!membership[0]) return { children: [], pending: [] };
  const familyId = membership[0].familyId;

  const children = await ctx.db
    .select({ userId: users.id, firstName: users.firstName, lastName: users.lastName, email: users.email, grade: gradeLevels.code })
    .from(studentProfiles)
    .innerJoin(users, eq(users.id, studentProfiles.userId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, studentProfiles.gradeLevelId))
    .where(and(eq(studentProfiles.familyId, familyId), eq(users.isActive, true)))
    .orderBy(users.firstName);

  const pending = await ctx.db
    .select({
      id: childInvitations.id,
      firstName: childInvitations.childFirstName,
      lastName: childInvitations.childLastName,
      email: childInvitations.childEmail,
      grade: gradeLevels.code,
      expiresAt: childInvitations.expiresAt,
    })
    .from(childInvitations)
    .leftJoin(gradeLevels, eq(gradeLevels.id, childInvitations.gradeLevelId))
    .where(and(eq(childInvitations.familyId, familyId), eq(childInvitations.status, 'pending'), gt(childInvitations.expiresAt, now(ctx))))
    .orderBy(childInvitations.createdAt);

  return { children, pending };
}

// ==================== Invite ====================

export type InviteResult =
  /** joinLink is set only when email is turned off (ADR 0016): the parent passes it on. */
  | { ok: true; joinLink?: string }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'NOT_A_PARENT' | 'EMAIL_IN_USE' | 'ALREADY_INVITED' | 'TOO_MANY_PENDING' }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

export async function inviteChild(ctx: AuthContext, parent: SessionUser, rawInput: unknown, meta: RequestMeta): Promise<InviteResult> {
  if (parent.role !== 'parent') return { ok: false, code: 'NOT_A_PARENT' };
  const parsed = inviteSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;

  const limit = await consumeRateLimit(ctx.db, `invite:user:${parent.id}`, RATE_LIMITS.invitePerParent);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };

  // The parent is signed in and rate-limited, so saying an address is taken is acceptable here.
  const existingUser = await ctx.db.query.users.findFirst({ where: eq(users.email, input.email) });
  if (existingUser) return { ok: false, code: 'EMAIL_IN_USE' };

  const familyId = await ensureParentFamily(ctx.db, parent);
  const pending = await ctx.db
    .select({ email: childInvitations.childEmail })
    .from(childInvitations)
    .where(and(eq(childInvitations.familyId, familyId), eq(childInvitations.status, 'pending'), gt(childInvitations.expiresAt, now(ctx))));
  if (pending.some((row) => row.email === input.email)) return { ok: false, code: 'ALREADY_INVITED' };
  if (pending.length >= MAX_PENDING_INVITATIONS) return { ok: false, code: 'TOO_MANY_PENDING' };

  const grade = await ctx.db.query.gradeLevels.findFirst({ where: eq(gradeLevels.code, input.gradeCode) });
  const token = generateToken();
  const givenAt = now(ctx);
  await ctx.db.insert(childInvitations).values({
    familyId,
    invitedBy: parent.id,
    childEmail: input.email,
    childFirstName: input.firstName,
    childLastName: input.lastName,
    gradeLevelId: grade?.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(givenAt.getTime() + INVITATION_TTL_DAYS * 24 * 3600_000),
    consentFormVersion: CONSENT_FORM_VERSION,
    consentPurposes: [...CONSENT_PURPOSES],
    consentGivenAt: givenAt,
    consentIpAddress: meta.ip,
    consentUserAgent: meta.userAgent?.slice(0, 300),
  });

  const joinLink = `${ctx.appUrl}/join?token=${encodeURIComponent(token)}`;
  // Email turned off: the parent sees the link once and opens it on the child's device.
  if (!ctx.mailer) return { ok: true, joinLink };

  await ctx.mailer.send({
    to: input.email,
    subject: `${parent.firstName} invited you to Olympico`,
    text: [
      `Hi ${input.firstName},`,
      '',
      `${parent.firstName} ${parent.lastName} set up a Olympico account for you to practise ${subjectsForGrade(input.gradeCode)}.`,
      'Open this link to choose your password and start:',
      joinLink,
      '',
      `The link works for ${INVITATION_TTL_DAYS} days.`,
    ].join('\n'),
  });
  return { ok: true };
}

export async function cancelInvitation(ctx: AuthContext, parent: SessionUser, invitationId: string): Promise<{ ok: boolean }> {
  if (parent.role !== 'parent' || !z.string().uuid().safeParse(invitationId).success) return { ok: false };
  const familyIds = (
    await ctx.db
      .select({ familyId: familyMemberships.familyId })
      .from(familyMemberships)
      .where(and(eq(familyMemberships.userId, parent.id), eq(familyMemberships.role, 'parent')))
  ).map((row) => row.familyId);
  if (familyIds.length === 0) return { ok: false };

  const updated = await ctx.db
    .update(childInvitations)
    .set({ status: 'cancelled', respondedAt: now(ctx) })
    .where(and(
      eq(childInvitations.id, invitationId),
      eq(childInvitations.status, 'pending'),
      inArray(childInvitations.familyId, familyIds),
    ))
    .returning({ id: childInvitations.id });
  return { ok: updated.length === 1 };
}

// ==================== Accept ====================

export type InvitationPreview = { childFirstName: string; childEmail: string; parentFirstName: string; grade: string | null };

async function findOpenInvitation(ctx: AuthContext, rawToken: unknown) {
  if (typeof rawToken !== 'string' || rawToken.length < 20 || rawToken.length > 100) return null;
  const invitation = await ctx.db.query.childInvitations.findFirst({
    where: eq(childInvitations.tokenHash, hashToken(rawToken)),
  });
  if (!invitation || invitation.status !== 'pending' || invitation.expiresAt <= now(ctx)) return null;
  return invitation;
}

export async function previewInvitation(ctx: AuthContext, rawToken: unknown): Promise<InvitationPreview | null> {
  const invitation = await findOpenInvitation(ctx, rawToken);
  if (!invitation) return null;
  const parent = await ctx.db.query.users.findFirst({ where: eq(users.id, invitation.invitedBy) });
  const grade = invitation.gradeLevelId
    ? await ctx.db.query.gradeLevels.findFirst({ where: eq(gradeLevels.id, invitation.gradeLevelId) })
    : undefined;
  return {
    childFirstName: invitation.childFirstName,
    childEmail: invitation.childEmail,
    parentFirstName: parent?.firstName ?? 'Your parent',
    grade: grade?.code ?? null,
  };
}

export type AcceptResult =
  | { ok: true; userId: string }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'INVALID_OR_EXPIRED' | 'EMAIL_IN_USE' }
  | { ok: false; code: 'RATE_LIMITED'; retryAfterSeconds: number };

export async function acceptInvitation(ctx: AuthContext, rawToken: unknown, rawInput: unknown, meta: RequestMeta): Promise<AcceptResult> {
  const limit = await consumeRateLimit(ctx.db, `accept:ip:${meta.ip}`, RATE_LIMITS.acceptInvitePerIp);
  if (!limit.allowed) return { ok: false, code: 'RATE_LIMITED', retryAfterSeconds: limit.retryAfterSeconds };

  const parsed = acceptSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };

  const invitation = await findOpenInvitation(ctx, rawToken);
  if (!invitation || !invitation.gradeLevelId || !invitation.consentGivenAt || !invitation.consentFormVersion) {
    return { ok: false, code: 'INVALID_OR_EXPIRED' };
  }
  const taken = await ctx.db.query.users.findFirst({ where: eq(users.email, invitation.childEmail) });
  if (taken) return { ok: false, code: 'EMAIL_IN_USE' };

  const passwordHash = await hashPassword(parsed.data.password);
  const acceptedAt = now(ctx);

  const userId = await ctx.db.transaction(async (tx) => {
    // Claim the invitation first so two simultaneous accepts cannot both succeed.
    const claimed = await tx
      .update(childInvitations)
      .set({ status: 'accepted', respondedAt: acceptedAt })
      .where(and(eq(childInvitations.id, invitation.id), eq(childInvitations.status, 'pending')))
      .returning({ id: childInvitations.id });
    if (claimed.length === 0) return null;

    const [child] = await tx
      .insert(users)
      .values({
        email: invitation.childEmail,
        passwordHash,
        role: 'student',
        firstName: invitation.childFirstName,
        lastName: invitation.childLastName,
        emailVerified: true, // the child proved access by opening the emailed link
        emailVerifiedAt: acceptedAt,
      })
      .returning({ id: users.id });

    await tx.insert(familyMemberships).values({ familyId: invitation.familyId, userId: child.id, role: 'child' });
    await tx.insert(studentProfiles).values({
      userId: child.id,
      familyId: invitation.familyId,
      gradeLevelId: invitation.gradeLevelId!,
      invitationId: invitation.id,
    });
    await tx.insert(parentalConsent).values(
      (invitation.consentPurposes ?? [...CONSENT_PURPOSES]).map((purpose) => ({
        childId: child.id,
        parentId: invitation.invitedBy,
        familyId: invitation.familyId,
        consentType: purpose,
        consentFormVersion: invitation.consentFormVersion!,
        status: 'granted' as const,
        grantedAt: invitation.consentGivenAt!,
        ipAddress: invitation.consentIpAddress,
        userAgent: invitation.consentUserAgent,
      })),
    );
    return child.id;
  });

  if (!userId) return { ok: false, code: 'INVALID_OR_EXPIRED' };
  return { ok: true, userId };
}

// ==================== Student home ====================

export type StudentHome = { grade: string; subjects: { code: 'MA' | 'SC'; name: string }[] };

/** The student's grade and the subjects offered at it (ADR 0005: Science from P2). */
export async function getStudentHome(ctx: AuthContext, userId: string): Promise<StudentHome | null> {
  const profile = await ctx.db
    .select({ gradeLevelId: studentProfiles.gradeLevelId, grade: gradeLevels.code })
    .from(studentProfiles)
    .innerJoin(gradeLevels, eq(gradeLevels.id, studentProfiles.gradeLevelId))
    .where(eq(studentProfiles.userId, userId))
    .limit(1);
  if (!profile[0]) return null;
  const rows = await ctx.db
    .select({ code: subjects.code, name: subjects.name, sortOrder: subjects.sortOrder })
    .from(subjectGradeAvailability)
    .innerJoin(subjects, eq(subjects.id, subjectGradeAvailability.subjectId))
    .where(and(eq(subjectGradeAvailability.gradeLevelId, profile[0].gradeLevelId), eq(subjectGradeAvailability.isAvailable, true)))
    .orderBy(subjects.sortOrder);
  return { grade: profile[0].grade, subjects: rows.map((row) => ({ code: row.code, name: row.name.en })) };
}
