/**
 * Mock exams (T-601).
 *
 * The server owns the clock (spec Reconciliation R2 #7): the deadline is
 * stored on the session; it keeps running if the student disconnects; only a
 * pause allowed by the exam's pause policy moves it. Once the deadline has
 * passed, the next request closes the exam and no more answers are accepted.
 *
 * Answer keys never leave the server before the exam is finished, and after
 * that only as much as the exam's review mode allows.
 *
 * Answered questions count toward review schedules and topic mastery once the
 * exam is finished (ADR 0013); they do not change the adaptive practice level.
 *
 * Out of scope here: original-paper exams (need rights-cleared papers,
 * ADR 0002).
 */

import { and, asc, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '@/lib/db/types';
import {
  answerKeys,
  contentRightsGrants,
  examAttempts,
  examPapers,
  examQuestions,
  examSections,
  examSessions,
  examTimers,
  questionChoices,
  questionLearningContent,
  questions,
  questionTranslations,
  studentProfiles,
  subjectGradeAvailability,
  subjects,
} from '@/lib/db/schema';
import type { AuthContext, SessionUser } from '@/lib/auth/service';
import { gradeResponse, type QuestionType } from '@/lib/practice/logic';
import { recordOutcome } from '@/lib/learning/state';
import { loadQuestionImages, type QuestionImage } from '@/lib/content/images';

const LOCALE = 'en';
const now = (ctx: AuthContext) => (ctx.now ? ctx.now() : new Date());
const isUuid = (value: string) => z.string().uuid().safeParse(value).success;

// ==================== Listing ====================

export type ExamListItem = {
  paperId: string;
  title: string;
  subject: string;
  questionCount: number;
  durationMinutes: number | null;
  pausePolicy: 'not_allowed' | 'limited' | 'unlimited';
  maxPauses: number | null;
  reviewMode: 'score_only' | 'answers' | 'answers_and_explanations';
  latest: null | { sessionId: string; status: string; scorePercentage: number | null; completedAt: Date | null };
};

/** Every question in the paper must be visible to students (published, rights-cleared). */
const allQuestionsVisible = sql`not exists (
  select 1 from ${examSections} s
  join ${examQuestions} eq on eq.section_id = s.id
  join ${questions} q on q.id = eq.question_id
  where s.paper_id = ${examPapers.id}
    and (q.publication_status <> 'published'
      or (q.source_paper_id is not null and not exists (
        select 1 from ${contentRightsGrants} g where g.source_paper_id = q.source_paper_id
          and g.scope in ('enrolled_students', 'public') and g.revoked_at is null
          and (g.valid_from is null or g.valid_from <= current_date)
          and (g.valid_to is null or g.valid_to >= current_date)))))`;

export async function listExams(ctx: AuthContext, user: SessionUser): Promise<ExamListItem[] | null> {
  if (user.role !== 'student') return null;
  const [profile] = await ctx.db.select({ gradeLevelId: studentProfiles.gradeLevelId }).from(studentProfiles).where(eq(studentProfiles.userId, user.id));
  if (!profile) return null;

  const papers = await ctx.db
    .select({
      paperId: examPapers.id, title: examPapers.title, subject: subjects.name, questionCount: examPapers.totalQuestions,
      timerMode: examPapers.timerMode, durationMinutes: examPapers.totalDurationMinutes, pausePolicy: examPapers.pausePolicy,
      maxPauses: examPapers.maxPauses, reviewMode: examPapers.reviewMode,
    })
    .from(examPapers)
    .innerJoin(subjects, eq(subjects.id, examPapers.subjectId))
    .innerJoin(subjectGradeAvailability, and(eq(subjectGradeAvailability.subjectId, examPapers.subjectId), eq(subjectGradeAvailability.gradeLevelId, examPapers.gradeLevelId)))
    .where(and(eq(examPapers.status, 'published'), eq(examPapers.gradeLevelId, profile.gradeLevelId), eq(subjectGradeAvailability.isAvailable, true), allQuestionsVisible))
    .orderBy(asc(subjects.sortOrder), asc(examPapers.title));

  const sessions = papers.length
    ? await ctx.db.select().from(examSessions)
        .where(and(eq(examSessions.userId, user.id), inArray(examSessions.paperId, papers.map((p) => p.paperId))))
        .orderBy(desc(examSessions.createdAt))
    : [];

  return papers.map((p) => {
    const latest = sessions.find((s) => s.paperId === p.paperId);
    return {
      paperId: p.paperId, title: p.title, subject: p.subject.en, questionCount: p.questionCount,
      durationMinutes: p.timerMode === 'countdown' ? p.durationMinutes : null,
      pausePolicy: p.pausePolicy, maxPauses: p.maxPauses, reviewMode: p.reviewMode,
      latest: latest ? { sessionId: latest.id, status: latest.status, scorePercentage: latest.scorePercentage, completedAt: latest.completedAt } : null,
    };
  });
}

// ==================== Start ====================

export type StartExamResult = { ok: true; sessionId: string; resumed: boolean } | { ok: false; code: 'NOT_AVAILABLE' };

export async function startExam(ctx: AuthContext, user: SessionUser, paperId: string): Promise<StartExamResult> {
  if (!isUuid(paperId)) return { ok: false, code: 'NOT_AVAILABLE' };
  const available = await listExams(ctx, user);
  const paper = available?.find((p) => p.paperId === paperId);
  if (!paper) return { ok: false, code: 'NOT_AVAILABLE' };

  // Resume an unfinished attempt instead of starting a second one.
  const open = await ctx.db.query.examSessions.findFirst({
    where: and(eq(examSessions.userId, user.id), eq(examSessions.paperId, paperId), eq(examSessions.status, 'in_progress')),
  });
  if (open) {
    const reconciled = await loadSession(ctx, user.id, open.id);
    if (reconciled?.session.status === 'in_progress') return { ok: true, sessionId: open.id, resumed: true };
  }

  const items = await ctx.db
    .select({ questionId: examQuestions.questionId, sectionId: examQuestions.sectionId })
    .from(examQuestions)
    .innerJoin(examSections, eq(examSections.id, examQuestions.sectionId))
    .where(eq(examSections.paperId, paperId))
    .orderBy(asc(examSections.sortOrder), asc(examQuestions.sortOrder));
  if (items.length === 0) return { ok: false, code: 'NOT_AVAILABLE' };

  const startedAt = now(ctx);
  const deadline = paper.durationMinutes ? new Date(startedAt.getTime() + paper.durationMinutes * 60_000) : null;
  const sessionId = await ctx.db.transaction(async (tx) => {
    const [session] = await tx.insert(examSessions).values({
      paperId, userId: user.id, status: 'in_progress', startedAt, expiresAt: deadline, totalPoints: items.length,
    }).returning({ id: examSessions.id });
    await tx.insert(examTimers).values({
      sessionId: session.id, scope: 'overall', totalSeconds: (paper.durationMinutes ?? 0) * 60, remainingSeconds: (paper.durationMinutes ?? 0) * 60,
    });
    await tx.insert(examAttempts).values(items.map((item, index) => ({
      sessionId: session.id, questionId: item.questionId, sectionId: item.sectionId, questionOrder: index + 1,
    })));
    return session.id;
  });
  return { ok: true, sessionId, resumed: false };
}

// ==================== Session loading, clock and pause reconciliation ====================

async function loadSession(ctx: AuthContext, userId: string, sessionId: string) {
  if (!isUuid(sessionId)) return null;
  const session = await ctx.db.query.examSessions.findFirst({ where: and(eq(examSessions.id, sessionId), eq(examSessions.userId, userId)) });
  if (!session) return null;
  const paper = await ctx.db.query.examPapers.findFirst({ where: eq(examPapers.id, session.paperId) });
  const timer = await ctx.db.query.examTimers.findFirst({ where: and(eq(examTimers.sessionId, session.id), eq(examTimers.scope, 'overall')) });
  if (!paper || !timer) return null;
  const at = now(ctx);

  if (session.status === 'in_progress') {
    // A limited pause that ran past its allowance ends automatically; the extra time counts against the exam.
    if (timer.isPaused && timer.pausedAt && paper.pausePolicy === 'limited' && paper.maxPauseSecondsTotal !== null) {
      const allowance = Math.max(0, paper.maxPauseSecondsTotal - (timer.totalPausedSeconds ?? 0));
      if ((at.getTime() - timer.pausedAt.getTime()) / 1000 > allowance) {
        await endPause(ctx.db, session.id, timer, allowance, at);
        return loadSession(ctx, userId, sessionId);
      }
    }
    // Deadline passed (and not paused): close the exam.
    const deadline = await currentDeadline(ctx.db, session.id);
    if (deadline && !timer.isPaused && at >= deadline) {
      await finishExam(ctx.db, session.id, 'expired', at);
      return loadSession(ctx, userId, sessionId);
    }
  }
  return { session, paper, timer };
}

async function currentDeadline(db: Database, sessionId: string): Promise<Date | null> {
  const row = await db.query.examSessions.findFirst({ where: eq(examSessions.id, sessionId) });
  return row?.expiresAt ?? null;
}

async function endPause(db: Database, sessionId: string, timer: typeof examTimers.$inferSelect, creditSeconds: number, at: Date) {
  const credited = Math.max(0, Math.floor(creditSeconds));
  await db.update(examTimers).set({
    isPaused: false, pausedAt: null, totalPausedSeconds: (timer.totalPausedSeconds ?? 0) + credited, lastUpdatedAt: at,
  }).where(eq(examTimers.id, timer.id));
  await db.update(examSessions).set({
    expiresAt: sql`${examSessions.expiresAt} + make_interval(secs => ${credited})`, updatedAt: at,
  }).where(eq(examSessions.id, sessionId));
}

// ==================== State for the exam page ====================

export type ExamQuestionView = {
  attemptId: string;
  order: number;
  type: QuestionType;
  stem: string;
  images: QuestionImage[];
  choices: { label: string; text: string }[];
  answerLabel: string | null;
  answerText: string | null;
  flagged: boolean;
};

export type ExamState = {
  sessionId: string;
  title: string;
  status: 'in_progress' | 'completed' | 'expired' | 'abandoned' | 'registered';
  timed: boolean;
  remainingSeconds: number | null;
  paused: boolean;
  pausePolicy: 'not_allowed' | 'limited' | 'unlimited';
  pausesLeft: number | null; // null = unlimited or not allowed
  pauseSecondsLeft: number | null;
  questions: ExamQuestionView[]; // empty while paused
};

export async function getExamState(ctx: AuthContext, userId: string, sessionId: string): Promise<ExamState | null> {
  const loaded = await loadSession(ctx, userId, sessionId);
  if (!loaded) return null;
  const { session, paper, timer } = loaded;
  const at = now(ctx);
  const deadline = session.expiresAt;
  // While paused the clock is frozen at the moment the pause started.
  const clock = timer.isPaused && timer.pausedAt ? timer.pausedAt : at;
  const remainingSeconds = deadline ? Math.max(0, Math.round((deadline.getTime() - clock.getTime()) / 1000)) : null;

  let questionViews: ExamQuestionView[] = [];
  if (session.status === 'in_progress' && !timer.isPaused) {
    const attempts = await ctx.db.select().from(examAttempts).where(eq(examAttempts.sessionId, session.id)).orderBy(asc(examAttempts.questionOrder));
    const ids = attempts.map((a) => a.questionId);
    const base = await ctx.db.select({ id: questions.id, type: questions.questionType }).from(questions).where(inArray(questions.id, ids));
    const stems = await ctx.db.select().from(questionTranslations).where(and(inArray(questionTranslations.questionId, ids), eq(questionTranslations.locale, LOCALE)));
    const choices = await ctx.db.select().from(questionChoices).where(inArray(questionChoices.questionId, ids)).orderBy(asc(questionChoices.sortOrder));
    const images = await loadQuestionImages(ctx.db, ids);
    questionViews = attempts.map((a) => {
      const own = choices.filter((c) => c.questionId === a.questionId);
      return {
        attemptId: a.id,
        order: a.questionOrder,
        type: base.find((q) => q.id === a.questionId)!.type,
        stem: stems.find((s) => s.questionId === a.questionId)?.stemMd ?? '',
        images: images.get(a.questionId) ?? [],
        choices: own.map((c) => ({ label: c.label, text: c.text?.en ?? '' })),
        answerLabel: own.find((c) => c.id === a.selectedChoiceId)?.label ?? null,
        answerText: a.textAnswer,
        flagged: Boolean(a.isFlagged),
      };
    });
  }

  const limited = paper.pausePolicy === 'limited';
  return {
    sessionId: session.id,
    title: paper.title,
    status: session.status,
    timed: deadline !== null,
    remainingSeconds,
    paused: Boolean(timer.isPaused),
    pausePolicy: paper.pausePolicy,
    pausesLeft: limited && paper.maxPauses !== null ? Math.max(0, paper.maxPauses - timer.pauseCount) : null,
    pauseSecondsLeft: limited && paper.maxPauseSecondsTotal !== null ? Math.max(0, paper.maxPauseSecondsTotal - (timer.totalPausedSeconds ?? 0)) : null,
    questions: questionViews,
  };
}

// ==================== Answering, flagging, pausing ====================

type Refusal = 'NOT_FOUND' | 'CLOSED' | 'PAUSED';

async function openForAnswers(ctx: AuthContext, userId: string, sessionId: string): Promise<{ ok: true; sessionId: string } | { ok: false; code: Refusal }> {
  const loaded = await loadSession(ctx, userId, sessionId);
  if (!loaded) return { ok: false, code: 'NOT_FOUND' };
  if (loaded.session.status !== 'in_progress') return { ok: false, code: 'CLOSED' };
  if (loaded.timer.isPaused) return { ok: false, code: 'PAUSED' };
  return { ok: true, sessionId: loaded.session.id };
}

const answerSchema = z.object({ choiceLabel: z.string().max(4).optional(), value: z.string().max(100).optional() });

export async function saveExamAnswer(
  ctx: AuthContext, userId: string, sessionId: string, attemptId: string, raw: unknown,
): Promise<{ ok: true } | { ok: false; code: Refusal | 'INVALID' }> {
  const open = await openForAnswers(ctx, userId, sessionId);
  if (!open.ok) return open;
  if (!isUuid(attemptId)) return { ok: false, code: 'NOT_FOUND' };
  const parsed = answerSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'INVALID' };
  const attempt = await ctx.db.query.examAttempts.findFirst({ where: and(eq(examAttempts.id, attemptId), eq(examAttempts.sessionId, open.sessionId)) });
  if (!attempt) return { ok: false, code: 'NOT_FOUND' };

  let selectedChoiceId: string | null = null;
  if (parsed.data.choiceLabel) {
    const choice = await ctx.db.query.questionChoices.findFirst({
      where: and(eq(questionChoices.questionId, attempt.questionId), eq(questionChoices.label, parsed.data.choiceLabel)),
    });
    if (!choice) return { ok: false, code: 'INVALID' };
    selectedChoiceId = choice.id;
  }
  const textAnswer = parsed.data.value?.trim() || null;
  const at = now(ctx);
  await ctx.db.update(examAttempts).set({
    selectedChoiceId, textAnswer, answeredAt: selectedChoiceId || textAnswer ? at : null, updatedAt: at,
  }).where(eq(examAttempts.id, attempt.id));
  return { ok: true };
}

