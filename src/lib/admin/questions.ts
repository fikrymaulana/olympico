/**
 * Admin: platform administrators and the shared question bank (T-602a).
 *
 * - Admin accounts are created only from the command line (`npm run admin:create`);
 *   there is no public admin sign-up.
 * - Publication workflow: draft -> in_review -> approved -> published; published
 *   can be withdrawn (with a reason) and returned to draft.
 * - Publishing checks the content is complete and, for questions from a source
 *   paper, that a current rights grant allows students (ADR 0002, CONTENT_RIGHTS.md).
 * - Editing an approved or published question sends it back to review, so a
 *   change can never silently alter what children see.
 * - Every edit stores a version snapshot; every change is written to audit_logs.
 */

import { and, asc, count, desc, eq, ilike, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import {
  answerKeys,
  answerKeyVersions,
  answerVerification,
  auditLogs,
  questionAssets,
  contentRightsGrants,
  gradeLevels,
  questionChoices,
  questionLearningContent,
  questions,
  questionTopics,
  questionTranslations,
  questionVersions,
  sourcePapers,
  subjects,
  topics,
  users,
} from '@/lib/db/schema';
import type { AuthContext, RequestMeta, SessionUser } from '@/lib/auth/service';
import { hashPassword } from '@/lib/auth/password';
import { emailSchema, passwordSchema, fieldErrors, type FieldErrors } from '@/lib/auth/validation';
import { loadQuestionImages, type QuestionImage } from '@/lib/content/images';

const LOCALE = 'en';
const PAGE_SIZE = 25;
const now = (ctx: { now?: () => Date }) => (ctx.now ? ctx.now() : new Date());
const isUuid = (value: string) => z.string().uuid().safeParse(value).success;

export type PublicationStatus = 'draft' | 'in_review' | 'approved' | 'published' | 'withdrawn';

// ==================== Admin accounts ====================

const createAdminSchema = z.object({
  email: emailSchema,
  firstName: z.string().trim().min(1, 'Enter a first name.').max(60),
  lastName: z.string().trim().min(1, 'Enter a last name.').max(60),
  password: passwordSchema,
});

export type CreateAdminResult =
  | { ok: true; userId: string }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'EMAIL_IN_USE' };

/** For the command-line bootstrap only. Never exposed through the web app. */
export async function createAdmin(db: Database, rawInput: unknown): Promise<CreateAdminResult> {
  const parsed = createAdminSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;
  if (await db.query.users.findFirst({ where: eq(users.email, input.email) })) return { ok: false, code: 'EMAIL_IN_USE' };

  const at = new Date();
  const [user] = await db.insert(users).values({
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: 'admin',
    firstName: input.firstName,
    lastName: input.lastName,
    emailVerified: true,
    emailVerifiedAt: at,
  }).returning({ id: users.id });
  await db.insert(auditLogs).values({
    actorType: 'system', action: 'admin.create', resourceType: 'user', resourceId: user.id,
    newValue: { email: input.email, role: 'admin' }, metadata: { via: 'command line' },
  });
  return { ok: true, userId: user.id };
}

const isAdmin = (user: SessionUser | null | undefined): user is SessionUser => user?.role === 'admin';

// ==================== Question list ====================

export type QuestionFilters = {
  subject?: string; grade?: string; status?: string; q?: string; page?: number;
  /** A source paper id, or 'none' for questions without a paper (samples and platform content). */
  paper?: string;
  /** 'answer': the answer is not checked yet; 'topic': no topic chosen yet. */
  needs?: string;
};

export type PaperOption = { id: string; title: string };

/** Papers that have questions, for the question bank filter. */
export async function listPaperOptions(ctx: AuthContext, admin: SessionUser): Promise<PaperOption[]> {
  if (!isAdmin(admin)) return [];
  return ctx.db.selectDistinct({ id: sourcePapers.id, title: sourcePapers.title })
    .from(sourcePapers).innerJoin(questions, eq(questions.sourcePaperId, sourcePapers.id))
    .orderBy(asc(sourcePapers.title));
}

