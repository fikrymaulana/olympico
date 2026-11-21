// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { seedSampleContent } from '@/lib/db/seeds/sample-content';
import { practiceSessionItems, practiceSessions, questions, sourcePapers, subjects, gradeLevels, users } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { registerParent, verifyEmail, type AuthContext, type SessionUser } from '@/lib/auth/service';
import { inviteChild, acceptInvitation } from '@/lib/family/service';
import { getPracticeOptions, getPracticeSummary, getPracticeView, revealHint, startPractice, submitAnswer } from './service';

let ipCounter = 0;
const meta = () => ({ ip: `203.0.113.${++ipCounter}` });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');
const base = { length: 5, difficulty: 'medium', feedback: 'immediate', hints: 'on' };

describe('practice sessions', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let mailer: MemoryMailer;
  let p3: SessionUser;
  let p1: SessionUser;

  async function makeStudent(parent: SessionUser, email: string, gradeCode: string): Promise<SessionUser> {
    await inviteChild(ctx, parent, { firstName: 'Kid', lastName: 'Tester', email, gradeCode, consent: 'on' }, meta());
    const accepted = await acceptInvitation(ctx, tokenFrom(mailer.sent.at(-1)!.text), { password: 'Rainbow2024' }, meta());
    if (!accepted.ok) throw new Error('setup failed');
    return { id: accepted.userId, email, role: 'student', firstName: 'Kid', lastName: 'Tester' };
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000' };
    await registerParent(ctx, { firstName: 'Ana', lastName: 'Tester', email: 'parent@example.test', password: 'Sunflower42' }, meta());
    await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), meta());
    const parentRow = await testDb.db.query.users.findFirst({ where: eq(users.email, 'parent@example.test') });
    const parent: SessionUser = { id: parentRow!.id, email: 'parent@example.test', role: 'parent', firstName: 'Ana', lastName: 'Tester' };
    p3 = await makeStudent(parent, 'p3@example.test', 'P3');
    p1 = await makeStudent(parent, 'p1@example.test', 'P1');
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('offers only the subjects and topics available at the child\'s grade', async () => {
    const p3Options = await getPracticeOptions(ctx, p3.id);
    expect(p3Options?.subjects.map((s) => [s.code, s.questionCount, s.topics.length])).toEqual([['MA', 5, 3], ['SC', 5, 3]]);
    const p1Options = await getPracticeOptions(ctx, p1.id);
    expect(p1Options?.subjects.map((s) => s.code)).toEqual(['MA']);
  });

  it('validates the setup and refuses subjects not offered at the grade', async () => {
    const bad = await startPractice(ctx, p3, { mode: 'topic', subjectCode: 'MA', length: 7, difficulty: 'x', feedback: 'y' });
    expect(bad).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    if (!bad.ok && bad.code === 'VALIDATION_FAILED') expect(Object.keys(bad.fields).sort()).toEqual(['difficulty', 'feedback', 'length', 'topicId']);
    expect(await startPractice(ctx, p1, { ...base, mode: 'subject', subjectCode: 'SC' })).toEqual({ ok: false, code: 'NOT_AVAILABLE' });
    expect(await startPractice(ctx, { ...p3, role: 'parent' }, { ...base, mode: 'subject', subjectCode: 'MA' })).toEqual({ ok: false, code: 'NOT_A_STUDENT' });
  });

  it('starts a session with as many questions as exist, and mixes subjects in random mode', async () => {
    const subject = await startPractice(ctx, p3, { ...base, mode: 'subject', subjectCode: 'MA', length: 10 });
    expect(subject).toMatchObject({ ok: true, questionCount: 5, requested: 10 });
    const random = await startPractice(ctx, p3, { ...base, mode: 'random', length: 10 });
    expect(random).toMatchObject({ ok: true, questionCount: 10 });
    if (!random.ok) return;
    const session = await testDb.db.query.practiceSessions.findFirst({ where: eq(practiceSessions.id, random.sessionId) });
    expect(session?.subjectId).toBeNull();
  });

  it('starts a topic session with only that topic', async () => {
    const options = await getPracticeOptions(ctx, p3.id);
    const topic = options!.subjects[0].topics[0];
    const result = await startPractice(ctx, p3, { ...base, mode: 'topic', subjectCode: 'MA', topicId: topic.id });
    expect(result).toMatchObject({ ok: true, questionCount: topic.questionCount });
  });

  it('never includes the answer key in the question view', async () => {
    const started = await startPractice(ctx, p3, { ...base, mode: 'subject', subjectCode: 'MA' });
    if (!started.ok) throw new Error('start failed');
    const view = await getPracticeView(ctx, p3.id, started.sessionId);
    const json = JSON.stringify(view);
    for (const forbidden of ['correctChoiceLabels', 'acceptedAnswers', 'explanation', 'steps', 'isCorrect']) {
      expect(json).not.toContain(forbidden);
    }
  });

  it('gives immediate feedback with explanation and steps, records hints, and finishes', async () => {
    const started = await startPractice(ctx, p3, { ...base, mode: 'subject', subjectCode: 'MA' });
    if (!started.ok) throw new Error('start failed');
    let view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    expect(view.current?.hintAvailable).toBe(true);
    const hint = await revealHint(ctx, p3.id, started.sessionId, view.current!.itemId);
    expect(hint?.hint.length).toBeGreaterThan(10);
    view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    expect(view.current?.hintShown).toBe(hint?.hint);

    const first = await submitAnswer(ctx, p3.id, started.sessionId, view.current!.itemId, { choiceLabels: ['Z'] });
    expect(first).toMatchObject({ ok: true, finished: false, feedback: { isCorrect: false } });
    if (first.ok && first.feedback) {
      expect(first.feedback.explanation).toBeTruthy();
      expect(first.feedback.steps.length).toBeGreaterThanOrEqual(2);
    }
    expect(await submitAnswer(ctx, p3.id, started.sessionId, view.current!.itemId, { choiceLabels: ['A'] }))
      .toEqual({ ok: false, code: 'ALREADY_ANSWERED' });

    const [item] = await testDb.db.select().from(practiceSessionItems).where(eq(practiceSessionItems.id, view.current!.itemId));
    expect(item.hintsUsed).toBe(1);

    view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    expect(await submitAnswer(ctx, p3.id, started.sessionId, view.current!.itemId, {})).toEqual({ ok: false, code: 'EMPTY_ANSWER' });

    // Answer the remaining questions correctly; the last one finishes the session.
    let last: Awaited<ReturnType<typeof submitAnswer>> | null = null;
    while (view.current) {
      const [key] = await testDb.db.select({ id: practiceSessionItems.questionId }).from(practiceSessionItems).where(eq(practiceSessionItems.id, view.current.itemId));
      const answer = await testDb.db.query.answerKeys.findFirst({ where: (k, { eq: e }) => e(k.questionId, key.id) });
      const response = answer?.correctChoiceLabels ? { choiceLabels: answer.correctChoiceLabels } : { value: answer?.acceptedAnswers?.[0] };
      last = await submitAnswer(ctx, p3.id, started.sessionId, view.current.itemId, response);
      expect(last).toMatchObject({ ok: true, feedback: { isCorrect: true } });
      view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    }
    expect(last).toMatchObject({ finished: true });

    const done = await getPracticeView(ctx, p3.id, started.sessionId);
    expect(done).toMatchObject({ status: 'completed', answered: 5, correctSoFar: 4, current: null });
  });

  it('hides answers until the end in end-of-session mode', async () => {
    const started = await startPractice(ctx, p3, { ...base, mode: 'subject', subjectCode: 'SC', feedback: 'end_of_session', hints: 'off' });
    if (!started.ok) throw new Error('start failed');
    let view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    expect(view.current?.hintAvailable).toBe(false);
    expect(await revealHint(ctx, p3.id, started.sessionId, view.current!.itemId)).toBeNull();

    expect(await submitAnswer(ctx, p3.id, started.sessionId, view.current!.itemId, { choiceLabels: ['A'] }))
      .toEqual({ ok: true, finished: false, feedback: null });
    view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    expect(view.correctSoFar).toBeNull();
    expect(await getPracticeSummary(ctx, p3.id, started.sessionId)).toBeNull();

    view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    while (view.current) {
      await submitAnswer(ctx, p3.id, started.sessionId, view.current.itemId, { choiceLabels: ['B'] });
      view = (await getPracticeView(ctx, p3.id, started.sessionId))!;
    }
    const summary = await getPracticeSummary(ctx, p3.id, started.sessionId);
    expect(summary).toMatchObject({ status: 'completed', answered: 5, total: 5 });
    expect(summary!.items.every((i) => i.correctAnswer && i.explanation && i.steps.length >= 2)).toBe(true);
  });

  it('keeps sessions private to their student', async () => {
    const started = await startPractice(ctx, p3, { ...base, mode: 'subject', subjectCode: 'MA' });
    if (!started.ok) throw new Error('start failed');
    expect(await getPracticeView(ctx, p1.id, started.sessionId)).toBeNull();
    expect(await getPracticeView(ctx, p3.id, 'not-a-uuid')).toBeNull();
  });

  it('expires a session after 24 hours without activity', async () => {
    const started = await startPractice(ctx, p3, { ...base, mode: 'subject', subjectCode: 'MA' });
    if (!started.ok) throw new Error('start failed');
    const later: AuthContext = { ...ctx, now: () => new Date(Date.now() + 25 * 3600_000) };
    expect(await getPracticeView(later, p3.id, started.sessionId)).toMatchObject({ status: 'expired', current: null });
  });

  it('only uses published questions whose source has student rights', async () => {
    const ma = await testDb.db.query.subjects.findFirst({ where: eq(subjects.code, 'MA') });
    const p3Grade = await testDb.db.query.gradeLevels.findFirst({ where: eq(gradeLevels.code, 'P3') });
    const [paper] = await testDb.db.insert(sourcePapers).values({
      subjectId: ma!.id, gradeLevelId: p3Grade!.id, year: 2024, season: 'autumn', title: 'Paper without rights',
    }).returning({ id: sourcePapers.id });
    await testDb.db.insert(questions).values([
      { subjectId: ma!.id, gradeLevelId: p3Grade!.id, publicationStatus: 'draft', difficulty: 'medium' },
      { subjectId: ma!.id, gradeLevelId: p3Grade!.id, publicationStatus: 'published', sourcePaperId: paper.id, difficulty: 'medium' },
    ]);
    const options = await getPracticeOptions(ctx, p3.id);
    expect(options!.subjects.find((s) => s.code === 'MA')!.questionCount).toBe(5);
    const visible = await testDb.db.select().from(questions)
      .where(and(eq(questions.subjectId, ma!.id), eq(questions.gradeLevelId, p3Grade!.id)));
    expect(visible.length).toBe(7); // 5 sample + 2 hidden
  });
});
