// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { auditLogs, passwordResetTokens, users } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { authenticate, createSession, getSessionUser, registerParent, verifyEmail, type AuthContext } from './service';
import { checkResetToken, requestPasswordReset, resetPassword, RESET_TTL_MINUTES } from './password-reset';
import { createAdmin } from '@/lib/admin/questions';

const OLD = 'Sunflower42';
const NEW = 'Moonflower77';
let ipCounter = 0;
const ip = () => ({ ip: `198.51.100.${++ipCounter}` });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');

describe('password reset', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let mailer: MemoryMailer;
  let clock = Date.now();

  async function parent(email: string, verify = true) {
    await registerParent(ctx, { firstName: 'Rina', lastName: 'Tester', email, password: OLD }, ip());
    if (verify) await verifyEmail(ctx, tokenFrom(mailer.sent.at(-1)!.text), ip());
    return (await testDb.db.query.users.findFirst({ where: eq(users.email, email) }))!;
  }

  async function linkFor(email: string) {
    const before = mailer.sent.length;
    expect(await requestPasswordReset(ctx, email, ip())).toEqual({ ok: true });
    expect(mailer.sent.length).toBe(before + 1);
    const message = mailer.sent.at(-1)!;
    expect(message.to).toBe(email);
    expect(message.text).toContain('/reset-password?token=');
    return tokenFrom(message.text);
  }

  beforeAll(async () => {
    testDb = await createTestDb();
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000', now: () => new Date(clock) };
  });
  afterAll(async () => { await testDb.close(); });

  it('resets the password, signs out everywhere, works once and is logged', async () => {
    const user = await parent('reset1@example.test');
    const { token: sessionToken } = await createSession(ctx, user.id, ip());
    expect(await getSessionUser(ctx, sessionToken)).not.toBeNull();

    const link = await linkFor('reset1@example.test');
    expect(await checkResetToken(ctx, link, ip())).toEqual({ ok: true });
    expect(await resetPassword(ctx, link, { password: NEW }, ip())).toEqual({ ok: true, role: 'parent' });

    expect(await getSessionUser(ctx, sessionToken)).toBeNull();
    expect(await authenticate(ctx, { email: 'reset1@example.test', password: OLD }, ip())).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(await authenticate(ctx, { email: 'reset1@example.test', password: NEW }, ip())).toMatchObject({ ok: true });

    expect(await resetPassword(ctx, link, { password: 'Another123' }, ip())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    expect(await checkResetToken(ctx, link, ip())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });

    const log = await testDb.db.query.auditLogs.findFirst({ where: eq(auditLogs.action, 'user.password_reset') });
    expect(log).toMatchObject({ actorId: user.id, resourceId: user.id });
    expect(JSON.stringify(log)).not.toContain(NEW);
  });

  it('stores only a hash of the link token', async () => {
    const user = await parent('reset2@example.test');
    const link = await linkFor('reset2@example.test');
    const rows = await testDb.db.select().from(passwordResetTokens).where(eq(passwordResetTokens.userId, user.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).not.toBe(link);
    expect(JSON.stringify(rows)).not.toContain(link);
  });

  it('answers the same for unknown emails and sends nothing', async () => {
    const before = mailer.sent.length;
    expect(await requestPasswordReset(ctx, 'nobody@example.test', ip())).toEqual({ ok: true });
    expect(mailer.sent.length).toBe(before);
  });

  it('sends nothing to admins or disabled accounts', async () => {
    await createAdmin(testDb.db, { email: 'admin.reset@example.test', firstName: 'A', lastName: 'B', password: 'Admin-Rainbow-2024' });
    const disabled = await parent('disabled@example.test');
    await testDb.db.update(users).set({ isActive: false }).where(eq(users.id, disabled.id));
    const before = mailer.sent.length;
    expect(await requestPasswordReset(ctx, 'admin.reset@example.test', ip())).toEqual({ ok: true });
    expect(await requestPasswordReset(ctx, 'disabled@example.test', ip())).toEqual({ ok: true });
    expect(mailer.sent.length).toBe(before);
  });

  it('a newer link replaces an older one', async () => {
    await parent('reset3@example.test');
    const first = await linkFor('reset3@example.test');
    const second = await linkFor('reset3@example.test');
    expect(await resetPassword(ctx, first, { password: NEW }, ip())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    expect(await resetPassword(ctx, second, { password: NEW }, ip())).toMatchObject({ ok: true });
  });

  it('expires after the time limit', async () => {
    await parent('reset4@example.test');
    const link = await linkFor('reset4@example.test');
    clock += (RESET_TTL_MINUTES + 1) * 60_000;
    expect(await resetPassword(ctx, link, { password: NEW }, ip())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
  });

  it('checks the new password and keeps the link usable after a weak one', async () => {
    await parent('reset5@example.test');
    const link = await linkFor('reset5@example.test');
    expect(await resetPassword(ctx, link, { password: 'short' }, ip())).toMatchObject({ ok: false, code: 'VALIDATION_FAILED', fields: { password: expect.any(String) } });
    expect(await resetPassword(ctx, link, { password: NEW }, ip())).toMatchObject({ ok: true });
  });

  it('confirms an unconfirmed email, because the link proves the inbox', async () => {
    const user = await parent('reset6@example.test', false);
    expect(user.emailVerified).toBe(false);
    const link = await linkFor('reset6@example.test');
    await resetPassword(ctx, link, { password: NEW }, ip());
    expect((await testDb.db.query.users.findFirst({ where: eq(users.id, user.id) }))!.emailVerified).toBe(true);
  });

  it('rejects malformed tokens and limits requests per email', async () => {
    expect(await resetPassword(ctx, 'short', { password: NEW }, ip())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    expect(await resetPassword(ctx, 123, { password: NEW }, ip())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    expect(await requestPasswordReset(ctx, 'not an email', ip())).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });

    await parent('reset7@example.test');
    for (let i = 0; i < 3; i++) expect(await requestPasswordReset(ctx, 'reset7@example.test', ip())).toEqual({ ok: true });
    expect(await requestPasswordReset(ctx, 'reset7@example.test', ip())).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
  });
});
