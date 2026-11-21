// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { sampleId, seedSampleContent } from '@/lib/db/seeds/sample-content';
import {
  answerKeys, answerKeyVersions, answerVerification, auditLogs, contentRightsGrants, gradeLevels, questionAssets, questionChoices, questions,
  questionTopics, questionTranslations, questionVersions, sourcePapers, subjects, topics, users,
} from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { authenticate, type AuthContext, type SessionUser } from '@/lib/auth/service';
import {
  allowedActions, createAdmin, getQuestionForEdit, listPaperOptions, listQuestions, publishProblems, transitionQuestion, updateQuestion,
} from './questions';

const meta = { ip: '100.64.9.1', userAgent: 'vitest' };
const PASSWORD = 'Admin-Rainbow-2024';

describe('admin question bank', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let admin: SessionUser;
  const parentLike: SessionUser = { id: '00000000-0000-4000-8000-000000000001', email: 'p@example.test', role: 'parent', firstName: 'P', lastName: 'Q' };
  const balloons = sampleId('question:ma-p1-balloons');

  const editInput = async (questionId: string, overrides: Record<string, unknown> = {}) => {
    const q = (await getQuestionForEdit(ctx, admin, questionId))!;
    return {
      stem: q.stem,
      choices: Object.fromEntries(q.choices.map((c) => [c.label, c.text])),
      correctLabel: q.correctLabels[0],
      acceptedAnswers: q.acceptedAnswers.join(', '),
      difficulty: q.difficulty ?? '',
      topicId: q.topicId ?? '',
      hint: q.hint,
      explanation: q.explanation,
      steps: q.steps,
      ...overrides,
    };
  };

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    ctx = { db: testDb.db, mailer: new MemoryMailer(), appUrl: 'http://localhost:3000' };
    const created = await createAdmin(testDb.db, { email: 'Admin@Example.test', firstName: 'Ada', lastName: 'Min', password: PASSWORD });
    if (!created.ok) throw new Error('admin setup failed');
    admin = { id: created.userId, email: 'admin@example.test', role: 'admin', firstName: 'Ada', lastName: 'Min' };
  });
  afterAll(async () => { await testDb.close(); });

  describe('createAdmin', () => {
    it('creates a verified admin who can sign in, and logs it', async () => {
      const signedIn = await authenticate(ctx, { email: 'admin@example.test', password: PASSWORD }, meta);
      expect(signedIn).toMatchObject({ ok: true, role: 'admin' });
      const log = await testDb.db.query.auditLogs.findFirst({ where: eq(auditLogs.action, 'admin.create') });
      expect(log).toMatchObject({ actorType: 'system', resourceId: admin.id });
      expect(JSON.stringify(log)).not.toContain(PASSWORD);
    });

    it('rejects a second account with the same email and a weak password', async () => {
      expect(await createAdmin(testDb.db, { email: 'admin@example.test', firstName: 'A', lastName: 'B', password: PASSWORD })).toEqual({ ok: false, code: 'EMAIL_IN_USE' });
      expect(await createAdmin(testDb.db, { email: 'new@example.test', firstName: 'A', lastName: 'B', password: 'short' })).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    });
  });

  describe('access', () => {
    it('refuses non-admins everywhere', async () => {
      expect(await listQuestions(ctx, parentLike, {})).toBeNull();
      expect(await getQuestionForEdit(ctx, parentLike, balloons)).toBeNull();
      expect(await updateQuestion(ctx, parentLike, balloons, {}, meta)).toEqual({ ok: false, code: 'NOT_FOUND' });
      expect(await transitionQuestion(ctx, parentLike, balloons, 'withdraw', 'x', meta)).toEqual({ ok: false, code: 'NOT_FOUND' });
    });

    it('treats a malformed id as not found', async () => {
      expect(await getQuestionForEdit(ctx, admin, 'not-a-uuid')).toBeNull();
    });
  });

  describe('listQuestions', () => {
    it('filters by subject, grade, status and text, and pages', async () => {
      const all = (await listQuestions(ctx, admin, {}))!;
      expect(all.total).toBe(55);
      expect(all.rows).toHaveLength(25);
      expect(all.pages).toBe(3);

      const p1Maths = (await listQuestions(ctx, admin, { subject: 'MA', grade: 'P1' }))!;
      expect(p1Maths.rows.length).toBeGreaterThan(0);
      expect(p1Maths.rows.every((r) => r.subject === 'Mathematics' && r.grade === 'P1')).toBe(true);

      const search = (await listQuestions(ctx, admin, { q: 'balloons' }))!;
      expect(search.rows.map((r) => r.id)).toContain(balloons);

      expect((await listQuestions(ctx, admin, { status: 'draft' }))!.total).toBe(0);
      // Unknown filter values are ignored, not passed to SQL.
      expect((await listQuestions(ctx, admin, { subject: "MA' OR 1=1", grade: 'P9', status: 'nope', page: 99 }))!.page).toBe(3);
      // LIKE wildcards are matched literally: only the two stems with a real % sign.
      expect((await listQuestions(ctx, admin, { q: '%' }))!.total).toBe(2);
    });
  });

  describe('updateQuestion', () => {
    it('saves edits, versions them, sends published content back to review and logs the change', async () => {
      const input = await editInput(balloons, { stem: 'Sam has 3 red balloons and 4 blue balloons. How many balloons altogether?', hint: 'Count them all.' });
      const result = await updateQuestion(ctx, admin, balloons, input, meta);
      expect(result).toEqual({ ok: true, newVersion: 2, sentBackToReview: true });

      const q = (await getQuestionForEdit(ctx, admin, balloons))!;
      expect(q.stem).toContain('altogether');
      expect(q.hint).toBe('Count them all.');
      expect(q.status).toBe('in_review');
      expect(q.currentVersion).toBe(2);
      expect(q.history[0]).toMatchObject({ action: 'question.update', by: 'admin@example.test' });

      const versions = await testDb.db.select().from(questionVersions).where(eq(questionVersions.questionId, balloons));
      expect(versions.map((v) => v.versionNumber).sort()).toEqual([1, 2]);
      expect(JSON.stringify(versions.find((v) => v.versionNumber === 1)!.snapshot)).not.toContain('altogether');
      // The answer did not change, so no new answer-key version.
      const key = await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, balloons) });
      expect(key!.currentVersion).toBe(1);
    });

    it('versions a changed answer and records the admin as the human reviewer', async () => {
      const result = await updateQuestion(ctx, admin, balloons, await editInput(balloons, { correctLabel: 'C' }), meta);
      expect(result).toMatchObject({ ok: true, newVersion: 3 });
      const key = await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, balloons) });
      expect(key).toMatchObject({ correctChoiceLabels: ['C'], currentVersion: 2 });
      const keyVersions = await testDb.db.select().from(answerKeyVersions).where(eq(answerKeyVersions.answerKeyId, key!.id));
      expect(keyVersions).toHaveLength(1);
      expect(keyVersions[0]).toMatchObject({ versionNumber: 2, changedBy: admin.id });
      const verification = await testDb.db.query.answerVerification.findFirst({ where: eq(answerVerification.questionId, balloons) });
      expect(verification).toMatchObject({ state: 'verified', provenanceSource: 'human_review', reviewedBy: admin.id });
      // Put the right answer back.
      await updateQuestion(ctx, admin, balloons, await editInput(balloons, { correctLabel: 'B' }), meta);
    });

    it('rejects incomplete edits', async () => {
      const bad = await updateQuestion(ctx, admin, balloons, await editInput(balloons, { stem: ' ', correctLabel: 'Z', choices: { A: '6', B: '', C: '8', D: '1' } }), meta);
      expect(bad).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
      if (!bad.ok && bad.code === 'VALIDATION_FAILED') {
        expect(Object.keys(bad.fields).sort()).toEqual(['stem']); // schema errors are reported first
      }
      const bad2 = await updateQuestion(ctx, admin, balloons, await editInput(balloons, { correctLabel: 'Z', choices: { A: '6', B: '', C: '8', D: '1' } }), meta);
      if (bad2.ok || bad2.code !== 'VALIDATION_FAILED') throw new Error('expected validation failure');
      expect(Object.keys(bad2.fields).sort()).toEqual(['choice_B', 'correctLabel']);
    });

    it('rejects a topic from another grade', async () => {
      const otherTopic = sampleId('topic:MA-P2-MUL');
      const exists = await testDb.db.query.topics.findFirst({ where: (t, { eq: e }) => e(t.id, otherTopic) });
      const anyOther = exists ? otherTopic : (await testDb.db.query.topics.findFirst({ where: (t, { ne }) => ne(t.code, 'MA-P1-ADD') }))!.id;
      const result = await updateQuestion(ctx, admin, balloons, await editInput(balloons, { topicId: anyOther }), meta);
      expect(result).toMatchObject({ ok: false, code: 'VALIDATION_FAILED', fields: { topicId: expect.any(String) } });
    });
  });

  describe('publication workflow', () => {
    it('lists only the actions allowed from each status', () => {
      expect(allowedActions('draft')).toEqual(['submit_for_review']);
      expect(allowedActions('in_review')).toEqual(['approve', 'return_to_draft']);
      expect(allowedActions('approved')).toEqual(['publish', 'withdraw', 'return_to_draft']);
      expect(allowedActions('published')).toEqual(['withdraw']);
      expect(allowedActions('withdrawn')).toEqual(['return_to_draft']);
    });

    it('approves and publishes a reviewed question, recording who and when', async () => {
      expect(await transitionQuestion(ctx, admin, balloons, 'publish', undefined, meta)).toEqual({ ok: false, code: 'NOT_ALLOWED' });
      expect(await transitionQuestion(ctx, admin, balloons, 'approve', undefined, meta)).toEqual({ ok: true, status: 'approved' });
      expect(await transitionQuestion(ctx, admin, balloons, 'publish', undefined, meta)).toEqual({ ok: true, status: 'published' });
      const q = await testDb.db.query.questions.findFirst({ where: eq(questions.id, balloons) });
      expect(q).toMatchObject({ publicationStatus: 'published', approvedBy: admin.id });
      expect(q!.publishedAt).toBeInstanceOf(Date);
    });

    it('needs a reason to withdraw, and keeps it', async () => {
      expect(await transitionQuestion(ctx, admin, balloons, 'withdraw', '  ', meta)).toEqual({ ok: false, code: 'REASON_REQUIRED' });
      expect(await transitionQuestion(ctx, admin, balloons, 'withdraw', 'Picture is unclear', meta)).toEqual({ ok: true, status: 'withdrawn' });
      const q = (await getQuestionForEdit(ctx, admin, balloons))!;
      expect(q.withdrawnReason).toBe('Picture is unclear');
      expect(q.history[0]).toMatchObject({ action: 'question.withdraw', reason: 'Picture is unclear' });
    });

    it('can go back to draft and through review again', async () => {
      for (const action of ['return_to_draft', 'submit_for_review', 'approve', 'publish'] as const) {
        expect(await transitionQuestion(ctx, admin, balloons, action, undefined, meta)).toMatchObject({ ok: true });
      }
    });

    it('will not approve a question whose answer is unverified', async () => {
      const id = sampleId('question:ma-p1-count-by-twos');
      await testDb.db.update(answerVerification).set({ state: 'under_review' }).where(eq(answerVerification.questionId, id));
      await testDb.db.update(questions).set({ publicationStatus: 'in_review' }).where(eq(questions.id, id));
      const result = await transitionQuestion(ctx, admin, id, 'approve', undefined, meta);
      expect(result).toEqual({ ok: false, code: 'NOT_READY', problems: ['The answer has not been verified.'] });
    });

    it('will not publish a question from a source paper without a rights grant for students', async () => {
      const id = sampleId('question:ma-p1-count-by-twos');
      await testDb.db.update(answerVerification).set({ state: 'verified' }).where(eq(answerVerification.questionId, id));
      const [ma] = await testDb.db.select().from(subjects).where(eq(subjects.code, 'MA'));
      const [p1] = await testDb.db.select().from(gradeLevels).where(eq(gradeLevels.code, 'P1'));
      const [paper] = await testDb.db.insert(sourcePapers).values({ subjectId: ma.id, gradeLevelId: p1.id, year: 2024, season: 'autumn', title: 'Test paper' }).returning();
      await testDb.db.update(questions).set({ sourcePaperId: paper.id }).where(eq(questions.id, id));

      const rightsProblem = 'No current rights grant lets students see questions from this paper.';
      expect(await publishProblems(testDb.db, id)).toEqual([rightsProblem]);

      // An internal-review grant is not enough.
      await testDb.db.insert(contentRightsGrants).values({ sourcePaperId: paper.id, scope: 'internal_review', recordedBy: admin.id });
      expect(await publishProblems(testDb.db, id)).toEqual([rightsProblem]);
      // An expired student grant is not enough.
      await testDb.db.insert(contentRightsGrants).values({ sourcePaperId: paper.id, scope: 'enrolled_students', grantType: 'licensed', validTo: '2020-01-01', recordedBy: admin.id });
      expect(await publishProblems(testDb.db, id)).toEqual([rightsProblem]);
      // A current student grant is.
      await testDb.db.insert(contentRightsGrants).values({ sourcePaperId: paper.id, scope: 'enrolled_students', grantType: 'licensed', recordedBy: admin.id });
      expect(await publishProblems(testDb.db, id)).toEqual([]);
      expect(await transitionQuestion(ctx, admin, id, 'approve', undefined, meta)).toEqual({ ok: true, status: 'approved' });

      const detail = (await getQuestionForEdit(ctx, admin, id))!;
      expect(detail.sourcePaper).toMatchObject({ title: 'Test paper', rightsForStudents: true });
    });

    it('logs every transition with the admin and the status change', async () => {
      const logs = await testDb.db.select().from(auditLogs)
        .where(and(eq(auditLogs.resourceId, balloons), eq(auditLogs.actorId, admin.id)));
      expect(logs.map((l) => l.action)).toEqual(expect.arrayContaining([
        'question.update', 'question.approve', 'question.publish', 'question.withdraw', 'question.return_to_draft', 'question.submit_for_review',
      ]));
      const publish = logs.find((l) => l.action === 'question.publish')!;
      expect(publish).toMatchObject({ previousValue: { status: 'approved' }, newValue: { status: 'published' }, ipAddress: meta.ip });
      // Admin rows never show up for a regular user lookup by mistake.
      expect((await testDb.db.query.users.findFirst({ where: eq(users.id, admin.id) }))!.role).toBe('admin');
    });
  });

  describe('finishing imported questions (T-703)', () => {
    let paperId: string;
    const ids: string[] = [];

    beforeAll(async () => {
      // A small imported-style paper: three P2 maths drafts in paper order, the first with a picture and picture choices.
      const [ma] = await testDb.db.select().from(subjects).where(eq(subjects.code, 'MA'));
      const [p2] = await testDb.db.select().from(gradeLevels).where(eq(gradeLevels.code, 'P2'));
      const [paper] = await testDb.db.insert(sourcePapers).values({ subjectId: ma.id, gradeLevelId: p2.id, year: 2026, season: 'spring', title: 'Imported paper', importerPaperId: 'imp-1' }).returning();
      paperId = paper.id;
      for (const [section, number] of [[2, 1], [1, 2], [1, 1]]) {
        const [q] = await testDb.db.insert(questions).values({
          subjectId: ma.id, gradeLevelId: p2.id, sourcePaperId: paperId, sourceSectionNumber: section, sourceQuestionNumber: number,
          importerQuestionId: `s${section}-q${number}`, publicationStatus: 'draft',
        }).returning();
        await testDb.db.insert(questionTranslations).values({ questionId: q.id, locale: 'en', stemMd: `Imported ${section}.${number}`, origin: 'imported', reviewStatus: 'draft' });
        await testDb.db.insert(questionChoices).values(['A', 'B'].map((label, i) => ({ questionId: q.id, label, text: section === 1 && number === 1 ? null : { en: label }, sortOrder: i })));
        await testDb.db.insert(answerVerification).values({ questionId: q.id, state: 'unknown' });
        ids.push(q.id);
      }
      await testDb.db.insert(questionAssets).values({ questionId: ids[2], assetType: 'image', storageKey: 'question-assets/imp-1/fig.png', mimeType: 'image/png' });
    });

    const first = () => ids[2]; // section 1, question 1 (inserted last)

    it('lists a paper in its own order with positions, and filters what still needs work', async () => {
      const list = (await listQuestions(ctx, admin, { paper: paperId }))!;
      expect(list.rows.map((r) => r.position)).toEqual(['Section 1, question 1', 'Section 1, question 2', 'Section 2, question 1']);
      expect(list.rows.every((r) => r.verification !== 'verified' && !r.hasTopic)).toBe(true);
      expect((await listQuestions(ctx, admin, { paper: paperId, needs: 'answer' }))!.total).toBe(3);
      expect((await listQuestions(ctx, admin, { paper: 'none' }))!.rows.every((r) => r.position === null)).toBe(true);
      expect(await listPaperOptions(ctx, admin)).toEqual(expect.arrayContaining([{ id: paperId, title: 'Imported paper' }]));
    });

    it('links to the next question of the paper', async () => {
      expect((await getQuestionForEdit(ctx, admin, first()))!.sourcePaper).toMatchObject({ position: 'Section 1, question 1', nextQuestionId: ids[1] });
      expect((await getQuestionForEdit(ctx, admin, ids[1]))!.sourcePaper!.nextQuestionId).toBe(ids[0]);
      expect((await getQuestionForEdit(ctx, admin, ids[0]))!.sourcePaper!.nextQuestionId).toBeNull();
    });

    it('accepts empty choices when the answers are drawn in the picture, saves a picture description, and creates a topic', async () => {
      const detail = (await getQuestionForEdit(ctx, admin, first()))!;
      const assetId = detail.images[0].id;
      const result = await updateQuestion(ctx, admin, first(), {
        stem: detail.stem, choices: { A: '', B: '' }, correctLabel: 'B', difficulty: 'easy',
        newTopic: 'Number patterns (JISMO)', imageAlt: { [assetId]: 'Flowers numbered 101, 94, 87' },
      }, meta);
      expect(result).toMatchObject({ ok: true });

      const after = (await getQuestionForEdit(ctx, admin, first()))!;
      expect(after.imageDescriptions[assetId]).toBe('Flowers numbered 101, 94, 87');
      expect(after.images[0].alt).toBe('Flowers numbered 101, 94, 87');
      const topic = await testDb.db.query.topics.findFirst({ where: eq(topics.id, after.topicId!) });
      expect(topic).toMatchObject({ code: 'MA-P2-NUMBER-PATTERNS-JISMO', name: { en: 'Number patterns (JISMO)' } });
      expect(await publishProblems(testDb.db, first())).toEqual(['No current rights grant lets students see questions from this paper.']);
      expect((await listQuestions(ctx, admin, { paper: paperId, needs: 'answer' }))!.total).toBe(2);
      expect((await listQuestions(ctx, admin, { paper: paperId, needs: 'topic' }))!.total).toBe(2);
    });

    it('reuses a topic with the same name instead of making a second one', async () => {
      const detail = (await getQuestionForEdit(ctx, admin, ids[1]))!;
      expect(await updateQuestion(ctx, admin, ids[1], { stem: detail.stem, choices: { A: 'A', B: 'B' }, correctLabel: 'A', newTopic: '  number PATTERNS (jismo)' }, meta)).toMatchObject({ ok: true });
      const links = await testDb.db.select().from(questionTopics).where(eq(questionTopics.questionId, ids[1]));
      const original = (await getQuestionForEdit(ctx, admin, first()))!.topicId;
      expect(links.map((l) => l.topicId)).toEqual([original]);
      expect(await testDb.db.select().from(topics).where(eq(topics.code, 'MA-P2-NUMBER-PATTERNS-JISMO-2'))).toHaveLength(0);
    });

    it('still needs choice text when there is no picture, and refuses odd input', async () => {
      const detail = (await getQuestionForEdit(ctx, admin, ids[0]))!;
      const empty = await updateQuestion(ctx, admin, ids[0], { stem: detail.stem, choices: { A: '', B: 'B' }, correctLabel: 'B' }, meta);
      expect(empty).toMatchObject({ ok: false, code: 'VALIDATION_FAILED', fields: { choice_A: expect.any(String) } });
      const short = await updateQuestion(ctx, admin, ids[0], { stem: detail.stem, choices: { A: 'A', B: 'B' }, correctLabel: 'B', newTopic: 'ab' }, meta);
      expect(short).toMatchObject({ ok: false, fields: { newTopic: expect.any(String) } });
      const foreign = await updateQuestion(ctx, admin, ids[0], { stem: detail.stem, choices: { A: 'A', B: 'B' }, correctLabel: 'B', imageAlt: { '00000000-0000-4000-8000-000000000123': 'x' } }, meta);
      expect(foreign).toMatchObject({ ok: false, fields: { imageAlt: expect.any(String) } });
    });
  });
});
