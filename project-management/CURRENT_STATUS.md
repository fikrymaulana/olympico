# Current Status

**Last verified:** 2026-11-21 by Claude Code (Opus 5.5), recovery session. Newest section: 3ac (2026-11-22, T-705).
**Method:** direct inspection of files, read-only SQLite inspection (on a copy), and the commands listed below. Nothing in this file is copied from earlier documentation without being checked.

---

## 1. Summary

| Area | State |
|---|---|
| Importer (`../jismo-paper-importer`) | **Working.** 534/534 tests pass. Git clean on `main` at `e74d016` (2026-09-12). |
| Importer data (`data/jismo.db`, `output/`) | Present. **Not in git** (gitignored). No backup known. |
| New app (`olympico`) | **Scaffold only.** Builds, typechecks, lints and tests clean as of 2026-11-21 (T-103), on branch `task/T-103-compile-baseline`. Git initialized 2026-11-21 (`main`, first commit `31ef663`, no remote). No migrations. No UI beyond a placeholder home page. |
| PostgreSQL | First migration exists (`drizzle/0000_initial_schema.sql`), verified in PGlite only. No persistent database anywhere. Docker is not installed on this machine. |
| Handover docs | Created in this session (see CHANGELOG). |

## 2. olympico: verified facts

- **Git:** initialized 2026-11-21 after recovery (`31ef663`, `JISMO/` excluded). Before that it was not a repository, so there is no earlier history. Every file is dated 2026-11-21 between 11:39 and 12:46, which suggests the previous agent generated the whole scaffold in a single session on that day.
- **Implemented code** (all under `src/`):
  - `app/page.tsx`: static placeholder with links to `/login` and `/register`. **Both routes do not exist** (404).
  - `app/layout.tsx`, `app/globals.css`: root layout, Inter font, Tailwind.
  - `app/api/health/route.ts`: health endpoint checking Postgres, Redis, MinIO.
  - `lib/auth/session.ts`: iron-session helpers, bcrypt hashing. No routes use them.
  - `lib/db/index.ts`: Drizzle + postgres-js client. Throws at import if `DATABASE_URL` is unset.
  - `lib/db/schema/*.ts`: 10 files, 51 tables, 27 enums (Drizzle). Never migrated.
  - `lib/db/seed.ts`: inserts subjects and grade levels only. Topic data is built but **never inserted**.
  - `lib/redis/index.ts`, `lib/storage/minio.ts`: client wrappers.
  - `lib/db/index.test.ts`: the only test file (4 tests).
- **Not implemented** (despite README claims): registration, login, family/invitation flows, practice, quizzes, mock exams, adaptive learning, analytics, admin, rate limiting, CSRF enforcement, Zod validation, any UI components, `e2e/` tests, `public/`, `drizzle/` migrations.
- **Infrastructure files exist but are untested:** `docker-compose.yml`, `docker-compose.dev.yml`, `Dockerfile`, `Dockerfile.dev`, `Caddyfile`.

## 3l. T-601 mock exams (2026-11-21, on `develop`)

- `main` was fast-forwarded to `develop` (`ebbf4b8`) by the owner outside this session; work continued on `develop`.
- Mock exams for students: list by grade, start or resume, server-owned countdown (keeps running when the page is closed), pause per policy (not allowed / limited with count and total-time allowance / unlimited; questions hidden while paused; a limited pause ends itself when its allowance runs out), flags, answers saved as you go, locked at the deadline, review per mode (score only / answers / answers with explanations). No schema change.
- 11 sample custom exams seeded (one per subject and grade): Maths 10 min, 2 pauses up to 5 min, explanations; Science 8 min, no pausing, answers only. Seeded into the dev DB with owner approval.
- Checks: tsc 0, vitest 99/99 (13 files; 8 exam tests), lint 0 errors, build pass. Browser click-through of one Maths exam as the test child: gate 006 PASS.
- Not done: original-paper exams (need rights-cleared papers), admin authoring (T-602), exam answers do not feed spaced repetition or mastery.

## 3k. T-403 more sample content (2026-11-21, on `develop`)

