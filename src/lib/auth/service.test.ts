// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { users, sessions, emailVerificationTokens } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import {
  registerParent,
  verifyEmail,
  resendVerification,
  authenticate,
  createSession,
  getSessionUser,
  revokeSession,
  type AuthContext,
} from './service';
import { hashToken } from './tokens';

const PASSWORD = 'Sunflower42';
let ipCounter = 0;
const freshIp = () => ({ ip: `192.0.2.${++ipCounter}` });
const tokenFrom = (text: string) => decodeURIComponent(/token=([^\s]+)/.exec(text)?.[1] ?? '');

describe('parent auth service', () => {
  let testDb: TestDb;
  let mailer: MemoryMailer;
  let ctx: AuthContext;

  beforeAll(async () => {
    testDb = await createTestDb();
    mailer = new MemoryMailer();
    ctx = { db: testDb.db, mailer, appUrl: 'http://localhost:3000' };
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  async function registerAndVerify(email: string) {
    await registerParent(ctx, { firstName: 'Ana', lastName: 'Putri', email, password: PASSWORD }, freshIp());
    const token = tokenFrom(mailer.sent.at(-1)!.text);
    await verifyEmail(ctx, token, freshIp());
  }

  describe('registration', () => {
    it('creates an unverified parent and emails a link whose token is stored only as a hash', async () => {
      const result = await registerParent(
        ctx,
        { firstName: ' Ana ', lastName: 'Putri', email: 'Ana.Putri@Example.com', password: PASSWORD },
        freshIp(),
      );
      expect(result).toMatchObject({ ok: true, emailConfirmed: false });

      const user = await testDb.db.query.users.findFirst({ where: eq(users.email, 'ana.putri@example.com') });
      expect(user).toMatchObject({ role: 'parent', emailVerified: false, firstName: 'Ana' });
      expect(user!.passwordHash.startsWith('$argon2id$')).toBe(true);

      const email = mailer.sent.at(-1)!;
      expect(email.to).toBe('ana.putri@example.com');
      const token = tokenFrom(email.text);
      expect(token.length).toBeGreaterThan(30);

      const stored = await testDb.db.select().from(emailVerificationTokens).where(eq(emailVerificationTokens.userId, user!.id));
      expect(stored).toHaveLength(1);
      expect(stored[0].tokenHash).toBe(hashToken(token));
      expect(JSON.stringify(stored)).not.toContain(token);
    });

    it('returns field errors for invalid input and creates nothing', async () => {
      const result = await registerParent(ctx, { firstName: '', lastName: 'X', email: 'not-an-email', password: 'short' }, freshIp());
      expect(result.ok).toBe(false);
      if (!result.ok && result.code === 'VALIDATION_FAILED') {
        expect(Object.keys(result.fields).sort()).toEqual(['email', 'firstName', 'password']);
      }
    });

    it('enforces the password rule: 8+ characters with upper, lower and a number', async () => {
      for (const password of ['alllowercase1', 'ALLUPPERCASE1', 'NoNumbersHere', 'Ab1']) {
        const result = await registerParent(ctx, { firstName: 'A', lastName: 'B', email: 'pw@example.com', password }, freshIp());
        expect(result.ok, password).toBe(false);
      }
    });

    it('refuses an email that already has an account, sends nothing and keeps the first account (ADR 0012)', async () => {
      await registerAndVerify('existing@example.com');
      const before = mailer.sent.length;
      const result = await registerParent(
        ctx,
        { firstName: 'Other', lastName: 'Person', email: 'Existing@Example.com', password: 'Different99' },
        freshIp(),
      );
      expect(result).toEqual({ ok: false, code: 'EMAIL_IN_USE' });
      expect(mailer.sent.length).toBe(before);
      const matches = await testDb.db.select().from(users).where(eq(users.email, 'existing@example.com'));
      expect(matches).toHaveLength(1);
      expect(matches[0].firstName).toBe('Ana');
    });

    it('limits registrations to 5 per hour from one IP address', async () => {
      const meta = freshIp();
      const results = [];
      for (let i = 0; i < 6; i++) {
        results.push(
          await registerParent(ctx, { firstName: 'R', lastName: 'L', email: `rate${i}@example.com`, password: PASSWORD }, meta),
        );
      }
      expect(results.slice(0, 5).every((r) => r.ok)).toBe(true);
      expect(results[5]).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
    });
  });

  describe('email verification', () => {
    it('verifies once; the same link does not work twice', async () => {
      await registerParent(ctx, { firstName: 'V', lastName: 'One', email: 'verify@example.com', password: PASSWORD }, freshIp());
      const token = tokenFrom(mailer.sent.at(-1)!.text);
      expect(await verifyEmail(ctx, token, freshIp())).toEqual({ ok: true });
      expect(await verifyEmail(ctx, token, freshIp())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
      const user = await testDb.db.query.users.findFirst({ where: eq(users.email, 'verify@example.com') });
      expect(user?.emailVerified).toBe(true);
    });

    it('rejects an expired link', async () => {
      await registerParent(ctx, { firstName: 'E', lastName: 'Xp', email: 'expired@example.com', password: PASSWORD }, freshIp());
      const token = tokenFrom(mailer.sent.at(-1)!.text);
      const later: AuthContext = { ...ctx, now: () => new Date(Date.now() + 25 * 3600_000) };
      expect(await verifyEmail(later, token, freshIp())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    });

    it('rejects garbage tokens', async () => {
      expect(await verifyEmail(ctx, 'x', freshIp())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
      expect(await verifyEmail(ctx, 'a'.repeat(43), freshIp())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
      expect(await verifyEmail(ctx, undefined, freshIp())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });
    });

    it('resends a fresh link that replaces the old one, and says nothing about unknown emails', async () => {
      await registerParent(ctx, { firstName: 'R', lastName: 'S', email: 'resend@example.com', password: PASSWORD }, freshIp());
      const oldToken = tokenFrom(mailer.sent.at(-1)!.text);
      expect(await resendVerification(ctx, 'resend@example.com')).toEqual({ ok: true });
      const newToken = tokenFrom(mailer.sent.at(-1)!.text);
      expect(newToken).not.toBe(oldToken);
      expect(await verifyEmail(ctx, oldToken, freshIp())).toEqual({ ok: false, code: 'INVALID_OR_EXPIRED' });

      const before = mailer.sent.length;
      expect(await resendVerification(ctx, 'nobody@example.com')).toEqual({ ok: true });
      expect(mailer.sent.length).toBe(before);
    });
  });

  describe('sign-in', () => {
    beforeAll(async () => {
      await registerAndVerify('signin@example.com');
      await registerParent(ctx, { firstName: 'U', lastName: 'V', email: 'unverified@example.com', password: PASSWORD }, freshIp());
    });

    it('signs in a verified parent and records the time when the session starts', async () => {
      const result = await authenticate(ctx, { email: 'SignIn@Example.com', password: PASSWORD }, freshIp());
      expect(result.ok).toBe(true);
      await createSession(ctx, result.ok ? result.userId : '', freshIp());
      const user = await testDb.db.query.users.findFirst({ where: eq(users.email, 'signin@example.com') });
      expect(user?.lastLoginAt).toBeInstanceOf(Date);
    });

    it('gives the same error for a wrong password and an unknown email', async () => {
      expect(await authenticate(ctx, { email: 'signin@example.com', password: 'Wrong1234' }, freshIp()))
        .toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
      expect(await authenticate(ctx, { email: 'ghost@example.com', password: PASSWORD }, freshIp()))
        .toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    });

    it('asks unverified parents to confirm their email (only after the right password)', async () => {
      expect(await authenticate(ctx, { email: 'unverified@example.com', password: PASSWORD }, freshIp()))
        .toEqual({ ok: false, code: 'EMAIL_NOT_VERIFIED' });
      expect(await authenticate(ctx, { email: 'unverified@example.com', password: 'Wrong1234' }, freshIp()))
        .toEqual({ ok: false, code: 'INVALID_CREDENTIALS' });
    });

    it('refuses a disabled account', async () => {
      await registerAndVerify('disabled@example.com');
      await testDb.db.update(users).set({ isActive: false }).where(eq(users.email, 'disabled@example.com'));
      expect(await authenticate(ctx, { email: 'disabled@example.com', password: PASSWORD }, freshIp()))
        .toEqual({ ok: false, code: 'ACCOUNT_DISABLED' });
    });

    it('limits sign-in attempts to 5 per minute per email, then resets after the window', async () => {
      await registerAndVerify('limited@example.com');
      const results = [];
      for (let i = 0; i < 6; i++) {
        results.push(await authenticate(ctx, { email: 'limited@example.com', password: 'Wrong1234' }, freshIp()));
      }
      expect(results[5]).toMatchObject({ ok: false, code: 'RATE_LIMITED' });

      // Move the window into the past to simulate a minute passing.
      await testDb.db.execute(sql`update rate_limits set window_start = now() - interval '2 minutes' where key like 'signin:email:%'`);
      expect((await authenticate(ctx, { email: 'limited@example.com', password: PASSWORD }, freshIp())).ok).toBe(true);
    });
  });

  describe('sessions', () => {
    let userId: string;

    beforeAll(async () => {
      await registerAndVerify('session@example.com');
      const result = await authenticate(ctx, { email: 'session@example.com', password: PASSWORD }, freshIp());
      if (!result.ok) throw new Error('setup failed');
      userId = result.userId;
    });

    it('stores only a hash of the session token', async () => {
      const { token } = await createSession(ctx, userId, { ip: '192.0.2.200', userAgent: 'test' });
      const rows = await testDb.db.select().from(sessions).where(eq(sessions.userId, userId));
      expect(rows.some((row) => row.tokenHash === hashToken(token))).toBe(true);
      expect(JSON.stringify(rows)).not.toContain(token);
    });

    it('resolves a valid session and forgets it after sign-out', async () => {
      const { token } = await createSession(ctx, userId, { ip: '192.0.2.201' });
      expect(await getSessionUser(ctx, token)).toMatchObject({ email: 'session@example.com', role: 'parent' });
      await revokeSession(ctx, token);
      expect(await getSessionUser(ctx, token)).toBeNull();
    });

    it('ignores expired sessions, unknown tokens and disabled users', async () => {
      const { token } = await createSession(ctx, userId, { ip: '192.0.2.202' });
      const eightDaysLater: AuthContext = { ...ctx, now: () => new Date(Date.now() + 8 * 24 * 3600_000) };
      expect(await getSessionUser(eightDaysLater, token)).toBeNull();
      expect(await getSessionUser(ctx, 'not-a-real-token')).toBeNull();
      expect(await getSessionUser(ctx, undefined)).toBeNull();

      await testDb.db.update(users).set({ isActive: false }).where(eq(users.id, userId));
      expect(await getSessionUser(ctx, token)).toBeNull();
      await testDb.db.update(users).set({ isActive: true }).where(eq(users.id, userId));
    });

    const DAY = 24 * 3600_000;
    const at = (start: number, days: number): AuthContext => ({ ...ctx, now: () => new Date(start + days * DAY) });
    const endOf = async (token: string) =>
      (await testDb.db.query.sessions.findFirst({ where: eq(sessions.tokenHash, hashToken(token)) }))!.expiresAt.getTime();

    it('ends after 7 days without activity, but keeps going while the user is active', async () => {
      const start = Date.now();
      const { token } = await createSession(at(start, 0), userId, { ip: '192.0.2.203' });
      // Active every 5 days: never 7 days idle, so still signed in after 20 days.
      for (const day of [5, 10, 15, 20]) expect(await getSessionUser(at(start, day), token)).not.toBeNull();
      expect(await endOf(token)).toBe(start + 27 * DAY);
      // Then 7 idle days: gone.
      expect(await getSessionUser(at(start, 27.01), token)).toBeNull();
    });

    it('lasts 30 days with "Remember me", and 7 without', async () => {
      const start = Date.now();
      const remembered = await createSession(at(start, 0), userId, { ip: '192.0.2.204' }, { remember: true });
      const plain = await createSession(at(start, 0), userId, { ip: '192.0.2.205' });
      expect(await getSessionUser(at(start, 20), remembered.token, { remember: true })).not.toBeNull();
      expect(await getSessionUser(at(start, 20), plain.token)).toBeNull();
      // Renewed on day 20, so 30 more days from there.
      expect(await endOf(remembered.token)).toBe(start + 50 * DAY);
    });

    it('does not write on every request, and never shortens a session', async () => {
      const start = Date.now();
      const { token } = await createSession(at(start, 0), userId, { ip: '192.0.2.206' }, { remember: true });
      const first = await endOf(token);
      await getSessionUser({ ...ctx, now: () => new Date(start + 30 * 60_000) }, token, { remember: true }); // 30 minutes later
      expect(await endOf(token)).toBe(first);
      // A request that claims no remember (7-day window) must not cut a 30-day session short.
      await getSessionUser(at(start, 1), token, { remember: false });
      expect(await endOf(token)).toBe(first);
    });
  });
});