export type QuestionListRow = {
  id: string;
  stem: string;
  subject: string;
  grade: string;
  difficulty: string | null;
  status: PublicationStatus;
  isSample: boolean;
  verification: string | null;
  hasTopic: boolean;
  position: string | null; // "Section 1, question 4" for questions from a paper
  updatedAt: Date;
};

export async function listQuestions(
  ctx: AuthContext, admin: SessionUser, filters: QuestionFilters,
): Promise<{ rows: QuestionListRow[]; total: number; page: number; pages: number } | null> {
  if (!isAdmin(admin)) return null;
  const conditions = [];
  if (filters.subject === 'MA' || filters.subject === 'SC') conditions.push(eq(subjects.code, filters.subject));
  if (filters.grade && /^P[1-6]$/.test(filters.grade)) conditions.push(eq(gradeLevels.code, filters.grade as 'P1'));
  if (filters.status && ['draft', 'in_review', 'approved', 'published', 'withdrawn'].includes(filters.status)) {
    conditions.push(eq(questions.publicationStatus, filters.status as PublicationStatus));
  }
  const search = filters.q?.trim().slice(0, 100);
  if (search) conditions.push(ilike(questionTranslations.stemMd, `%${search.replace(/[%_\\]/g, (c) => `\\${c}`)}%`));
  if (filters.paper === 'none') conditions.push(sql`${questions.sourcePaperId} is null`);
  else if (filters.paper && isUuid(filters.paper)) conditions.push(eq(questions.sourcePaperId, filters.paper));
  const hasTopic = sql<boolean>`exists (select 1 from ${questionTopics} qt where qt.question_id = ${questions.id})`;
  if (filters.needs === 'answer') {
    conditions.push(sql`not exists (select 1 from ${answerVerification} av where av.question_id = ${questions.id} and av.state = 'verified')`);
  } else if (filters.needs === 'topic') {
    conditions.push(sql`not ${hasTopic}`);
  }
  const where = conditions.length ? and(...conditions) : undefined;
  const byPaper = Boolean(filters.paper && filters.paper !== 'none');

  const base = () => ctx.db
    .select({ id: questions.id })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, questions.gradeLevelId))
    .leftJoin(questionTranslations, and(eq(questionTranslations.questionId, questions.id), eq(questionTranslations.locale, LOCALE)));
  const [{ total }] = await ctx.db.select({ total: count() }).from(base().where(where).as('filtered'));
  const pages = Math.max(1, Math.ceil(Number(total) / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(filters.page ?? 1)), pages);

  const rows = await ctx.db
    .select({
      id: questions.id, stem: questionTranslations.stemMd, subject: subjects.name, grade: gradeLevels.code,
      difficulty: questions.difficulty, status: questions.publicationStatus, isSample: questions.isSample,
      verification: answerVerification.state, updatedAt: questions.updatedAt, hasTopic,
      section: questions.sourceSectionNumber, number: questions.sourceQuestionNumber,
    })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, questions.gradeLevelId))
    .leftJoin(questionTranslations, and(eq(questionTranslations.questionId, questions.id), eq(questionTranslations.locale, LOCALE)))
    .leftJoin(answerVerification, eq(answerVerification.questionId, questions.id))
    .where(where)
    // Within one paper, follow the paper's own order so admins can work through it question by question.
    .orderBy(...(byPaper
      ? [asc(questions.sourceSectionNumber), asc(questions.sourceQuestionNumber)]
      : [asc(subjects.sortOrder), asc(gradeLevels.level), desc(questions.updatedAt)]))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  return {
    rows: rows.map(({ section, number, ...r }) => ({
      ...r, stem: r.stem ?? '(no text)', subject: r.subject.en, hasTopic: Boolean(r.hasTopic),
      position: section && number ? `Section ${section}, question ${number}` : null,
    })),
    total: Number(total), page, pages,
  };
}

// ==================== Question detail ====================

