# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. **Approve committing** T-302 on `task/T-302-child-invitations` (then fast-forward `main` the same way as before, if you agree).
2. **Confirm duplicate-email behaviour** at parent sign-up (KI-058).
3. **Choose the next feature:**
   - **T-401 Practice engine (recommended):** a student starts a 5/10/20/30-question session by subject, topic, year or random, with immediate or end-of-session feedback, hints, explanations and tutorial steps, using the 22 sample questions. This is the first time students can actually learn something.
   - **T-303 Consent withdrawal:** the parent-side lifecycle from ADR 0009 (still pending legal review of the periods).
4. Optional development hardening: `chmod 600 .env` (KI-065); non-superuser role and TLS on the database machine (KI-064); self-host fonts (KI-066).

## Branch state

`main` = `1e361c6` (fast-forwarded 2026-11-21, owner-approved). `task/T-302-child-invitations` branches from it. Older task branches and `refs/original/` backups are kept until you say otherwise.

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
