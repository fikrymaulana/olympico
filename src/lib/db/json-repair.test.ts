// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import postgres from 'postgres';
import { sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from '@/lib/test/db';
import { seedReferenceData } from '@/lib/db/seeds/reference';
import { passJsonThrough } from './index';

const rows = (result: unknown) => ((result as { rows?: Record<string, unknown>[] }).rows ?? (result as Record<string, unknown>[]));

describe('JSON storage (KI-095)', () => {
  it('the database client passes JSON through unchanged, so drizzle text is not encoded twice', async () => {
    // No connection is made: the client only connects on its first query.
    const client = passJsonThrough(postgres('postgres://nobody@127.0.0.1:1/none'));
    const serializers = client.options.serializers as Record<string, (v: unknown) => unknown>;
    expect(serializers['3802']('{"en":"Maths"}')).toBe('{"en":"Maths"}');
    expect(serializers['114']('[1,2]')).toBe('[1,2]');
    await client.end({ timeout: 0 });
  });

  describe('migration 0005 repairs values stored as strings', () => {
    let testDb: TestDb;
    let repair: string;

    beforeAll(async () => {
      testDb = await createTestDb(); // applies every migration, including 0005, on an empty database
      await seedReferenceData(testDb.db);
      repair = await readFile(path.join(process.cwd(), 'drizzle', '0005_json_values_as_objects.sql'), 'utf8');
      // Recreate what the bug stored: objects and arrays wrapped in a JSON string.
      await testDb.db.execute(sql`update subjects set name = to_jsonb(name::text) where code = 'MA'`);
      await testDb.db.execute(sql`insert into audit_logs (actor_type, action, resource_type, new_value, metadata)
        values ('system', 'test.bug', 'test', to_json('{"a":1}'::text), to_json('[1,2]'::text)),
               ('system', 'test.real-string', 'test', to_json('hello'::text), null)`);
    });
    afterAll(async () => { await testDb.close(); });

    it('turns them back into objects and arrays, leaves real strings alone, and can run twice', async () => {
      const before = rows(await testDb.db.execute(sql`select jsonb_typeof(name) as t from subjects where code = 'MA'`));
      expect(before[0].t).toBe('string');

      await testDb.db.execute(sql.raw(repair));
      await testDb.db.execute(sql.raw(repair));

      const subject = rows(await testDb.db.execute(sql`select jsonb_typeof(name) as t, name->>'en' as en from subjects where code = 'MA'`));
      expect(subject[0]).toEqual({ t: 'object', en: 'Mathematics' });
      const logs = rows(await testDb.db.execute(sql`select action, json_typeof(new_value) as v, json_typeof(metadata) as m, new_value->>'a' as a
        from audit_logs where action like 'test.%' order by action`));
      expect(logs).toEqual([
        { action: 'test.bug', v: 'object', m: 'array', a: '1' },
        { action: 'test.real-string', v: 'string', m: null, a: null },
      ]);
      // The app still reads the repaired value as an object.
      const ma = await testDb.db.query.subjects.findFirst({ where: (s, { eq }) => eq(s.code, 'MA') });
      expect(ma!.name).toMatchObject({ en: 'Mathematics' });
    });
  });
});
