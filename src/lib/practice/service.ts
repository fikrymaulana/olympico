/**
 * Practice sessions (T-401).
 *
 * Scope: modes subject, topic and random; lengths 5/10/20/30; Easy, Medium or
 * Hard with nearest-level fill; immediate or end-of-session feedback; hints,
 * explanations and step-by-step tutorials with usage recorded; summary; 24-hour
 * inactivity expiry. Adaptive difficulty, weak-question and year modes come
 * with the learning-state engine (T-402).
 *
 * Answer keys never leave this module before the student has answered, and in
 * end-of-session mode not until the session is finished.
 */

import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import {
  answerKeys,
  contentRightsGrants,
  gradeLevels,
  practiceSessionItems,
  practiceSessions,
  questionChoices,
  questionLearningContent,
  questions,
  questionTopics,
  questionTranslations,
  studentProfiles,
  subjectGradeAvailability,
  subjects,
  topics,
} from '@/lib/db/schema';
import type { AuthContext, SessionUser } from '@/lib/auth/service';
import { PRACTICE_CONFIG } from '@/lib/learning/config';
import { gradeResponse, selectAdaptiveNext, selectQuestions, type Difficulty, type QuestionType, type StudentResponse } from './logic';
import { getAdaptiveLevel, getDueQuestionIds, getRecentlySeenQuestionIds, getWeakQuestionIds, recordOutcome } from '@/lib/learning/state';

const LOCALE = 'en';
const now = (ctx: AuthContext) => (ctx.now ? ctx.now() : new Date());

// ==================== Visibility ====================

/**
 * A question is visible to students when it is published AND it is either
 * the platform's own content (no source paper) or its source paper has a
 * current rights grant for students (docs/CONTENT_RIGHTS.md, ADR 0002).
 */
const studentVisible = () =>
  and(
    eq(questions.publicationStatus, 'published'),
    or(
      isNull(questions.sourcePaperId),
      sql`exists (select 1 from ${contentRightsGrants} g where g.source_paper_id = ${questions.sourcePaperId}
        and g.scope in ('enrolled_students', 'public') and g.revoked_at is null
        and (g.valid_from is null or g.valid_from <= current_date)
        and (g.valid_to is null or g.valid_to >= current_date))`,
    ),
  );

// ==================== Setup options ====================

export type PracticeOptions = {
  grade: string;
  subjects: {
    code: 'MA' | 'SC';
    name: string;
    questionCount: number;
    topics: { id: string; name: string; questionCount: number }[];
  }[];
};

