import type { PgDatabase } from 'drizzle-orm/pg-core';
import type * as schema from './schema';

/**
 * Any Drizzle Postgres database built with this schema: the production
 * postgres-js client or the in-memory PGlite client used in tests.
 * Code that only needs to run queries (seeders, services) should accept this.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = PgDatabase<any, typeof schema>;
