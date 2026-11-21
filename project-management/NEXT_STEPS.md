# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. T-602a and T-602c committed on `develop` (`b5e428e`). T-304 password reset committed (gate 009 PASS, `b7d070c`). T-305 student progress view committed (gate 010 PASS).
2. Next task options: T-602b source papers and rights grants, T-303 consent withdrawal, password reset (KI-060), a student progress view (KI-077), or self-hosting fonts (KI-066).
2. **Migration 0004 on the development database** (KI-070).
3. **Confirm duplicate-email behaviour** at parent sign-up (KI-058).
4. **Decide** whether mock exam answers should count toward review and mastery (KI-078).
5. **Next task options:** T-602b source papers and rights grants, T-602c custom exam builder, T-303 consent withdrawal, a student's own progress view (KI-077), or self-hosting fonts (KI-066).

## Branch state

- `develop`: all work; the active branch (owner request).
- `main` = `ebbf4b8`, fast-forwarded by the owner on 2026-11-21. It moves only on the owner's instruction.
- The 9 task branches were deleted on 2026-11-21 after confirming every one was fully merged into `develop` (`git branch -d`).
- Kept: 4 backup refs under `refs/original/` from the 2026-11-21 commit-message rewrite. Delete only with owner approval.

## Answered on 2026-11-21

| Question | Answer | Recorded in |
|---|---|---|
| Git init and first commit | Yes, exclude `JISMO/` | `31ef663`, KI-001 resolved |
| Importer data backup | Don't work on the importer; use dummy data | ADR 0001 |
| Publication rights | Unknown; internal only | ADR 0002 |
| Password hashing | argon2id | ADR 0003 |
| Redis | Drop; use PostgreSQL | ADR 0004 |
| Science P1 | Skip | ADR 0005 |
| Anti-Slop mode | DURING | ADR 0006, `DESIGN.md` |
| Visual direction | "Cut-Paper Workbook" approved | `DESIGN.md` sections 3 and 6 |
| Local database | Postgres.app; PostgreSQL in production; PGlite for tests only | ADR 0007 |
| Adaptive, spaced repetition, mastery, expiry | Rule-based, SM-2-inspired, provisional, 24 h; all configurable | ADR 0008, `docs/LEARNING_ALGORITHMS.md` |
| Child date of birth, consent | No DOB; documented consent lifecycle pending legal review | ADR 0009 |
| Custom mock exams | Admins only | ADR 0010 |

## Still open (not blocking the next task)

- Bilingual editions (MA1 English and Indonesian): moot while using dummy data; revisit when real content is approved.
- Who may create custom mock exams (admins only, or parents/students too)?
- Whether to collect a child's date of birth.
- Mascot: not proposed; only if the owner wants one.
- Dark mode: proposal is light-only; owner may ask for both.
