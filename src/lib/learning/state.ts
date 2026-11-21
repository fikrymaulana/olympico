/**
 * Learning state in the database (T-402): spaced-repetition schedules,
 * adaptive difficulty level, and per-topic mastery. Uses the pure rules in
 * ./algorithms. Called inside the answer transaction so state never drifts
 * from the recorded answers.
 *
 * Answers from finished mock exams count too (owner decision 2026-11-21,
 * ADR 0013): they update review schedules and mastery, but not the adaptive
 * level, which only belongs to adaptive practice sessions.
 */

import { and, asc, desc, eq, gte, inArray, isNotNull, lte, or, sql } from 'drizzle-orm';
import type { Database } from '@/lib/db/types';
import {
  difficultyAdjustments,
  examAttempts,
  examSessions,
  practiceSessionItems,
  practiceSessions,
  questions,
  questionTopics,
  spacedRepetitionSchedules,
  userMastery,
} from '@/lib/db/schema';
import {
  masteryFrom,
  nextAdaptive,
  nextReview,
  NEW_ADAPTIVE_STATE,
  NEW_REVIEW_STATE,
  qualityFor,
  type Level,
} from './algorithms';
import { ADAPTIVE_CONFIG, MASTERY_CONFIG } from './config';

const DAY_MS = 24 * 3600_000;

export type Outcome = {
  userId: string;
  questionId: string;
  subjectId: string;
  gradeLevelId: string;
  isCorrect: boolean;
  usedHelp: boolean;
  adaptive: boolean;
  at: Date;
};

async function primaryTopicOf(db: Database, questionId: string): Promise<string | null> {
  const rows = await db
    .select({ topicId: questionTopics.topicId })
    .from(questionTopics)
    .where(eq(questionTopics.questionId, questionId))
    .orderBy(desc(questionTopics.isPrimary))
    .limit(1);
  return rows[0]?.topicId ?? null;
}

export async function getAdaptiveLevel(db: Database, userId: string, subjectId: string, gradeLevelId: string): Promise<Level> {
  const row = await db.query.difficultyAdjustments.findFirst({
    where: and(eq(difficultyAdjustments.userId, userId), eq(difficultyAdjustments.subjectId, subjectId), eq(difficultyAdjustments.gradeLevelId, gradeLevelId)),
  });
  return (row?.currentDifficulty as Level | undefined) ?? ADAPTIVE_CONFIG.startLevel;
}

/** Questions that are weak (last review failed) or due for review, most overdue first. */
export async function getWeakQuestionIds(db: Database, userId: string, now: Date): Promise<string[]> {
  const rows = await db
    .select({ questionId: spacedRepetitionSchedules.questionId })
    .from(spacedRepetitionSchedules)
    .where(and(
      eq(spacedRepetitionSchedules.userId, userId),
      eq(spacedRepetitionSchedules.isActive, true),
      or(
        and(eq(spacedRepetitionSchedules.repetitions, 0), sql`${spacedRepetitionSchedules.reviewCount} > 0`),
        lte(spacedRepetitionSchedules.nextReviewAt, now),
      ),
    ))
    .orderBy(asc(spacedRepetitionSchedules.nextReviewAt));
  return rows.map((r) => r.questionId);
}

export async function getDueQuestionIds(db: Database, userId: string, now: Date): Promise<Set<string>> {
  const rows = await db
    .select({ questionId: spacedRepetitionSchedules.questionId })
    .from(spacedRepetitionSchedules)
    .where(and(eq(spacedRepetitionSchedules.userId, userId), lte(spacedRepetitionSchedules.nextReviewAt, now)));
  return new Set(rows.map((r) => r.questionId));
}

export async function getRecentlySeenQuestionIds(db: Database, userId: string, now: Date): Promise<Set<string>> {
  const since = new Date(now.getTime() - ADAPTIVE_CONFIG.avoidRepeatWithinDays * DAY_MS);
  const rows = await db
    .select({ questionId: practiceSessionItems.questionId })
    .from(practiceSessionItems)
    .innerJoin(practiceSessions, eq(practiceSessions.id, practiceSessionItems.sessionId))
    .where(and(eq(practiceSessions.userId, userId), isNotNull(practiceSessionItems.answeredAt), gte(practiceSessionItems.answeredAt, since)));
  return new Set(rows.map((r) => r.questionId));
}

