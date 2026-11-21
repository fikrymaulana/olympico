/**
 * Database Connection
 * 
 * PostgreSQL connection using Drizzle ORM with connection pooling.
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// Get database URL from environment
const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL environment variable is required');
}

// Connection configuration
const isProduction = process.env.NODE_ENV === 'production';

// Create connection pool
const connectionString = postgres(databaseUrl, {
  max: isProduction ? 20 : 5, // Connection pool size
  idle_timeout: 20,
  connect_timeout: 10,
});

// Initialize Drizzle ORM
export const db = drizzle(connectionString, { schema });

// Export types
export type Database = typeof db;

// Health check function
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await connectionString`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database connection error:', error);
    return false;
  }
}

// Graceful shutdown
export async function closeDatabaseConnection(): Promise<void> {
  await connectionString.end();
}
