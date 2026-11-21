/**
 * Admin: custom mock exam builder (T-602c, ADR 0010: admins only).
 *
 * - A new exam starts as a draft with one section and safe default rules.
 * - Rules and questions can change only while the exam is a draft. A published
 *   exam is fixed, because children may be part-way through it and their
 *   review uses its rules. To change one: move it back to draft (only if no
 *   one has started it) or make a copy.
 * - Publishing needs at least one question, and every question must be
 *   visible to students (published and, for source-paper questions, a current
 *   rights grant). The student list applies the same check, so a question
 *   withdrawn later hides the exam again.
 * - Every change is written to audit_logs.
 */

import { and, asc, count, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import {
  auditLogs,
  examPapers,
  examQuestions,
  examSections,
  examSessions,
  gradeLevels,
  questions,
  questionTranslations,
  subjectGradeAvailability,
  subjects,
  users,
} from '@/lib/db/schema';
import type { AuthContext, RequestMeta, SessionUser } from '@/lib/auth/service';
import { fieldErrors, type FieldErrors } from '@/lib/auth/validation';
import { rightsForStudents, type PublicationStatus } from './questions';

const LOCALE = 'en';
export const MAX_EXAM_QUESTIONS = 60;
const now = (ctx: { now?: () => Date }) => (ctx.now ? ctx.now() : new Date());
const isUuid = (value: string) => z.string().uuid().safeParse(value).success;
const isAdmin = (user: SessionUser | null | undefined): user is SessionUser => user?.role === 'admin';

export type ExamStatus = 'draft' | 'published' | 'archived';
type TimerMode = 'countdown' | 'untimed';
type PausePolicy = 'not_allowed' | 'limited' | 'unlimited';
type ReviewMode = 'score_only' | 'answers' | 'answers_and_explanations';

async function audit(db: Database, admin: SessionUser, action: string, paperId: string, meta: RequestMeta, values: {
  previousValue?: unknown; newValue?: unknown; metadata?: unknown;
}) {
  await db.insert(auditLogs).values({
    actorId: admin.id, actorType: 'admin', action, resourceType: 'exam_paper', resourceId: paperId,
    previousValue: values.previousValue ?? null, newValue: values.newValue ?? null, metadata: values.metadata ?? null,
    ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
  });
}

async function sessionCount(db: Database, paperId: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(examSessions).where(eq(examSessions.paperId, paperId));
  return Number(row.n);
}

async function mainSection(db: Database, paperId: string) {
  const [section] = await db.select().from(examSections).where(eq(examSections.paperId, paperId)).orderBy(asc(examSections.sortOrder)).limit(1);
  return section ?? null;
}

// ==================== List ====================

export type ExamListRow = {
  id: string; title: string; subject: string; grade: string; status: ExamStatus;
  questionCount: number; durationMinutes: number | null; timesStarted: number; updatedAt: Date;
};

export async function listExamPapers(ctx: AuthContext, admin: SessionUser): Promise<ExamListRow[] | null> {
  if (!isAdmin(admin)) return null;
  const rows = await ctx.db
    .select({
      id: examPapers.id, title: examPapers.title, subject: subjects.name, grade: gradeLevels.code, status: examPapers.status,
      questionCount: examPapers.totalQuestions, timerMode: examPapers.timerMode, durationMinutes: examPapers.totalDurationMinutes,
      updatedAt: examPapers.updatedAt,
    })
    .from(examPapers)
    .innerJoin(subjects, eq(subjects.id, examPapers.subjectId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, examPapers.gradeLevelId))
    .where(eq(examPapers.kind, 'custom'))
    .orderBy(asc(subjects.sortOrder), asc(gradeLevels.level), asc(examPapers.title));
  const ids = rows.map((r) => r.id);
  const started = ids.length
    ? await ctx.db.select({ paperId: examSessions.paperId, n: count() }).from(examSessions).where(inArray(examSessions.paperId, ids)).groupBy(examSessions.paperId)
    : [];
  return rows.map((r) => ({
    id: r.id, title: r.title, subject: r.subject.en, grade: r.grade, status: r.status, questionCount: r.questionCount,
    durationMinutes: r.timerMode === 'countdown' ? r.durationMinutes : null,
    timesStarted: Number(started.find((s) => s.paperId === r.id)?.n ?? 0), updatedAt: r.updatedAt,
  }));
}

// ==================== Create ====================

const createSchema = z.object({
  title: z.string().trim().min(3, 'Give the exam a title of at least 3 characters.').max(120, 'Keep the title under 120 characters.'),
  subjectCode: z.enum(['MA', 'SC'], { errorMap: () => ({ message: 'Choose a subject.' }) }),
  gradeCode: z.enum(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], { errorMap: () => ({ message: 'Choose a grade.' }) }),
});

