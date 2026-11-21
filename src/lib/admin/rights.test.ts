// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { sampleId, seedSampleContent } from '@/lib/db/seeds/sample-content';
import { auditLogs, questions } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import type { AuthContext, SessionUser } from '@/lib/auth/service';
import { createAdmin, publishProblems } from './questions';
import { createPaper, getPaper, listPapers, recordGrant, revokeGrant } from './rights';

const meta = { ip: '100.64.11.1' };
const RIGHTS_PROBLEM = 'No current rights grant lets students see questions from this paper.';
const isoDay = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400_000).toISOString().slice(0, 10);

describe('admin source papers and rights grants', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let admin: SessionUser;
  const parent: SessionUser = { id: '00000000-0000-4000-8000-000000000002', email: 'p@example.test', role: 'parent', firstName: 'P', lastName: 'Q' };
  const paperInput = { subjectCode: 'MA', gradeCode: 'P3', year: '2024', season: 'autumn', editionLocale: 'en', isPracticePaper: false, title: 'MA3 Autumn 2024 English' };
  let paperId: string;
  const question = sampleId('question:ma-p3-tenth-term');

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    await seedSampleContent(testDb.db);
    ctx = { db: testDb.db, mailer: new MemoryMailer(), appUrl: 'http://localhost:3000' };
    const created = await createAdmin(testDb.db, { email: 'admin@example.test', firstName: 'Ada', lastName: 'Min', password: 'Admin-Rainbow-2024' });
    if (!created.ok) throw new Error('setup');
    admin = { id: created.userId, email: 'admin@example.test', role: 'admin', firstName: 'Ada', lastName: 'Min' };
  });
  afterAll(async () => { await testDb.close(); });

  it('refuses non-admins', async () => {
    expect(await listPapers(ctx, parent)).toBeNull();
    expect(await createPaper(ctx, parent, paperInput, meta)).toEqual({ ok: false, code: 'NOT_FOUND' });
  });

  it('creates a paper once, and refuses a subject not offered at the grade', async () => {
    const created = await createPaper(ctx, admin, paperInput, meta);
    if (!created.ok) throw new Error('create failed');
    paperId = created.paperId;
    expect(await createPaper(ctx, admin, { ...paperInput, title: 'Again' }, meta)).toEqual({ ok: false, code: 'ALREADY_EXISTS', paperId });
    expect(await createPaper(ctx, admin, { ...paperInput, subjectCode: 'SC', gradeCode: 'P1' }, meta))
      .toEqual({ ok: false, code: 'VALIDATION_FAILED', fields: { gradeCode: 'This subject is not offered at this grade.' } });
    expect(await createPaper(ctx, admin, { ...paperInput, year: 'abc', title: '' }, meta)).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });

    const list = (await listPapers(ctx, admin))!;
    expect(list).toEqual([expect.objectContaining({ id: paperId, subject: 'Mathematics', grade: 'P3', year: 2024, studentsMaySee: false, questionCount: 0 })]);
  });

  it('needs a known right, a rights holder and evidence before students may see anything', async () => {
    const bad = await recordGrant(ctx, admin, paperId, { grantType: 'unknown', scope: 'enrolled_students' }, meta);
    if (bad.ok || bad.code !== 'VALIDATION_FAILED') throw new Error('expected validation failure');
    expect(Object.keys(bad.fields).sort()).toEqual(['evidence', 'grantType', 'rightsHolder']);
    expect(await recordGrant(ctx, admin, paperId, { grantType: 'licensed', scope: 'public', rightsHolder: 'X', evidence: 'Y', validFrom: '2026-05-01', validTo: '2026-01-01' }, meta))
      .toMatchObject({ ok: false, code: 'VALIDATION_FAILED', fields: { validTo: expect.any(String) } });
    // Internal review needs nothing more: it never reaches students.
    expect(await recordGrant(ctx, admin, paperId, { grantType: 'unknown', scope: 'internal_review' }, meta)).toMatchObject({ ok: true });
    expect((await getPaper(ctx, admin, paperId))!.studentsMaySee).toBe(false);
  });

  it('a grant that starts in the future does not count yet, anywhere', async () => {
    await testDb.db.update(questions).set({ sourcePaperId: paperId }).where(eq(questions.id, question));
    const future = await recordGrant(ctx, admin, paperId, {
      grantType: 'licensed', scope: 'enrolled_students', rightsHolder: 'JISMO organisers', evidence: 'Letter, company drive', validFrom: isoDay(30),
    }, meta);
    expect(future).toMatchObject({ ok: true });
    const detail = (await getPaper(ctx, admin, paperId))!;
    expect(detail.studentsMaySee).toBe(false);
    expect(detail.grants.find((g) => g.validFrom === isoDay(30))!.state).toBe('not_yet');
    expect(await publishProblems(testDb.db, question)).toEqual([RIGHTS_PROBLEM]);
  });

  it('a current student grant lets students see the paper; revoking it (with a reason) stops that', async () => {
    const current = await recordGrant(ctx, admin, paperId, {
      grantType: 'written_permission', scope: 'enrolled_students', rightsHolder: 'JISMO organisers', evidence: 'Email of 2026-11-01, filed in Legal/JISMO',
      validFrom: isoDay(-1), validTo: isoDay(365),
    }, meta);
    if (!current.ok) throw new Error('grant failed');
    expect((await getPaper(ctx, admin, paperId))!).toMatchObject({ studentsMaySee: true, questionCount: 1, publishedQuestions: 1 });
    expect(await publishProblems(testDb.db, question)).toEqual([]);

    expect(await revokeGrant(ctx, admin, current.grantId, '  ', meta)).toEqual({ ok: false, code: 'REASON_REQUIRED' });
    expect(await revokeGrant(ctx, admin, current.grantId, 'Permission withdrawn by the organisers', meta)).toEqual({ ok: true });
    expect(await revokeGrant(ctx, admin, current.grantId, 'again', meta)).toEqual({ ok: false, code: 'ALREADY_REVOKED' });
    const after = (await getPaper(ctx, admin, paperId))!;
    expect(after.studentsMaySee).toBe(false);
    expect(after.grants.find((g) => g.id === current.grantId)!.state).toBe('revoked');
    expect(await publishProblems(testDb.db, question)).toEqual([RIGHTS_PROBLEM]);

    const logs = await testDb.db.select().from(auditLogs).where(and(eq(auditLogs.resourceType, 'source_paper'), eq(auditLogs.resourceId, paperId)));
    expect(logs.map((l) => l.action).sort()).toEqual([
      'rights_grant.record', 'rights_grant.record', 'rights_grant.record', 'rights_grant.revoke', 'source_paper.create',
    ]);
  });
});