export type QuestionDetail = {
  id: string;
  subject: string;
  grade: string;
  type: 'single_choice' | 'multiple_select' | 'numeric' | 'short_text';
  difficulty: 'easy' | 'medium' | 'hard' | null;
  status: PublicationStatus;
  isSample: boolean;
  currentVersion: number;
  stem: string;
  images: QuestionImage[];
  /** The written description of each picture (empty when none), keyed by image id. */
  imageDescriptions: Record<string, string>;
  choices: { label: string; text: string }[];
  correctLabels: string[];
  acceptedAnswers: string[];
  topicId: string | null;
  topicOptions: { id: string; name: string }[];
  hint: string;
  explanation: string;
  steps: string[];
  sourcePaper: null | {
    id: string; title: string; rightsForStudents: boolean;
    position: string | null; // "Section 1, question 4"
    nextQuestionId: string | null; // the next question of the same paper, in paper order
  };
  approvedAt: Date | null;
  publishedAt: Date | null;
  withdrawnReason: string | null;
  history: { action: string; at: Date; by: string | null; reason: string | null }[];
};

export async function rightsForStudents(db: Database, sourcePaperId: string): Promise<boolean> {
  const [row] = await db.select({ n: count() }).from(contentRightsGrants).where(and(
    eq(contentRightsGrants.sourcePaperId, sourcePaperId),
    inArray(contentRightsGrants.scope, ['enrolled_students', 'public']),
    sql`${contentRightsGrants.revokedAt} is null`,
    sql`(${contentRightsGrants.validFrom} is null or ${contentRightsGrants.validFrom} <= current_date)`,
    sql`(${contentRightsGrants.validTo} is null or ${contentRightsGrants.validTo} >= current_date)`,
  ));
  return Number(row.n) > 0;
}

/** The next question of a paper after (section, number), in the paper's order. */
async function nextInPaper(db: Database, paperId: string, section: number | null, number: number | null): Promise<string | null> {
  if (section === null || number === null) return null;
  const [next] = await db.select({ id: questions.id }).from(questions)
    .where(and(
      eq(questions.sourcePaperId, paperId),
      sql`(${questions.sourceSectionNumber}, ${questions.sourceQuestionNumber}) > (${section}, ${number})`,
    ))
    .orderBy(asc(questions.sourceSectionNumber), asc(questions.sourceQuestionNumber))
    .limit(1);
  return next?.id ?? null;
}

