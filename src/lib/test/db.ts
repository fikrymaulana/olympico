/**
 * In-memory PostgreSQL for tests (T-111).
 *
 * Runs real Postgres (PGlite, WebAssembly) and applies the project's actual
 * migration files from ./drizzle, so tests exercise the same tables,
 * constraints and indexes as production. No Docker or server needed.
 *
 * Use in a test file that opts into the node environment:
 *   // @vitest-environment node
 *   const testDb = await createTestDb();
 *   ...
 *   await testDb.close();
 */

import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '@/lib/db/schema';

export async function createTestDb() {
  const client = new PGlite();
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  return {
    db,
    client,
    close: () => client.close(),
  };
}

export type TestDb = Awaited<ReturnType<typeof createTestDb>>;
