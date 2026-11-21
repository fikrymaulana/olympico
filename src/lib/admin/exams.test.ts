// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, asc, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { sampleId, seedSampleContent } from '@/lib/db/seeds/sample-content';
import { auditLogs, examPapers, gradeLevels, questions, subjects } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { registerParent, verifyEmail, type AuthContext, type SessionUser } from '@/lib/auth/service';
import { acceptInvitation, inviteChild } from '@/lib/family/service';
import { listExams, startExam } from '@/lib/exams/service';
import { createAdmin } from './questions';
import {
  allowedExamActions, createExam, duplicateExam, getExamForEdit, listExamPapers, setExamQuestions, transitionExam, updateExamSettings,
} from './exams';

const meta = { ip: '100.64.10.1' };
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');
const settings = (overrides: Record<string, unknown> = {}) => ({
  title: 'Fractions check', description: '', instructions: 'Work carefully.', timerMode: 'countdown', durationMinutes: '15',
  pausePolicy: 'limited', maxPauses: '2', pauseMinutesTotal: '5', reviewMode: 'answers', ...overrides,
});

describe('admin exam builder', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let mailer: MemoryMailer;
  let admin: SessionUser;
  let parent: SessionUser;
  let student: SessionUser;
  let p3Ids: string[] = [];

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000' };
    const created = await createAdmin(testDb.db, { email: 'admin@example.test', firstName: 'Ada', lastName: 'Min', password: 'Admin-Rainbow-2024' });
    if (!created.ok) throw new Error('setup');
    admin = { id: created.userId, email: 'admin@example.test', role: 'admin', firstName: 'Ada', lastName: 'Min' };

    await registerParent(ctx, { firstName: 'Pat', lastName: 'Parent', email: 'pat@example.test', password: 'Rainbow2024' }, meta);
    await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), meta);
    const parentRow = await testDb.db.query.users.findFirst({ where: (u, { eq: e }) => e(u.email, 'pat@example.test') });
    parent = { id: parentRow!.id, email: parentRow!.email, role: 'parent', firstName: 'Pat', lastName: 'Parent' };
    await inviteChild(ctx, parent, { firstName: 'Kid', lastName: 'Three', email: 'kid3@example.test', gradeCode: 'P3', consent: 'on' }, meta);
    const accepted = await acceptInvitation(ctx, tokenFrom(mailer.sent.at(-1)!.text), { password: 'Rainbow2024' }, meta);
    if (!accepted.ok) throw new Error('setup');
    student = { id: accepted.userId, email: 'kid3@example.test', role: 'student', firstName: 'Kid', lastName: 'Three' };

    const rows = await testDb.db.select({ id: questions.id }).from(questions)
      .innerJoin(subjects, eq(subjects.id, questions.subjectId))
      .innerJoin(gradeLevels, eq(gradeLevels.id, questions.gradeLevelId))
      .where(and(eq(subjects.code, 'MA'), eq(gradeLevels.code, 'P3')))
      .orderBy(asc(questions.id));
    p3Ids = rows.map((r) => r.id);
    expect(p3Ids.length).toBe(5);
  });
  afterAll(async () => { await testDb.close(); });

  it('refuses non-admins', async () => {
    expect(await listExamPapers(ctx, parent)).toBeNull();
    expect(await createExam(ctx, parent, { title: 'X exam', subjectCode: 'MA', gradeCode: 'P3' }, meta)).toEqual({ ok: false, code: 'NOT_FOUND' });
    expect(await createExam(ctx, student, { title: 'X exam', subjectCode: 'MA', gradeCode: 'P3' }, meta)).toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  it('will not create an exam for a subject not offered at that grade (Science P1, ADR 0005)', async () => {
    expect(await createExam(ctx, admin, { title: 'Science starter', subjectCode: 'SC', gradeCode: 'P1' }, meta))
      .toEqual({ ok: false, code: 'VALIDATION_FAILED', fields: { gradeCode: 'This subject is not offered at this grade.' } });
    expect(await createExam(ctx, admin, { title: 'x', subjectCode: 'XX', gradeCode: 'P9' }, meta)).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
  });

  it('builds, publishes and shows an exam to the right students', async () => {
    const created = await createExam(ctx, admin, { title: 'Maths warm-up', subjectCode: 'MA', gradeCode: 'P3' }, meta);
    if (!created.ok) throw new Error('create failed');
    const id = created.paperId;

    let detail = (await getExamForEdit(ctx, admin, id))!;
    expect(detail).toMatchObject({ status: 'draft', editable: true, timerMode: 'countdown', durationMinutes: 20, pausePolicy: 'not_allowed', selected: [] });
    expect(detail.available).toHaveLength(5);
    expect(detail.publishProblems).toEqual(['Add at least one question.']);
    expect(await transitionExam(ctx, admin, id, 'publish', meta)).toEqual({ ok: false, code: 'NOT_READY', problems: ['Add at least one question.'] });

    expect(await updateExamSettings(ctx, admin, id, settings(), meta)).toEqual({ ok: true });
    const chosen = [p3Ids[2], p3Ids[0], p3Ids[1]];
    expect(await setExamQuestions(ctx, admin, id, chosen, meta)).toEqual({ ok: true });
    detail = (await getExamForEdit(ctx, admin, id))!;
    expect(detail).toMatchObject({ title: 'Fractions check', durationMinutes: 15, pausePolicy: 'limited', maxPauses: 2, pauseMinutesTotal: 5, reviewMode: 'answers' });
    expect(detail.selected.map((q) => q.id)).toEqual(chosen); // order kept
    expect(detail.available).toHaveLength(2);
    expect(detail.publishProblems).toEqual([]);

    // Not visible to students while a draft.
    expect((await listExams(ctx, student))!.map((e) => e.paperId)).not.toContain(id);
    expect(await transitionExam(ctx, admin, id, 'publish', meta)).toEqual({ ok: true, status: 'published' });
    const listed = (await listExams(ctx, student))!.find((e) => e.paperId === id);
    expect(listed).toMatchObject({ title: 'Fractions check', questionCount: 3, durationMinutes: 15, pausePolicy: 'limited', maxPauses: 2, reviewMode: 'answers' });

    // Published exams are fixed.
    expect(await updateExamSettings(ctx, admin, id, settings({ title: 'Changed' }), meta)).toEqual({ ok: false, code: 'NOT_EDITABLE' });
    expect(await setExamQuestions(ctx, admin, id, [p3Ids[0]], meta)).toEqual({ ok: false, code: 'NOT_EDITABLE' });

    // Once a child has started it, it cannot go back to draft; archive hides it.
    const started = await startExam(ctx, student, id);
    expect(started).toMatchObject({ ok: true });
    expect(await transitionExam(ctx, admin, id, 'return_to_draft', meta)).toEqual({ ok: false, code: 'HAS_SESSIONS' });
    expect((await getExamForEdit(ctx, admin, id))!.timesStarted).toBe(1);
    expect(await transitionExam(ctx, admin, id, 'archive', meta)).toEqual({ ok: true, status: 'archived' });
    expect((await listExams(ctx, student))!.map((e) => e.paperId)).not.toContain(id);

    // A copy is an editable draft with the same rules and questions.
    const copy = await duplicateExam(ctx, admin, id, meta);
    if (!copy.ok) throw new Error('copy failed');
    const copied = (await getExamForEdit(ctx, admin, copy.paperId))!;
    expect(copied).toMatchObject({ title: 'Copy of Fractions check', status: 'draft', editable: true, durationMinutes: 15, maxPauses: 2, timesStarted: 0 });
    expect(copied.selected.map((q) => q.id)).toEqual(chosen);

    const logs = await testDb.db.select().from(auditLogs).where(and(eq(auditLogs.resourceType, 'exam_paper'), eq(auditLogs.resourceId, id)));
    expect(logs.map((l) => l.action).sort()).toEqual(['exam.archive', 'exam.copy', 'exam.create', 'exam.publish', 'exam.set_questions', 'exam.update_settings']);
    expect(logs.every((l) => l.actorId === admin.id)).toBe(true);
  });

  it('an unstarted published exam can go back to draft', async () => {
    const created = await createExam(ctx, admin, { title: 'Short one', subjectCode: 'MA', gradeCode: 'P3' }, meta);
    if (!created.ok) throw new Error('create failed');
    await setExamQuestions(ctx, admin, created.paperId, [p3Ids[4]], meta);
    expect(await transitionExam(ctx, admin, created.paperId, 'publish', meta)).toMatchObject({ ok: true });
    expect(await transitionExam(ctx, admin, created.paperId, 'return_to_draft', meta)).toEqual({ ok: true, status: 'draft' });
    expect(await transitionExam(ctx, admin, created.paperId, 'archive', meta)).toEqual({ ok: false, code: 'NOT_ALLOWED' });
  });

  it('validates rules and questions', async () => {
    const created = await createExam(ctx, admin, { title: 'Rules test', subjectCode: 'MA', gradeCode: 'P3' }, meta);
    if (!created.ok) throw new Error('create failed');
    const id = created.paperId;

    const bad = await updateExamSettings(ctx, admin, id, settings({ durationMinutes: '', maxPauses: '', pauseMinutesTotal: '0' }), meta);
    expect(bad).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    if (!bad.ok && bad.code === 'VALIDATION_FAILED') expect(Object.keys(bad.fields)).toEqual(['pauseMinutesTotal']);
    const missing = await updateExamSettings(ctx, admin, id, settings({ durationMinutes: '', maxPauses: '' }), meta);
    if (missing.ok || missing.code !== 'VALIDATION_FAILED') throw new Error('expected validation failure');
    expect(Object.keys(missing.fields).sort()).toEqual(['durationMinutes', 'maxPauses']);

    // Untimed with unlimited pauses clears the limits.
    expect(await updateExamSettings(ctx, admin, id, settings({ title: 'Rules test', timerMode: 'untimed', durationMinutes: '', pausePolicy: 'unlimited', maxPauses: '', pauseMinutesTotal: '' }), meta)).toEqual({ ok: true });
    const paper = await testDb.db.query.examPapers.findFirst({ where: eq(examPapers.id, id) });
    expect(paper).toMatchObject({ timerMode: 'untimed', totalDurationMinutes: null, maxPauses: null, maxPauseSecondsTotal: null });

    // Questions from another grade or subject are refused.
    const otherGrade = sampleId('question:ma-p1-balloons');
    expect(await setExamQuestions(ctx, admin, id, [p3Ids[0], otherGrade], meta)).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    expect(await setExamQuestions(ctx, admin, id, ['not-a-uuid'], meta)).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
  });

  it('will not publish while a chosen question is hidden from students, and the student list hides it if one is withdrawn later', async () => {
    const created = await createExam(ctx, admin, { title: 'Visibility test', subjectCode: 'MA', gradeCode: 'P3' }, meta);
    if (!created.ok) throw new Error('create failed');
    const id = created.paperId;
    await setExamQuestions(ctx, admin, id, [p3Ids[3]], meta);
    await testDb.db.update(questions).set({ publicationStatus: 'withdrawn' }).where(eq(questions.id, p3Ids[3]));
    expect(await transitionExam(ctx, admin, id, 'publish', meta)).toEqual({ ok: false, code: 'NOT_READY', problems: ['1 question is not published to students.'] });

    await testDb.db.update(questions).set({ publicationStatus: 'published' }).where(eq(questions.id, p3Ids[3]));
    expect(await transitionExam(ctx, admin, id, 'publish', meta)).toMatchObject({ ok: true });
    expect((await listExams(ctx, student))!.map((e) => e.paperId)).toContain(id);
    await testDb.db.update(questions).set({ publicationStatus: 'withdrawn' }).where(eq(questions.id, p3Ids[3]));
    expect((await listExams(ctx, student))!.map((e) => e.paperId)).not.toContain(id);
    await testDb.db.update(questions).set({ publicationStatus: 'published' }).where(eq(questions.id, p3Ids[3]));
  });

  it('lists custom exams with how often they were started', async () => {
    const rows = (await listExamPapers(ctx, admin))!;
    expect(rows.find((r) => r.title === 'Fractions check')).toMatchObject({ status: 'archived', questionCount: 3, timesStarted: 1, durationMinutes: 15 });
    expect(rows.find((r) => r.title === 'Rules test')).toMatchObject({ status: 'draft', durationMinutes: null });
  });

  it('lists the allowed status steps', () => {
    expect(allowedExamActions('draft')).toEqual(['publish']);
    expect(allowedExamActions('published')).toEqual(['archive', 'return_to_draft']);
    expect(allowedExamActions('archived')).toEqual(['publish', 'return_to_draft']);
  });
});