export async function getQuestionForEdit(ctx: AuthContext, admin: SessionUser, questionId: string): Promise<QuestionDetail | null> {
  if (!isAdmin(admin) || !isUuid(questionId)) return null;
  const [q] = await ctx.db
    .select({ question: questions, subject: subjects.name, grade: gradeLevels.code })
    .from(questions)
    .innerJoin(subjects, eq(subjects.id, questions.subjectId))
    .innerJoin(gradeLevels, eq(gradeLevels.id, questions.gradeLevelId))
    .where(eq(questions.id, questionId));
  if (!q) return null;
  const question = q.question;

  const [stem] = await ctx.db.select().from(questionTranslations).where(and(eq(questionTranslations.questionId, questionId), eq(questionTranslations.locale, LOCALE)));
  const choices = await ctx.db.select().from(questionChoices).where(eq(questionChoices.questionId, questionId)).orderBy(asc(questionChoices.sortOrder));
  const key = await ctx.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, questionId) });
  const learning = await ctx.db.select().from(questionLearningContent)
    .where(and(eq(questionLearningContent.questionId, questionId), eq(questionLearningContent.locale, LOCALE)))
    .orderBy(asc(questionLearningContent.position));
  const [topicLink] = await ctx.db.select().from(questionTopics).where(eq(questionTopics.questionId, questionId)).orderBy(desc(questionTopics.isPrimary)).limit(1);
  const topicOptions = await ctx.db.select({ id: topics.id, name: topics.name }).from(topics)
    .where(and(eq(topics.subjectId, question.subjectId), eq(topics.gradeLevelId, question.gradeLevelId))).orderBy(asc(topics.code));
  const paper = question.sourcePaperId ? await ctx.db.query.sourcePapers.findFirst({ where: eq(sourcePapers.id, question.sourcePaperId) }) : null;
  const history = await ctx.db
    .select({ action: auditLogs.action, at: auditLogs.createdAt, by: users.email, metadata: auditLogs.metadata })
    .from(auditLogs).leftJoin(users, eq(users.id, auditLogs.actorId))
    .where(and(eq(auditLogs.resourceType, 'question'), eq(auditLogs.resourceId, questionId)))
    .orderBy(desc(auditLogs.createdAt)).limit(20);

  return {
    id: question.id, subject: q.subject.en, grade: q.grade, type: question.questionType, difficulty: question.difficulty,
    status: question.publicationStatus, isSample: question.isSample, currentVersion: question.currentVersion,
    stem: stem?.stemMd ?? '',
    images: (await loadQuestionImages(ctx.db, [questionId])).get(questionId) ?? [],
    imageDescriptions: Object.fromEntries(
      (await ctx.db.select({ id: questionAssets.id, alt: questionAssets.altText }).from(questionAssets).where(eq(questionAssets.questionId, questionId)))
        .map((a) => [a.id, a.alt?.en ?? '']),
    ),
    choices: choices.map((c) => ({ label: c.label, text: c.text?.en ?? '' })),
    correctLabels: key?.correctChoiceLabels ?? [],
    acceptedAnswers: key?.acceptedAnswers ?? [],
    topicId: topicLink?.topicId ?? null,
    topicOptions: topicOptions.map((t) => ({ id: t.id, name: t.name.en })),
    hint: learning.find((l) => l.kind === 'hint')?.bodyMd ?? '',
    explanation: learning.find((l) => l.kind === 'explanation')?.bodyMd ?? '',
    steps: learning.filter((l) => l.kind === 'tutorial_step').map((l) => l.bodyMd),
    sourcePaper: paper ? {
      id: paper.id, title: paper.title, rightsForStudents: await rightsForStudents(ctx.db, paper.id),
      position: question.sourceSectionNumber && question.sourceQuestionNumber ? `Section ${question.sourceSectionNumber}, question ${question.sourceQuestionNumber}` : null,
      nextQuestionId: await nextInPaper(ctx.db, paper.id, question.sourceSectionNumber, question.sourceQuestionNumber),
    } : null,
    approvedAt: question.approvedAt, publishedAt: question.publishedAt, withdrawnReason: question.withdrawnReason,
    history: history.map((h) => ({ action: h.action, at: h.at, by: h.by, reason: (h.metadata as { reason?: string } | null)?.reason ?? null })),
  };
}

// ==================== Editing ====================

const editSchema = z.object({
  stem: z.string().trim().min(1, 'The question needs text.').max(2000),
  choices: z.record(z.string().trim().max(300)).default({}),
  correctLabel: z.string().max(4).optional(),
  acceptedAnswers: z.string().max(300).optional(), // comma-separated
  difficulty: z.enum(['easy', 'medium', 'hard', '']).default(''),
  topicId: z.string().uuid().or(z.literal('')).default(''),
  // Typed in the editor to create a topic (or reuse one with the same name) for this subject and grade.
  newTopic: z.string().trim().max(80, 'Keep the topic name under 80 characters.').default(''),
  // Description of each picture for screen readers, keyed by asset id.
  imageAlt: z.record(z.string().trim().max(300, 'Keep picture descriptions under 300 characters.')).default({}),
  hint: z.string().trim().max(1000).default(''),
  explanation: z.string().trim().max(2000).default(''),
  steps: z.array(z.string().trim().max(500)).max(10).default([]),
});

export type EditResult =
  | { ok: true; newVersion: number; sentBackToReview: boolean }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: FieldErrors }
  | { ok: false; code: 'NOT_FOUND' };

