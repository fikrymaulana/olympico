# 0003: argon2id for password hashing

- Status: Accepted
- Date: 2026-11-21
- Decided by: product owner (agent recommendation)

## Decision
Use argon2id (the `argon2` package). Remove `bcrypt` and `@types/bcrypt`.

## Consequences
`src/lib/auth/session.ts` hashing helpers move to argon2id. Parameters to follow current OWASP guidance and be recorded in code next to the call. Requires native build (`npm install` without `--ignore-scripts`) and build tools in `Dockerfile.dev`/`Dockerfile`.

## Alternatives considered
bcrypt (already wired, cost 12): rejected; argon2id is the current first choice for new systems.
