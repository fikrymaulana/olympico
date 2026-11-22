# Next Steps

Updated 2026-11-22 (after T-705).

**T-705 is done on `develop` but not committed; it waits for the owner's approval.** After that the pilot needs no more code: the owner works through `docs/PILOT_LAUNCH.md` on their server (Docker is still unverified, KI-098, so the first `docker compose up` there is the real test). The owner's team finishes and publishes the imported questions and records rights grants.

Smaller follow-ups, owner's choice: KI-099 (last sign-in after sign-up or joining), then the deferred T-303 consent withdrawal and admin second factor (KI-084).

## Waiting on the owner

1. Committed on `develop`: T-308 owner answers (ADR 0012, 0013), T-602b papers and rights (`3367544`, gate 013 PASS), T-307 daily cookie refresh (`a70461c`), T-604 unsaved-changes warning (`0f6b1a2`, gate 012 PASS), T-603 admin password reset command (`d8b91a6`), T-306 sessions (`cbd3cd8`, gate 011 PASS), T-115 self-hosted fonts (`94770dd`), T-602a and T-602c (`b5e428e`), T-304 password reset (`b7d070c`), T-305 student progress (`be6a930`).
2. Answered 2026-11-21: KI-070 (already applied), KI-058 (ADR 0012), KI-078 (ADR 0013).
3. **Focus (owner, 2026-11-22): get real users onto the platform first.** Nice-to-have features come after. Owner answers (ADR 0014): content from imported JISMO papers; hosting on a server the owner provides; no SMTP account yet; first users are a small invited pilot.
4. **Proposed path to the pilot (awaiting go-ahead):**
   - T-701 Question Pack import command: done and committed; real pack imported into the dev DB.
   - T-706 JSON storage fix (KI-095): done and committed; dev DB repaired.
   - T-702 Question images: done and committed, gate 014 PASS.
   - T-703 Admin finishing work for imported questions: done and committed, gate 015 PASS. Then the owner's team enters answers, topics and picture descriptions.
   - T-704 Deployment: done and committed on `develop`; UNVERIFIED in Docker (KI-098). Guide `docs/DEPLOYMENT.md`. ADR 0015 accepted by the owner (images on a local volume, no MinIO). First real test is the owner's server.
   - T-705 Pilot launch checklist: done on `develop`, not committed. Pilot without email and one sign-up code per family (ADR 0016); checklist `docs/PILOT_LAUNCH.md`; gate 016 PASS. Deferred: T-303 consent withdrawal, a second sign-in factor for admins (KI-084).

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