export async function setExamFlag(ctx: AuthContext, userId: string, sessionId: string, attemptId: string, flagged: boolean): Promise<{ ok: boolean }> {
  const open = await openForAnswers(ctx, userId, sessionId);
  if (!open.ok || !isUuid(attemptId)) return { ok: false };
  const updated = await ctx.db.update(examAttempts).set({ isFlagged: flagged })
    .where(and(eq(examAttempts.id, attemptId), eq(examAttempts.sessionId, open.sessionId))).returning({ id: examAttempts.id });
  return { ok: updated.length === 1 };
}

export async function pauseExam(ctx: AuthContext, userId: string, sessionId: string): Promise<{ ok: true } | { ok: false; code: Refusal | 'NOT_ALLOWED' | 'NO_PAUSES_LEFT' }> {
  const loaded = await loadSession(ctx, userId, sessionId);
  if (!loaded) return { ok: false, code: 'NOT_FOUND' };
  const { session, paper, timer } = loaded;
  if (session.status !== 'in_progress') return { ok: false, code: 'CLOSED' };
  if (timer.isPaused) return { ok: false, code: 'PAUSED' };
  if (paper.pausePolicy === 'not_allowed' || !session.expiresAt) return { ok: false, code: 'NOT_ALLOWED' };
  if (paper.pausePolicy === 'limited') {
    const countLeft = paper.maxPauses === null || timer.pauseCount < paper.maxPauses;
    const secondsLeft = paper.maxPauseSecondsTotal === null || (timer.totalPausedSeconds ?? 0) < paper.maxPauseSecondsTotal;
    if (!countLeft || !secondsLeft) return { ok: false, code: 'NO_PAUSES_LEFT' };
  }
  const at = now(ctx);
  await ctx.db.update(examTimers).set({ isPaused: true, pausedAt: at, pauseCount: timer.pauseCount + 1, lastUpdatedAt: at }).where(eq(examTimers.id, timer.id));
  return { ok: true };
}

