// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { auditLogs, users } from '@/lib/db/schema';
import { MemoryMailer } from '@/lib/email/mailer';
import { authenticate, createSession, getSessionUser, registerParent, type AuthContext } from '@/lib/auth/service';
import { createAdmin } from './questions';
import { resetAdminPassword } from './accounts';

const OLD = 'Admin-Rainbow-2024';
const NEW = 'Admin-Sunrise-2025';
let ipCounter = 0;
const ip = () => ({ ip: `203.0.113.${++ipCounter}` });

describe('admin password reset from the command line', () => {
  let testDb: TestDb;
  let ctx: AuthContext;
  let adminId: string;

  beforeAll(async () => {
    testDb = await createTestDb();
    ctx = { db: testDb.db, mailer: new MemoryMailer(), appUrl: 'http://localhost:3000' };
    const created = await createAdmin(testDb.db, { email: 'admin@example.test', firstName: 'Ada', lastName: 'Min', password: OLD });
    if (!created.ok) throw new Error('setup');
    adminId = created.userId;
  });
  afterAll(async () => { await testDb.close(); });

  it('sets the new password, signs the admin out everywhere and logs it', async () => {
    const { token } = await createSession(ctx, adminId, ip());
    expect(await resetAdminPassword(testDb.db, 'Admin@Example.test', NEW)).toEqual({ ok: true });

    expect(await getSessionUser(ctx, token)).toBeNull();
    expect(await authenticate(ctx, { email: 'admin@example.test', password: OLD }, ip())).toMatchObject({ ok: false, code: 'INVALID_CREDENTIALS' });
    expect(await authenticate(ctx, { email: 'admin@example.test', password: NEW }, ip())).toMatchObject({ ok: true, role: 'admin' });

    const log = await testDb.db.query.auditLogs.findFirst({ where: eq(auditLogs.action, 'admin.password_reset') });
    expect(log).toMatchObject({ actorType: 'system', resourceId: adminId });
    expect(JSON.stringify(log)).not.toContain(NEW);
  });

  it('refuses parents, unknown emails and weak passwords, and changes nothing', async () => {
    await registerParent(ctx, { firstName: 'Pat', lastName: 'Parent', email: 'parent@example.test', password: 'Sunflower42' }, ip());
    const before = (await testDb.db.query.users.findFirst({ where: eq(users.email, 'parent@example.test') }))!.passwordHash;

    expect(await resetAdminPassword(testDb.db, 'parent@example.test', NEW)).toEqual({ ok: false, code: 'NOT_AN_ADMIN' });
    expect(await resetAdminPassword(testDb.db, 'nobody@example.test', NEW)).toEqual({ ok: false, code: 'NOT_AN_ADMIN' });
    expect(await resetAdminPassword(testDb.db, 'admin@example.test', 'short')).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    expect(await resetAdminPassword(testDb.db, 'not an email', NEW)).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });

    expect((await testDb.db.query.users.findFirst({ where: eq(users.email, 'parent@example.test') }))!.passwordHash).toBe(before);
    expect(await authenticate(ctx, { email: 'admin@example.test', password: NEW }, ip())).toMatchObject({ ok: true });
  });
});
