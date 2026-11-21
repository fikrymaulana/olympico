// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { seedSampleContent } from '@/lib/db/seeds/sample-content';
import { answerKeys, difficultyAdjustments, practiceSessionItems, spacedRepetitionSchedules, userMastery, users } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { registerParent, verifyEmail, type AuthContext, type SessionUser } from '@/lib/auth/service';
import { inviteChild, acceptInvitation } from '@/lib/family/service';
import { getPracticeOptions, getPracticeView, startPractice, submitAnswer } from '@/lib/practice/service';

let ipCounter = 0;
const meta = () => ({ ip: `192.0.2.${++ipCounter}` });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');
const base = { length: 5, feedback: 'immediate', hints: 'on' };
const DAY = 24 * 3600_000;

describe('learning state (T-402)', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let mailer: MemoryMailer;
  let parent: SessionUser;
  let counter = 0;

  async function newStudent(gradeCode = 'P3'): Promise<SessionUser> {
    const email = `kid${++counter}@example.test`;
    await inviteChild(ctx, parent, { firstName: 'Kid', lastName: 'Tester', email, gradeCode, consent: 'on' }, meta());
    const accepted = await acceptInvitation(ctx, tokenFrom(mailer.sent.at(-1)!.text), { password: 'Rainbow2024' }, meta());
    if (!accepted.ok) throw new Error('setup failed');
    return { id: accepted.userId, email, role: 'student', firstName: 'Kid', lastName: 'Tester' };
  }

  async function answerCurrent(student: SessionUser, sessionId: string, correct: boolean) {
    const view = (await getPracticeView(ctx, student.id, sessionId))!;
    const item = await testDb.db.query.practiceSessionItems.findFirst({ where: eq(practiceSessionItems.id, view.current!.itemId) });
    const key = await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, item!.questionId) });
    const response = key!.correctChoiceLabels
      ? { choiceLabels: correct ? key!.correctChoiceLabels : ['Z'] }
      : { value: correct ? key!.acceptedAnswers![0] : '-1' };
    return { result: await submitAnswer(ctx, student.id, sessionId, view.current!.itemId, response), questionId: item!.questionId };
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000' };
    await registerParent(ctx, { firstName: 'Ana', lastName: 'Tester', email: 'parent@example.test', password: 'Sunflower42' }, meta());
    await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), meta());
    const row = await testDb.db.query.users.findFirst({ where: eq(users.email, 'parent@example.test') });
    parent = { id: row!.id, email: 'parent@example.test', role: 'parent', firstName: 'Ana', lastName: 'Tester' };
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('schedules a wrong answer for review tomorrow and a right one in 1 day then 6', async () => {
    const student = await newStudent();
    const started = await startPractice(ctx, student, { ...base, mode: 'subject', subjectCode: 'MA', difficulty: 'medium' });
    if (!started.ok) throw new Error('start failed');
    const wrong = await answerCurrent(student, started.sessionId, false);
    const right = await answerCurrent(student, started.sessionId, true);

    const schedules = await testDb.db.select().from(spacedRepetitionSchedules).where(eq(spacedRepetitionSchedules.userId, student.id));
    const wrongRow = schedules.find((s) => s.questionId === wrong.questionId)!;
    const rightRow = schedules.find((s) => s.questionId === right.questionId)!;
    expect(wrongRow).toMatchObject({ repetitions: 0, interval: 1, reviewCount: 1 });
    expect(rightRow).toMatchObject({ repetitions: 1, interval: 1, reviewCount: 1 });
    expect(Math.abs(wrongRow.nextReviewAt.getTime() - wrongRow.lastReviewAt!.getTime() - DAY)).toBeLessThan(1000);
    expect(wrongRow.easeFactor).toBeLessThan(rightRow.easeFactor);
  });

  it('weak-question practice uses the questions answered wrongly', async () => {
    const student = await newStudent();
    expect(await startPractice(ctx, student, { ...base, mode: 'weak', subjectCode: 'MA', difficulty: 'medium' }))
      .toEqual({ ok: false, code: 'NO_WEAK_QUESTIONS' });

    const started = await startPractice(ctx, student, { ...base, mode: 'subject', subjectCode: 'MA', difficulty: 'medium' });
    if (!started.ok) throw new Error('start failed');
    const wrong = await answerCurrent(student, started.sessionId, false);
    await answerCurrent(student, started.sessionId, true);

    const weak = await startPractice(ctx, student, { ...base, mode: 'weak', subjectCode: 'MA', difficulty: 'medium' });
    expect(weak).toMatchObject({ ok: true, questionCount: 1 });
    if (!weak.ok) return;
    const items = await testDb.db.select().from(practiceSessionItems).where(eq(practiceSessionItems.sessionId, weak.sessionId));
    expect(items.map((i) => i.questionId)).toEqual([wrong.questionId]);
  });

  it('adaptive mode picks one question at a time and moves down after 2 wrong in a row', async () => {
    const student = await newStudent();
    expect(await startPractice(ctx, student, { ...base, mode: 'random', difficulty: 'adaptive' }))
      .toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });

    const started = await startPractice(ctx, student, { ...base, mode: 'subject', subjectCode: 'MA', difficulty: 'adaptive' });
    expect(started).toMatchObject({ ok: true, questionCount: 5, requested: 5 });
    if (!started.ok) return;
    let items = await testDb.db.select().from(practiceSessionItems).where(eq(practiceSessionItems.sessionId, started.sessionId));
    expect(items).toHaveLength(1);
    expect((await getPracticeView(ctx, student.id, started.sessionId))!.total).toBe(5);

    const first = await answerCurrent(student, started.sessionId, false);
    expect(first.result).toMatchObject({ ok: true, finished: false, feedback: { levelChange: null } });
    items = await testDb.db.select().from(practiceSessionItems).where(eq(practiceSessionItems.sessionId, started.sessionId));
    expect(items).toHaveLength(2);

    const second = await answerCurrent(student, started.sessionId, false);
    expect(second.result).toMatchObject({ ok: true, finished: false, feedback: { levelChange: 'down' } });

    const [state] = await testDb.db.select().from(difficultyAdjustments).where(eq(difficultyAdjustments.userId, student.id));
    expect(state).toMatchObject({ currentDifficulty: 'easy', streakIncorrect: 0 });
    expect(state.adjustmentHistory).toEqual([expect.objectContaining({ from: 'medium', to: 'easy', reason: '2 wrong in a row' })]);
  });

  it('does not change the adaptive level in fixed-difficulty sessions', async () => {
    const student = await newStudent();
    const started = await startPractice(ctx, student, { ...base, mode: 'subject', subjectCode: 'SC', difficulty: 'hard' });
    if (!started.ok) throw new Error('start failed');
    await answerCurrent(student, started.sessionId, false);
    await answerCurrent(student, started.sessionId, false);
    expect(await testDb.db.select().from(difficultyAdjustments).where(eq(difficultyAdjustments.userId, student.id))).toEqual([]);
  });

  it('shows no mastery until 5 attempts in a topic, then a score', async () => {
    const student = await newStudent();
    const options = await getPracticeOptions(ctx, student.id);
    const topic = options!.subjects[0].topics[0];

    for (let i = 0; i < 5; i++) {
      const started = await startPractice(ctx, student, { ...base, mode: 'topic', subjectCode: 'MA', topicId: topic.id, difficulty: 'medium' });
      if (!started.ok) throw new Error('start failed');
      await answerCurrent(student, started.sessionId, true);
      const [row] = await testDb.db.select().from(userMastery).where(and(eq(userMastery.userId, student.id), eq(userMastery.topicId, topic.id)));
      expect(row.totalAttempts).toBe(i + 1);
      if (i < 4) expect(row.confidenceScore).toBe(0);
    }
    const [row] = await testDb.db.select().from(userMastery).where(and(eq(userMastery.userId, student.id), eq(userMastery.topicId, topic.id)));
    expect(row.masteryScore).toBeGreaterThan(0);
    expect(row.confidenceScore).toBe(5 / 20);
  });
});
