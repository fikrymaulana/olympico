// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core';
import * as schema from '@/lib/db/schema';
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
    expect(tables.rows[0]).toEqual({ n: 61 });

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

  it('has the same CHECK constraints in the database as in the schema code', async () => {
    // drizzle-kit 0.22 does not emit check() constraints, so they are written by
    // hand in the migration SQL (KI-051). This guards against the two drifting.
    const tables = Object.values(schema).filter((value) => value instanceof PgTable) as PgTable[];
    const declared = tables
      .flatMap((table) => getTableConfig(table).checks.map((check) => check.name))
      .sort();
    const migrationsDir = path.resolve(process.cwd(), 'drizzle');
    const migrationSql = readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .map((file) => readFileSync(path.join(migrationsDir, file), 'utf8'))
      .join('\n');
    for (const name of declared) {
      expect(migrationSql, `migration SQL is missing CHECK ${name}`).toContain(`"${name}"`);
    }
    const inDatabase = await testDb.db.execute(
      sql`select conname from pg_constraint c join pg_namespace n on n.oid = c.connamespace
          where n.nspname = 'public' and c.contype = 'c' order by conname`,
    );
    expect(inDatabase.rows.map((row) => (row as { conname: string }).conname)).toEqual(declared);
  });
});
