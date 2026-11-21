# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. **Approve committing** T-111 and T-109 on branch `task/T-111-T-109-test-db-and-samples`.
2. **Confirm or change the proposed defaults** in `docs/PRODUCT_SPECIFICATION.md` > Reconciliation R2 and R3 (adaptive rules, SM-2 mapping, mastery formula, no date of birth, consent revocation, 24-hour practice expiry). Items 5 and 8 also need legal review (KI-053).
3. **Who may create custom mock exams?** Admins only, or parents too (KI-055).
4. **Local database:** how do you want PostgreSQL on this Mac for `npm run dev`? Docker Desktop, Postgres.app, or Homebrew (T-112).
5. Merging the stacked task branches into `main` when you're ready.

## Recommended next task (needs approval)

**T-301: parent registration, email verification, sign-in and sign-out (pages and API).**

The first real product feature, built on the approved design and tested against the real schema with the PGlite harness. Includes argon2id hashing, the fail-closed session secret, hashed session tokens (KI-052), rate limits in PostgreSQL, and a Delivery Gate for the pages.

To see it running (not just tested), `npm run dev` needs a database. Options for T-112:
- Docker Desktop with the existing compose file (closest to production).
- Postgres.app or Homebrew PostgreSQL.
- A local-only PGlite file database for `npm run dev` when no `DATABASE_URL` is set (no install; production stays on PostgreSQL).

Email sending during development: log the verification link to the console unless SMTP is configured.

Then: T-302 child invitations.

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