async function snapshot(db: Database, questionId: string) {
  const [stem] = await db.select().from(questionTranslations).where(eq(questionTranslations.questionId, questionId));
  const q = await db.query.questions.findFirst({ where: eq(questions.id, questionId) });
  const choices = await db.select({ label: questionChoices.label, text: questionChoices.text }).from(questionChoices).where(eq(questionChoices.questionId, questionId)).orderBy(asc(questionChoices.sortOrder));
  const key = await db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, questionId) });
  const learning = await db.select({ kind: questionLearningContent.kind, position: questionLearningContent.position, bodyMd: questionLearningContent.bodyMd })
    .from(questionLearningContent).where(eq(questionLearningContent.questionId, questionId)).orderBy(asc(questionLearningContent.kind), asc(questionLearningContent.position));
  const [topic] = await db.select({ topicId: questionTopics.topicId }).from(questionTopics).where(eq(questionTopics.questionId, questionId));
  const imageAlt = await db.select({ id: questionAssets.id, alt: questionAssets.altText }).from(questionAssets).where(eq(questionAssets.questionId, questionId)).orderBy(asc(questionAssets.sortOrder));
  return {
    stem: stem?.stemMd ?? '', difficulty: q?.difficulty ?? null, status: q?.publicationStatus, choices,
    correctChoiceLabels: key?.correctChoiceLabels ?? null, acceptedAnswers: key?.acceptedAnswers ?? null,
    learning, topicId: topic?.topicId ?? null, imageAlt,
  };
}

/** A topic with this name for the subject and grade (case ignored), or a new one with a generated unique code. */
async function findOrCreateTopic(db: Database, subjectId: string, gradeLevelId: string, name: string): Promise<string> {
  // Compared in code, not with SQL JSON operators: on the real PostgreSQL, JSON values are stored as strings (KI-095).
  const existing = await db.select({ id: topics.id, name: topics.name }).from(topics)
    .where(and(eq(topics.subjectId, subjectId), eq(topics.gradeLevelId, gradeLevelId)));
  const same = existing.find((t) => t.name.en?.trim().toLowerCase() === name.toLowerCase());
  if (same) return same.id;
  const [subject] = await db.select({ code: subjects.code }).from(subjects).where(eq(subjects.id, subjectId));
  const [grade] = await db.select({ code: gradeLevels.code }).from(gradeLevels).where(eq(gradeLevels.id, gradeLevelId));
  const slug = name.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24) || 'TOPIC';
  const base = `${subject.code}-${grade.code}-${slug}`;
  for (let n = 1; n < 100; n++) {
    const code = n === 1 ? base : `${base}-${n}`;
    const taken = await db.select({ id: topics.id }).from(topics).where(eq(topics.code, code)).limit(1);
    if (taken.length) continue;
    const [created] = await db.insert(topics).values({ subjectId, gradeLevelId, code, name: { en: name } }).returning({ id: topics.id });
    return created.id;
  }
  throw new Error('Could not find a free topic code.');
}

