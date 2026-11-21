/**
 * Progress views (T-501 parents, T-305 students).
 *
 * Shows only what is recorded: practice sessions, answers, review schedule,
 * adaptive level and provisional topic mastery (ADR 0008). A parent can see
 * only children in their own family; a student sees only their own progress.
 * Nothing here is a prediction or a grade.
 */

import { and, count, desc, eq, gte, isNotNull, sql } from 'drizzle-orm';
import type { Database } from '@/lib/db/types';
import {
  difficultyAdjustments,
  familyMemberships,
  gradeLevels,
  practiceSessionItems,
  practiceSessions,
  studentProfiles,
  subjects,
  topics,
  userMastery,
  users,
} from '@/lib/db/schema';
import type { AuthContext, SessionUser } from '@/lib/auth/service';
import { getWeakQuestionIds } from '@/lib/learning/state';
import { MASTERY_CONFIG } from '@/lib/learning/config';

const DAY_MS = 24 * 3600_000;

export type ChildProgress = {
  child: { id: string; firstName: string; lastName: string; grade: string };
  lastSevenDays: { questionsAnswered: number; correct: number; sessions: number };
  allTime: { questionsAnswered: number; correct: number };
  reviewDue: number;
  recentSessions: {
    id: string;
    startedAt: Date;
    subject: string;
    mode: string;
    difficulty: string;
    status: string;
    answered: number;
    total: number;
    correct: number;
  }[];
  levels: { subject: string; level: string; lastChange: { from: string; to: string; reason: string; at: string } | null }[];
  topics: { subject: string; topic: string; attempts: number; score: number | null; level: string | null }[];
};

/** Child ids the parent may see: children in families where the parent is a parent member. */
async function isParentOf(db: Database, parentId: string, childId: string): Promise<boolean> {
  const rows = await db
    .select({ id: studentProfiles.userId })
    .from(studentProfiles)
    .innerJoin(familyMemberships, and(eq(familyMemberships.familyId, studentProfiles.familyId), eq(familyMemberships.role, 'parent')))
    .where(and(eq(studentProfiles.userId, childId), eq(familyMemberships.userId, parentId), eq(familyMemberships.isActive, true)))
    .limit(1);
  return rows.length === 1;
}

const MODE_LABEL: Record<string, string> = {
  subject: 'Whole subject', topic: 'One topic', random: 'Random mix', weak: 'Review', year: 'By year',
};

export async function getChildProgress(ctx: AuthContext, parent: SessionUser, childId: string): Promise<ChildProgress | null> {
  if (parent.role !== 'parent' || !/^[0-9a-f-]{36}$/i.test(childId)) return null;
  if (!(await isParentOf(ctx.db, parent.id, childId))) return null;
  return buildProgress(ctx, childId);
}

/** A student's own progress. The id comes from the session, never from the request. */
export async function getOwnProgress(ctx: AuthContext, student: SessionUser): Promise<ChildProgress | null> {
  if (student.role !== 'student') return null;
  return buildProgress(ctx, student.id);
}

