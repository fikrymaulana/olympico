// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import {
  answerKeys, answerVerification, auditLogs, questionAssets, questionChoices, questionLearningContent, questions, sourcePapers,
} from '@/lib/db/schema';
import { LocalFileStore } from '@/lib/storage/files';
import { publishProblems } from '@/lib/admin/questions';
import { cleanText, gradeFromLevel, PackError, readPack, subjectFromPaper } from './pack';
import { importPack } from './import';

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a0f10000000049454e44ae426082', 'hex');
const sha = (data: Buffer | string) => `sha256:${createHash('sha256').update(data).digest('hex')}`;

type PackOptions = { paper?: Record<string, unknown>; questions?: Record<string, unknown>[]; breakChecksum?: boolean; changedSideFile?: boolean; schema?: string };

function question(id: string, section: number, number: number, extra: Record<string, unknown> = {}) {
  return {
    id, section_id: `section-0${section}`, source_question_number: number, text: `Question ${id}`,
    choices: [{ key: 'A', text: '1' }, { key: 'B', text: '2' }, { key: 'C', text: '3' }, { key: 'D', text: '4' }],
    correct_answer: null, answer_status: 'unknown', hint: '', explanation: '', tutorial: { enabled: false, steps: [] },
    visual_assets: [], has_visual_answer_choices: false, ...extra,
  };
}

async function writePack(dir: string, options: PackOptions = {}) {
  await mkdir(path.join(dir, 'images', 'visual-assets'), { recursive: true });
  await writeFile(path.join(dir, 'images', 'visual-assets', 'q1-figure.png'), PNG);
  const pack = {
    schema_version: options.schema ?? '1.0', pack_id: 'test-pack--1.0',
    paper: { id: 'jismo-autumn-2025-math-p3', name: 'JISMO Autumn 2025 Math P3', level: 'Primary 3', season: 'Autumn', year: 2025, ...options.paper },
    questions: options.questions ?? [
      question('section-01-q001', 1, 1, { visual_assets: ['images/visual-assets/q1-figure.png'] }),
      question('section-01-q002', 1, 2, { correct_answer: 'c', answer_status: 'known', hint: 'Count again.', provider: 'x', model: 'y' }),
      question('section-02-q001', 2, 1, { choices: [], correct_answer: '42', answer_status: 'known' }),
    ],
    visual_assets: [{ id: 'a1', question_id: 'section-01-q001', image_path: 'visual-assets/q1-figure.png', width: 1, height: 1 }],
  };
  const packJson = JSON.stringify(pack);
  await writeFile(path.join(dir, 'pack.json'), packJson);
  await writeFile(path.join(dir, 'manifest.json'), JSON.stringify({
    schema_version: options.schema ?? '1.0', pack_id: 'test-pack--1.0',
    checksums: {
      'pack.json': options.breakChecksum ? sha('something else') : sha(packJson),
      'questions.json': sha('[]'),
    },
  }));
  await writeFile(path.join(dir, 'questions.json'), options.changedSideFile ? '[{"edited":true}]' : '[]');
}