export async function resumeExam(ctx: AuthContext, userId: string, sessionId: string): Promise<{ ok: boolean }> {
  const loaded = await loadSession(ctx, userId, sessionId);
  if (!loaded || loaded.session.status !== 'in_progress' || !loaded.timer.isPaused || !loaded.timer.pausedAt) return { ok: false };
  const { paper, timer, session } = loaded;
  const at = now(ctx);
  let credit = (at.getTime() - timer.pausedAt!.getTime()) / 1000;
  if (paper.pausePolicy === 'limited' && paper.maxPauseSecondsTotal !== null) {
    credit = Math.min(credit, Math.max(0, paper.maxPauseSecondsTotal - (timer.totalPausedSeconds ?? 0)));
  }
  await endPause(ctx.db, session.id, timer, credit, at);
  return { ok: true };
}

// ==================== Finishing and review ====================

async function finishExam(db: Database, sessionId: string, status: 'completed' | 'expired', at: Date) {
  await db.transaction(async (tx) => {
    const claimed = await tx.update(examSessions).set({ status, completedAt: at, updatedAt: at })
      .where(and(eq(examSessions.id, sessionId), eq(examSessions.status, 'in_progress'))).returning({ id: examSessions.id });
    if (claimed.length === 0) return; // already finished

    const attempts = await tx.select().from(examAttempts).where(eq(examAttempts.sessionId, sessionId));
    const ids = attempts.map((a) => a.questionId);
    const keys = await tx.select().from(answerKeys).where(inArray(answerKeys.questionId, ids));
    const types = await tx.select({ id: questions.id, type: questions.questionType }).from(questions).where(inArray(questions.id, ids));
    const choices = await tx.select().from(questionChoices).where(inArray(questionChoices.questionId, ids));

    let correct = 0; let incorrect = 0; let skipped = 0;
    for (const attempt of attempts) {
      const answered = Boolean(attempt.selectedChoiceId || attempt.textAnswer);
      const key = keys.find((k) => k.questionId === attempt.questionId);
      const label = choices.find((c) => c.id === attempt.selectedChoiceId)?.label;
      const isCorrect = answered && key
        ? gradeResponse(types.find((t) => t.id === attempt.questionId)!.type, key, { choiceLabels: label ? [label] : undefined, value: attempt.textAnswer ?? undefined })
        : false;
      if (!answered) skipped += 1; else if (isCorrect) correct += 1; else incorrect += 1;
      await tx.update(examAttempts).set({ isCorrect: answered ? isCorrect : null, pointsEarned: isCorrect ? 1 : 0 }).where(eq(examAttempts.id, attempt.id));
    }
    const total = attempts.length;
    await tx.update(examSessions).set({
      totalCorrect: correct, totalIncorrect: incorrect, totalSkipped: skipped, pointsEarned: correct, totalPoints: total,
      scorePercentage: total ? Math.round((correct / total) * 100) : 0,
    }).where(eq(examSessions.id, sessionId));
    await tx.update(examTimers).set({ isPaused: false, pausedAt: null, lastUpdatedAt: at }).where(eq(examTimers.sessionId, sessionId));

    // Answered questions feed review schedules and topic mastery (ADR 0013). Skipped ones do not.
    const [session] = await tx.select({ userId: examSessions.userId, subjectId: examPapers.subjectId, gradeLevelId: examPapers.gradeLevelId })
      .from(examSessions).innerJoin(examPapers, eq(examPapers.id, examSessions.paperId)).where(eq(examSessions.id, sessionId));
    const graded = await tx.select().from(examAttempts).where(eq(examAttempts.sessionId, sessionId)).orderBy(asc(examAttempts.questionOrder));
    for (const attempt of graded) {
      if (attempt.isCorrect === null || !attempt.answeredAt) continue;
      await recordOutcome(tx as unknown as Database, {
        userId: session.userId, questionId: attempt.questionId, subjectId: session.subjectId, gradeLevelId: session.gradeLevelId,
        isCorrect: attempt.isCorrect, usedHelp: false, adaptive: false, at: attempt.answeredAt,
      });
    }
  });
}

