# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. ~~Approve the design direction~~ Approved 2026-11-21 (T-108 done).
2. **Approve committing** the decision and status doc updates made after the first commit.

## Recommended next task (needs approval)

**T-103 + T-106 + T-107: make the scaffold compile on the decided stack, with no new features.**

- Fix build blockers (KI-010 to KI-014): `drizzle-zod`, drizzle 0.31 index/primaryKey syntax, minio typing, ESLint plugin, test setup typing.
- Switch hashing to argon2id and remove bcrypt (ADR 0003).
- Remove Redis from code, compose files and env (ADR 0004).
- Re-run typecheck, tests, lint and build, and record real results.

Why: every later step (schema redesign, auth, pages with dummy data) needs a codebase that compiles. It changes no behavior the owner can see.

After that: T-201 to T-205 (reconcile spec and redesign the schema, including subject-grade availability for Science P2 to P6), then T-110 design tokens, T-109 dummy seed content, then the first pages under the approved direction.

## Answered on 2026-11-21

| Question | Answer | Recorded in |
|---|---|---|
| Git init and first commit | Yes, exclude `JISMO/` | `fccda64`, KI-001 resolved |
| Importer data backup | Don't work on the importer; use dummy data | ADR 0001 |
| Publication rights | Unknown; internal only | ADR 0002 |
| Password hashing | argon2id | ADR 0003 |
| Redis | Drop; use PostgreSQL | ADR 0004 |
| Science P1 | Skip | ADR 0005 |
| Anti-Slop mode | DURING | ADR 0006, `DESIGN.md` |
| Visual direction | "Cut-Paper Workbook" approved | `DESIGN.md` sections 3 and 6 |

## Still open (not blocking the next task)

- Bilingual editions (MA1 English and Indonesian): moot while using dummy data; revisit when real content is approved.
- Who may create custom mock exams (admins only, or parents/students too)?
- Whether to collect a child's date of birth.
- Mascot: not proposed; only if the owner wants one.
- Dark mode: proposal is light-only; owner may ask for both.