export type CreateExamResult =
  | { ok: true; paperId: string }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'NOT_FOUND' };

export async function createExam(ctx: AuthContext, admin: SessionUser, rawInput: unknown, meta: RequestMeta): Promise<CreateExamResult> {
  if (!isAdmin(admin)) return { ok: false, code: 'NOT_FOUND' };
  const parsed = createSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;
  const [pair] = await ctx.db
    .select({ subjectId: subjects.id, gradeLevelId: gradeLevels.id, available: subjectGradeAvailability.isAvailable })
    .from(subjects)
    .innerJoin(gradeLevels, eq(gradeLevels.code, input.gradeCode))
    .leftJoin(subjectGradeAvailability, and(eq(subjectGradeAvailability.subjectId, subjects.id), eq(subjectGradeAvailability.gradeLevelId, gradeLevels.id)))
    .where(eq(subjects.code, input.subjectCode));
  if (!pair?.available) {
    return { ok: false, code: 'VALIDATION_FAILED', fields: { gradeCode: 'This subject is not offered at this grade.' } };
  }

  const paperId = await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const [paper] = await db.insert(examPapers).values({
      title: input.title, subjectId: pair.subjectId, gradeLevelId: pair.gradeLevelId, kind: 'custom', createdBy: admin.id,
      timerMode: 'countdown', totalDurationMinutes: 20, pausePolicy: 'not_allowed', reviewMode: 'answers_and_explanations',
      totalQuestions: 0, totalPoints: 0, status: 'draft',
    }).returning({ id: examPapers.id });
    await db.insert(examSections).values({ paperId: paper.id, title: 'Questions', sectionType: 'mixed', questionCount: 0, totalPoints: 0, sortOrder: 1 });
    await audit(db, admin, 'exam.create', paper.id, meta, { newValue: input });
    return paper.id;
  });
  return { ok: true, paperId };
}

// ==================== Detail ====================

export type ExamQuestionRow = { id: string; stem: string; difficulty: string | null; status: PublicationStatus; visibleToStudents: boolean };

export type ExamDetail = {
  id: string; title: string; description: string; instructions: string;
  subject: string; grade: string; status: ExamStatus; editable: boolean; timesStarted: number;
  timerMode: TimerMode; durationMinutes: number | null;
  pausePolicy: PausePolicy; maxPauses: number | null; pauseMinutesTotal: number | null;
  reviewMode: ReviewMode;
  selected: ExamQuestionRow[];
  available: ExamQuestionRow[];
  publishProblems: string[];
  history: { action: string; at: Date; by: string | null }[];
};

async function questionRows(db: Database, subjectId: string, gradeLevelId: string): Promise<ExamQuestionRow[]> {
  const rows = await db
    .select({ id: questions.id, stem: questionTranslations.stemMd, difficulty: questions.difficulty, status: questions.publicationStatus, sourcePaperId: questions.sourcePaperId })
    .from(questions)
    .leftJoin(questionTranslations, and(eq(questionTranslations.questionId, questions.id), eq(questionTranslations.locale, LOCALE)))
    .where(and(eq(questions.subjectId, subjectId), eq(questions.gradeLevelId, gradeLevelId)))
    .orderBy(asc(questions.difficulty), asc(questionTranslations.stemMd));
  const out: ExamQuestionRow[] = [];
  for (const r of rows) {
    const visible = r.status === 'published' && (!r.sourcePaperId || (await rightsForStudents(db, r.sourcePaperId)));
    out.push({ id: r.id, stem: r.stem ?? '(no text)', difficulty: r.difficulty, status: r.status, visibleToStudents: visible });
  }
  return out;
}

async function selectedIds(db: Database, paperId: string): Promise<string[]> {
  const rows = await db.select({ questionId: examQuestions.questionId }).from(examQuestions)
    .innerJoin(examSections, eq(examSections.id, examQuestions.sectionId))
    .where(eq(examSections.paperId, paperId))
    .orderBy(asc(examSections.sortOrder), asc(examQuestions.sortOrder));
  return rows.map((r) => r.questionId);
}