async function buildProgress(ctx: AuthContext, childId: string): Promise<ChildProgress | null> {
  const now = ctx.now ? ctx.now() : new Date();
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);

  const [child] = await ctx.db
    .select({ id: users.id, firstName: users.firstName, lastName: users.lastName, grade: gradeLevels.code })
    .from(users)
    .innerJoin(studentProfiles, eq(studentProfiles.userId, users.id))
    .innerJoin(gradeLevels, eq(gradeLevels.id, studentProfiles.gradeLevelId))
    .where(eq(users.id, childId));
  if (!child) return null;

  const answeredBase = and(eq(practiceSessions.userId, childId), isNotNull(practiceSessionItems.answeredAt));
  const totals = async (since?: Date) => {
    const [row] = await ctx.db
      .select({ answered: count(), correct: sql<number>`count(*) filter (where ${practiceSessionItems.isCorrect})::int` })
      .from(practiceSessionItems)
      .innerJoin(practiceSessions, eq(practiceSessions.id, practiceSessionItems.sessionId))
      .where(since ? and(answeredBase, gte(practiceSessionItems.answeredAt, since)) : answeredBase);
    return { questionsAnswered: Number(row.answered), correct: Number(row.correct) };
  };
  const [sessionsThisWeek] = await ctx.db
    .select({ n: count() })
    .from(practiceSessions)
    .where(and(eq(practiceSessions.userId, childId), gte(practiceSessions.startedAt, weekAgo)));

  const sessionRows = await ctx.db
    .select({
      id: practiceSessions.id,
      startedAt: practiceSessions.startedAt,
      subject: subjects.name,
      mode: practiceSessions.mode,
      difficulty: practiceSessions.difficultyMode,
      status: practiceSessions.status,
      total: sql<number>`(select count(*)::int from ${practiceSessionItems} i where i.session_id = ${practiceSessions.id})`,
      answered: sql<number>`(select count(*)::int from ${practiceSessionItems} i where i.session_id = ${practiceSessions.id} and i.answered_at is not null)`,
      correct: sql<number>`(select count(*)::int from ${practiceSessionItems} i where i.session_id = ${practiceSessions.id} and i.is_correct)`,
    })
    .from(practiceSessions)
    .leftJoin(subjects, eq(subjects.id, practiceSessions.subjectId))
    .where(eq(practiceSessions.userId, childId))
    .orderBy(desc(practiceSessions.startedAt))
    .limit(10);

  const levelRows = await ctx.db
    .select({ subject: subjects.name, level: difficultyAdjustments.currentDifficulty, history: difficultyAdjustments.adjustmentHistory })
    .from(difficultyAdjustments)
    .innerJoin(subjects, eq(subjects.id, difficultyAdjustments.subjectId))
    .where(eq(difficultyAdjustments.userId, childId))
    .orderBy(subjects.sortOrder);

  const masteryRows = await ctx.db
    .select({
      subject: subjects.name, topic: topics.name, attempts: userMastery.totalAttempts,
      score: userMastery.masteryScore, level: userMastery.masteryLevel, confidence: userMastery.confidenceScore,
    })
    .from(userMastery)
    .innerJoin(topics, eq(topics.id, userMastery.topicId))
    .innerJoin(subjects, eq(subjects.id, userMastery.subjectId))
    .where(eq(userMastery.userId, childId))
    .orderBy(subjects.sortOrder, topics.code);

  return {
    child,
    lastSevenDays: { ...(await totals(weekAgo)), sessions: Number(sessionsThisWeek.n) },
    allTime: await totals(),
    reviewDue: (await getWeakQuestionIds(ctx.db, childId, now)).length,
    recentSessions: sessionRows.map((s) => ({
      id: s.id,
      startedAt: s.startedAt,
      subject: s.subject?.en ?? 'Mixed subjects',
      mode: MODE_LABEL[s.mode] ?? s.mode,
      difficulty: s.difficulty === 'adaptive' ? 'Adaptive' : s.difficulty[0].toUpperCase() + s.difficulty.slice(1),
      status: s.status,
      answered: Number(s.answered),
      total: Number(s.total),
      correct: Number(s.correct),
    })),
    levels: levelRows.map((l) => {
      const last = l.history?.at(-1);
      return { subject: l.subject.en, level: l.level, lastChange: last ? { from: last.from, to: last.to, reason: last.reason, at: last.timestamp } : null };
    }),
    // Below the minimum number of attempts there is no score, only the count.
    topics: masteryRows.map((m) => {
      const enough = m.attempts >= MASTERY_CONFIG.minimumAttempts && (m.confidence ?? 0) > 0;
      return { subject: m.subject.en, topic: m.topic.en, attempts: m.attempts, score: enough ? m.score : null, level: enough ? m.level : null };
    }),
  };
}