- Branch model: work happens on `develop` (owner request); `main` unchanged at `1e361c6`.
- Sample bank grown from 22 to 55 original questions: 5 per subject and grade (Maths P1 to P6, Science P2 to P6), mixing Easy, Medium and Hard, each with a hint, explanation and 3 tutorial steps. 12 new sample topics (34 in total). Still made up for development, `is_sample = true`, none from JISMO papers.
- Tests updated from 2 to 5 questions per grade and subject. Checks: tsc 0, vitest 91/91 (three runs, no flakes), lint 0 errors, build pass.
- Committed as `2c17087`. Seeded into the development database with owner approval: 55 sample questions (5 per subject and grade), 34 topics, 275 learning-content rows; 18 Easy, 22 Medium, 15 Hard.

## 3j. T-501 parent view of child progress (2026-11-21, branch `task/T-501-parent-dashboard`)

- T-402 committed as `e4b7fff` on `task/T-402-learning-state`.
- `/account/children/[childId]`: last 7 days and all-time counts, questions due for review, adaptive level with the reason it last changed, per-topic attempts and provisional mastery (hidden below 5 answers, with a plain-language explanation and limits), recent sessions. Only parents of the child's family can open it (404 otherwise). Styled app-wide 404 page.
- No schema change.
- Checks: tsc 0, vitest 91/91 (12 files), lint 0 errors, build pass. Browser: empty state, privacy and 320px verified on the dev DB; filled-in view verified by tests only (gate 005).

## 3i. T-402 learning-state engine (2026-11-21, branch `task/T-402-learning-state`)

- T-401 committed as `b8ea61e` on `task/T-401-practice-engine`.
- Spaced repetition (SM-2-inspired), adaptive difficulty (rule-based), mastery (provisional) per ADR 0008, recorded on every practice answer inside the answer transaction. New practice options: weak-question mode and adaptive difficulty (subject or topic only).
- No schema change; no migration.
- Checks: tsc 0, vitest 88/88 (11 files), lint 0 errors, build pass. Not browser-tested (KI-070).

## 3h. T-401 practice engine (2026-11-21, branch `task/T-401-practice-engine`)

- T-302 committed as `cfc5117` on `task/T-302-child-invitations`; `main` not moved (still `1e361c6`).
- Practice: subject, topic and random modes; 5/10/20/30; Easy/Medium/Hard with nearest-level fill; immediate or end-of-session feedback; hints, explanations, step-by-step tutorials (usage recorded); summary; 24-hour expiry; only published, rights-cleared questions.
- Migration `0004_random_mode_subject.sql` (subject optional only in random mode, hand-added CHECK). **Not applied to the development database** (owner chose tests only). Until it is, random mode fails there; subject and topic modes work.
- Checks: tsc 0, vitest 70/70 (9 files; 16 practice tests), lint 0 errors, build pass.
- Browser: **not run** (owner decision). Delivery Gate 004 records R-35 as FAIL until a click-through.

## 3g. T-302 child invitations (2026-11-21, branch `task/T-302-child-invitations`)

- `main` fast-forwarded to `1e361c6` (owner-approved plan); checks on `main`: tsc 0, vitest 46/46, lint 0, build pass (one transient build failure on the first try, see KI-066).
- Migration `0003_invitation_consent.sql` (additive) applied to the development database after backup `backups/jismo_training_20261121_1523_pre_0003.dump`, owner-approved. 4 migrations recorded.
- Checks: tsc 0, vitest 54/54 (7 files; 8 family tests), lint 0 errors, build pass. Browser click-through: `anti-slop/gate-003-2026-11-21.md` (PASS).
- Development test accounts (local only): parent `parent.one@example.test`; student `citra.one@example.test` (Primary 1). Passwords are not recorded in the repository. Dewi's invitation was cancelled.

## 3f. Development database connected (2026-11-21)

- Dedicated machine 192.168.3.9 (ADR 0011), PostgreSQL 16.14 on Ubuntu 22.04, database `jismo_training`, development only. Role `fikry` is a superuser; connection not encrypted (`ssl = false`). TimescaleDB extension present (not used by the app).
- Backup before migrating: `backups/jismo_training_20261121_1503_pre_migration.dump` (10.5 KB, gitignored).
- `npm run db:migrate` applied 0000 to 0002. Verified read-only: 60 tables, 42 enums, 6 CHECK constraints, 122 foreign keys, 91 unique indexes, 3 migration rows, no plaintext token columns. PostgreSQL shortened 2 foreign-key names longer than 63 characters (KI-063).
- `npm run db:seed`: 2 locales, 2 subjects, 6 grades, 11 available subject-grade pairs, 1 plan, 22 topics, 22 sample questions, 110 learning-content rows.
- Test data created by the browser test: one verified parent, `parent.one@example.test` (test password used only for local testing).
- T-301 browser click-through completed against this database; Delivery Gate 002 now PASS (see its addendum).
- Checks after the sign-out fix: tsc 0, vitest 46/46, lint 0 errors, build pass.