export async function updateQuestion(
  ctx: AuthContext, admin: SessionUser, questionId: string, rawInput: unknown, meta: RequestMeta,
): Promise<EditResult> {
  if (!isAdmin(admin) || !isUuid(questionId)) return { ok: false, code: 'NOT_FOUND' };
  const question = await ctx.db.query.questions.findFirst({ where: eq(questions.id, questionId) });
  if (!question) return { ok: false, code: 'NOT_FOUND' };
  const parsed = editSchema.safeParse(rawInput);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED', fields: fieldErrors(parsed.error) };
  const input = parsed.data;

  // Answer must make sense for the question type.
  const existingChoices = await ctx.db.select().from(questionChoices).where(eq(questionChoices.questionId, questionId));
  const assets = await ctx.db.select({ id: questionAssets.id }).from(questionAssets).where(eq(questionAssets.questionId, questionId));
  const isChoice = question.questionType === 'single_choice' || question.questionType === 'multiple_select';
  const fields: FieldErrors = {};
  let correctLabels: string[] | null = null;
  let accepted: string[] | null = null;
  if (isChoice) {
    // A choice may be left empty only when the question has pictures (choices drawn in the picture, as on many JISMO papers).
    for (const choice of existingChoices) {
      if (!(input.choices[choice.label] ?? '').trim() && assets.length === 0) fields[`choice_${choice.label}`] = `Choice ${choice.label} needs text.`;
    }
    if (!input.correctLabel || !existingChoices.some((c) => c.label === input.correctLabel)) fields.correctLabel = 'Choose the correct answer.';
    else correctLabels = [input.correctLabel];
  } else {
    accepted = (input.acceptedAnswers ?? '').split(',').map((a) => a.trim()).filter(Boolean);
    if (accepted.length === 0) fields.acceptedAnswers = 'Enter at least one accepted answer.';
  }
  if (input.topicId && !input.newTopic) {
    const topic = await ctx.db.query.topics.findFirst({ where: eq(topics.id, input.topicId) });
    if (!topic || topic.subjectId !== question.subjectId || topic.gradeLevelId !== question.gradeLevelId) fields.topicId = 'Choose a topic for this subject and grade.';
  }
  if (input.newTopic && input.newTopic.length < 3) fields.newTopic = 'Give the new topic a name of at least 3 characters.';
  for (const assetId of Object.keys(input.imageAlt)) {
    if (!assets.some((a) => a.id === assetId)) fields.imageAlt = 'A picture description does not belong to this question. Reload the page.';
  }
  if (Object.keys(fields).length) return { ok: false, code: 'VALIDATION_FAILED', fields };

  const at = now(ctx);
  const result = await ctx.db.transaction(async (tx) => {
    const db = tx as unknown as Database;
    const before = await snapshot(db, questionId);

    // Keep a snapshot of the version being replaced, if none exists yet.
    const existingVersion = await db.query.questionVersions.findFirst({
      where: and(eq(questionVersions.questionId, questionId), eq(questionVersions.versionNumber, question.currentVersion)),
    });
    if (!existingVersion) {
      await db.insert(questionVersions).values({ questionId, versionNumber: question.currentVersion, snapshot: before, changeReason: 'state before first admin edit' });
    }

    await db.update(questionTranslations).set({ stemMd: input.stem, origin: 'human', reviewStatus: 'approved', updatedAt: at })
      .where(and(eq(questionTranslations.questionId, questionId), eq(questionTranslations.locale, LOCALE)));
    for (const choice of existingChoices) {
      if (!isChoice) continue;
      const text = (input.choices[choice.label] ?? '').trim();
      await db.update(questionChoices).set({ text: text ? { en: text } : null }).where(eq(questionChoices.id, choice.id));
    }
    for (const [assetId, alt] of Object.entries(input.imageAlt)) {
      await db.update(questionAssets).set({ altText: alt ? { en: alt } : null })
        .where(and(eq(questionAssets.id, assetId), eq(questionAssets.questionId, questionId)));
    }

    const key = await db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, questionId) });
    const answerChanged = JSON.stringify(key?.correctChoiceLabels ?? null) !== JSON.stringify(correctLabels)
      || JSON.stringify(key?.acceptedAnswers ?? null) !== JSON.stringify(accepted);
    if (!key) {
      await db.insert(answerKeys).values({ questionId, correctChoiceLabels: correctLabels, acceptedAnswers: accepted });
    } else if (answerChanged) {
      const version = key.currentVersion + 1;
      await db.update(answerKeys).set({ correctChoiceLabels: correctLabels, acceptedAnswers: accepted, currentVersion: version, updatedAt: at }).where(eq(answerKeys.id, key.id));
      await db.insert(answerKeyVersions).values({ answerKeyId: key.id, versionNumber: version, correctChoiceLabels: correctLabels, acceptedAnswers: accepted, changedBy: admin.id, changeReason: 'admin edit' });
    }
    // An admin setting the answer is a human review (the importer's rule: verified only from a trusted key or a human).
    const verification = await db.query.answerVerification.findFirst({ where: eq(answerVerification.questionId, questionId) });
    const verified = { state: 'verified' as const, provenanceSource: 'human_review', provenanceReference: `admin ${admin.email}`, reviewedBy: admin.id, reviewedAt: at, updatedAt: at };
    if (!verification) await db.insert(answerVerification).values({ questionId, ...verified });
    else if (answerChanged || verification.state !== 'verified') await db.update(answerVerification).set(verified).where(eq(answerVerification.id, verification.id));

    // Learning content: hint 1, explanation 1, tutorial steps 1..n. Admin-written content is approved.
    const upsert = async (kind: 'hint' | 'explanation' | 'tutorial_step', position: number, bodyMd: string) => {
      const where = and(eq(questionLearningContent.questionId, questionId), eq(questionLearningContent.locale, LOCALE), eq(questionLearningContent.kind, kind), eq(questionLearningContent.position, position));
      const existing = await db.query.questionLearningContent.findFirst({ where });
      if (!bodyMd) { if (existing) await db.delete(questionLearningContent).where(where); return; }
      const values = { bodyMd, origin: 'human' as const, reviewStatus: 'approved' as const, reviewedBy: admin.id, reviewedAt: at, updatedAt: at };
      if (existing) await db.update(questionLearningContent).set(values).where(where);
      else await db.insert(questionLearningContent).values({ questionId, locale: LOCALE, kind, position, ...values });
    };
    await upsert('hint', 1, input.hint);
    await upsert('explanation', 1, input.explanation);
    const steps = input.steps.filter(Boolean);
    for (let i = 0; i < Math.max(steps.length, before.learning.filter((l) => l.kind === 'tutorial_step').length); i++) {
      await upsert('tutorial_step', i + 1, steps[i] ?? '');
    }

    const topicId = input.newTopic ? await findOrCreateTopic(db, question.subjectId, question.gradeLevelId, input.newTopic) : input.topicId;
    if (topicId) {
      await db.delete(questionTopics).where(eq(questionTopics.questionId, questionId));
      await db.insert(questionTopics).values({ questionId, topicId, isPrimary: true });
    }

    // Changing approved or published content sends it back for review.
    const sendBack = question.publicationStatus === 'approved' || question.publicationStatus === 'published';
    const newVersion = question.currentVersion + 1;
    await db.update(questions).set({
      difficulty: input.difficulty || null,
      currentVersion: newVersion,
      updatedAt: at,
      ...(sendBack ? { publicationStatus: 'in_review' as const, approvedBy: null, approvedAt: null, publishedAt: null } : {}),
    }).where(eq(questions.id, questionId));

    const after = await snapshot(db, questionId);
    await db.insert(questionVersions).values({ questionId, versionNumber: newVersion, snapshot: after, changedBy: admin.id, changeReason: 'admin edit' });
    await db.insert(auditLogs).values({
      actorId: admin.id, actorType: 'admin', action: 'question.update', resourceType: 'question', resourceId: questionId,
      previousValue: before, newValue: after, metadata: { sentBackToReview: sendBack, version: newVersion },
      ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
    });
    return { newVersion, sentBackToReview: sendBack };
  });
  return { ok: true, ...result };
}

