/**
 * Apply pending migrations, then the reference data (subjects, grades, ...).
 *
 * Used on deploy (T-704): the `tools` service in docker-compose.yml runs this
 * before the app starts, so the app never runs against an older schema.
 * It reads the same ./drizzle folder and records applied migrations in the
 * same table as `npm run db:migrate` (drizzle-kit), so either can be used.
 * Both steps are safe to repeat: applied migrations are skipped and reference
 * rows are only inserted when missing. Sample content is never added here.
 *
 * Run outside Docker with: npx tsx --env-file=.env src/lib/db/migrate.ts
 */

/* eslint-disable no-console -- command-line output */
import path from 'node:path';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { closeDatabaseConnection, getDb } from './index';
import { seedReferenceData } from './seeds/reference';

async function main() {
  const db = getDb();
  console.log('Applying migrations...');
  await migrate(db, { migrationsFolder: path.resolve(process.cwd(), 'drizzle') });
  console.log('Adding missing reference data...');
  await seedReferenceData(db);
  console.log('Database is up to date.');
}

main()
  .then(() => closeDatabaseConnection())
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