async function getStudentGrade(db: Database, userId: string) {
  const rows = await db
    .select({ gradeLevelId: studentProfiles.gradeLevelId, grade: gradeLevels.code })
    .from(studentProfiles)
    .innerJoin(gradeLevels, eq(gradeLevels.id, studentProfiles.gradeLevelId))
    .where(eq(studentProfiles.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

async function getAvailableSubjects(db: Database, gradeLevelId: string) {
  return db
    .select({ id: subjects.id, code: subjects.code, name: subjects.name })
    .from(subjectGradeAvailability)
    .innerJoin(subjects, eq(subjects.id, subjectGradeAvailability.subjectId))
    .where(and(eq(subjectGradeAvailability.gradeLevelId, gradeLevelId), eq(subjectGradeAvailability.isAvailable, true)))
    .orderBy(asc(subjects.sortOrder));
}

export async function getPracticeOptions(ctx: AuthContext, userId: string): Promise<PracticeOptions | null> {
  const student = await getStudentGrade(ctx.db, userId);
  if (!student) return null;
  const available = await getAvailableSubjects(ctx.db, student.gradeLevelId);

  const result: PracticeOptions = { grade: student.grade, subjects: [] };
  for (const subject of available) {
    const visible = await ctx.db
      .select({ id: questions.id })
      .from(questions)
      .where(and(eq(questions.subjectId, subject.id), eq(questions.gradeLevelId, student.gradeLevelId), studentVisible()));
    const ids = visible.map((q) => q.id);
    const topicRows = ids.length
      ? await ctx.db
          .select({ id: topics.id, name: topics.name, count: sql<number>`count(*)::int` })
          .from(questionTopics)
          .innerJoin(topics, eq(topics.id, questionTopics.topicId))
          .where(inArray(questionTopics.questionId, ids))
          .groupBy(topics.id, topics.name)
          .orderBy(asc(topics.code))
      : [];
    result.subjects.push({
      code: subject.code,
      name: subject.name.en,
      questionCount: ids.length,
      topics: topicRows.map((t) => ({ id: t.id, name: t.name.en, questionCount: Number(t.count) })),
    });
  }
  return result;
}

// ==================== Start ====================

type PoolQuestion = { id: string; difficulty: Difficulty | null; version: number };

/** Student-visible questions for the given subjects and grade, optionally one topic. */
async function candidatePool(db: Database, subjectIds: string[], gradeLevelId: string, topicId: string | null): Promise<PoolQuestion[]> {
  if (subjectIds.length === 0) return [];
  const conditions = [inArray(questions.subjectId, subjectIds), eq(questions.gradeLevelId, gradeLevelId), studentVisible()];
  if (topicId) {
    conditions.push(sql`exists (select 1 from ${questionTopics} qt where qt.question_id = ${questions.id} and qt.topic_id = ${topicId})`);
  }
  return db
    .select({ id: questions.id, difficulty: questions.difficulty, version: questions.currentVersion })
    .from(questions)
    .where(and(...conditions));
}

export const startSchema = z
  .object({
    mode: z.enum(['subject', 'topic', 'random', 'weak'], { errorMap: () => ({ message: 'Choose what to practise.' }) }),
    subjectCode: z.enum(['MA', 'SC']).optional(),
    topicId: z.string().uuid().optional(),
    length: z.coerce.number().refine((n) => (PRACTICE_CONFIG.lengths as readonly number[]).includes(n), 'Choose 5, 10, 20 or 30 questions.'),
    difficulty: z.enum(['easy', 'medium', 'hard', 'adaptive'], { errorMap: () => ({ message: 'Choose a level.' }) }),
    feedback: z.enum(['immediate', 'end_of_session'], { errorMap: () => ({ message: 'Choose when to see answers.' }) }),
    hints: z.enum(['on', 'off']).default('on'),
  })
  ;

// Checks that depend on the chosen mode. Run on the raw input as well, so the
// student sees every problem at once even when other fields are invalid
// (Zod skips object refinements when a field fails).
function modeIssues(raw: unknown): Partial<Record<string, string>> {
  const value = (raw ?? {}) as Record<string, unknown>;
  const issues: Partial<Record<string, string>> = {};
  if (value.mode !== 'random' && !value.subjectCode) issues.subjectCode = 'Choose a subject.';
  if (value.mode === 'topic' && !value.topicId) issues.topicId = 'Choose a topic.';
  // Adaptive levels are kept per subject, so a mix of subjects cannot be adaptive.
  if (value.mode === 'random' && value.difficulty === 'adaptive') issues.difficulty = 'Adaptive works with one subject or topic. Pick a level for a random mix.';
  return issues;
}

export type StartResult =
  | { ok: true; sessionId: string; questionCount: number; requested: number }
  | { ok: false; code: 'VALIDATION_FAILED'; fields: Partial<Record<string, string>> }
  | { ok: false; code: 'NOT_A_STUDENT' | 'NO_QUESTIONS' | 'NO_WEAK_QUESTIONS' | 'NOT_AVAILABLE' };

export async function startPractice(ctx: AuthContext, user: SessionUser, rawInput: unknown): Promise<StartResult> {
  if (user.role !== 'student') return { ok: false, code: 'NOT_A_STUDENT' };
  const parsed = startSchema.safeParse(rawInput);
  const conditional = modeIssues(rawInput);
  if (!parsed.success || Object.keys(conditional).length > 0) {
    const fields: Partial<Record<string, string>> = { ...conditional };
    if (!parsed.success) for (const issue of parsed.error.issues) fields[String(issue.path[0] ?? 'form')] ??= issue.message;
    return { ok: false, code: 'VALIDATION_FAILED', fields };
  }
  const input = parsed.data;

  const student = await getStudentGrade(ctx.db, user.id);
  if (!student) return { ok: false, code: 'NOT_A_STUDENT' };
  const available = await getAvailableSubjects(ctx.db, student.gradeLevelId);
  const chosenSubject = input.subjectCode ? available.find((s) => s.code === input.subjectCode) : undefined;
  if (input.mode !== 'random' && !chosenSubject) return { ok: false, code: 'NOT_AVAILABLE' };
  const subjectIds = input.mode === 'random' ? available.map((s) => s.id) : [chosenSubject!.id];
  if (subjectIds.length === 0) return { ok: false, code: 'NOT_AVAILABLE' };

  if (input.mode === 'topic') {
    const topic = await ctx.db.query.topics.findFirst({ where: eq(topics.id, input.topicId!) });
    if (!topic || topic.subjectId !== chosenSubject!.id || topic.gradeLevelId !== student.gradeLevelId) {
      return { ok: false, code: 'NOT_AVAILABLE' };
    }
  }

  const candidates = await candidatePool(ctx.db, subjectIds, student.gradeLevelId, input.mode === 'topic' ? input.topicId! : null);
  let chosen: PoolQuestion[];
  if (input.mode === 'weak') {
    // Weak or due questions, most overdue first (docs/LEARNING_ALGORITHMS.md section 2).
    const weakOrder = await getWeakQuestionIds(ctx.db, user.id, now(ctx));
    const byId = new Map(candidates.map((q) => [q.id, q]));
    chosen = weakOrder.map((id) => byId.get(id)).filter((q): q is PoolQuestion => Boolean(q)).slice(0, input.length);
    if (chosen.length === 0) return { ok: false, code: 'NO_WEAK_QUESTIONS' };
  } else if (input.difficulty === 'adaptive') {
    // Adaptive: only the first question now; each next one is chosen after the previous answer.
    const level = await getAdaptiveLevel(ctx.db, user.id, chosenSubject!.id, student.gradeLevelId);
    const first = selectAdaptiveNext(candidates, level, {
      exclude: new Set(),
      due: await getDueQuestionIds(ctx.db, user.id, now(ctx)),
      seenRecently: await getRecentlySeenQuestionIds(ctx.db, user.id, now(ctx)),
    });
    chosen = first ? [first] : [];
  } else {
    chosen = selectQuestions(candidates, input.difficulty as Difficulty, input.length);
  }
  if (chosen.length === 0) return { ok: false, code: 'NO_QUESTIONS' };

  const startedAt = now(ctx);
  const sessionId = await ctx.db.transaction(async (tx) => {
    const [session] = await tx
      .insert(practiceSessions)
      .values({
        userId: user.id,
        locale: LOCALE,
        mode: input.mode,
        subjectId: input.mode === 'random' ? null : chosenSubject!.id,
        gradeLevelId: student.gradeLevelId,
        topicId: input.mode === 'topic' ? input.topicId : null,
        questionCount: input.length,
        difficultyMode: input.difficulty,
        feedbackMode: input.feedback,
        hintsEnabled: input.hints === 'on',
        startedAt,
        lastActivityAt: startedAt,
      })
      .returning({ id: practiceSessions.id });
    await tx.insert(practiceSessionItems).values(
      chosen.map((question, index) => ({
        sessionId: session.id,
        position: index + 1,
        questionId: question.id,
        questionVersion: question.version,
        difficultyAtSelection: question.difficulty,
      })),
    );
    return session.id;
  });
  const planned = input.difficulty === 'adaptive' && input.mode !== 'weak' ? Math.min(input.length, candidates.length) : chosen.length;
  return { ok: true, sessionId, questionCount: planned, requested: input.length };
}

// ==================== Content loading ====================

type QuestionContent = {
  type: QuestionType;
  stem: string;
  choices: { label: string; text: string }[];
  key: { correctChoiceLabels: string[] | null; acceptedAnswers: string[] | null };
  hint: string | null;
  explanation: string | null;
  steps: string[];
};

async function loadQuestions(db: Database, ids: string[]): Promise<Map<string, QuestionContent>> {
  const map = new Map<string, QuestionContent>();
  if (ids.length === 0) return map;
  const base = await db.select({ id: questions.id, type: questions.questionType }).from(questions).where(inArray(questions.id, ids));
  const stems = await db.select().from(questionTranslations)
    .where(and(inArray(questionTranslations.questionId, ids), eq(questionTranslations.locale, LOCALE)));
  const choices = await db.select().from(questionChoices).where(inArray(questionChoices.questionId, ids)).orderBy(asc(questionChoices.sortOrder));
  const keys = await db.select().from(answerKeys).where(inArray(answerKeys.questionId, ids));
  const learning = await db.select().from(questionLearningContent)
    .where(and(inArray(questionLearningContent.questionId, ids), eq(questionLearningContent.locale, LOCALE), eq(questionLearningContent.reviewStatus, 'approved')))
    .orderBy(asc(questionLearningContent.position));

  for (const q of base) {
    const key = keys.find((k) => k.questionId === q.id);
    const own = learning.filter((l) => l.questionId === q.id);
    map.set(q.id, {
      type: q.type,
      stem: stems.find((s) => s.questionId === q.id)?.stemMd ?? '',
      choices: choices.filter((c) => c.questionId === q.id).map((c) => ({ label: c.label, text: c.text?.en ?? '' })),
      key: { correctChoiceLabels: key?.correctChoiceLabels ?? null, acceptedAnswers: key?.acceptedAnswers ?? null },
      hint: own.find((l) => l.kind === 'hint')?.bodyMd ?? null,
      explanation: own.find((l) => l.kind === 'explanation')?.bodyMd ?? null,
      steps: own.filter((l) => l.kind === 'tutorial_step').map((l) => l.bodyMd),
    });
  }
  return map;
}

function describeAnswer(content: QuestionContent, labelsOrValue: { choiceLabels?: string[] | null; value?: string | null }): string {
  if (content.type === 'single_choice' || content.type === 'multiple_select') {
    const labels = labelsOrValue.choiceLabels ?? [];
    if (labels.length === 0) return 'No answer';
    return labels.map((label) => `${label}: ${content.choices.find((c) => c.label === label)?.text ?? ''}`).join(', ');
  }
  return labelsOrValue.value?.trim() || 'No answer';
}

const correctAnswerOf = (content: QuestionContent) =>
  describeAnswer(content, { choiceLabels: content.key.correctChoiceLabels, value: content.key.acceptedAnswers?.[0] });

// ==================== Session view ====================

async function loadOwnedSession(ctx: AuthContext, userId: string, sessionId: string) {
  if (!z.string().uuid().safeParse(sessionId).success) return null;
  const session = await ctx.db.query.practiceSessions.findFirst({
    where: and(eq(practiceSessions.id, sessionId), eq(practiceSessions.userId, userId)),
  });
  if (!session) return null;

  // 24-hour inactivity expiry (ADR 0008). Answers given so far are kept.
  const limitMs = PRACTICE_CONFIG.inactivityExpiryHours * 3600_000;
  if (session.status === 'in_progress' && now(ctx).getTime() - session.lastActivityAt.getTime() > limitMs) {
    await ctx.db.update(practiceSessions).set({ status: 'expired' }).where(eq(practiceSessions.id, session.id));
    return { ...session, status: 'expired' as const };
  }
  return session;
}

export type PracticeView = {
  sessionId: string;
  status: 'in_progress' | 'completed' | 'abandoned' | 'expired';
  feedbackMode: 'immediate' | 'end_of_session';
  total: number;
  requested: number;
  answered: number;
  correctSoFar: number | null; // null in end-of-session mode until finished
  current: null | {
    itemId: string;
    position: number;
    type: QuestionType;
    stem: string;
    choices: { label: string; text: string }[];
    hintAvailable: boolean;
    hintShown: string | null;
  };
};

export async function getPracticeView(ctx: AuthContext, userId: string, sessionId: string): Promise<PracticeView | null> {
  const session = await loadOwnedSession(ctx, userId, sessionId);
  if (!session) return null;
  const items = await ctx.db.select().from(practiceSessionItems)
    .where(eq(practiceSessionItems.sessionId, session.id)).orderBy(asc(practiceSessionItems.position));
  const answered = items.filter((i) => i.answeredAt);
  const next = session.status === 'in_progress' ? items.find((i) => !i.answeredAt) : undefined;

  let current: PracticeView['current'] = null;
  if (next) {
    const content = (await loadQuestions(ctx.db, [next.questionId])).get(next.questionId)!;
    current = {
      itemId: next.id,
      position: next.position,
      type: content.type,
      stem: content.stem,
      choices: content.choices,
      hintAvailable: session.hintsEnabled && content.hint !== null,
      hintShown: session.hintsEnabled && next.hintsUsed > 0 ? content.hint : null,
    };
  }
  return {
    sessionId: session.id,
    status: session.status,
    feedbackMode: session.feedbackMode,
    total: isAdaptive(session)
      ? Math.max(items.length, Math.min(session.questionCount, (await candidatePool(ctx.db, session.subjectId ? [session.subjectId] : [], session.gradeLevelId, session.topicId)).length))
      : items.length,
    requested: session.questionCount,
    answered: answered.length,
    correctSoFar: session.feedbackMode === 'immediate' || session.status !== 'in_progress' ? session.correctCount : null,
    current,
  };
}

const isAdaptive = (session: { difficultyMode: string; mode: string }) => session.difficultyMode === 'adaptive' && session.mode !== 'weak';

// ==================== Hints, answers, tutorials ====================

async function loadOpenItem(ctx: AuthContext, userId: string, sessionId: string, itemId: string) {
  const session = await loadOwnedSession(ctx, userId, sessionId);
  if (!session || session.status !== 'in_progress' || !z.string().uuid().safeParse(itemId).success) return null;
  const item = await ctx.db.query.practiceSessionItems.findFirst({
    where: and(eq(practiceSessionItems.id, itemId), eq(practiceSessionItems.sessionId, session.id)),
  });
  return item ? { session, item } : null;
}

export async function revealHint(ctx: AuthContext, userId: string, sessionId: string, itemId: string): Promise<{ hint: string } | null> {
  const open = await loadOpenItem(ctx, userId, sessionId, itemId);
  if (!open || open.item.answeredAt || !open.session.hintsEnabled) return null;
  const content = (await loadQuestions(ctx.db, [open.item.questionId])).get(open.item.questionId);
  if (!content?.hint) return null;
  await ctx.db.update(practiceSessionItems).set({ hintsUsed: 1 }).where(eq(practiceSessionItems.id, open.item.id));
  await ctx.db.update(practiceSessions).set({ lastActivityAt: now(ctx) }).where(eq(practiceSessions.id, open.session.id));
  return { hint: content.hint };
}

export type AnswerResult =
  | { ok: true; finished: boolean; feedback: null }
  | { ok: true; finished: boolean; feedback: { isCorrect: boolean; yourAnswer: string; correctAnswer: string; explanation: string | null; steps: string[]; levelChange: null | 'up' | 'down' } }
  | { ok: false; code: 'NOT_FOUND' | 'ALREADY_ANSWERED' | 'EMPTY_ANSWER' };

const responseSchema = z.object({
  choiceLabels: z.array(z.string().max(4)).max(10).optional(),
  value: z.string().max(100).optional(),
});

export async function submitAnswer(
  ctx: AuthContext, userId: string, sessionId: string, itemId: string, rawResponse: unknown,
): Promise<AnswerResult> {
  const open = await loadOpenItem(ctx, userId, sessionId, itemId);
  if (!open) return { ok: false, code: 'NOT_FOUND' };
  if (open.item.answeredAt) return { ok: false, code: 'ALREADY_ANSWERED' };
  const parsed = responseSchema.safeParse(rawResponse);
  const response: StudentResponse = parsed.success ? parsed.data : {};
  if (!(response.choiceLabels?.length || response.value?.trim())) return { ok: false, code: 'EMPTY_ANSWER' };

  const content = (await loadQuestions(ctx.db, [open.item.questionId])).get(open.item.questionId)!;
  const isCorrect = gradeResponse(content.type, content.key, response);
  const at = now(ctx);
  let levelChange: null | 'up' | 'down' = null;

  const finished = await ctx.db.transaction(async (tx) => {
    const updated = await tx.update(practiceSessionItems)
      .set({ response, isCorrect, answeredAt: at, explanationViewed: open.session.feedbackMode === 'immediate' })
      .where(and(eq(practiceSessionItems.id, open.item.id), isNull(practiceSessionItems.answeredAt)))
      .returning({ id: practiceSessionItems.id });
    if (updated.length === 0) return null; // answered concurrently

    // Learning state: spaced repetition, adaptive level, mastery (T-402).
    const question = await tx.query.questions.findFirst({ where: eq(questions.id, open.item.questionId) });
    const adaptive = isAdaptive(open.session);
    const learning = await recordOutcome(tx as unknown as Database, {
      userId,
      questionId: open.item.questionId,
      subjectId: question!.subjectId,
      gradeLevelId: open.session.gradeLevelId,
      isCorrect,
      usedHelp: open.item.hintsUsed > 0,
      adaptive,
      at,
    });
    levelChange = learning.levelChange;

    // Adaptive mode: choose the next question now, at the (possibly new) level.
    if (adaptive && open.session.subjectId) {
      const items = await tx.select({ questionId: practiceSessionItems.questionId, answeredAt: practiceSessionItems.answeredAt })
        .from(practiceSessionItems).where(eq(practiceSessionItems.sessionId, open.session.id));
      const pool = await candidatePool(tx as unknown as Database, [open.session.subjectId], open.session.gradeLevelId, open.session.topicId);
      const target = Math.min(open.session.questionCount, pool.length);
      if (items.length < target && items.every((i) => i.answeredAt)) {
        const next = selectAdaptiveNext(pool, learning.level ?? 'medium', {
          exclude: new Set(items.map((i) => i.questionId)),
          due: await getDueQuestionIds(tx as unknown as Database, userId, at),
          seenRecently: await getRecentlySeenQuestionIds(tx as unknown as Database, userId, at),
        });
        if (next) {
          await tx.insert(practiceSessionItems).values({
            sessionId: open.session.id, position: items.length + 1, questionId: next.id,
            questionVersion: next.version, difficultyAtSelection: next.difficulty,
          });
        }
      }
    }

    const remaining = await tx.select({ id: practiceSessionItems.id }).from(practiceSessionItems)
      .where(and(eq(practiceSessionItems.sessionId, open.session.id), isNull(practiceSessionItems.answeredAt)));
    await tx.update(practiceSessions).set({
      correctCount: sql`${practiceSessions.correctCount} + ${isCorrect ? 1 : 0}`,
      lastActivityAt: at,
      ...(remaining.length === 0 ? { status: 'completed' as const, completedAt: at } : {}),
    }).where(eq(practiceSessions.id, open.session.id));
    return remaining.length === 0;
  });
  if (finished === null) return { ok: false, code: 'ALREADY_ANSWERED' };

  if (open.session.feedbackMode === 'end_of_session') return { ok: true, finished, feedback: null };
  return {
    ok: true,
    finished,
    feedback: {
      isCorrect,
      yourAnswer: describeAnswer(content, response),
      correctAnswer: correctAnswerOf(content),
      explanation: content.explanation,
      steps: content.steps,
      levelChange,
    },
  };
}

/** Records how many tutorial steps the student opened (for learning analytics). */
export async function recordTutorialProgress(ctx: AuthContext, userId: string, sessionId: string, itemId: string, step: number): Promise<void> {
  const session = await loadOwnedSession(ctx, userId, sessionId);
  if (!session || !Number.isInteger(step) || step < 1 || step > 20 || !z.string().uuid().safeParse(itemId).success) return;
  await ctx.db.update(practiceSessionItems)
    .set({ tutorialStepsViewed: sql`greatest(${practiceSessionItems.tutorialStepsViewed}, ${step})`, explanationViewed: true })
    .where(and(eq(practiceSessionItems.id, itemId), eq(practiceSessionItems.sessionId, session.id), sql`${practiceSessionItems.answeredAt} is not null`));
}

// ==================== Summary ====================

export type PracticeSummary = {
  status: PracticeView['status'];
  answered: number;
  total: number;
  correct: number;
  items: {
    itemId: string;
    position: number;
    stem: string;
    answered: boolean;
    isCorrect: boolean | null;
    yourAnswer: string;
    correctAnswer: string;
    explanation: string | null;
    steps: string[];
  }[];
};

export async function getPracticeSummary(ctx: AuthContext, userId: string, sessionId: string): Promise<PracticeSummary | null> {
  const session = await loadOwnedSession(ctx, userId, sessionId);
  if (!session || session.status === 'in_progress') return null; // answers stay hidden until the end
  const items = await ctx.db.select().from(practiceSessionItems)
    .where(eq(practiceSessionItems.sessionId, session.id)).orderBy(asc(practiceSessionItems.position));
  const content = await loadQuestions(ctx.db, items.map((i) => i.questionId));
  return {
    status: session.status,
    answered: items.filter((i) => i.answeredAt).length,
    total: items.length,
    correct: items.filter((i) => i.isCorrect).length,
    items: items.map((item) => {
      const c = content.get(item.questionId)!;
      const response = (item.response ?? {}) as StudentResponse;
      return {
        itemId: item.id,
        position: item.position,
        stem: c.stem,
        answered: Boolean(item.answeredAt),
        isCorrect: item.isCorrect,
        yourAnswer: item.answeredAt ? describeAnswer(c, response) : 'Not answered',
        correctAnswer: correctAnswerOf(c),
        explanation: c.explanation,
        steps: c.steps,
      };
    }),
  };
}