## 3e. Baseline after T-301 (2026-11-21, branch `task/T-301-parent-auth`)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS**, 0 errors |
| `npx vitest run` | **PASS**, 6 files, 46 tests (17 auth service tests on PGlite; CHECK-drift guard) |
| `npx next lint` | **PASS**, 0 errors, 10 `no-console` warnings |
| `npx next build` | **PASS**; routes `/`, `/register`, `/privacy` static; `/signin`, `/verify-email`, `/account`, `/api/health` dynamic |
| Browser (dev server) | Non-database paths clicked through at desktop and 320px; database paths **not** tested (no Postgres.app). Evidence: `anti-slop/gate-002-2026-11-21.md` |
| Local PostgreSQL | **Not available.** Postgres.app not installed; port 5432 closed. Only the Homebrew `psql`/`pg_isready` clients exist |

### Schema reconciliation (verified 2026-11-21)

Counted in the schema code and in a database migrated from `drizzle/` (PGlite), before T-301:

| Object | Schema code | Migrated database |
|---|---|---|
| Tables | 59 | 59 |
| Enums | 42 | 42 |
| CHECK constraints | 6 (declared with `check()`) | 6 (hand-added SQL at the end of `0000_initial_schema.sql`) |
| Unique indexes | 23 | 23 |
| Unique column constraints | 8 | 8 |
| Primary keys | 59 | 59 |
| Foreign keys | 122 | 122 |

Drift: none. Regenerating from the schema code with drizzle-kit 0.22 reproduces `0000_initial_schema.sql` (everything except the hand-added CHECK block) and an identical snapshot. A test now fails if a `check()` in code is missing from the migration SQL or the database. The earlier "51 tables / 27 enums" figures describe the pre-redesign scaffold.

T-301 added migrations `0001` (rate_limits table, token_hash columns) and `0002` (drop plaintext token columns): now 60 tables.

## 3d. Baseline after T-111 + T-109 (2026-11-21, branch `task/T-111-T-109-test-db-and-samples`)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS**, 0 errors |
| `npx vitest run` | **PASS**, 5 files, 28 tests (harness applies the real migration in PGlite; seed tests check idempotency, Science P2 to P6 availability, and that all 22 sample questions have stem, valid answer, hint, explanation, tutorial steps and a matching topic) |
| `npx next lint` | **PASS**, 0 errors, 11 `no-console` warnings |
| `npx next build` | **PASS** |

Sample content: 22 original questions written for the app, not taken from JISMO papers. Answers were worked out by the author; tests check structure (answer is a valid choice), not mathematical correctness.

## 3c. Baseline after T-201 to T-205 (2026-11-21, branch `task/T-201-schema-reconciliation`)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS**, 0 errors |
| `npx vitest run` | **PASS**, 3 files, 18 tests (10 schema tests incl. CHECK presence, invite-only students, no PDF paths on questions, every `*_unique*` index unique) |
| `npx next lint` | **PASS**, 0 errors |
| `npx next build` | **PASS** |
| Migration `drizzle/0000_initial_schema.sql` | Generated (59 tables, 42 enum types). Applied in **PGlite 0.2.17** (Postgres in WebAssembly, in a scratch folder, not a project dependency): 301 statements, 59 tables, 6 custom CHECK constraints, 90 unique indexes (incl. primary keys). Exercised: length 10 accepted; length 7, topic mode without topic, student profile without invitation, original-paper exam without source, and difficulty `challenge` all rejected. |
| Persistent PostgreSQL | **Not available** (no Docker/Postgres on this machine). Migration never applied to a real server. |

