// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { seedSampleContent } from '@/lib/db/seeds/sample-content';
import { seedSampleExams } from '@/lib/db/seeds/sample-exams';
import { answerKeys, difficultyAdjustments, examAttempts, examPapers, questionChoices, spacedRepetitionSchedules, userMastery, users } from '@/lib/db/schema';
import { getWeakQuestionIds } from '@/lib/learning/state';
import { MemoryMailer } from '@/lib/email/mailer';
import { registerParent, verifyEmail, type AuthContext, type SessionUser } from '@/lib/auth/service';
import { inviteChild, acceptInvitation } from '@/lib/family/service';
import {
  getExamReview, getExamState, listExams, pauseExam, resumeExam, saveExamAnswer, setExamFlag, startExam, submitExam,
} from './service';

let ipCounter = 0;
const meta = () => ({ ip: `100.64.0.${++ipCounter}` });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');

describe('mock exams', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let mailer: MemoryMailer;
  let parent: SessionUser;
  let clock = Date.now();
  const advance = (seconds: number) => { clock += seconds * 1000; };
  let counter = 0;

  async function newStudent(gradeCode = 'P3'): Promise<SessionUser> {
    const email = `exam${++counter}@example.test`;
    await inviteChild(ctx, parent, { firstName: 'Kid', lastName: 'Tester', email, gradeCode, consent: 'on' }, meta());
    const accepted = await acceptInvitation(ctx, tokenFrom(mailer.sent.at(-1)!.text), { password: 'Rainbow2024' }, meta());
    if (!accepted.ok) throw new Error('setup failed');
    return { id: accepted.userId, email, role: 'student', firstName: 'Kid', lastName: 'Tester' };
  }

  async function examFor(student: SessionUser, subject: 'Mathematics' | 'Science') {
    const list = await listExams(ctx, student);
    const paper = list!.find((e) => e.subject === subject)!;
    const started = await startExam(ctx, student, paper.paperId);
    if (!started.ok) throw new Error('start failed');
    return { paper, sessionId: started.sessionId };
  }

  async function answerAllCorrectly(student: SessionUser, sessionId: string, howMany: number) {
    const state = (await getExamState(ctx, student.id, sessionId))!;
    for (const q of state.questions.slice(0, howMany)) {
      const attempt = await testDb.db.query.examAttempts.findFirst({ where: eq(examAttempts.id, q.attemptId) });
      const key = await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, attempt!.questionId) });
      const response = key!.correctChoiceLabels ? { choiceLabel: key!.correctChoiceLabels[0] } : { value: key!.acceptedAnswers![0] };
      expect(await saveExamAnswer(ctx, student.id, sessionId, q.attemptId, response)).toEqual({ ok: true });
    }
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    expect(await seedSampleExams(testDb.db)).toEqual({ exams: 11, inserted: 11 });
    expect(await seedSampleExams(testDb.db)).toEqual({ exams: 11, inserted: 0 }); // idempotent
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000', now: () => new Date(clock) };
    await registerParent(ctx, { firstName: 'Ana', lastName: 'Tester', email: 'parent@example.test', password: 'Sunflower42' }, meta());
    await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), meta());
    const row = await testDb.db.query.users.findFirst({ where: eq(users.email, 'parent@example.test') });
    parent = { id: row!.id, email: 'parent@example.test', role: 'parent', firstName: 'Ana', lastName: 'Tester' };
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('lists the exams for the child\'s grade with their rules', async () => {
    const p3 = await listExams(ctx, await newStudent('P3'));
    expect(p3!.map((e) => [e.subject, e.questionCount, e.durationMinutes, e.pausePolicy, e.reviewMode])).toEqual([
      ['Mathematics', 5, 10, 'limited', 'answers_and_explanations'],
      ['Science', 5, 8, 'not_allowed', 'answers'],
    ]);
    const p1 = await listExams(ctx, await newStudent('P1'));
    expect(p1!.map((e) => e.subject)).toEqual(['Mathematics']);
    expect(await listExams(ctx, parent)).toBeNull();
  });

  it('starts with the full time, keeps answer keys hidden, and resumes instead of restarting', async () => {
    const student = await newStudent();
    const { paper, sessionId } = await examFor(student, 'Mathematics');
    const state = (await getExamState(ctx, student.id, sessionId))!;
    expect(state).toMatchObject({ status: 'in_progress', timed: true, remainingSeconds: 600, paused: false, pausesLeft: 2, pauseSecondsLeft: 300 });
    expect(state.questions).toHaveLength(5);
    const json = JSON.stringify(state);
    for (const forbidden of ['correctChoiceLabels', 'acceptedAnswers', 'isCorrect', 'explanation']) expect(json).not.toContain(forbidden);

    advance(30);
    expect(await startExam(ctx, student, paper.paperId)).toEqual({ ok: true, sessionId, resumed: true });
    expect((await getExamState(ctx, student.id, sessionId))!.remainingSeconds).toBe(570);
  });

  it('saves answers and flags, and rejects choices that do not exist', async () => {
    const student = await newStudent();
    const { sessionId } = await examFor(student, 'Science');
    const [first] = (await getExamState(ctx, student.id, sessionId))!.questions;
    expect(await saveExamAnswer(ctx, student.id, sessionId, first.attemptId, { choiceLabel: 'Z' })).toEqual({ ok: false, code: 'INVALID' });
    expect(await saveExamAnswer(ctx, student.id, sessionId, first.attemptId, { choiceLabel: 'B' })).toEqual({ ok: true });
    expect(await setExamFlag(ctx, student.id, sessionId, first.attemptId, true)).toEqual({ ok: true });
    const [after] = (await getExamState(ctx, student.id, sessionId))!.questions;
    expect(after).toMatchObject({ answerLabel: 'B', flagged: true });
  });

  it('pauses only when the rules allow; a pause hides questions and stops the clock', async () => {
    const student = await newStudent();
    const science = await examFor(student, 'Science');
    expect(await pauseExam(ctx, student.id, science.sessionId)).toEqual({ ok: false, code: 'NOT_ALLOWED' });

    const maths = await examFor(student, 'Mathematics');
    advance(100);
    expect(await pauseExam(ctx, student.id, maths.sessionId)).toEqual({ ok: true });
    advance(60);
    let state = (await getExamState(ctx, student.id, maths.sessionId))!;
    expect(state).toMatchObject({ paused: true, remainingSeconds: 500, questions: [] });
    const attempt = await testDb.db.query.examAttempts.findFirst({ where: eq(examAttempts.sessionId, maths.sessionId) });
    expect(await saveExamAnswer(ctx, student.id, maths.sessionId, attempt!.id, { choiceLabel: 'A' })).toEqual({ ok: false, code: 'PAUSED' });

    expect(await resumeExam(ctx, student.id, maths.sessionId)).toEqual({ ok: true });
    state = (await getExamState(ctx, student.id, maths.sessionId))!;
    expect(state).toMatchObject({ paused: false, remainingSeconds: 500, pausesLeft: 1, pauseSecondsLeft: 240 });
  });

  it('ends a limited pause automatically when its allowance runs out', async () => {
    const student = await newStudent();
    const { sessionId } = await examFor(student, 'Mathematics');
    await pauseExam(ctx, student.id, sessionId);
    advance(400); // allowance is 300 seconds; the extra 100 count against the exam
    const state = (await getExamState(ctx, student.id, sessionId))!;
    expect(state).toMatchObject({ paused: false, remainingSeconds: 500, pauseSecondsLeft: 0 });
    expect(await pauseExam(ctx, student.id, sessionId)).toEqual({ ok: false, code: 'NO_PAUSES_LEFT' });
  });

  it('closes the exam at the deadline: no more answers, unanswered questions count as skipped', async () => {
    const student = await newStudent();
    const { sessionId } = await examFor(student, 'Mathematics');
    await answerAllCorrectly(student, sessionId, 2);
    const attempt = (await getExamState(ctx, student.id, sessionId))!.questions[4];
    advance(601);
    expect(await getExamState(ctx, student.id, sessionId)).toMatchObject({ status: 'expired', questions: [] });
    expect(await saveExamAnswer(ctx, student.id, sessionId, attempt.attemptId, { choiceLabel: 'A' })).toEqual({ ok: false, code: 'CLOSED' });
    expect(await getExamReview(ctx, student.id, sessionId)).toMatchObject({ status: 'expired', correct: 2, skipped: 3, total: 5, scorePercentage: 40 });
  });

  it('scores on submit and shows only what the review mode allows', async () => {
    const student = await newStudent();
    const maths = await examFor(student, 'Mathematics');
    expect(await getExamReview(ctx, student.id, maths.sessionId)).toBeNull(); // nothing before the end
    await answerAllCorrectly(student, maths.sessionId, 4);
    await submitExam(ctx, student.id, maths.sessionId);
    const mathsReview = (await getExamReview(ctx, student.id, maths.sessionId))!;
    expect(mathsReview).toMatchObject({ status: 'completed', correct: 4, skipped: 1, scorePercentage: 80, reviewMode: 'answers_and_explanations' });
    expect(mathsReview.items!.filter((i) => i.isCorrect).every((i) => i.explanation && i.steps.length >= 2)).toBe(true);

    const science = await examFor(student, 'Science');
    await submitExam(ctx, student.id, science.sessionId);
    const scienceReview = (await getExamReview(ctx, student.id, science.sessionId))!;
    expect(scienceReview.items!.every((i) => i.explanation === null && i.steps.length === 0 && i.correctAnswer)).toBe(true);

    await testDb.db.update(examPapers).set({ reviewMode: 'score_only' }).where(eq(examPapers.id, science.paper.paperId));
    expect((await getExamReview(ctx, student.id, science.sessionId))!.items).toBeNull();
  });

  it('keeps each student\'s exam private', async () => {
    const owner = await newStudent();
    const other = await newStudent();
    const { sessionId } = await examFor(owner, 'Mathematics');
    expect(await getExamState(ctx, other.id, sessionId)).toBeNull();
    expect(await submitExam(ctx, other.id, sessionId)).toEqual({ ok: false });
    expect(await getExamState(ctx, owner.id, 'not-a-uuid')).toBeNull();
  });

  it('counts finished exam answers toward review and mastery, but not skipped ones or the adaptive level (ADR 0013)', async () => {
    const student = await newStudent();
    const maths = await examFor(student, 'Mathematics');
    const state = (await getExamState(ctx, student.id, maths.sessionId))!;
    // Answer 1 and 2 correctly, 3 wrongly, skip 4 and 5.
    await answerAllCorrectly(student, maths.sessionId, 2);
    const third = await testDb.db.query.examAttempts.findFirst({ where: eq(examAttempts.id, state.questions[2].attemptId) });
    const key = await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, third!.questionId) });
    const choices = await testDb.db.select().from(questionChoices).where(eq(questionChoices.questionId, third!.questionId));
    const wrongLabel = choices.find((c) => !key!.correctChoiceLabels?.includes(c.label))?.label;
    expect(await saveExamAnswer(ctx, student.id, maths.sessionId, third!.id, key!.correctChoiceLabels ? { choiceLabel: wrongLabel! } : { value: '-1' })).toEqual({ ok: true });

    // Nothing is recorded while the exam is still running.
    expect(await testDb.db.select().from(spacedRepetitionSchedules).where(eq(spacedRepetitionSchedules.userId, student.id))).toHaveLength(0);

    await submitExam(ctx, student.id, maths.sessionId);
    const schedules = await testDb.db.select().from(spacedRepetitionSchedules).where(eq(spacedRepetitionSchedules.userId, student.id));
    expect(schedules).toHaveLength(3); // the two skipped questions are not counted
    expect(await getWeakQuestionIds(testDb.db, student.id, new Date())).toEqual([third!.questionId]);

    const mastery = await testDb.db.select().from(userMastery).where(eq(userMastery.userId, student.id));
    expect(mastery.reduce((sum, m) => sum + m.totalAttempts, 0)).toBe(3);
    expect(mastery.reduce((sum, m) => sum + m.correctAttempts, 0)).toBe(2);
    expect(await testDb.db.select().from(difficultyAdjustments).where(eq(difficultyAdjustments.userId, student.id))).toHaveLength(0);

    // Submitting again changes nothing.
    await submitExam(ctx, student.id, maths.sessionId);
    expect(await testDb.db.select().from(spacedRepetitionSchedules).where(eq(spacedRepetitionSchedules.userId, student.id))).toHaveLength(3);
  });
});
