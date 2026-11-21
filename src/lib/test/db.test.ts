// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { sql } from 'drizzle-orm';
import { createTestDb, type TestDb } from './db';

describe('test database harness', () => {
  let testDb: TestDb;

  beforeAll(async () => {
    testDb = await createTestDb();
  }, 60_000);

  afterAll(async () => {
    await testDb?.close();
  });

  it('applies the migrations, including hand-added CHECK constraints', async () => {
    const tables = await testDb.db.execute(
      sql`select count(*)::int as n from information_schema.tables where table_schema = 'public'`,
    );
    expect(tables.rows[0]).toEqual({ n: 59 });

    const checks = await testDb.db.execute(
      sql`select conname from pg_constraint where contype = 'c' and conname like '%_check' order by conname`,
    );
    expect(checks.rows.map((row) => (row as { conname: string }).conname)).toEqual(
      expect.arrayContaining([
        'exam_papers_duration_check',
        'exam_papers_original_source_check',
        'exam_papers_pause_limit_check',
        'practice_sessions_length_check',
        'practice_sessions_topic_mode_check',
        'practice_sessions_year_mode_check',
      ]),
    );
  });
});
