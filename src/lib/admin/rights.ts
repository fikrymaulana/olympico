/**
 * Admin: source papers and content rights grants (T-602b, ADR 0002,
 * docs/CONTENT_RIGHTS.md).
 *
 * - A source paper is one original paper (subject, grade, year, season,
 *   edition language, practice or past paper).
 * - A rights grant records who allows what: grant type, scope, rights holder,
 *   validity dates and evidence. Students see a paper's questions only while a
 *   current grant with scope enrolled_students or public exists, and only
 *   questions an admin has published.
 * - A grant wider than internal review must name the rights holder, have a
 *   grant type other than unknown, and describe the evidence.
 * - Grants are never edited or deleted: a wrong or ended grant is revoked
 *   (with a reason) and a new one recorded, so the history stays complete.
 * - Original PDFs are never handled here and never reach students.
 */

import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import {
  auditLogs, contentRightsGrants, gradeLevels, questions, sourcePapers, subjectGradeAvailability, subjects, users,
} from '@/lib/db/schema';
import type { AuthContext, RequestMeta, SessionUser } from '@/lib/auth/service';
import { fieldErrors, type FieldErrors } from '@/lib/auth/validation';

const isUuid = (value: string) => z.string().uuid().safeParse(value).success;
const isAdmin = (user: SessionUser | null | undefined): user is SessionUser => user?.role === 'admin';
const now = (ctx: { now?: () => Date }) => (ctx.now ? ctx.now() : new Date());
const today = (ctx: { now?: () => Date }) => now(ctx).toISOString().slice(0, 10);

export type GrantType = 'unknown' | 'owned' | 'licensed' | 'written_permission';
export type RightsScope = 'internal_review' | 'enrolled_students' | 'public';

async function audit(db: Database, admin: SessionUser, action: string, resourceType: string, resourceId: string, meta: RequestMeta, values: { newValue?: unknown; metadata?: unknown }) {
  await db.insert(auditLogs).values({
    actorId: admin.id, actorType: 'admin', action, resourceType, resourceId,
    newValue: values.newValue ?? null, metadata: values.metadata ?? null, ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
  });
}

/**
 * The SQL test for "this grant lets students see the paper today". The same
 * rule is used by practice, mock exams and the publish check; keep them equal.
 */
const studentGrantSql = sql`${contentRightsGrants.scope} in ('enrolled_students', 'public')
  and ${contentRightsGrants.revokedAt} is null
  and (${contentRightsGrants.validFrom} is null or ${contentRightsGrants.validFrom} <= current_date)
  and (${contentRightsGrants.validTo} is null or ${contentRightsGrants.validTo} >= current_date)`;

// ==================== Papers ====================

export type PaperRow = {
  id: string; title: string; subject: string; grade: string; year: number; season: 'spring' | 'autumn';
  editionLocale: string; isPracticePaper: boolean; questionCount: number; studentsMaySee: boolean;
};

export async function listPapers(ctx: AuthContext, admin: SessionUser): Promise<PaperRow[] | null> {
  if (!isAdmin(admin)) return null;
  const rows = await ctx.db
    .select({
      id: sourcePapers.id, title: sourcePapers.title, subject: subjects.name, grade: gradeLevels.code, year: sourcePapers.year,
      season: sourcePapers.season, editionLocale: sourcePapers.editionLocale, isPracticePaper: sourcePapers.isPracticePaper,
      questionCount: sql<number>`(select count(*)::int from ${questions} q where q.source_paper_id = ${sourcePapers.id})`,
      studentsMaySee: sql<boolean>`exists (select 1 from ${contentRightsGrants} where ${contentRightsGrants.sourcePaperId} = ${sourcePapers.id} and ${studentGrantSql})`,
    })
    .from(sourcePapers)
    .innerJoin(subjects, eq(subjects.id, sourcePapers.subjectId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, sourcePapers.gradeLevelId))
    .orderBy(asc(subjects.sortOrder), asc(gradeLevels.level), desc(sourcePapers.year), asc(sourcePapers.season));
  return rows.map((r) => ({ ...r, subject: r.subject.en, questionCount: Number(r.questionCount), studentsMaySee: Boolean(r.studentsMaySee) }));
}

