// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { sampleId, seedSampleContent } from '@/lib/db/seeds/sample-content';
import { contentRightsGrants, gradeLevels, questionAssets, questions, sourcePapers, subjects } from '@/lib/db/schema';
import type { SessionUser } from '@/lib/auth/service';
import { createAdmin } from '@/lib/admin/questions';
import { canViewQuestionImage, loadQuestionImages, questionImageUrl } from './images';

const user = (role: SessionUser['role']): SessionUser => ({ id: '00000000-0000-4000-8000-00000000000a', email: `${role}@example.test`, role, firstName: 'T', lastName: 'U' });

describe('question images', () => {
  let testDb: TestDb;
  const published = sampleId('question:ma-p3-tenth-term'); // sample, no paper, published
  let fromPaper: string; // published, from a paper
  let paperId: string;
  let adminId: string;
  const asset = { a: '', b: '', paper: '' };

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    const created = await createAdmin(testDb.db, { email: 'admin@example.test', firstName: 'A', lastName: 'D', password: 'Admin-Rainbow-2024' });
    if (!created.ok) throw new Error('setup');
    adminId = created.userId;

    const [second, first] = await testDb.db.insert(questionAssets).values([
      { questionId: published, assetType: 'image', storageKey: 'question-assets/t/b.png', mimeType: 'image/png', width: 400, height: 100, sortOrder: 1 },
      { questionId: published, assetType: 'image', storageKey: 'question-assets/t/a.png', mimeType: 'image/png', width: 800, height: 200, sortOrder: 0, altText: { en: 'A bar chart of apples' } },
    ]).returning();
    asset.a = first.id; asset.b = second.id;

    const [ma] = await testDb.db.select().from(subjects).where(eq(subjects.code, 'MA'));
    const [p3] = await testDb.db.select().from(gradeLevels).where(eq(gradeLevels.code, 'P3'));
    const [paper] = await testDb.db.insert(sourcePapers).values({ subjectId: ma.id, gradeLevelId: p3.id, year: 2025, season: 'spring', title: 'Paper' }).returning();
    paperId = paper.id;
    const [q] = await testDb.db.insert(questions).values({ subjectId: ma.id, gradeLevelId: p3.id, sourcePaperId: paperId, publicationStatus: 'published' }).returning();
    fromPaper = q.id;
    const [pa] = await testDb.db.insert(questionAssets).values({ questionId: fromPaper, assetType: 'image', storageKey: 'question-assets/t/p.png', mimeType: 'image/png' }).returning();
    asset.paper = pa.id;
  });
  afterAll(async () => { await testDb.close(); });

  it('lists a question\'s images in order, with a plain description when none was written', async () => {
    const images = (await loadQuestionImages(testDb.db, [published])).get(published)!;
    expect(images).toEqual([
      { id: asset.a, url: questionImageUrl(asset.a), width: 800, height: 200, alt: 'A bar chart of apples' },
      { id: asset.b, url: questionImageUrl(asset.b), width: 400, height: 100, alt: 'Picture 2 for this question' },
    ]);
    expect((await loadQuestionImages(testDb.db, [sampleId('question:ma-p1-balloons')])).get(sampleId('question:ma-p1-balloons'))).toBeUndefined();
  });

  it('lets admins see any image, including drafts and papers without rights', async () => {
    await testDb.db.update(questions).set({ publicationStatus: 'draft' }).where(eq(questions.id, published));
    expect(await canViewQuestionImage(testDb.db, user('admin'), asset.a)).toEqual({ storageKey: 'question-assets/t/a.png', mimeType: 'image/png' });
    expect(await canViewQuestionImage(testDb.db, user('admin'), asset.paper)).not.toBeNull();
    await testDb.db.update(questions).set({ publicationStatus: 'published' }).where(eq(questions.id, published));
  });

  it('lets students see images only of questions they may see', async () => {
    const student = user('student');
    expect(await canViewQuestionImage(testDb.db, student, asset.a)).not.toBeNull(); // published, no paper
    expect(await canViewQuestionImage(testDb.db, student, asset.paper)).toBeNull(); // paper without a grant

    await testDb.db.insert(contentRightsGrants).values({ sourcePaperId: paperId, scope: 'enrolled_students', grantType: 'licensed', recordedBy: adminId });
    expect(await canViewQuestionImage(testDb.db, student, asset.paper)).not.toBeNull();

    await testDb.db.update(questions).set({ publicationStatus: 'withdrawn' }).where(eq(questions.id, published));
    expect(await canViewQuestionImage(testDb.db, student, asset.a)).toBeNull(); // withdrawn
    await testDb.db.update(questions).set({ publicationStatus: 'published' }).where(eq(questions.id, published));
  });

  it('never shows images to parents, signed-out visitors, or for made-up ids', async () => {
    expect(await canViewQuestionImage(testDb.db, user('parent'), asset.a)).toBeNull();
    expect(await canViewQuestionImage(testDb.db, null, asset.a)).toBeNull();
    expect(await canViewQuestionImage(testDb.db, user('admin'), 'not-a-uuid')).toBeNull();
    expect(await canViewQuestionImage(testDb.db, user('admin'), '00000000-0000-4000-8000-000000000999')).toBeNull();
  });
});
