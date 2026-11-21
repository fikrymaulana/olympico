/**
 * Database Connection
 *
 * PostgreSQL via postgres-js and Drizzle. The client is created on first use,
 * not at import, so building the app or importing modules does not need a
 * DATABASE_URL; using the database without one fails with a clear error.
 */

import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

let client: postgres.Sql | undefined;
let instance: PostgresJsDatabase<typeof schema> | undefined;

function getClient(): postgres.Sql {
  if (!client) {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error('DATABASE_URL environment variable is required (see docs/LOCAL_DATABASE.md)');
    }
    client = postgres(databaseUrl, {
      max: process.env.NODE_ENV === 'production' ? 20 : 5,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return client;
}

export function getDb(): PostgresJsDatabase<typeof schema> {
  if (!instance) instance = drizzle(getClient(), { schema });
  return instance;
}

export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await getClient()`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database connection error:', error instanceof Error ? error.message : error);
    return false;
  }
}

export async function closeDatabaseConnection(): Promise<void> {
  await client?.end();
  client = undefined;
  instance = undefined;
}
