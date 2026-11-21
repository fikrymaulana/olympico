# Next Steps

Updated 2026-11-21 (after owner answers).

## Waiting on the owner

1. **Approve committing** the T-103/T-106/T-107 changes on branch `task/T-103-compile-baseline` (and merging it into `main`).

## Recommended next task (needs approval)

**T-104 + T-110: secure config, then apply the approved design tokens.**

- T-104: fail closed when `SESSION_SECRET` is missing; align `.env.example` with the variable names the code reads (`DATABASE_URL`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`).
- T-110: replace the placeholder Tailwind palette, fonts (Fredoka, Lexend via `next/font`), shadows and `globals.css` with the "Cut-Paper Workbook" tokens; restyle the existing placeholder home page only. Ends with an Anti-Slop Delivery Gate report (DURING mode).

Why: both are small, and every page built afterwards depends on the tokens being right. T-104 removes a real security hole before any auth code is written.

After that: T-201 to T-205 (spec and schema reconciliation), T-109 dummy seed content, then the first real pages.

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
