# 0007: Postgres.app for local development; PostgreSQL in production; PGlite for tests

- Status: Accepted; the Postgres.app part is superseded by ADR 0011 (dedicated database machine)
- Date: 2026-11-21
- Decided by: product owner

## Decision
- Local development (`npm run dev`, migrations, seeding) uses real PostgreSQL through Postgres.app on macOS.
- Production uses PostgreSQL (self-hosted, Docker Compose).
- PGlite is used only for automated tests. It is never a production or development database.

## Consequences
- Setup, connection, migration and backup steps are in `docs/LOCAL_DATABASE.md`.
- Connectivity is verified (`pg_isready`, `psql -c 'select version()'`) before any migration is run.
- Browser testing of database-backed features needs Postgres.app running.
