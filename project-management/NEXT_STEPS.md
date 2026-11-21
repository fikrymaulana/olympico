# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. **Approve committing** T-104 and T-110 on branch `task/T-104-T-110-config-and-tokens`.
2. **Merging:** `main` still holds only the first commit. Task branches stack: `task/T-103-compile-baseline` then `task/T-104-T-110-config-and-tokens`. Decide when to merge into `main`.
3. Optional: add `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` to your local `.env` and drop `REDIS_URL` (KI-049, KI-050).

## Recommended next task (needs approval)

**T-201 to T-205: reconcile the spec and redesign the PostgreSQL schema.** Every real page (sign-up, family invitations, practice, exams) depends on it.

Scope: update the spec body to the confirmed baseline; resolve the 15 design-review findings; add content rights and approval, JISMO-fit question types, hints and tutorials, an extensible locale model, payment-ready entitlements, practice/exam configuration, subject-grade availability (Science P2 to P6), child-only-by-invite; fix the non-unique `*_unique_idx` indexes (KI-048). Output: updated docs plus a schema that generates a reviewed first migration. Applying it needs a local PostgreSQL (Docker is not installed here), so that step may need your machine setup.

After that: T-109 dummy seed content, then parent sign-up and child invitation pages.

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
