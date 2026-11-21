# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. **Approve committing** T-201 to T-205 on branch `task/T-201-schema-reconciliation`.
2. **Confirm or change the proposed defaults** in `docs/PRODUCT_SPECIFICATION.md` > Reconciliation R2 and R3 (adaptive rules, SM-2 mapping, mastery formula, no date of birth, consent revocation, 24-hour practice expiry). Items 5 and 8 also need legal review (KI-053).
3. **Who may create custom mock exams?** Admins only, or parents too (KI-055).
4. **Local database:** how do you want PostgreSQL on this Mac for `npm run dev`? Docker Desktop, Postgres.app, or Homebrew (T-112).
5. Merging the stacked task branches into `main` when you're ready.

## Recommended next task (needs approval)

**T-111 + T-109: database test harness, then sample content.**

- T-111: run the real migration in PGlite inside Vitest, so database code (auth, invitations, practice selection) gets real tests without Docker.
- T-109: seed original, clearly marked sample questions for Maths P1 to P6 and Science P2 to P6, with hints, explanations and tutorial steps, published only under `is_sample`.

Why: the first product pages (parent sign-up, invitations, practice) all need a database to run against and test with. These two give that without waiting on local Postgres setup.

Then: T-301 parent registration and login, T-302 child invitations.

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

## Still open (not blocking the next task)

- Bilingual editions (MA1 English and Indonesian): moot while using dummy data; revisit when real content is approved.
- Who may create custom mock exams (admins only, or parents/students too)?
- Whether to collect a child's date of birth.
- Mascot: not proposed; only if the owner wants one.
- Dark mode: proposal is light-only; owner may ask for both.
