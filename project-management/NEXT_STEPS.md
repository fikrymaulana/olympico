# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. **Install Postgres.app** and create the local database: `docs/LOCAL_DATABASE.md` steps 1 to 3. Then I verify connectivity, run `db:migrate` and `db:seed`, and finish the T-301 browser click-through (KI-057).
2. **Approve committing** T-301 on `task/T-301-parent-auth`.
3. **Approve the branch integration plan** below (T-114).
4. **Confirm duplicate-email behaviour** (KI-058): keep the privacy-preserving "check your email" answer, or show an explicit "already registered" error as the old spec said.

## Branch integration plan (T-114, proposed, not executed)

Inspected 2026-11-21:

```
main (31ef663)
 └ task/T-103-compile-baseline (+2: c3344dd, 4b63d4f)
    └ task/T-104-T-110-config-and-tokens (+1: bdb5b7d)
       └ task/T-201-schema-reconciliation (+3: a7be90f, d1e0de1, 57e3af6)
          └ task/T-111-T-109-test-db-and-samples (+1: cfaf1a6)
             └ task/T-301-parent-auth (T-301 work, uncommitted)
```

- **Dependent, not independent:** each branch starts at the tip of the previous one. There are no parallel branches and no duplicate commits on the live branches.
- **Duplicates exist only in backups:** `refs/original/refs/heads/*` (4 refs) point at the pre-rewrite commits (`fccda64`, `38f2267`, `f27eadc`, `b656048`) with the same file contents. They are not on any branch.
- **Uncommitted changes:** only the T-301 work on `task/T-301-parent-auth`. T-111 and T-109 are committed (`cfaf1a6`).

Proposed sequence, after T-301 is committed:
1. `git switch main`
2. `git merge --ff-only task/T-301-parent-auth` (main moves forward to the tip; no merge commit, no conflicts possible)
3. Run typecheck, tests, lint and build on `main`.
4. Keep the task branches until you confirm; then they can be deleted with `git branch -d` (safe: refuses unmerged branches).
5. Separately, and only with your approval: delete the `refs/original/` backups.

Risks: low. A fast-forward cannot create conflicts or change history; it fails safely if `main` has moved. The real risk is merging the T-301 code before its database paths are browser-tested; if you prefer, merge only up to `task/T-111-T-109-test-db-and-samples` now and T-301 after the click-through.

## Next task after that (needs approval)

**T-302: child invitations by email, child password setup and parental consent (grant only).** Withdrawal follows in its own task, after the legal review flag is acknowledged.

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
