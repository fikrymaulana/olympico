# 0011: Development database runs on a dedicated machine

- Status: Accepted (supersedes the "Postgres.app on the development Mac" part of ADR 0007)
- Date: 2026-11-21
- Decided by: product owner

## Context
The owner runs PostgreSQL on a separate, dedicated machine rather than on the development Mac.

## Decision
- Development connects to PostgreSQL on the dedicated database machine over the network.
- Unchanged from ADR 0007: PostgreSQL in production; PGlite only for automated tests; never PGlite for development or production.

## Consequences
- `DATABASE_URL` points at the database machine's address, not `localhost`.
- The database machine must accept connections from the development Mac only (pg_hba rule for that address, firewall on port 5432), with password authentication (scram-sha-256) and TLS where available.
- Connectivity is verified before any migration. Because the database lives on the owner's infrastructure, migrations are run only with the owner's approval and after a backup.
- Setup steps: `docs/LOCAL_DATABASE.md` section "Dedicated database machine".