## 3b. Baseline after T-104/T-110 (2026-11-21, branch `task/T-104-T-110-config-and-tokens`)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS**, 0 errors |
| `npx vitest run` | **PASS**, 3 files, 12 tests |
| `npx next lint` | **PASS**, 0 errors, 20 `no-console` warnings |
| `npx next build` | **PASS**; `/` static, `/api/health` dynamic |
| Browser click-through (dev server) | Done; see `anti-slop/gate-001-2026-11-21.md` |

UI now: one page (`/`) in the approved design, with a working sample question. Still no auth, no database-backed features.

## 3a. Baseline after T-103/T-106/T-107 (2026-11-21, branch `task/T-103-compile-baseline`)

| Check | Result |
|---|---|
| `npx tsc --noEmit` | **PASS**, 0 errors |
| `npx vitest run` | **PASS**, 2 files, 8 tests (4 schema, 4 argon2id) |
| `npx next lint` | **PASS**, 0 errors, 20 `no-console` warnings |
| `npx next build` | **PASS**. Routes: `/` static, `/api/health` dynamic. No build-time DB/MinIO connection attempts after `force-dynamic`. |
| `drizzle-kit generate` into a scratch folder (not the repo) | **PASS**, SQL for 51 tables and 27 enums. Repo still has no `drizzle/` folder; no DB touched. |
| Docker Compose | Not run (Docker not installed). Both compose files parse as YAML; services now postgres, minio, app, caddy. |

Install note: `argon2` native module was built with `npm rebuild argon2`; `bcrypt` and `ioredis` were uninstalled; `drizzle-zod@0.5.1` and `vite@^5.4.0` (dev) were added.

## 3. Baseline check results at recovery (2026-11-21, before any fix)

Environment: Node v24.15.0, npm 11.12.1 (project declares `node >=20`).

| Check | Command | Result |
|---|---|---|
| Install | `npm install --ignore-scripts --no-audit --no-fund` | OK, 668 packages. Created `node_modules/` and `package-lock.json` (neither existed before). Lifecycle scripts skipped, so native `bcrypt`/`argon2` binaries were **not built**. |
| Typecheck | `npx tsc --noEmit` | **FAIL, 72 errors.** 64 are `TS2339 Property 'index'/'primaryKey' does not exist` in schema files (table-extras syntax does not match drizzle-orm 0.31.4). Others: missing module `drizzle-zod` (users.ts), minio type errors (3), `seed.ts`, `redis/index.ts`, `test/setup.ts`, `vitest.config.ts`. |
| Unit tests | `npx vitest run` | **FAIL: 3 failed, 1 passed (4 total).** Cause: `Failed to resolve import "drizzle-zod"`. |
| Lint | `npx next lint` | **FAIL.** Every file: `Definition for rule '@typescript-eslint/no-unused-vars' was not found` (plugin not installed). Plus `no-console` warnings. |
| Build | `npx next build` | **FAIL.** `Module not found: Can't resolve 'drizzle-zod'`. |
| Migrations | `ls drizzle/` | Folder does not exist. No migrations have ever been generated. |
| DB status | `docker ps` | Docker not installed. Migration status against a live DB could not be checked. |
| E2E | not run | `e2e/` folder does not exist. |

## 4. Importer: verified facts

- Python package `jismo_importer` with PDF reading, boundary detection, cropping, text extraction/cleaning, answer import, Question Pack export, AI enrichment (Kilo gateway), review store, feedback and corrections, SQLite `database.py`, a quiz domain (`quiz/models.py`, `selector.py`, `service.py`), and a Streamlit admin/review UI plus a student quiz UI (`app.py`, `quiz_ui.py`).
- 27 commits, 2026-09-04 to 2026-09-12. Working tree clean. One extra Kilo worktree (`.kilo/worktrees/marsh-azalea`) at the same commit, clean.
- Tests: `.venv/bin/python -m pytest -q -p no:cacheprovider` gives **534 passed, 5 warnings in 86.46s** (Python 3.14.9 in `.venv`).

### SQLite data (`data/jismo.db`, 225,280 bytes, sha256 `4e1d242b...b0bdd6`)

| Table | Rows |
|---|---|
| papers | 1 (`jismo-spring-2026-math-p2`) |
| sections | 2 |
| questions | 42 (all `answer_status = unknown`) |
| question_assets | 39 |
| ai_enrichments | 0 |
| answer_records | 0 |
| reviews | 1 |
| question_feedback | 0 |
| question_corrections | 0 |
| audit_events | 1 |