const paperSchema = z.object({
  subjectCode: z.enum(['MA', 'SC'], { errorMap: () => ({ message: 'Choose a subject.' }) }),
  gradeCode: z.enum(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], { errorMap: () => ({ message: 'Choose a grade.' }) }),
  year: z.preprocess(
    (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
    z.number({ required_error: 'Enter the year of the paper, such as 2024.', invalid_type_error: 'Enter a year such as 2024.' })
      .int('Enter a year such as 2024.').min(2000, 'Enter a year from 2000.').max(2100, 'Enter a year before 2100.'),
  ),
  season: z.enum(['spring', 'autumn'], { errorMap: () => ({ message: 'Choose spring or autumn.' }) }),
  editionLocale: z.enum(['en', 'id'], { errorMap: () => ({ message: 'Choose the language of the paper.' }) }),
  isPracticePaper: z.boolean().default(false),
  title: z.string().trim().min(3, 'Give the paper a title of at least 3 characters.').max(160, 'Keep the title under 160 characters.'),
});

export type CreatePaperResult =
  | { ok: true; paperId: string }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'ALREADY_EXISTS'; paperId: string }
  | { ok: false; code: 'NOT_FOUND' };

export async function createPaper(ctx: AuthContext, admin: SessionUser, rawInput: unknown, meta: RequestMeta): Promise<CreatePaperResult> {
  if (!isAdmin(admin)) return { ok: false, code: 'NOT_FOUND' };
  const parsed = paperSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;
  const [pair] = await ctx.db
    .select({ subjectId: subjects.id, gradeLevelId: gradeLevels.id, available: subjectGradeAvailability.isAvailable })
    .from(subjects)
    .innerJoin(gradeLevels, eq(gradeLevels.code, input.gradeCode))
    .leftJoin(subjectGradeAvailability, and(eq(subjectGradeAvailability.subjectId, subjects.id), eq(subjectGradeAvailability.gradeLevelId, gradeLevels.id)))
    .where(eq(subjects.code, input.subjectCode));
  if (!pair?.available) return { ok: false, code: 'VALIDATION_FAILED', fields: { gradeCode: 'This subject is not offered at this grade.' } };

  const existing = await ctx.db.query.sourcePapers.findFirst({
    where: and(
      eq(sourcePapers.subjectId, pair.subjectId), eq(sourcePapers.gradeLevelId, pair.gradeLevelId), eq(sourcePapers.year, input.year),
      eq(sourcePapers.season, input.season), eq(sourcePapers.editionLocale, input.editionLocale), eq(sourcePapers.isPracticePaper, input.isPracticePaper),
    ),
  });
  if (existing) return { ok: false, code: 'ALREADY_EXISTS', paperId: existing.id };

  const paperId = await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const [paper] = await db.insert(sourcePapers).values({
      subjectId: pair.subjectId, gradeLevelId: pair.gradeLevelId, year: input.year, season: input.season,
      editionLocale: input.editionLocale, isPracticePaper: input.isPracticePaper, title: input.title,
    }).returning({ id: sourcePapers.id });
    await audit(db, admin, 'source_paper.create', 'source_paper', paper.id, meta, { newValue: input });
    return paper.id;
  });
  return { ok: true, paperId };
}

// ==================== One paper and its grants ====================

export type GrantRow = {
  id: string; grantType: GrantType; scope: RightsScope; rightsHolder: string | null; validFrom: string | null; validTo: string | null;
  notes: string | null; recordedBy: string | null; recordedAt: Date; revokedAt: Date | null;
  state: 'current' | 'not_yet' | 'expired' | 'revoked';
};

export type PaperDetail = PaperRow & { grants: GrantRow[]; publishedQuestions: number };

export async function getPaper(ctx: AuthContext, admin: SessionUser, paperId: string): Promise<PaperDetail | null> {
  if (!isAdmin(admin) || !isUuid(paperId)) return null;
  const paper = (await listPapers(ctx, admin))?.find((p) => p.id === paperId);
  if (!paper) return null;
  const rows = await ctx.db
    .select({ grant: contentRightsGrants, recordedBy: users.email })
    .from(contentRightsGrants)
    .leftJoin(users, eq(users.id, contentRightsGrants.recordedBy))
    .where(eq(contentRightsGrants.sourcePaperId, paperId))
    .orderBy(desc(contentRightsGrants.recordedAt));
  const day = today(ctx);
  const [published] = await ctx.db.select({ n: count() }).from(questions)
    .where(and(eq(questions.sourcePaperId, paperId), eq(questions.publicationStatus, 'published')));
  return {
    ...paper,
    publishedQuestions: Number(published.n),
    grants: rows.map(({ grant: g, recordedBy }) => ({
      id: g.id, grantType: g.grantType, scope: g.scope, rightsHolder: g.rightsHolder, validFrom: g.validFrom, validTo: g.validTo,
      notes: g.notes, recordedBy, recordedAt: g.recordedAt, revokedAt: g.revokedAt,
      state: g.revokedAt ? 'revoked' : g.validFrom && g.validFrom > day ? 'not_yet' : g.validTo && g.validTo < day ? 'expired' : 'current',
    })),
  };
}

