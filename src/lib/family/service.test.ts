// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { users, studentProfiles, parentalConsent, childInvitations, entitlements, familyMemberships } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { registerParent, verifyEmail, authenticate, type AuthContext, type SessionUser } from '@/lib/auth/service';
import {
  inviteChild,
  acceptInvitation,
  cancelInvitation,
  previewInvitation,
  getFamilyOverview,
  getStudentHome,
  CONSENT_FORM_VERSION,
  MAX_PENDING_INVITATIONS,
} from './service';

const PARENT_PASSWORD = 'Sunflower42';
const CHILD_PASSWORD = 'Rainbow2024';
let ipCounter = 0;
const meta = () => ({ ip: `198.51.100.${++ipCounter}`, userAgent: 'vitest' });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');
const validInvite = (email: string, extra: Record<string, string> = {}) => ({
  firstName: 'Budi', lastName: 'Tester', email, gradeCode: 'P3', consent: 'on', ...extra,
});

describe('child invitations', () => {
  let testDb: TestDb;
  let mailer: MemoryMailer;
  let ctx: AuthContext;
  let parent: SessionUser;

  async function makeParent(email: string): Promise<SessionUser> {
    await registerParent(ctx, { firstName: 'Ana', lastName: 'Tester', email, password: PARENT_PASSWORD }, meta());
    await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), meta());
    const user = await testDb.db.query.users.findFirst({ where: eq(users.email, email) });
    return { id: user!.id, email, role: 'parent', firstName: 'Ana', lastName: 'Tester' };
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000' };
    parent = await makeParent('parent@example.test');
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('invites a child: creates the family with the free plan and emails a join link', async () => {
    expect(await inviteChild(ctx, parent, validInvite('budi@example.test'), meta())).toEqual({ ok: true });

    const email = mailer.sent.at(-1)!;
    expect(email.to).toBe('budi@example.test');
    expect(email.text).toContain('practise Maths and Science.'); // P3
    expect(email.text).toContain('/join?token=');

    const [membership] = await testDb.db.select().from(familyMemberships).where(eq(familyMemberships.userId, parent.id));
    expect(membership.role).toBe('parent');
    const plan = await testDb.db.select().from(entitlements).where(eq(entitlements.familyId, membership.familyId));
    expect(plan).toMatchObject([{ planCode: 'free', status: 'active', source: 'signup_default' }]);

    const [invitation] = await testDb.db.select().from(childInvitations).where(eq(childInvitations.childEmail, 'budi@example.test'));
    expect(invitation).toMatchObject({ status: 'pending', consentFormVersion: CONSENT_FORM_VERSION });
    expect(invitation.consentPurposes).toEqual(['data_collection', 'learning_analytics', 'progress_reports']);
    expect(JSON.stringify(invitation)).not.toContain(tokenFrom(email.text));
  });

  it('requires consent, a grade and valid names', async () => {
    const result = await inviteChild(ctx, parent, { firstName: '', lastName: 'X', email: 'bad', gradeCode: 'P9' }, meta());
    expect(result.ok).toBe(false);
    if (!result.ok && result.code === 'VALIDATION_FAILED') {
      expect(Object.keys(result.fields).sort()).toEqual(['consent', 'email', 'firstName', 'gradeCode']);
    }
  });

  it('refuses emails that already have an account, duplicates, and non-parents', async () => {
    expect(await inviteChild(ctx, parent, validInvite('parent@example.test'), meta())).toEqual({ ok: false, code: 'EMAIL_IN_USE' });
    expect(await inviteChild(ctx, parent, validInvite('budi@example.test'), meta())).toEqual({ ok: false, code: 'ALREADY_INVITED' });
    const student: SessionUser = { ...parent, role: 'student' };
    expect(await inviteChild(ctx, student, validInvite('x@example.test'), meta())).toEqual({ ok: false, code: 'NOT_A_PARENT' });
  });

  it('caps pending invitations at 10 per family', async () => {
    const busy = await makeParent('busy@example.test');
    for (let i = 0; i < MAX_PENDING_INVITATIONS; i++) {
      expect((await inviteChild(ctx, busy, validInvite(`kid${i}@example.test`), meta())).ok).toBe(true);
    }
    expect(await inviteChild(ctx, busy, validInvite('kid10@example.test'), meta())).toEqual({ ok: false, code: 'TOO_MANY_PENDING' });
  });

  it('lets the child join with their own password, then sign in as a student', async () => {
    await inviteChild(ctx, parent, validInvite('citra@example.test', { firstName: 'Citra', gradeCode: 'P1' }), meta());
    expect(mailer.sent.at(-1)!.text).toContain('practise Maths.'); // P1 has no Science (ADR 0005)
    const token = tokenFrom(mailer.sent.at(-1)!.text);

    expect(await previewInvitation(ctx, token)).toEqual({
      childFirstName: 'Citra', childEmail: 'citra@example.test', parentFirstName: 'Ana', grade: 'P1',
    });

    const weak = await acceptInvitation(ctx, token, { password: 'short' }, meta());
    expect(weak).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });

    const accepted = await acceptInvitation(ctx, token, { password: CHILD_PASSWORD }, meta());
    expect(accepted.ok).toBe(true);
    if (!accepted.ok) return;

    const child = await testDb.db.query.users.findFirst({ where: eq(users.id, accepted.userId) });
    expect(child).toMatchObject({ role: 'student', emailVerified: true, firstName: 'Citra' });

    const [profile] = await testDb.db.select().from(studentProfiles).where(eq(studentProfiles.userId, accepted.userId));
    expect(profile.invitationId).toBeTruthy();

    const consents = await testDb.db.select().from(parentalConsent).where(eq(parentalConsent.childId, accepted.userId));
    expect(consents.map((c) => c.consentType).sort()).toEqual(['data_collection', 'learning_analytics', 'progress_reports']);
    expect(consents.every((c) => c.status === 'granted' && c.parentId === parent.id && c.consentFormVersion === CONSENT_FORM_VERSION)).toBe(true);

    expect(await authenticate(ctx, { email: 'citra@example.test', password: CHILD_PASSWORD }, meta()))
      .toMatchObject({ ok: true, role: 'student' });

    // The link works only once.
    expect(await acceptInvitation(ctx, token, { password: CHILD_PASSWORD }, meta())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    expect(await previewInvitation(ctx, token)).toBeNull();

    expect(await getStudentHome(ctx, accepted.userId)).toEqual({ grade: 'P1', subjects: [{ code: 'MA', name: 'Mathematics' }] });

    const overview = await getFamilyOverview(ctx, parent.id);
    expect(overview.children.map((c) => c.firstName)).toEqual(['Citra']);
    expect(overview.children[0].grade).toBe('P1');
  });

  it('rejects expired links', async () => {
    await inviteChild(ctx, parent, validInvite('late@example.test'), meta());
    const token = tokenFrom(mailer.sent.at(-1)!.text);
    const later: AuthContext = { ...ctx, now: () => new Date(Date.now() + 8 * 24 * 3600_000) };
    expect(await acceptInvitation(later, token, { password: CHILD_PASSWORD }, meta())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
  });

  it('lets only the inviting family cancel a pending invitation', async () => {
    await inviteChild(ctx, parent, validInvite('dewi@example.test', { firstName: 'Dewi' }), meta());
    const token = tokenFrom(mailer.sent.at(-1)!.text);
    const [invitation] = await testDb.db.select().from(childInvitations).where(eq(childInvitations.childEmail, 'dewi@example.test'));

    const stranger = await makeParent('stranger@example.test');
    expect(await cancelInvitation(ctx, stranger, invitation.id)).toEqual({ ok: false });
    expect(await cancelInvitation(ctx, parent, 'not-a-uuid')).toEqual({ ok: false });

    expect(await cancelInvitation(ctx, parent, invitation.id)).toEqual({ ok: true });
    expect(await acceptInvitation(ctx, token, { password: CHILD_PASSWORD }, meta())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    const overview = await getFamilyOverview(ctx, parent.id);
    expect(overview.pending.map((p) => p.email)).not.toContain('dewi@example.test');
  });

  it('never creates a student without an invitation (database rule)', async () => {
    const [orphan] = await testDb.db
      .insert(users)
      .values({ email: 'orphan@example.test', passwordHash: 'x', role: 'student', firstName: 'O', lastName: 'P' })
      .returning({ id: users.id });
    const grade = await testDb.db.query.gradeLevels.findFirst();
    const [membership] = await testDb.db.select().from(familyMemberships).where(eq(familyMemberships.userId, parent.id));
    await expect(
      testDb.db.insert(studentProfiles).values({
        userId: orphan.id, familyId: membership.familyId, gradeLevelId: grade!.id, invitationId: undefined as unknown as string,
      }),
    ).rejects.toThrow();
  });
});