// ==================== Publication workflow ====================

export type TransitionAction = 'submit_for_review' | 'approve' | 'publish' | 'withdraw' | 'return_to_draft';

const TRANSITIONS: Record<TransitionAction, { from: PublicationStatus[]; to: PublicationStatus }> = {
  submit_for_review: { from: ['draft'], to: 'in_review' },
  approve: { from: ['in_review'], to: 'approved' },
  publish: { from: ['approved'], to: 'published' },
  withdraw: { from: ['published', 'approved'], to: 'withdrawn' },
  return_to_draft: { from: ['in_review', 'approved', 'withdrawn'], to: 'draft' },
};

export function allowedActions(status: PublicationStatus): TransitionAction[] {
  return (Object.keys(TRANSITIONS) as TransitionAction[]).filter((a) => TRANSITIONS[a].from.includes(status));
}

export type TransitionResult =
  | { ok: true; status: PublicationStatus }
  | { ok: false; code: 'NOT_FOUND' | 'NOT_ALLOWED' | 'REASON_REQUIRED' }
  | { ok: false; code: 'NOT_READY'; problems: string[] };

/** Problems that block publishing; empty when the question can be published. */
export async function publishProblems(db: Database, questionId: string): Promise<string[]> {
  const q = await db.query.questions.findFirst({ where: eq(questions.id, questionId) });
  if (!q) return ['Question not found.'];
  const problems: string[] = [];
  const [stem] = await db.select().from(questionTranslations).where(and(eq(questionTranslations.questionId, questionId), eq(questionTranslations.locale, LOCALE)));
  if (!stem?.stemMd.trim()) problems.push('The question has no text.');
  const key = await db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, questionId) });
  if (q.questionType === 'single_choice' || q.questionType === 'multiple_select') {
    const choices = await db.select().from(questionChoices).where(eq(questionChoices.questionId, questionId));
    if (choices.length < 2) problems.push('A choice question needs at least two choices.');
    const [pictures] = await db.select({ n: count() }).from(questionAssets).where(eq(questionAssets.questionId, questionId));
    if (choices.some((c) => !c.text?.en?.trim() && !c.imageAssetId) && Number(pictures.n) === 0) problems.push('Every choice needs text or a picture.');
    if (!key?.correctChoiceLabels?.length || !key.correctChoiceLabels.every((l) => choices.some((c) => c.label === l))) problems.push('The correct answer is missing or is not one of the choices.');
  } else if (!key?.acceptedAnswers?.length) {
    problems.push('The question has no accepted answer.');
  }
  const verification = await db.query.answerVerification.findFirst({ where: eq(answerVerification.questionId, questionId) });
  if (verification?.state !== 'verified') problems.push('The answer has not been verified.');
  if (q.sourcePaperId && !(await rightsForStudents(db, q.sourcePaperId))) {
    problems.push('No current rights grant lets students see questions from this paper.');
  }
  return problems;
}

