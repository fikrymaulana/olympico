# 0004: Drop Redis; use PostgreSQL for jobs, rate limits and cache

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner (agent recommendation)

## Context
Redis is in the scaffold but not in the confirmed requirements. Fewer self-hosted services means less to run, secure and back up.

## Decision
Remove Redis from the stack. Background jobs, rate-limit counters and any cache needed live in PostgreSQL.

## Consequences
Remove `ioredis`, `src/lib/redis/`, the Redis health check, the `redis` service in both compose files, and `REDIS_URL` from env examples (task T-107). Revisit only if measured load requires it, via a new ADR.