function examProblems(paper: typeof examPapers.$inferSelect, selected: ExamQuestionRow[]): string[] {
  const problems: string[] = [];
  if (selected.length === 0) problems.push('Add at least one question.');
  const hidden = selected.filter((q) => !q.visibleToStudents).length;
  if (hidden === 1) problems.push('1 question is not published to students.');
  if (hidden > 1) problems.push(`${hidden} questions are not published to students.`);
  if (paper.timerMode === 'countdown' && !(paper.totalDurationMinutes && paper.totalDurationMinutes > 0)) problems.push('Set how many minutes the exam lasts.');
  return problems;
}

export async function getExamForEdit(ctx: AuthContext, admin: SessionUser, paperId: string): Promise<ExamDetail | null> {
  if (!isAdmin(admin) || !isUuid(paperId)) return null;
  const [row] = await ctx.db
    .select({ paper: examPapers, subject: subjects.name, grade: gradeLevels.code })
    .from(examPapers)
    .innerJoin(subjects, eq(subjects.id, examPapers.subjectId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, examPapers.gradeLevelId))
    .where(and(eq(examPapers.id, paperId), eq(examPapers.kind, 'custom')));
  if (!row) return null;
  const { paper } = row;
  const all = await questionRows(ctx.db, paper.subjectId, paper.gradeLevelId);
  const ids = await selectedIds(ctx.db, paperId);
  const byId = new Map(all.map((q) => [q.id, q]));
  const selected = ids.map((id) => byId.get(id)).filter((q): q is ExamQuestionRow => Boolean(q));
  const history = await ctx.db
    .select({ action: auditLogs.action, at: auditLogs.createdAt, by: users.email })
    .from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(and(eq(auditLogs.resourceType, 'exam_paper'), eq(auditLogs.resourceId, paperId)))
    .orderBy(desc(auditLogs.createdAt)).limit(20);

  return {
    id: paper.id, title: paper.title, description: paper.description ?? '', instructions: paper.instructions ?? '',
    subject: row.subject.en, grade: row.grade, status: paper.status, editable: paper.status === 'draft',
    timesStarted: await sessionCount(ctx.db, paperId),
    timerMode: paper.timerMode, durationMinutes: paper.totalDurationMinutes,
    pausePolicy: paper.pausePolicy, maxPauses: paper.maxPauses,
    pauseMinutesTotal: paper.maxPauseSecondsTotal === null ? null : Math.round(paper.maxPauseSecondsTotal / 60),
    reviewMode: paper.reviewMode,
    selected,
    available: all.filter((q) => !ids.includes(q.id)),
    publishProblems: examProblems(paper, selected),
    history,
  };
}

// ==================== Settings ====================

const int = (min: number, max: number, message: string) =>
  z.preprocess((v) => (v === '' || v === null || v === undefined ? undefined : Number(v)), z.number({ invalid_type_error: message }).int(message).min(min, message).max(max, message).optional());

const settingsSchema = z.object({
  title: z.string().trim().min(3, 'Give the exam a title of at least 3 characters.').max(120, 'Keep the title under 120 characters.'),
  description: z.string().trim().max(300, 'Keep the description under 300 characters.').default(''),
  instructions: z.string().trim().max(1000, 'Keep the instructions under 1000 characters.').default(''),
  timerMode: z.enum(['countdown', 'untimed']),
  durationMinutes: int(1, 180, 'Enter a whole number of minutes from 1 to 180.'),
  pausePolicy: z.enum(['not_allowed', 'limited', 'unlimited']),
  maxPauses: int(1, 10, 'Enter a number of pauses from 1 to 10.'),
  pauseMinutesTotal: int(1, 60, 'Enter a total pause time from 1 to 60 minutes.'),
  reviewMode: z.enum(['score_only', 'answers', 'answers_and_explanations']),
});

export type ExamEditResult =
  | { ok: true }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'NOT_FOUND' | 'NOT_EDITABLE' };

async function draftPaper(ctx: AuthContext, admin: SessionUser, paperId: string) {
  if (!isAdmin(admin) || !isUuid(paperId)) return { error: 'NOT_FOUND' as const };
  const paper = await ctx.db.query.examPapers.findFirst({ where: and(eq(examPapers.id, paperId), eq(examPapers.kind, 'custom')) });
  if (!paper) return { error: 'NOT_FOUND' as const };
  if (paper.status !== 'draft') return { error: 'NOT_EDITABLE' as const };
  return { paper };
}

