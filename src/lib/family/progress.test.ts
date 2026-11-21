// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { seedSampleContent } from '@/lib/db/seeds/sample-content';
import { answerKeys, practiceSessionItems, users } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { registerParent, verifyEmail, type AuthContext, type SessionUser } from '@/lib/auth/service';
import { inviteChild, acceptInvitation } from './service';
import { getChildProgress, getOwnProgress } from './progress';
import { getPracticeView, startPractice, submitAnswer } from '@/lib/practice/service';

let ipCounter = 0;
const meta = () => ({ ip: `198.18.0.${++ipCounter}` });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');

describe('parent view of child progress', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let mailer: MemoryMailer;
  let parent: SessionUser;
  let otherParent: SessionUser;
  let child: SessionUser;

  async function makeParent(email: string): Promise<SessionUser> {
    await registerParent(ctx, { firstName: 'Ana', lastName: 'Tester', email, password: 'Sunflower42' }, meta());
    await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), meta());
    const row = await testDb.db.query.users.findFirst({ where: eq(users.email, email) });
    return { id: row!.id, email, role: 'parent', firstName: 'Ana', lastName: 'Tester' };
  }

  async function answer(sessionId: string, correct: boolean) {
    const view = (await getPracticeView(ctx, child.id, sessionId))!;
    const item = await testDb.db.query.practiceSessionItems.findFirst({ where: eq(practiceSessionItems.id, view.current!.itemId) });
    const key = await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, item!.questionId) });
    const response = key!.correctChoiceLabels
      ? { choiceLabels: correct ? key!.correctChoiceLabels : ['Z'] }
      : { value: correct ? key!.acceptedAnswers![0] : '-1' };
    await submitAnswer(ctx, child.id, sessionId, view.current!.itemId, response);
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000' };
    parent = await makeParent('parent@example.test');
    otherParent = await makeParent('other@example.test');
    await inviteChild(ctx, parent, { firstName: 'Citra', lastName: 'Tester', email: 'citra@example.test', gradeCode: 'P3', consent: 'on' }, meta());
    const accepted = await acceptInvitation(ctx, tokenFrom(mailer.sent.at(-1)!.text), { password: 'Rainbow2024' }, meta());
    if (!accepted.ok) throw new Error('setup failed');
    child = { id: accepted.userId, email: 'citra@example.test', role: 'student', firstName: 'Citra', lastName: 'Tester' };
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('shows an empty, honest picture before any practice', async () => {
    const progress = await getChildProgress(ctx, parent, child.id);
    expect(progress).toMatchObject({
      child: { firstName: 'Citra', grade: 'P3' },
      lastSevenDays: { questionsAnswered: 0, correct: 0, sessions: 0 },
      allTime: { questionsAnswered: 0, correct: 0 },
      reviewDue: 0,
      recentSessions: [],
      levels: [],
      topics: [],
    });
  });

  it('only lets a parent of the family see the child', async () => {
    expect(await getChildProgress(ctx, otherParent, child.id)).toBeNull();
    expect(await getChildProgress(ctx, child, child.id)).toBeNull();
    expect(await getChildProgress(ctx, parent, 'not-a-uuid')).toBeNull();
    expect(await getChildProgress(ctx, parent, parent.id)).toBeNull();
  });

  it('reports real counts, review due, adaptive level and topic attempts after practice', async () => {
    const started = await startPractice(ctx, child, { mode: 'subject', subjectCode: 'MA', length: 5, difficulty: 'adaptive', feedback: 'immediate', hints: 'on' });
    if (!started.ok) throw new Error('start failed');
    await answer(started.sessionId, false);
    await answer(started.sessionId, false);

    const progress = (await getChildProgress(ctx, parent, child.id))!;
    expect(progress.lastSevenDays).toEqual({ questionsAnswered: 2, correct: 0, sessions: 1 });
    expect(progress.allTime).toEqual({ questionsAnswered: 2, correct: 0 });
    expect(progress.reviewDue).toBe(2);
    expect(progress.recentSessions).toEqual([
      // Adaptive picks each next question after an answer, so a third is waiting.
      expect.objectContaining({ subject: 'Mathematics', mode: 'Whole subject', difficulty: 'Adaptive', status: 'in_progress', answered: 2, total: 3, correct: 0 }),
    ]);
    expect(progress.levels).toEqual([
      { subject: 'Mathematics', level: 'easy', lastChange: expect.objectContaining({ from: 'medium', to: 'easy', reason: '2 wrong in a row' }) },
    ]);
    // Two topics with one attempt each: counts shown, no score below 5 attempts.
    expect(progress.topics).toHaveLength(2);
    expect(progress.topics.every((t) => t.attempts === 1 && t.score === null && t.level === null)).toBe(true);
  });

  it('lets a student see the same picture of their own progress, and nobody else use that view', async () => {
    const own = await getOwnProgress(ctx, child);
    const parentView = await getChildProgress(ctx, parent, child.id);
    expect(own).toEqual(parentView);
    expect(own!.child.id).toBe(child.id);
    expect(await getOwnProgress(ctx, parent)).toBeNull();
    const admin: SessionUser = { ...parent, role: 'admin' };
    expect(await getOwnProgress(ctx, admin)).toBeNull();
  });
});