export async function transitionQuestion(
  ctx: AuthContext, admin: SessionUser, questionId: string, action: TransitionAction, reason: string | undefined, meta: RequestMeta,
): Promise<TransitionResult> {
  if (!isAdmin(admin) || !isUuid(questionId) || !(action in TRANSITIONS)) return { ok: false, code: 'NOT_FOUND' };
  const question = await ctx.db.query.questions.findFirst({ where: eq(questions.id, questionId) });
  if (!question) return { ok: false, code: 'NOT_FOUND' };
  const rule = TRANSITIONS[action];
  if (!rule.from.includes(question.publicationStatus)) return { ok: false, code: 'NOT_ALLOWED' };
  const cleanReason = reason?.trim().slice(0, 500) || undefined;
  if (action === 'withdraw' && !cleanReason) return { ok: false, code: 'REASON_REQUIRED' };
  if (action === 'approve' || action === 'publish') {
    const problems = await publishProblems(ctx.db, questionId);
    if (problems.length) return { ok: false, code: 'NOT_READY', problems };
  }

  const at = now(ctx);
  const changes: Partial<typeof questions.$inferInsert> = { publicationStatus: rule.to, updatedAt: at };
  if (action === 'approve') Object.assign(changes, { approvedBy: admin.id, approvedAt: at });
  if (action === 'publish') Object.assign(changes, { publishedAt: at, withdrawnReason: null });
  if (action === 'withdraw') Object.assign(changes, { withdrawnReason: cleanReason, publishedAt: null });
  if (action === 'return_to_draft') Object.assign(changes, { approvedBy: null, approvedAt: null, publishedAt: null });

  await ctx.db.transaction(async (tx) => {
    const updated = await tx.update(questions).set(changes)
      .where(and(eq(questions.id, questionId), eq(questions.publicationStatus, question.publicationStatus)))
      .returning({ id: questions.id });
    if (updated.length === 0) throw new Error('Question changed while updating; try again.');
    await tx.insert(auditLogs).values({
      actorId: admin.id, actorType: 'admin', action: `question.${action}`, resourceType: 'question', resourceId: questionId,
      previousValue: { status: question.publicationStatus }, newValue: { status: rule.to },
      metadata: cleanReason ? { reason: cleanReason } : null, ipAddress: meta.ip, userAgent: meta.userAgent?.slice(0, 300),
    });
  });
  return { ok: true, status: rule.to };
}
