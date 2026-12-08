// @vitest-environment node
/**
 * Pilot without email, with sign-up codes (T-705, ADR 0016).
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { auditLogs, passwordResetTokens, signupInvitations, users } from '@/lib/db/schema';
import { appMailer, isEmailEnabled, LazyMailer, MemoryMailer } from '@/lib/email/mailer';
import { createAdmin } from '@/lib/admin/questions';
import { createAdminResetLink, findAccountByEmail } from '@/lib/admin/accounts';
import { acceptInvitation, inviteChild } from '@/lib/family/service';
import { signupNeedsInvite } from './config';
import { authenticate, createSession, registerParent, resendVerification, type AuthContext, type SessionUser } from './service';
import { requestPasswordReset, resetPassword } from './password-reset';
import {
  cancelSignupInvitation, createSignupInvitation, generateInviteCode, listSignupInvitations, normalizeInviteCode,
} from './signup-invitations';

const PASSWORD = 'Sunflower42';
let ipCounter = 0;
const meta = () => ({ ip: `198.51.100.${++ipCounter}` });
const parentInput = (email: string, inviteCode?: string) => ({ firstName: 'Sari', lastName: 'Pilot', email, password: PASSWORD, inviteCode });

describe('settings', () => {
  it('turns email off only with MAIL_TRANSPORT=off, and needs sign-up codes unless SIGNUP_MODE=open', () => {
    expect(isEmailEnabled({ MAIL_TRANSPORT: 'off' })).toBe(false);
    expect(isEmailEnabled({ MAIL_TRANSPORT: 'smtp' })).toBe(true);
    expect(isEmailEnabled({})).toBe(true);
    expect(appMailer({ MAIL_TRANSPORT: 'OFF' })).toBeNull();
    expect(signupNeedsInvite({})).toBe(true);
    expect(signupNeedsInvite({ SIGNUP_MODE: 'invite' })).toBe(true);
    expect(signupNeedsInvite({ SIGNUP_MODE: 'open' })).toBe(false);
  });

  it('does not check SMTP settings until a message is sent, so sign-in never depends on them (KI-097)', async () => {
    const env = { NODE_ENV: 'production', MAIL_TRANSPORT: 'smtp' }; // no SMTP_HOST
    const mailer = appMailer(env);
    expect(mailer).toBeInstanceOf(LazyMailer);
    await expect(mailer!.send({ to: 'a@example.test', subject: 's', text: 't' })).rejects.toThrow(/SMTP_HOST/);
  });
});

describe('sign-up codes', () => {
  it('look like XXXX-XXXX-XXXX without look-alike characters, and typing is forgiving', () => {
    const code = generateInviteCode();
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
    expect(normalizeInviteCode(` ${code.toLowerCase().replace(/-/g, ' ')} `)).toBe(code.replace(/-/g, ''));
  });
});

describe('pilot without email', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let admin: SessionUser;
  const parent: SessionUser = { id: '', email: 'sari@example.test', role: 'parent', firstName: 'Sari', lastName: 'Pilot' };

  async function code(note?: string) {
    const made = await createSignupInvitation(ctx, admin, { note, validDays: 14 }, meta());
    if (!made.ok) throw new Error('could not make a code');
    return made.code;
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    await seedReferenceData(testDb.db);
    ctx = { db: testDb.db, mailer: null, appUrl: 'https://learn.example.test', inviteRequired: true };
    const created = await createAdmin(testDb.db, { email: 'admin@example.test', firstName: 'A', lastName: 'D', password: 'Admin-Rainbow-2024' });
    if (!created.ok) throw new Error('setup');
    admin = { id: created.userId, email: 'admin@example.test', role: 'admin', firstName: 'A', lastName: 'D' };
  }, 60_000);
  afterAll(async () => { await testDb?.close(); });

  it('only admins make codes, and a code is stored as a hash', async () => {
    expect(await createSignupInvitation(ctx, { ...admin, role: 'parent' }, { validDays: 14 }, meta())).toEqual({ ok: false, code: 'NOT_ADMIN' });
    expect(await createSignupInvitation(ctx, admin, { validDays: 3 }, meta())).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    const made = await createSignupInvitation(ctx, admin, { note: 'Pilot family 1', validDays: 7 }, meta());
    expect(made.ok).toBe(true);
    const stored = await testDb.db.select().from(signupInvitations);
    expect(JSON.stringify(stored)).not.toContain(made.ok ? made.code.replace(/-/g, '') : 'x');
    expect(await testDb.db.query.auditLogs.findFirst({ where: eq(auditLogs.action, 'signup_invitation.create') })).toBeTruthy();
  });

  it('refuses sign-up without a working code, before saying anything about the email', async () => {
    expect(await registerParent(ctx, parentInput('nocode@example.test'), meta())).toMatchObject({ ok: false, code: 'VALIDATION_FAILED', fields: { inviteCode: expect.any(String) } });
    expect(await registerParent(ctx, parentInput('admin@example.test', 'ABCD-EFGH-JKMN'), meta())).toEqual({ ok: false, code: 'INVITE_INVALID' });
    expect(await testDb.db.query.users.findFirst({ where: eq(users.email, 'nocode@example.test') })).toBeUndefined();
  });

  it('a good code creates a confirmed account that can sign in at once, and the code is then used up', async () => {
    const c = await code('Pilot family 2');
    const result = await registerParent(ctx, parentInput('sari@example.test', c.toLowerCase()), meta());
    expect(result).toMatchObject({ ok: true, emailConfirmed: true });
    parent.id = result.ok ? result.userId : '';
    expect(await authenticate(ctx, { email: 'sari@example.test', password: PASSWORD }, meta())).toMatchObject({ ok: true, role: 'parent' });

    expect(await registerParent(ctx, parentInput('second@example.test', c), meta())).toEqual({ ok: false, code: 'INVITE_INVALID' });
    const list = (await listSignupInvitations(ctx, admin))!;
    expect(list.find((i) => i.note === 'Pilot family 2')).toMatchObject({ status: 'used', usedByEmail: 'sari@example.test', createdByEmail: 'admin@example.test' });
  });

  it('a sign-up refused for a registered email does not use up the code', async () => {
    const c = await code('Pilot family 3');
    expect(await registerParent(ctx, parentInput('sari@example.test', c), meta())).toEqual({ ok: false, code: 'EMAIL_IN_USE' });
    expect(await registerParent(ctx, parentInput('dewi.parent@example.test', c), meta())).toMatchObject({ ok: true });
  });

  it('two sign-ups racing with one code: only one account is made', async () => {
    const c = await code('Race');
    const results = await Promise.all([
      registerParent(ctx, parentInput('race.one@example.test', c), meta()),
      registerParent(ctx, parentInput('race.two@example.test', c), meta()),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const made = await testDb.db.select({ email: users.email }).from(users).where(eq(users.lastName, 'Pilot'));
    expect(made.filter((u) => u.email.startsWith('race.'))).toHaveLength(1);
  });

  it('cancelled and expired codes do not work; only waiting codes can be cancelled', async () => {
    const c = await code('To cancel');
    const id = (await listSignupInvitations(ctx, admin))!.find((i) => i.note === 'To cancel')!.id;
    expect(await cancelSignupInvitation(ctx, { ...admin, role: 'parent' }, id, meta())).toEqual({ ok: false });
    expect(await cancelSignupInvitation(ctx, admin, id, meta())).toEqual({ ok: true });
    expect(await cancelSignupInvitation(ctx, admin, id, meta())).toEqual({ ok: false });
    expect(await registerParent(ctx, parentInput('late@example.test', c), meta())).toEqual({ ok: false, code: 'INVITE_INVALID' });

    const old = await code('Old');
    const later = { ...ctx, now: () => new Date(Date.now() + 15 * 24 * 3600_000) };
    expect(await registerParent(later, parentInput('late@example.test', old), meta())).toEqual({ ok: false, code: 'INVITE_INVALID' });
    expect((await listSignupInvitations(later, admin))!.find((i) => i.note === 'Old')!.status).toBe('expired');
  });

  it('with email on, a code still works and the confirmation email is sent', async () => {
    const mailer = new MemoryMailer();
    const result = await registerParent({ ...ctx, mailer }, parentInput('mailed@example.test', await code()), meta());
    expect(result).toMatchObject({ ok: true, emailConfirmed: false });
    expect(mailer.sent.at(-1)!.to).toBe('mailed@example.test');
  });

  it('sends nothing for resend and forgotten passwords when email is off', async () => {
    expect(await resendVerification(ctx, 'sari@example.test')).toEqual({ ok: true });
    expect(await requestPasswordReset(ctx, 'sari@example.test', meta())).toEqual({ ok: true });
    expect(await testDb.db.select().from(passwordResetTokens)).toHaveLength(0);
  });

  it('gives the parent the child\'s join link instead of emailing it', async () => {
    const result = await inviteChild(ctx, parent, { firstName: 'Rafi', lastName: 'Pilot', email: 'rafi@example.test', gradeCode: 'P2', consent: 'on' }, meta());
    expect(result).toMatchObject({ ok: true, joinLink: expect.stringContaining('https://learn.example.test/join?token=') });
    const token = decodeURIComponent(new URL(result.ok ? result.joinLink! : '').searchParams.get('token')!);
    const joined = await acceptInvitation(ctx, token, { password: 'Rainbow2024' }, meta());
    expect(joined).toMatchObject({ ok: true });

    // Joining signs the child in without the sign-in form; the admin still sees when (KI-099).
    const childId = joined.ok ? joined.userId : '';
    const before = await testDb.db.query.users.findFirst({ where: eq(users.id, childId) });
    expect(before?.lastLoginAt).toBeNull();
    await createSession(ctx, childId, meta());
    expect((await findAccountByEmail(testDb.db, admin, 'rafi@example.test'))?.lastLoginAt).toBeInstanceOf(Date);
  });

  it('admins look up one account and make a one-time reset link for parents and students only', async () => {
    expect(await findAccountByEmail(testDb.db, { role: 'parent' }, 'sari@example.test')).toBeNull();
    expect(await findAccountByEmail(testDb.db, admin, 'nobody@example.test')).toBeNull();
    const found = await findAccountByEmail(testDb.db, admin, ' Sari@Example.test ');
    expect(found).toMatchObject({ email: 'sari@example.test', role: 'parent', emailVerified: true, isActive: true });

    expect(await createAdminResetLink(testDb.db, { id: parent.id, role: 'parent' }, parent.id, { appUrl: ctx.appUrl })).toEqual({ ok: false, code: 'NOT_ALLOWED' });
    expect(await createAdminResetLink(testDb.db, admin, admin.id, { appUrl: ctx.appUrl })).toEqual({ ok: false, code: 'NOT_ALLOWED' });

    const first = await createAdminResetLink(testDb.db, admin, found!.id, { appUrl: ctx.appUrl });
    const second = await createAdminResetLink(testDb.db, admin, found!.id, { appUrl: ctx.appUrl });
    if (!first.ok || !second.ok) throw new Error('no link');
    expect(second.expiresAt.getTime() - Date.now()).toBeGreaterThan(23 * 3600_000);
    const tokenOf = (link: string) => new URL(link).searchParams.get('token')!;

    // The newer link replaces the older one.
    expect(await resetPassword(ctx, tokenOf(first.link), { password: 'NewPassword9' }, meta())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    expect(await resetPassword(ctx, tokenOf(second.link), { password: 'NewPassword9' }, meta())).toMatchObject({ ok: true, role: 'parent' });
    expect(await authenticate(ctx, { email: 'sari@example.test', password: 'NewPassword9' }, meta())).toMatchObject({ ok: true });
    const logged = await testDb.db.select().from(auditLogs).where(and(eq(auditLogs.action, 'user.password_reset_link'), eq(auditLogs.actorId, admin.id)));
    expect(logged).toHaveLength(2);
  });
});