export async function updateExamSettings(ctx: AuthContext, admin: SessionUser, paperId: string, rawInput: unknown, meta: RequestMeta): Promise<ExamEditResult> {
  const found = await draftPaper(ctx, admin, paperId);
  if ('error' in found) return { ok: false, code: found.error! };
  const parsed = settingsSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;
  const fields: FieldErrors = {};
  if (input.timerMode === 'countdown' && input.durationMinutes === undefined) fields.durationMinutes = 'Enter how many minutes the exam lasts.';
  if (input.pausePolicy === 'limited') {
    if (input.maxPauses === undefined) fields.maxPauses = 'Enter how many pauses are allowed.';
    if (input.pauseMinutesTotal === undefined) fields.pauseMinutesTotal = 'Enter the total pause time in minutes.';
  }
  if (Object.keys(fields).length) return { ok: false, code: 'VALIDATION_FAILED', fields };

  const changes = {
    title: input.title,
    description: input.description || null,
    instructions: input.instructions || null,
    timerMode: input.timerMode,
    totalDurationMinutes: input.timerMode === 'countdown' ? input.durationMinutes! : null,
    pausePolicy: input.pausePolicy,
    maxPauses: input.pausePolicy === 'limited' ? input.maxPauses! : null,
    maxPauseSecondsTotal: input.pausePolicy === 'limited' ? input.pauseMinutesTotal! * 60 : null,
    reviewMode: input.reviewMode,
  };
  const { paper } = found;
  await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    await db.update(examPapers).set({ ...changes, updatedAt: now(ctx) }).where(eq(examPapers.id, paperId));
    const before = Object.fromEntries(Object.keys(changes).map((k) => [k, paper[k as keyof typeof paper]]));
    await audit(db, admin, 'exam.update_settings', paperId, meta, { previousValue: before, newValue: changes });
  });
  return { ok: true };
}

// ==================== Questions ====================

export async function setExamQuestions(ctx: AuthContext, admin: SessionUser, paperId: string, rawIds: unknown, meta: RequestMeta): Promise<ExamEditResult> {
  const found = await draftPaper(ctx, admin, paperId);
  if ('error' in found) return { ok: false, code: found.error! };
  const parsed = z.array(z.string().uuid()).max(MAX_EXAM_QUESTIONS, `An exam can have at most ${MAX_EXAM_QUESTIONS} questions.`).safeParse(rawIds);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: { questions: parsed.error.issues[0].message } };
  const ids = [...new Set(parsed.data)];
  const { paper } = found;
  if (ids.length) {
    const matching = await ctx.db.select({ id: questions.id }).from(questions)
      .where(and(inArray(questions.id, ids), eq(questions.subjectId, paper.subjectId), eq(questions.gradeLevelId, paper.gradeLevelId)));
    if (matching.length !== ids.length) return { ok: false, code: 'VALIDATION_FAILED', fields: { questions: 'Every question must be from this exam\'s subject and grade.' } };
  }

  const before = await selectedIds(ctx.db, paperId);
  await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    let section = await mainSection(db, paperId);
    if (!section) {
      [section] = await db.insert(examSections).values({ paperId, title: 'Questions', sectionType: 'mixed', questionCount: 0, totalPoints: 0, sortOrder: 1 }).returning();
    }
    await db.delete(examQuestions).where(eq(examQuestions.sectionId, section.id));
    if (ids.length) {
      await db.insert(examQuestions).values(ids.map((questionId, index) => ({ sectionId: section!.id, questionId, sortOrder: index + 1, points: 1 })));
    }
    await db.update(examSections).set({ questionCount: ids.length, totalPoints: ids.length }).where(eq(examSections.id, section.id));
    await db.update(examPapers).set({ totalQuestions: ids.length, totalPoints: ids.length, updatedAt: now(ctx) }).where(eq(examPapers.id, paperId));
    await audit(db, admin, 'exam.set_questions', paperId, meta, { previousValue: { questionIds: before }, newValue: { questionIds: ids } });
  });
  return { ok: true };
}

// ==================== Status ====================

export type ExamAction = 'publish' | 'archive' | 'return_to_draft';

export type ExamTransitionResult =
  | { ok: true; status: ExamStatus }
  | { ok: false; code: 'NOT_FOUND' | 'NOT_ALLOWED' | 'HAS_SESSIONS' }
  | { ok: false; code: 'NOT_READY'; problems: string[] };