const optionalDate = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-01-31.').or(z.literal('')).default('');

const grantSchema = z.object({
  grantType: z.enum(['unknown', 'owned', 'licensed', 'written_permission'], { errorMap: () => ({ message: 'Choose what kind of right this is.' }) }),
  scope: z.enum(['internal_review', 'enrolled_students', 'public'], { errorMap: () => ({ message: 'Choose who may see the content.' }) }),
  rightsHolder: z.string().trim().max(200, 'Keep this under 200 characters.').default(''),
  validFrom: optionalDate,
  validTo: optionalDate,
  evidence: z.string().trim().max(1000, 'Keep this under 1000 characters.').default(''),
});

export type GrantResult =
  | { ok: true; grantId: string }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'NOT_FOUND' };

export async function recordGrant(ctx: AuthContext, admin: SessionUser, paperId: string, rawInput: unknown, meta: RequestMeta): Promise<GrantResult> {
  if (!isAdmin(admin) || !isUuid(paperId)) return { ok: false, code: 'NOT_FOUND' };
  const paper = await ctx.db.query.sourcePapers.findFirst({ where: eq(sourcePapers.id, paperId) });
  if (!paper) return { ok: false, code: 'NOT_FOUND' };
  const parsed = grantSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;

  const fields: FieldErrors = {};
  if (input.validFrom && input.validTo && input.validTo < input.validFrom) fields.validTo = 'The end date is before the start date.';
  if (input.scope !== 'internal_review') {
    // Anything children or the public can see needs real, recorded permission (CONTENT_RIGHTS.md section 2).
    if (input.grantType === 'unknown') fields.grantType = 'Students may only see content with a known right: owned, licensed or written permission.';
    if (!input.rightsHolder) fields.rightsHolder = 'Name who holds the rights.';
    if (!input.evidence) fields.evidence = 'Describe the evidence and where the document is kept.';
  }
  if (Object.keys(fields).length) return { ok: false, code: 'VALIDATION_FAILED', fields };

  const grantId = await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const [grant] = await db.insert(contentRightsGrants).values({
      sourcePaperId: paperId, grantType: input.grantType, scope: input.scope, rightsHolder: input.rightsHolder || null,
      validFrom: input.validFrom || null, validTo: input.validTo || null, notes: input.evidence || null, recordedBy: admin.id,
    }).returning({ id: contentRightsGrants.id });
    await audit(db, admin, 'rights_grant.record', 'source_paper', paperId, meta, { newValue: { grantId: grant.id, ...input } });
    return grant.id;
  });
  return { ok: true, grantId };
}

export type RevokeResult = { ok: true } | { ok: false; code: 'NOT_FOUND' | 'ALREADY_REVOKED' | 'REASON_REQUIRED' };

export async function revokeGrant(ctx: AuthContext, admin: SessionUser, grantId: string, reason: string | undefined, meta: RequestMeta): Promise<RevokeResult> {
  if (!isAdmin(admin) || !isUuid(grantId)) return { ok: false, code: 'NOT_FOUND' };
  const cleanReason = reason?.trim().slice(0, 500);
  if (!cleanReason) return { ok: false, code: 'REASON_REQUIRED' };
  const grant = await ctx.db.query.contentRightsGrants.findFirst({ where: eq(contentRightsGrants.id, grantId) });
  if (!grant) return { ok: false, code: 'NOT_FOUND' };
  if (grant.revokedAt) return { ok: false, code: 'ALREADY_REVOKED' };
  await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    await db.update(contentRightsGrants).set({ revokedAt: now(ctx) }).where(eq(contentRightsGrants.id, grantId));
    await audit(db, admin, 'rights_grant.revoke', 'source_paper', grant.sourcePaperId, meta, { newValue: { grantId }, metadata: { reason: cleanReason } });
  });
  return { ok: true };
}
