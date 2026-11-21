/**
 * Database Schema Index
 *
 * Re-exports every table, enum and relation. The Drizzle client imports this
 * module as a namespace (`import * as schema`) so relations are included
 * automatically and no hand-maintained table list can drift out of date.
 */

export * from './i18n';
export * from './users';
export * from './families';
export * from './billing';
export * from './academic';
export * from './content';
export * from './questions';
export * from './practice';
export * from './exams';
export * from './adaptive';
export * from './analytics';
export * from './ai';
export * from './admin';
export * from './security';