export async function submitExam(ctx: AuthContext, userId: string, sessionId: string): Promise<{ ok: boolean }> {
  const loaded = await loadSession(ctx, userId, sessionId);
  if (!loaded) return { ok: false };
  if (loaded.session.status === 'in_progress') await finishExam(ctx.db, loaded.session.id, 'completed', now(ctx));
  return { ok: true };
}

export type ExamReview = {
  title: string;
  status: 'completed' | 'expired';
  reviewMode: 'score_only' | 'answers' | 'answers_and_explanations';
  correct: number;
  incorrect: number;
  skipped: number;
  total: number;
  scorePercentage: number;
  items: null | {
    order: number;
    stem: string;
    images: QuestionImage[];
    yourAnswer: string;
    correctAnswer: string;
    isCorrect: boolean | null;
    explanation: string | null; // null unless review mode allows it
    steps: string[];
  }[];
};

export async function getExamReview(ctx: AuthContext, userId: string, sessionId: string): Promise<ExamReview | null> {
  const loaded = await loadSession(ctx, userId, sessionId);
  if (!loaded) return null;
  const { session, paper } = loaded;
  if (session.status !== 'completed' && session.status !== 'expired') return null;

  const base = {
    title: paper.title, status: session.status, reviewMode: paper.reviewMode,
    correct: session.totalCorrect ?? 0, incorrect: session.totalIncorrect ?? 0, skipped: session.totalSkipped ?? 0,
    total: session.totalPoints ?? 0, scorePercentage: session.scorePercentage ?? 0,
  };
  if (paper.reviewMode === 'score_only') return { ...base, items: null };

  const attempts = await ctx.db.select().from(examAttempts).where(eq(examAttempts.sessionId, session.id)).orderBy(asc(examAttempts.questionOrder));
  const ids = attempts.map((a) => a.questionId);
  const stems = await ctx.db.select().from(questionTranslations).where(and(inArray(questionTranslations.questionId, ids), eq(questionTranslations.locale, LOCALE)));
  const choices = await ctx.db.select().from(questionChoices).where(inArray(questionChoices.questionId, ids));
  const keys = await ctx.db.select().from(answerKeys).where(inArray(answerKeys.questionId, ids));
  const images = await loadQuestionImages(ctx.db, ids);
  const withExplanations = paper.reviewMode === 'answers_and_explanations';
  const learning = withExplanations
    ? await ctx.db.select().from(questionLearningContent).where(and(
        inArray(questionLearningContent.questionId, ids), eq(questionLearningContent.locale, LOCALE),
        eq(questionLearningContent.reviewStatus, 'approved'),
        or(eq(questionLearningContent.kind, 'explanation'), eq(questionLearningContent.kind, 'tutorial_step')),
      )).orderBy(asc(questionLearningContent.position))
    : [];

  const describe = (questionId: string, label: string | null | undefined, text: string | null | undefined) => {
    if (label) return `${label}: ${choices.find((c) => c.questionId === questionId && c.label === label)?.text?.en ?? ''}`;
    return text?.trim() || 'Not answered';
  };
  return {
    ...base,
    items: attempts.map((a) => {
      const key = keys.find((k) => k.questionId === a.questionId);
      const own = learning.filter((l) => l.questionId === a.questionId);
      return {
        order: a.questionOrder,
        stem: stems.find((s) => s.questionId === a.questionId)?.stemMd ?? '',
        images: images.get(a.questionId) ?? [],
        yourAnswer: describe(a.questionId, choices.find((c) => c.id === a.selectedChoiceId)?.label, a.textAnswer),
        correctAnswer: describe(a.questionId, key?.correctChoiceLabels?.[0], key?.acceptedAnswers?.[0]),
        isCorrect: a.isCorrect,
        explanation: withExplanations ? own.find((l) => l.kind === 'explanation')?.bodyMd ?? null : null,
        steps: withExplanations ? own.filter((l) => l.kind === 'tutorial_step').map((l) => l.bodyMd) : [],
      };
    }),
  };
}