describe('Question Pack import', () => {
  let testDb: TestDb;
  let tmp: string;
  let store: LocalFileStore;

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    tmp = await mkdtemp(path.join(os.tmpdir(), 'olympico-pack-'));
    store = new LocalFileStore(path.join(tmp, 'storage'));
  });
  afterAll(async () => {
    await testDb.close();
    await rm(tmp, { recursive: true, force: true });
  });

  describe('reading a pack', () => {
    it('reads the paper and plans each question', async () => {
      const dir = path.join(tmp, 'ok'); await writePack(dir);
      const plan = await readPack(dir);
      expect(plan.paper).toEqual({ importerPaperId: 'jismo-autumn-2025-math-p3', title: 'JISMO Autumn 2025 Math P3', subjectCode: 'MA', gradeCode: 'P3', year: 2025, season: 'autumn', isPracticePaper: false });
      expect(plan.questions.map((q) => [q.importerQuestionId, q.sectionNumber, q.questionNumber, q.type])).toEqual([
        ['section-01-q001', 1, 1, 'single_choice'], ['section-01-q002', 1, 2, 'single_choice'], ['section-02-q001', 2, 1, 'short_text'],
      ]);
      expect(plan.questions[1].answer).toEqual({ correctChoiceLabels: ['C'], acceptedAnswers: null, packStatus: 'known' });
      expect(plan.questions[2].answer).toEqual({ correctChoiceLabels: null, acceptedAnswers: ['42'], packStatus: 'known' });
      expect(plan.warnings).toEqual(['1 of 3 questions have no answer in the pack; admins must enter them before publishing.']);
    });

    it('refuses packs that are edited, unsupported, or point outside their folder', async () => {
      const edited = path.join(tmp, 'edited'); await writePack(edited, { breakChecksum: true });
      await expect(readPack(edited)).rejects.toThrow(/pack.json does not match/);
      const old = path.join(tmp, 'old'); await writePack(old, { schema: '0.9' });
      await expect(readPack(old)).rejects.toThrow(/not supported/);
      const escape = path.join(tmp, 'escape'); await writePack(escape, { questions: [question('q1', 1, 1, { visual_assets: ['../ok/pack.json'] })] });
      await expect(readPack(escape)).rejects.toThrow(/leaves the pack folder/);
      const missing = path.join(tmp, 'missing'); await writePack(missing, { questions: [question('q1', 1, 1, { visual_assets: ['images/visual-assets/nope.png'] })] });
      await expect(readPack(missing)).rejects.toThrow(/missing from the pack/);
      const dupes = path.join(tmp, 'dupes'); await writePack(dupes, { questions: [question('q1', 1, 1), question('q2', 1, 1)] });
      await expect(readPack(dupes)).rejects.toThrow(/Two questions are number 1/);
      await expect(readPack(path.join(tmp, 'no-such-folder'))).rejects.toBeInstanceOf(PackError);
    });

    it('finds images listed relative to images/, as pack.json does', async () => {
      const dir = path.join(tmp, 'bare'); await writePack(dir, { questions: [question('q1', 1, 1, { visual_assets: ['visual-assets/q1-figure.png'] })] });
      const plan = await readPack(dir);
      expect(plan.questions[0].assets[0].sourcePath).toBe(path.join(dir, 'images', 'visual-assets', 'q1-figure.png'));
    });

    it('only warns when a file the import does not read was changed after export', async () => {
      const dir = path.join(tmp, 'side'); await writePack(dir, { changedSideFile: true });
      const plan = await readPack(dir);
      expect(plan.warnings).toContain('questions.json was changed after the pack was exported; it is not used by the import.');
      expect(plan.questions).toHaveLength(3);
    });

    it('spells out PDF ligatures but keeps maths symbols', () => {
      expect(cleanText('  the \uFB01gure and \uFB02ower  ')).toBe('the figure and flower');
      expect(cleanText('Area in cm² is ½ of 10 × 4')).toBe('Area in cm² is ½ of 10 × 4');
    });

    it('works out the subject and grade from the paper, or asks', () => {
      expect(subjectFromPaper({ id: 'jismo-spring-2026-math-p2', name: 'JISMO Spring 2026 Math P2' })).toBe('MA');
      expect(subjectFromPaper({ id: 'x', name: 'JISMO Science Primary 4' })).toBe('SC');
      expect(() => subjectFromPaper({ id: 'x', name: 'JISMO Paper' })).toThrow(/--subject/);
      expect(subjectFromPaper({ id: 'x', name: 'JISMO Paper' }, 'SC')).toBe('SC');
      expect(gradeFromLevel('Primary 2')).toBe('P2');
      expect(gradeFromLevel('P6')).toBe('P6');
      expect(() => gradeFromLevel('Grade 9')).toThrow();
    });
  });

  describe('importing', () => {
    it('a dry run checks everything and changes nothing', async () => {
      const dir = path.join(tmp, 'dry'); await writePack(dir, { paper: { id: 'dry-paper', name: 'JISMO Spring 2025 Math P4', level: 'Primary 4', season: 'Spring', year: 2025 } });
      const report = await importPack(testDb.db, store, await readPack(dir), { dryRun: true });
      expect(report).toMatchObject({ dryRun: true, paper: { status: 'would_create' }, created: 3, images: 1, withAnswer: 2 });
      expect(await testDb.db.query.sourcePapers.findFirst({ where: eq(sourcePapers.importerPaperId, 'dry-paper') })).toBeUndefined();
    });

    it('creates the paper and draft questions, stores images, and keeps pack answers unverified', async () => {
      const dir = path.join(tmp, 'real'); await writePack(dir);
      const report = await importPack(testDb.db, store, await readPack(dir));
      expect(report).toMatchObject({ dryRun: false, paper: { status: 'created' }, created: 3, skipped: 0, images: 1, withAnswer: 2 });

      const paper = (await testDb.db.query.sourcePapers.findFirst({ where: eq(sourcePapers.importerPaperId, 'jismo-autumn-2025-math-p3') }))!;
      expect(paper).toMatchObject({ title: 'JISMO Autumn 2025 Math P3', year: 2025, season: 'autumn' });
      const rows = await testDb.db.select().from(questions).where(eq(questions.sourcePaperId, paper.id));
      expect(rows).toHaveLength(3);
      expect(rows.every((q) => q.publicationStatus === 'draft' && q.difficulty === null && !q.isSample)).toBe(true);

      const withImage = rows.find((q) => q.importerQuestionId === 'section-01-q001')!;
      const [asset] = await testDb.db.select().from(questionAssets).where(eq(questionAssets.questionId, withImage.id));
      expect(asset).toMatchObject({ storageKey: 'question-assets/jismo-autumn-2025-math-p3/q1-figure.png', mimeType: 'image/png', width: 1, height: 1 });
      expect((await store.get(asset.storageKey))!.equals(PNG)).toBe(true);
      expect(await testDb.db.select().from(questionChoices).where(eq(questionChoices.questionId, withImage.id))).toHaveLength(4);

      const answered = rows.find((q) => q.importerQuestionId === 'section-01-q002')!;
      expect(await testDb.db.query.answerKeys.findFirst({ where: eq(answerKeys.questionId, answered.id) })).toMatchObject({ correctChoiceLabels: ['C'] });
      expect(await testDb.db.query.answerVerification.findFirst({ where: eq(answerVerification.questionId, answered.id) }))
        .toMatchObject({ state: 'imported', provenanceSource: 'imported_external_key' });
      expect(await testDb.db.query.answerVerification.findFirst({ where: eq(answerVerification.questionId, withImage.id) })).toMatchObject({ state: 'unknown' });
      const [hint] = await testDb.db.select().from(questionLearningContent).where(eq(questionLearningContent.questionId, answered.id));
      expect(hint).toMatchObject({ kind: 'hint', origin: 'ai_assisted', reviewStatus: 'draft' });

      const typed = rows.find((q) => q.importerQuestionId === 'section-02-q001')!;
      expect(typed.questionType).toBe('short_text');

      expect(await testDb.db.query.auditLogs.findFirst({ where: and(eq(auditLogs.action, 'content.import'), eq(auditLogs.resourceId, paper.id)) })).toBeDefined();
    });

    it('nothing reaches students: no rights grant and unverified answers block publishing', async () => {
      const answered = (await testDb.db.query.questions.findFirst({ where: eq(questions.importerQuestionId, 'section-01-q002') }))!;
      expect(await publishProblems(testDb.db, answered.id)).toEqual([
        'The answer has not been verified.',
        'No current rights grant lets students see questions from this paper.',
      ]);
    });

    it('importing again skips what exists and keeps admin edits', async () => {
      const q = (await testDb.db.query.questions.findFirst({ where: eq(questions.importerQuestionId, 'section-01-q001') }))!;
      await testDb.db.update(questions).set({ difficulty: 'hard' }).where(eq(questions.id, q.id));
      const report = await importPack(testDb.db, store, await readPack(path.join(tmp, 'real')));
      expect(report).toMatchObject({ paper: { status: 'existing' }, created: 0, skipped: 3 });
      expect((await testDb.db.query.questions.findFirst({ where: eq(questions.id, q.id) }))!.difficulty).toBe('hard');
    });

    it('links a paper an admin recorded by hand instead of making a second one', async () => {
      const dir = path.join(tmp, 'manual');
      await writePack(dir, { paper: { id: 'jismo-spring-2024-math-p5', name: 'JISMO Spring 2024 Math P5', level: 'Primary 5', season: 'Spring', year: 2024 } });
      const plan = await readPack(dir);
      const [ma] = await testDb.db.query.subjects.findMany({ where: (s, { eq: e }) => e(s.code, 'MA') });
      const [p5] = await testDb.db.query.gradeLevels.findMany({ where: (g, { eq: e }) => e(g.code, 'P5') });
      const [manual] = await testDb.db.insert(sourcePapers).values({ subjectId: ma.id, gradeLevelId: p5.id, year: 2024, season: 'spring', title: 'Recorded by an admin' }).returning();
      const report = await importPack(testDb.db, store, plan);
      expect(report.paper).toEqual({ title: 'Recorded by an admin', status: 'existing' });
      expect((await testDb.db.query.sourcePapers.findFirst({ where: eq(sourcePapers.id, manual.id) }))!.importerPaperId).toBe('jismo-spring-2024-math-p5');
    });

    it('refuses a subject that is not offered at the grade', async () => {
      const dir = path.join(tmp, 'sc1');
      await writePack(dir, { paper: { id: 'sc-p1', name: 'JISMO Science P1', level: 'Primary 1', season: 'Spring', year: 2025 } });
      await expect(importPack(testDb.db, store, await readPack(dir))).rejects.toThrow(/not offered/);
    });
  });

  it('the file store refuses unsafe keys', async () => {
    await expect(store.put('../outside.png', PNG)).rejects.toThrow(/Unsafe/);
    expect(await readFile(path.join(tmp, 'storage', 'question-assets', 'jismo-autumn-2025-math-p3', 'q1-figure.png'))).toBeTruthy();
  });
});