export function allowedExamActions(status: ExamStatus): ExamAction[] {
  if (status === 'draft') return ['publish'];
  if (status === 'published') return ['archive', 'return_to_draft'];
  return ['publish', 'return_to_draft'];
}

export async function transitionExam(ctx: AuthContext, admin: SessionUser, paperId: string, action: ExamAction, meta: RequestMeta): Promise<ExamTransitionResult> {
  if (!isAdmin(admin) || !isUuid(paperId) || !['publish', 'archive', 'return_to_draft'].includes(action)) return { ok: false, code: 'NOT_FOUND' };
  const paper = await ctx.db.query.examPapers.findFirst({ where: and(eq(examPapers.id, paperId), eq(examPapers.kind, 'custom')) });
  if (!paper) return { ok: false, code: 'NOT_FOUND' };
  if (!allowedExamActions(paper.status).includes(action)) return { ok: false, code: 'NOT_ALLOWED' };

  let to: ExamStatus;
  if (action === 'publish') {
    const all = await questionRows(ctx.db, paper.subjectId, paper.gradeLevelId);
    const byId = new Map(all.map((q) => [q.id, q]));
    const selected = (await selectedIds(ctx.db, paperId)).map((id) => byId.get(id)).filter((q): q is ExamQuestionRow => Boolean(q));
    const problems = examProblems(paper, selected);
    if (problems.length) return { ok: false, code: 'NOT_READY', problems };
    to = 'published';
  } else if (action === 'archive') {
    to = 'archived';
  } else {
    if ((await sessionCount(ctx.db, paperId)) > 0) return { ok: false, code: 'HAS_SESSIONS' };
    to = 'draft';
  }

  const at = now(ctx);
  await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const updated = await db.update(examPapers)
      .set({ status: to, updatedAt: at, ...(to === 'published' ? { publishedAt: at } : {}) })
      .where(and(eq(examPapers.id, paperId), eq(examPapers.status, paper.status)))
      .returning({ id: examPapers.id });
    if (updated.length === 0) throw new Error('Exam changed while updating; try again.');
    await audit(db, admin, `exam.${action}`, paperId, meta, { previousValue: { status: paper.status }, newValue: { status: to } });
  });
  return { ok: true, status: to };
}

// ==================== Copy ====================

export async function duplicateExam(ctx: AuthContext, admin: SessionUser, paperId: string, meta: RequestMeta): Promise<{ ok: true; paperId: string } | { ok: false; code: 'NOT_FOUND' }> {
  if (!isAdmin(admin) || !isUuid(paperId)) return { ok: false, code: 'NOT_FOUND' };
  const paper = await ctx.db.query.examPapers.findFirst({ where: and(eq(examPapers.id, paperId), eq(examPapers.kind, 'custom')) });
  if (!paper) return { ok: false, code: 'NOT_FOUND' };
  const ids = await selectedIds(ctx.db, paperId);

  const copyId = await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const [copy] = await db.insert(examPapers).values({
      title: `Copy of ${paper.title}`.slice(0, 120), description: paper.description, instructions: paper.instructions,
      subjectId: paper.subjectId, gradeLevelId: paper.gradeLevelId, kind: 'custom', createdBy: admin.id,
      timerMode: paper.timerMode, totalDurationMinutes: paper.totalDurationMinutes,
      pausePolicy: paper.pausePolicy, maxPauses: paper.maxPauses, maxPauseSecondsTotal: paper.maxPauseSecondsTotal,
      reviewMode: paper.reviewMode, totalQuestions: ids.length, totalPoints: ids.length, status: 'draft',
    }).returning({ id: examPapers.id });
    const [section] = await db.insert(examSections).values({
      paperId: copy.id, title: 'Questions', sectionType: 'mixed', questionCount: ids.length, totalPoints: ids.length, sortOrder: 1,
    }).returning({ id: examSections.id });
    if (ids.length) {
      await db.insert(examQuestions).values(ids.map((questionId, index) => ({ sectionId: section.id, questionId, sortOrder: index + 1, points: 1 })));
    }
    await audit(db, admin, 'exam.create', copy.id, meta, { newValue: { copiedFrom: paperId } });
    await audit(db, admin, 'exam.copy', paperId, meta, { newValue: { copy: copy.id } });
    return copy.id;
  });
  return { ok: true, paperId: copyId };
}