/** Updates spaced repetition, adaptive level (adaptive sessions only) and mastery. */
export async function recordOutcome(db: Database, outcome: Outcome): Promise<{ levelChange: null | 'up' | 'down'; level: Level | null }> {
  const topicId = await primaryTopicOf(db, outcome.questionId);

  // Spaced repetition (needs a topic; every question should have one).
  if (topicId) {
    const existing = await db.query.spacedRepetitionSchedules.findFirst({
      where: and(eq(spacedRepetitionSchedules.userId, outcome.userId), eq(spacedRepetitionSchedules.questionId, outcome.questionId)),
    });
    const next = nextReview(
      existing ? { easeFactor: existing.easeFactor, interval: existing.interval, repetitions: existing.repetitions, lapses: existing.lapses } : NEW_REVIEW_STATE,
      qualityFor(outcome),
    );
    const values = {
      easeFactor: next.easeFactor,
      interval: next.interval,
      repetitions: next.repetitions,
      lapses: next.lapses,
      nextReviewAt: new Date(outcome.at.getTime() + next.interval * DAY_MS),
      lastReviewAt: outcome.at,
      updatedAt: outcome.at,
    };
    if (existing) {
      await db.update(spacedRepetitionSchedules)
        .set({ ...values, reviewCount: existing.reviewCount + 1 })
        .where(eq(spacedRepetitionSchedules.id, existing.id));
    } else {
      await db.insert(spacedRepetitionSchedules).values({
        ...values, userId: outcome.userId, questionId: outcome.questionId, topicId, reviewCount: 1,
      });
    }
  }

  // Adaptive difficulty, only in adaptive sessions (ADR 0008).
  let levelChange: null | 'up' | 'down' = null;
  let level: Level | null = null;
  if (outcome.adaptive) {
    const key = and(
      eq(difficultyAdjustments.userId, outcome.userId),
      eq(difficultyAdjustments.subjectId, outcome.subjectId),
      eq(difficultyAdjustments.gradeLevelId, outcome.gradeLevelId),
    );
    const existing = await db.query.difficultyAdjustments.findFirst({ where: key });
    const state = existing
      ? { level: existing.currentDifficulty as Level, streakCorrect: existing.streakCorrect ?? 0, streakIncorrect: existing.streakIncorrect ?? 0 }
      : NEW_ADAPTIVE_STATE;
    const next = nextAdaptive(state, outcome.isCorrect);
    levelChange = next.changed;
    level = next.level;
    const reason = next.changed === 'up'
      ? `${ADAPTIVE_CONFIG.correctStreakToLevelUp} correct in a row`
      : next.changed === 'down' ? `${ADAPTIVE_CONFIG.wrongStreakToLevelDown} wrong in a row` : null;
    const history = [...(existing?.adjustmentHistory ?? [])];
    if (next.changed) history.push({ from: state.level, to: next.level, reason: reason!, timestamp: outcome.at.toISOString() });
    const values = {
      currentDifficulty: next.level,
      streakCorrect: next.streakCorrect,
      streakIncorrect: next.streakIncorrect,
      adjustmentReason: reason ?? existing?.adjustmentReason ?? null,
      adjustmentHistory: history.slice(-50),
      updatedAt: outcome.at,
    };
    if (existing) await db.update(difficultyAdjustments).set(values).where(key);
    else await db.insert(difficultyAdjustments).values({ ...values, userId: outcome.userId, subjectId: outcome.subjectId, gradeLevelId: outcome.gradeLevelId });
  }

  // Mastery for the question's topic, from the most recent attempts.
  if (topicId) {
    const practiceAnswers = await db
      .select({ isCorrect: practiceSessionItems.isCorrect, difficulty: questions.difficulty, hintsUsed: practiceSessionItems.hintsUsed, at: practiceSessionItems.answeredAt })
      .from(practiceSessionItems)
      .innerJoin(practiceSessions, eq(practiceSessions.id, practiceSessionItems.sessionId))
      .innerJoin(questionTopics, and(eq(questionTopics.questionId, practiceSessionItems.questionId), eq(questionTopics.topicId, topicId)))
      .innerJoin(questions, eq(questions.id, practiceSessionItems.questionId))
      .where(and(eq(practiceSessions.userId, outcome.userId), isNotNull(practiceSessionItems.answeredAt)));
    // Answered questions from finished mock exams (no hints exist in exams).
    const examAnswers = await db
      .select({ isCorrect: examAttempts.isCorrect, difficulty: questions.difficulty, at: examAttempts.answeredAt })
      .from(examAttempts)
      .innerJoin(examSessions, eq(examSessions.id, examAttempts.sessionId))
      .innerJoin(questionTopics, and(eq(questionTopics.questionId, examAttempts.questionId), eq(questionTopics.topicId, topicId)))
      .innerJoin(questions, eq(questions.id, examAttempts.questionId))
      .where(and(
        eq(examSessions.userId, outcome.userId),
        inArray(examSessions.status, ['completed', 'expired']),
        isNotNull(examAttempts.answeredAt),
        isNotNull(examAttempts.isCorrect),
      ));
    const attempts = [...practiceAnswers, ...examAnswers.map((a) => ({ ...a, hintsUsed: 0 }))]
      .sort((a, b) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0));
    const result = masteryFrom(attempts.map((a) => ({ isCorrect: Boolean(a.isCorrect), difficulty: a.difficulty, usedHelp: a.hintsUsed > 0 })));
    const correctCount = attempts.filter((a) => a.isCorrect).length;
    const values = {
      masteryScore: result.score ?? 0,
      masteryLevel: result.level ?? 'novice',
      totalAttempts: attempts.length,
      correctAttempts: correctCount,
      incorrectAttempts: attempts.length - correctCount,
      lastAttemptAt: outcome.at,
      // How much evidence the score rests on (0 to 1); below the minimum there is no score.
      confidenceScore: result.score === null ? 0 : result.window / MASTERY_CONFIG.windowAttempts,
      updatedAt: outcome.at,
    };
    const key = and(eq(userMastery.userId, outcome.userId), eq(userMastery.topicId, topicId));
    const existing = await db.query.userMastery.findFirst({ where: key });
    if (existing) await db.update(userMastery).set(values).where(key);
    else await db.insert(userMastery).values({ ...values, userId: outcome.userId, topicId, subjectId: outcome.subjectId });
  }

  return { levelChange, level };
}