### Question Pack files (`output/question-pack/`)

- `questions.json`: 42 questions, `schema_version` 1.0.
- `ai-enrichment.json`: 42 entries. **These are not in SQLite** (ai_enrichments has 0 rows).
- `review.json`: 5 entries. SQLite `reviews` has 1. The two stores diverge; which is authoritative is **UNVERIFIED**.

## 5. Source content

`olympico/JISMO/` holds 70 files (69 PDF, 1 DOCX), 241 MB: Mathematics MA1 to MA6 (39 files) and Science P2 to P6 (31 files). There is no Science P1 folder. Only **one** paper (Spring 2026 Math P2, the importer's test fixture) has been imported. Publication rights for any of these papers are **unknown** (see `docs/CONTENT_RIGHTS.md`).

## 6. What cannot be verified

- Whether the scaffold ever built or passed tests for the previous agent (no logs, no git history).
- Whether the previous agent intended more files that were never written (README lists `components/`, `types/`, `e2e/`, route groups; none exist).
- Docker Compose stack behavior (Docker not installed here).
- Which of `review.json` / SQLite `reviews` is the intended source of truth.

## 3m. T-602a admin question bank (2026-11-21, on `develop`, committed)

- Admin accounts: created only from the command line (`npm run admin:create`); verified, role `admin`, logged to `audit_logs` without the password. Sign-in sends admins to `/admin`.
- `/admin/questions`: filters (subject, grade, status, text), paging, empty state. `/admin/questions/[id]`: content editor, status steps, history.
- Workflow: draft, in review, approved, published, withdrawn (reason required), back to draft. Approve and publish check: question text, choices and correct answer (or accepted answers), verified answer, and a current student rights grant when the question comes from a source paper. Editing approved or published content sends it back to review.
- Versions: `question_versions` snapshot per edit (plus the state before the first edit); `answer_key_versions` when the answer changes; an admin-set answer is recorded as `human_review` verification.
- Checks: `npx tsc --noEmit` 0 errors; `npx vitest run` 115/115 (14 files; 16 admin tests); `npm run lint` 0 errors, 11 warnings (none new); `npm run build` pass.
- Browser click-through on the dev DB as test admin `admin.one@example.test` (owner-approved): filters, paging, empty results, edit validation, save, every status step, withdraw reason, keyboard, 375px layout, sign-out. Gate 007 PASS. One sample question (Science P4, freezing point) was edited without content change and ends Published at version 3.
- Checked by tests or code only: approve refused for an unverified answer or a missing rights grant, loading and error pages, number-answer editing.

## 3n. T-602c admin mock exam builder (2026-11-21, on `develop`, committed)

- `/admin/exams`: create a draft custom exam (title, subject, grade; refused where the subject is not offered, ADR 0005) and list all custom exams with question count, time and how often they were started.
- `/admin/exams/[id]`: while a draft, edit rules (title, description, instructions, countdown minutes or no limit, pausing not allowed / limited with count and total minutes / any time, review mode) and choose and order questions of the same subject and grade. Status steps: publish (needs at least one question and every question visible to students), archive, back to draft (only if nobody has started it), make a copy.
- Published and archived exams are fixed; the page shows their rules and questions read-only.
- Checks: `npx tsc --noEmit` 0 errors; `npx vitest run` 123/123 (15 files; 8 exam builder tests); `npm run lint` 0 errors, 11 warnings (none new); `npm run build` pass.
- Browser click-through on the dev DB as the test admin (owner-approved): create (with both refusals), rules validation and save, add, reorder, remove and save questions, publish, archive, back to draft, copy, keyboard, 375px. Gate 008 PASS. Left on the dev DB: two draft Maths P3 test exams (not visible to children).
- Checked by tests only: publish refused for a hidden question; student list hiding an exam after a question is withdrawn.

## 3o. T-304 password reset (2026-11-21, on `develop`, committed)

- `/forgot-password` asks for an email and always gives the same answer. Active parent and student accounts get a link; admins and disabled accounts get nothing (admins: KI-084).
- The link works once, for 60 minutes; a newer link replaces an older one; only the token hash is stored. Saving a new password signs the account out everywhere, confirms an unconfirmed email, and is logged (`user.password_reset`, no password in the log).
- Rate limits: 10 requests per IP and 3 per email per hour; 20 link checks or uses per IP per hour.
- Checks: `npx tsc --noEmit` 0 errors; `npx vitest run` 132/132 (16 files; 9 reset tests); `npm run lint` 0 errors, 11 warnings (none new); `npm run build` pass.
- Browser: full click-through, including one owner-approved real reset of `parent.one@example.test` that set the same test password again (it was signed out everywhere). Gate 009 PASS. Checked by tests only: expiry, request limits, admin and disabled accounts, email confirmation side effect.

## 3p. T-305 student progress view (2026-11-21, on `develop`, committed)

- `/student/progress`: answers this week, questions ready to review with a "Practise them now" button (opens practice on review mode), each topic with a Sunshine bar and a plain level word once there are 5 answers (otherwise how many more answers are needed), and the last 5 practice sessions. Empty state before any practice. No badges or rewards (spec 7.1).
- Same data and rules as the parent view (ADR 0008); level words are friendlier (for example "Growing" for developing).
- Checks: `npx tsc --noEmit` 0 errors; `npx vitest run` 133/133 (16 files); `npm run lint` 0 errors, 11 warnings; `npm run build` pass.
- Browser click-through as test child `dewi.three@example.test` (Primary 3, owner-approved, created through the real invite flow): empty state, filled state after three Maths sessions, level bar, review link, 375px. Gate 010 PASS.

## 3q. T-115 self-hosted fonts (2026-11-21, on `develop`, committed)

- Fredoka and Lexend are committed as variable Latin WOFF2 files in `src/app/fonts/` (SIL OFL licences included) and loaded with `next/font/local`. Builds and the dev server no longer contact Google Fonts.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 133/133; `npm run lint` 0 errors; `npm run build` pass; browser shows both fonts loaded with no Google requests.
- Not tested: a build with the network fully switched off (the build output was checked for Google font downloads instead).

## 3r. T-306 session lifetime and "Keep me signed in" (2026-11-21, on `develop`, committed)

- A session now ends after 7 days without activity (US-1.1.2 criterion 4), or 30 days with "Keep me signed in" (criterion 8). Before this, sessions ended 7 days after sign-in however active the user was.
- Renewal happens when the signed-in user is looked up, at most one database write per hour per session, and never shortens a session.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 136/136; `npm run lint` 0 errors; `npm run build` pass. Browser: both choices create 30.00 and 7.00 day sessions on the dev DB; sign-out removes the row. Gate 011 PASS.
- Not done: the cookie itself is not renewed, so a remembered session also ends 30 days after sign-in at the latest (the cookie expires then). Recorded as KI-091.

## 3s. T-603 admin password reset command (2026-11-21, on `develop`, committed)

- `npm run admin:reset-password -- --email <email>` sets a new admin password (hidden prompt, asked twice, or `ADMIN_PASSWORD`), signs that admin out everywhere and logs `admin.password_reset`. It refuses parent and student emails, so it cannot be used to take over their accounts.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 138/138 (17 files); `npm run lint` 0 errors; `npm run build` pass.
- Not run on the dev DB: a successful reset (it would sign out `admin.one`); only the refusing paths were run there.

## 3t. T-604 unsaved-changes warning (2026-11-21, on `develop`, committed)

- The exam question picker, exam rules form and question editor warn before unsaved changes are lost: the browser's "Leave site?" prompt on reload or close, and a confirm on in-app links. Only a successful save clears the warning.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 142/142 (18 files); `npm run lint` 0 errors; `npm run build` pass. Browser check with a stubbed confirm on all three forms; gate 012 PASS.
- Not covered: the browser Back button inside the app.

## 3u. T-307 daily session cookie refresh (2026-11-21, on `develop`, committed)

- `src/middleware.ts` re-seals the session cookie at most once a day on page requests, so an active user is no longer signed out 30 days after signing in. The database still decides when a session ends.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 147/147 (19 files); `npm run lint` 0 errors; `npm run build` pass. Probed on the dev server with locally sealed test cookies (fake token, no database access): old cookie refreshed, fresh, garbage and missing cookies left alone.
- Not tested: the production build behind Caddy (`secure` cookies need HTTPS; same settings as iron-session).

## 3v. T-602b source papers and rights grants (2026-11-21, on `develop`, committed `3367544`)

- `/admin/papers`: list of original papers with whether students may see them; record a paper (subject, grade, year, season, language, practice or past paper).
- `/admin/papers/[id]`: grants with their state (current, not started yet, expired, revoked), record a grant, revoke a grant with a reason. Grants are never edited or deleted. A grant wider than internal review needs a known right, a rights holder and evidence (CONTENT_RIGHTS.md).
- Fixed: grant start dates are now respected everywhere students' visibility is decided.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 152/152 (20 files); `npm run lint` 0 errors; `npm run build` pass. Full browser click-through with an owner-approved test paper and grants (gate 013 PASS). The test paper stays on the dev DB, admins-only, with no questions.
- Not done: evidence documents are described in text, not uploaded (no object storage yet); papers cannot be deleted.

## 3w. T-308 owner answers (2026-11-21, on `develop`, committed)

- KI-070: migration 0004 is applied on the dev DB (found already applied); random-mode practice works.
- KI-058: sign-up with a registered email now shows a clear error and sends nothing (ADR 0012).
- KI-078: finished mock exam answers update review schedules and topic mastery, not the adaptive level (ADR 0013).
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 153/153; `npm run lint` 0 errors; `npm run build` pass; browser check of all three.

## 3x. T-701 Question Pack import (2026-11-22, on `develop`, committed)

- `npm run content:import -- --pack <folder> [--dry-run] [--subject MA|SC]` imports a Question Pack exported by the importer. The pack is only read; copy it first (AGENTS.md rule 8).
- Imported questions are drafts linked to their paper. Pack answers become "imported" (never verified); hints and explanations are drafts; images go to the private `storage/` folder. Re-importing skips existing questions.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 165/165 (21 files); `npm run lint` 0 errors; `npm run build` pass. Dry run on a copy of the real pack (JISMO Spring 2026 Math P2): 42 questions, 39 images, 0 answers.
- Dev DB: "JISMO Spring 2026 Math P2" imported (42 drafts, 39 images, no answers, no grant). Visible in the admin question bank and on Papers and rights as "Not for students".
- Not done yet: showing images (T-702); answers and topics for the 42 questions (admins, T-703).

## 3y. T-702 question images (2026-11-22, on `develop`, committed)

- Question pictures show under the question text in the admin editor, practice, practice results, mock exams and exam review. They are served by `/api/question-images/[id]`: admins any image, students only images of questions they may see (published and rights-cleared), parents and signed-out visitors never. Browsers are told not to store them.
- Storage: local private folder `storage/` (STORAGE_DIR). An S3/MinIO backend is not built; a single-server deployment can keep the folder on a backed-up volume.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 170/170 (22 files); `npm run lint` 0 errors; `npm run build` pass. Gate 014 PASS.

## 3z. T-703 finishing imported questions (2026-11-22, on `develop`, committed)

- Admins can work through an imported paper: filter the question bank by paper and by what still needs doing (answer check, topic), follow the paper's order with "Next question in this paper", describe each picture, leave choices empty when the answers are drawn in the picture, and create topics from the editor.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 175/175; `npm run lint` 0 errors; `npm run build` pass. Gate 015 PASS.
- Still to do by the owner's team on the dev DB: answers, topics and picture descriptions for the 42 imported questions; then a rights grant and publishing.

## 3aa. T-706 JSON storage fix (2026-11-22, on `develop`, committed; dev DB repaired)

- New JSON writes are stored as real objects (driver fix in `src/lib/db/index.ts`). The app reads both old and new forms.
- Migration 0005 repaired the 473 existing values on the dev DB (backup taken first); 0 string values remain. Production starts clean.

## 3ab. T-704 deployment (2026-11-22, on `develop`, committed)

- `Dockerfile` rewritten (KI-016, KI-019): Node 24; full install for the build; `tools` target (source and packages, runs `src/lib/db/migrate.ts` by default) and `runner` target (standalone server, user `node`, images at `/data/storage`). New `.dockerignore` keeps `.env`, `JISMO/`, `backups/`, `storage/` and dumps out of images.
- `docker-compose.yml` is now the production stack: `postgres`, `tools` (migrations and reference data, then exits), `app` (starts only after `tools` succeeds), `caddy` (HTTPS for `DOMAIN`). MinIO removed (ADR 0015, accepted). `Caddyfile` rewritten with `{$DOMAIN}`, HSTS.
- `next.config.js`: Content Security Policy (no `unsafe-eval` in production); argon2's native binaries added to build tracing. Without that fix the standalone server could not hash passwords.
- Health check reports the local image folder instead of MinIO. New `deploy/backup.sh`, `deploy/update.sh`, `deploy/production.env.example`; guide `docs/DEPLOYMENT.md`.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 178/178 (24 files); `npm run lint` 0 errors (11 warnings, none new); production build in a clean copy with no `.env` passed. The built standalone server, run locally against the dev DB: health 200 (database and storage healthy), CSP header present, fonts load, admin sign-in works (argon2), an imported question's picture loads, React hydrates, no console errors.
- **Not run:** `docker build`, `docker compose up`, the migration runner against real PostgreSQL, backup and restore (KI-098). In production, sign-in needs SMTP settings (KI-097).

## 3ac. T-705 pilot without email, sign-up codes (2026-11-22, on `develop`, NOT committed)

- Owner answers: pilot without email; one sign-up code per family (ADR 0016, accepted).
- `MAIL_TRANSPORT=off` turns email off, also in production; the mailer is otherwise built only when a message is sent (KI-097 resolved). `SIGNUP_MODE=invite` (default) needs a sign-up code; `open` does not.
- New table `signup_invitations`, migration `drizzle/0006_signup_invitations.sql` (additive). Codes are 12 characters, stored only as a hash, work once, expire after 7, 14 or 30 days, can be cancelled, and are claimed with a conditional update so two sign-ups cannot share one.
- With email off: sign-up with a code confirms the parent and signs them in; adding a child shows the join link on screen; forgot-password shows guidance; admins make a 24-hour one-time reset link on the new Accounts page (not for admins). New admin pages: Sign-up codes, Accounts. "Internal preview" now reads "Pilot for invited families".
- `docs/PILOT_LAUNCH.md`: launch checklist, including adding email later.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 191/191 (25 files; 13 new in `src/lib/auth/pilot.test.ts`); `npm run lint` 0 errors (11 warnings, none new).
- Dev DB: backed up (`backups/jismo_training_20261122_1420_pre_0006.dump`), migration 0006 applied with owner approval. Test rows made by the browser check: one code ("Test family (browser check)"), parent `tari.pilot@example.test`, child `bima.pilot@example.test`.
- Browser check with email off (gate 016 PASS): make a code, sign up with it, add a child and join by the link, forgot-password guidance, admin reset link used to set a new password, a wrong code refused, 375px on the new pages.
- `npm run build` passed after T-705 (22 pages). **Not run:** Docker (KI-098).
- Committed as `0a942da` (owner-approved).

## 3ad. KI-099 last sign-in (2026-11-23, on `develop`, NOT committed)

- `users.last_login_at` is now set when a session starts (`createSession` in `src/lib/auth/service.ts`) instead of in the password check, so sign-up with a code, joining by link and signing in after a reset all count.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 191/191 (25 files); `npm run lint` 0 errors (11 warnings, none new). Not checked in the browser. Not clicked in the browser: cancelling a code, expired codes (tests only).

## 3ae. App renamed to Olympico (2026-12-08, on `develop`, NOT committed)

- Owner request: the app is called Olympico (ADR 0017). "JISMO" now means only the competition and its papers. Database, user and importer names unchanged.
- `README.md` is in English again (it was Indonesian in `55d1180`); `.env.example` comments in English.
- Checks: `npx tsc --noEmit` 0; `npx vitest run` 191/191 (25 files); `npm run lint` 0 errors (11 warnings, none new). Browser (gate 017 PASS): home, sign in, register, forgot password, privacy, 404 at 375px.
- **Not checked:** signed-in pages (admin, student, parent, join). The development database at 192.168.3.9 did not answer on 2026-12-08 (`CONNECT_TIMEOUT`).
- Rename committed as `e8bc3b9`. Afterwards (not committed): home page text brought up to date; it shows the sign-up code note only when `SIGNUP_MODE=invite` and is now rendered per request. tsc 0, vitest 191/191, lint 0 errors; checked at 375px.
- README screenshots added (not committed): `docs/screenshots/`, sample content and test accounts only. The dev database answered again on 2026-12-08 evening; the signed-in pages loaded and looked right after the rename (practice, mock exam, parent progress, admin question bank).
