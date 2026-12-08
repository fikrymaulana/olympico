# Changelog

Newest first. Each entry: date, agent, files touched, verification.

## 2026-12-08: screenshots in the README (Claude Code, Opus 5.5)

On `develop`. Not committed.

- New `docs/screenshots/`: home page, practice feedback, mock exam, parent progress, admin question bank, sign-up on a phone. Captured with Playwright and the installed Chrome at 2x, resized to 1600 px wide (about 1.3 MB in all).
- `README.md`: home page screenshot under the title and a new "What it looks like" section.
- Content shown: only made-up sample questions (the admin list is filtered to "Not from a paper") and test accounts (`example.test`). No JISMO paper content.
- Dev database data added by the capture: the test child `bima.pilot@example.test` finished several sample practice sessions and started the Primary 3 Mathematics sample mock exam (left running; it times out by itself).

## 2026-12-08: home page text brought up to date (Claude Code, Opus 5.5)

On `develop`. Not committed.

- `src/app/page.tsx`: no longer says children are invited by email or that inviting children is still being built. Mentions the sign-up code only when `SIGNUP_MODE=invite`; the page is now rendered per request so the setting is read at run time.
- `anti-slop/gate-017-2026-12-08.md`: follow-up note. CURRENT_STATUS 3ae, HANDOVER.
- Verification: tsc 0; vitest 191/191; lint 0 errors (11 warnings). Browser: home page at 375px in invite mode.

## 2026-12-08: app renamed to Olympico; README in English (Claude Code, Opus 5.5)

On `develop`. Not committed.

- App name "JISMO" changed to "Olympico" in 39 files under `src/app`, `src/components`, `src/lib/auth`, `src/lib/family`, `src/lib/admin` (wordmark, page titles, page text, emails, messages, comments). JISMO kept where it means the competition or its papers. `src/app/layout.tsx`: site description made neutral.
- `package.json`, `package-lock.json`: package name `olympico`. Comments in `Caddyfile`, `Dockerfile`, `docker-compose.yml`, `deploy/backup.sh`, `deploy/update.sh`, `deploy/production.env.example`. Database and user names (`jismo`) unchanged.
- `README.md`: back to English, same content, with the new name. `.env.example`: comments in English, header renamed.
- New ADR 0017 (accepted); DECISIONS README (also fixed the row order of 0015 and 0016); dated notes in `AGENTS.md` and `DESIGN.md`; `anti-slop/gate-017-2026-12-08.md`.
- Verification: tsc 0; vitest 191/191 (25 files); lint 0 errors (11 warnings, none new). Browser: public pages at 375px. Signed-in pages not loaded: the dev database did not answer (connection timeout).

## 2026-12-08: README rewritten for non-technical readers (Claude Code, Opus 5.5)

On `develop`. Not committed.

- `README.md`: rewritten in plain Indonesian at the owner's request: what JISMO is and who it helps, features that exist, a todo list, and step-by-step local setup (Node, PostgreSQL via Postgres.app or Docker, `.env`, migrate, seed, first admin, trying it as a family with `MAIL_TRANSPORT=off`). Technical links moved to "Untuk pengembang". The old README described the plan, not the app (KI-022).
- `.env.example`: rewritten with plain Indonesian comments. Only `DATABASE_URL` (Docker example pre-filled) and `SESSION_SECRET` need filling; `MAIL_TRANSPORT=off` and `SIGNUP_MODE=invite` by default; SMTP lines commented out. Removed: MinIO settings (ADR 0015, the app no longer reads them), `NEXT_PUBLIC_APP_URL` (has a default), `NODE_ENV` (Next.js sets it). `POSTGRES_*` and `CSRF_SECRET` kept, commented, for `docker-compose.dev.yml` only (the app does not read `CSRF_SECRET`).
- `project-management/KNOWN_ISSUES.md`: KI-022 resolved, KI-050 obsolete.
- Verification: in a clean copy, `npm install` passed and the dev server served `/`, `/signin`, `/privacy` (200). Not run: `db:migrate`, `db:seed`, `admin:create` from the README, because there is no PostgreSQL on this Mac (they were run before against the dev database).

## 2026-11-23: KI-099 last sign-in (Claude Code, Opus 5.5)

On `develop`. Not committed.

- `src/lib/auth/service.ts`: `createSession` records `last_login_at`; `authenticate` no longer does.
- Tests: `src/lib/auth/service.test.ts` (sign-in test starts the session), `src/lib/auth/pilot.test.ts` (joining then starting a session shows a last sign-in).
- Docs: KNOWN_ISSUES (KI-099 resolved), CURRENT_STATUS 3ad, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 191/191; lint 0 errors. Browser not run.

## 2026-11-22: T-705 pilot without email, sign-up codes (Claude Code, Opus 5.5)

On `develop`. Not committed (awaiting owner approval).

- `src/lib/email/mailer.ts`: `isEmailEnabled`, `LazyMailer`, `appMailer` (null when `MAIL_TRANSPORT=off`).
- `src/lib/auth/config.ts`: `signupNeedsInvite`. `src/lib/auth/session.ts`: auth context uses them.
- `src/lib/db/schema/users.ts`: table `signup_invitations`; new migration `drizzle/0006_signup_invitations.sql` (snapshot and journal).
- New `src/lib/auth/signup-invitations.ts`; `src/lib/auth/service.ts` (sign-up needs a code, confirms at once with email off), `password-reset.ts`, `src/lib/family/service.ts` (join link), `src/lib/admin/accounts.ts` (find account, admin reset link).
- Pages and forms: `src/app/(auth)/actions.ts`, `register/page.tsx`, `register/register-form.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`, `src/app/account/actions.ts`, `src/app/account/page.tsx`, `src/components/family/invite-form.tsx`, new `src/components/ui/copy-value.tsx`, new `src/app/admin/pilot-actions.ts`, `src/components/admin/pilot-forms.tsx`, `src/app/admin/invitations/page.tsx`, `src/app/admin/accounts/page.tsx`, `src/components/admin/admin-shell.tsx`, `src/app/page.tsx`, `src/components/auth/auth-shell.tsx`.
- Tests: new `src/lib/auth/pilot.test.ts` (13); `service.test.ts`, `src/lib/test/db.test.ts` adjusted.
- Settings: `docker-compose.yml`, `deploy/production.env.example`, `.env.example`. Docs: `docs/DEPLOYMENT.md`, new `docs/PILOT_LAUNCH.md`, ADR 0016, DECISIONS README, SECURITY_AND_PRIVACY, TASKS, CURRENT_STATUS 3ac, KNOWN_ISSUES (KI-097 resolved; KI-099 to KI-101), NEXT_STEPS, HANDOVER, `anti-slop/gate-016-2026-11-22.md`.
- Verification: tsc 0; vitest 191/191 (25 files); lint 0 errors; browser check with email off on the dev DB after migration 0006 (gate 016 PASS); `npm run build` passed.

## 2026-11-22: T-704 deployment (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- `Dockerfile`: rewritten. Node 24; full `npm ci` for the build (KI-016); no `public/` copy from source; `tools` target for migrations and commands; `runner` target as user `node` with `/data/storage`; health check with `wget` (Alpine has no curl).
- New `.dockerignore`: secrets, `JISMO/`, `backups/`, `storage/`, dumps and local build output stay out of images.
- `docker-compose.yml`: production stack (postgres, tools, app, caddy); MinIO removed; shared app settings; `APP_URL` from `DOMAIN`; `TRUST_PROXY=true`; images on volume `app_storage`.
- `docker-compose.dev.yml`, `Dockerfile.dev`: MinIO removed, Node 24 (unverified, not used day to day).
- `Caddyfile`: production site for `{$DOMAIN}`, HSTS, no MinIO console.
- `next.config.js`: Content Security Policy; argon2 prebuilt binaries added to output tracing (the standalone output lacked them).
- New `src/lib/db/migrate.ts`: migrations plus reference data, safe to repeat.
- `src/lib/storage/files.ts`: `isFileStoreReady`; `src/app/api/health/route.ts` uses it instead of MinIO. New `src/lib/storage/files.test.ts` (1 test).
- New `deploy/backup.sh`, `deploy/update.sh`, `deploy/production.env.example`, `docs/DEPLOYMENT.md`, ADR 0015 (accepted).
- Docs: TASKS, CURRENT_STATUS 3ab, KNOWN_ISSUES (KI-016, 018, 019 resolved; KI-097, KI-098 new), SECURITY_AND_PRIVACY (CSP), DEVELOPMENT_WORKFLOW, DECISIONS README, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 178/178 (24 files); lint 0 errors; clean-copy production build without `.env` passed; standalone server checked in the browser (health, CSP, sign-in, picture, hydration). Docker build and Compose not run (no Docker).

## 2026-11-22: T-706 JSON storage fix (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- Cause: drizzle-orm 0.31 sends json/jsonb as JSON text and postgres-js stringified it again (its json serializer for OIDs 114 and 3802), so objects were stored as JSON strings. drizzle already passes date types through; later drizzle versions do the same for JSON.
- `src/lib/db/index.ts`: `passJsonThrough` makes the postgres-js json/jsonb serializers pass values through. Proven on the dev DB inside a rolled-back transaction: new values are stored as objects and `->>` works.
- New migration `drizzle/0005_json_values_as_objects.sql` (custom, via `drizzle-kit generate --custom`): converts string values that hold an object or array, in every json/jsonb column; idempotent; no-op on an empty database.
- New `src/lib/db/json-repair.test.ts` (2 tests).
- Dev DB before repair (read-only count): 473 values in 9 columns stored as strings, all holding objects or arrays.
- Verification: tsc 0; vitest 177/177 (23 files); lint 0 errors; build pass.
- Dev DB (owner-approved): backup `backups/jismo_training_20261122_0716_pre_0005.dump` (277 KB; pg_dump warnings were only about TimescaleDB's internal tables), then `npm run db:migrate` applied 0005 (6 migrations recorded). Re-count: 0 string values left in all 9 columns; SQL reads inside JSON (subject names, topics, audit values). Admin editor choices and the parent progress page display correctly; server log clean.
- Small fix on the parent child-progress page: scores rounded ("56 of 100") and a real space between topic and subject.

## 2026-11-22: T-703 finishing imported questions (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- `src/lib/admin/questions.ts`: choices may stay empty when the question has pictures (editor and publish check); picture descriptions (`imageAlt`) saved to `question_assets.alt_text`; "Or add a new topic" creates a topic with a generated unique code or reuses one with the same name (compared in code because of KI-095); list filters `paper` and `needs` (answer, topic), paper order and positions; `listPaperOptions`; editor data has the paper position, next question and picture descriptions.
- UI: `src/app/admin/questions/page.tsx` (Paper and Still needs filters, markers), `src/app/admin/questions/[questionId]/page.tsx` (position and next link), `src/components/admin/question-editor.tsx` (descriptions, picture-choice hint, new topic), `src/app/admin/actions.ts`.
- Docs: `anti-slop/gate-015-2026-11-22.md`, CURRENT_STATUS 3z, TASKS (T-703), KNOWN_ISSUES (KI-094, KI-096 updated), NEXT_STEPS, HANDOVER, a how-to for finishing imported questions in DEVELOPMENT_WORKFLOW.
- Verification: tsc 0; vitest 175/175 (22 files); lint 0 errors; build pass; browser click-through read-only on the imported paper (gate 015 PASS, one overflow fix).

## 2026-11-22: T-702 question images (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- New `src/lib/content/visibility.ts` (the one student-visibility rule, now used by practice and images), `src/lib/content/images.ts` (`loadQuestionImages`, `canViewQuestionImage`) + `images.test.ts` (4 tests), route `src/app/api/question-images/[assetId]/route.ts`, component `src/components/content/question-images.tsx`.
- Images added to the data and screens of the admin editor, practice, practice results, mock exam and exam review.
- Privacy fix found in the browser check: images are sent with `Cache-Control: private, no-store` and `Vary: Cookie`, so a shared device never shows one account's cached picture to another.
- Docs: `anti-slop/gate-014-2026-11-22.md`, CURRENT_STATUS 3y, TASKS (T-702), KNOWN_ISSUES (KI-096), NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 170/170 (22 files); lint 0 errors; build pass; browser click-through (gate 014 PASS).

## 2026-11-22: T-701 Question Pack import (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- New `src/lib/content/pack.ts` (read and validate a pack: schema 1.0, `pack.json` checksum required, paths kept inside the pack, subject and grade from the paper), `src/lib/content/import.ts` (paper found or created; questions as drafts; skip existing; answers only as "imported"; learning content as drafts; audit log), `src/lib/content/import-cli.ts` and `npm run content:import`; `import.test.ts` (12 tests).
- New `src/lib/storage/files.ts`: private file store (local folder `storage/`, ignored by git; MinIO in T-702).
- Docs: ADR 0014 (and 0001 note), TASKS (T-303 deferred, T-701), NEXT_STEPS (pilot path), KNOWN_ISSUES, CURRENT_STATUS 3x, HANDOVER, DEVELOPMENT_WORKFLOW (content import).
- Verification: tsc 0; vitest 166/166 (21 files); lint 0 errors; build pass. Dry run against a copy of the real pack: 42 questions, 39 images, 0 answers; `questions.json` in that pack was rewritten after export (only importer metadata differs), so it is reported as a warning.
- Dev DB (owner-approved): imported "JISMO Spring 2026 Math P2" from a scratch copy of the pack: 1 paper, 42 draft questions, 39 images in `storage/`, all answers unknown, no rights grant. A second run skipped all 42. The importer repository was unchanged.
- PDF ligatures (ﬁ, ﬂ) are now spelled out on import (`cleanText`, keeps ² and ½); the 9 affected imported stems were repaired on the dev DB (audit `content.import_repair`).

## 2026-11-21: T-308 owner answers on KI-058, KI-070, KI-078 (Claude Code, Opus 5.5)

On `develop`. Committed after T-602b (`3367544`), owner-approved.

- KI-070: checked read-only; migration 0004 was already applied to the dev DB (5 migrations recorded). No backup or migration run needed. Random-mode practice works there.
- KI-058 (ADR 0012): `registerParent` returns `EMAIL_IN_USE` for any existing account and sends nothing; the sign-up form shows "We could not register this email address…" and an error under the email field. The unused "account exists" email was removed. Test updated.
- KI-078 (ADR 0013): `finishExam` sends each answered question to `recordOutcome` (not adaptive); the mastery query in `src/lib/learning/state.ts` includes answered questions from finished exams. New exam test. Progress wording: "This week in practice", and topic and review text mention mock exams.
- Verification: tsc 0; vitest 153/153 (20 files); lint 0 errors; build pass. Browser: duplicate sign-up with `parent.one@example.test` refused, no email; random-mix practice started as Dewi; Dewi's Primary 3 Maths sample exam (1 of 5 right) raised her review count from 3 to 4 and gave "Fractions of a whole" a level; server log clean.
- Dev DB: one unfinished random-mix practice session and one finished exam for test child Dewi.

## 2026-11-21: T-602b source papers and rights grants (Claude Code, Opus 5.5)

On `develop`. Committed as `3367544` (owner-approved).

- New `src/lib/admin/rights.ts` (listPapers, createPaper, getPaper, recordGrant, revokeGrant) + `rights.test.ts` (5 tests).
- UI: `src/app/admin/papers/page.tsx`, `src/app/admin/papers/[paperId]/page.tsx`, `src/app/admin/rights-actions.ts`, `src/components/admin/rights-forms.tsx`; "Papers and rights" in the admin header.
- Bug fixed: a grant's start date (`valid_from`) was ignored, so a grant starting in the future already counted. Now checked in `src/lib/practice/service.ts`, `src/lib/exams/service.ts` and `src/lib/admin/questions.ts` (publish check), with a test.
- No schema change, no migration.
- Verification: tsc 0; vitest 152/152 (20 files); lint 0 errors; build pass. Browser (nothing saved): empty list, nav link, form refusals (empty fields, Science P1), 375px. Full click-through with owner approval: gate 013 PASS (two fixes: named Revoke buttons, wording for papers without questions).
- Dev DB: test paper "TEST ONLY: MA3 Autumn 2024 English (browser check)" with one current admins-only grant and two revoked student grants. No questions attached.
- Docs: `anti-slop/gate-013-2026-11-21.md`, CURRENT_STATUS 3v, TASKS (T-602b), KNOWN_ISSUES (KI-092), NEXT_STEPS, HANDOVER.

## 2026-11-21: T-307 daily session cookie refresh (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- New `src/lib/auth/cookie.ts` (cookie name, lifetime, `refreshedCookieValue`) + `cookie.test.ts` (5 tests); new `src/middleware.ts` (page GET requests only).
- `src/lib/auth/session.ts` uses the shared cookie constants and records `issuedAt` at sign-in.
- Docs: SECURITY_AND_PRIVACY sessions row, CURRENT_STATUS 3u, TASKS (T-307), KNOWN_ISSUES (KI-091 resolved), NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 147/147 (19 files); lint 0 errors; build pass (middleware 29.9 kB). Dev server: a 2-day-old sealed cookie gets a new `Set-Cookie` (Max-Age 2591940, HttpOnly, SameSite=Lax); fresh, garbage and missing cookies get none; the test admin stays signed in across pages.

## 2026-11-21: T-604 unsaved-changes warning (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- New `src/components/admin/use-unsaved-guard.ts` + `use-unsaved-guard.test.tsx` (4 jsdom tests).
- Used in `src/components/admin/exam-forms.tsx` (rules form and question picker) and `src/components/admin/question-editor.tsx`. Only a successful save clears the changed state (the picker used to clear it when Save was pressed).
- Docs: `anti-slop/gate-012-2026-11-21.md`, CURRENT_STATUS 3t, TASKS (T-604), KNOWN_ISSUES (KI-090), NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 142/142 (18 files); lint 0 errors; build pass. Browser: guard checked on all three forms with a stubbed confirm; nothing saved.

## 2026-11-21: T-603 admin password reset command (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- New `src/lib/admin/accounts.ts` (`resetAdminPassword`, admins only) + `accounts.test.ts` (2 tests); `src/lib/admin/reset-password-cli.ts`; `npm run admin:reset-password`.
- The hidden password prompt moved from `src/lib/admin/cli.ts` into `src/lib/admin/prompt.ts`, shared by both commands.
- Docs: DEVELOPMENT_WORKFLOW (admin accounts), CURRENT_STATUS 3s, TASKS (T-603), KNOWN_ISSUES (KI-084 partly resolved), NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 138/138 (17 files); lint 0 errors; build pass. Command run against the dev DB on paths that change nothing (usage, no terminal, parent email refused, weak password refused); the successful reset is covered by tests only.

## 2026-11-21: T-306 session lifetime and remember me (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- `src/lib/auth/service.ts`: `createSession(..., { remember })`; `getSessionUser(..., { remember })` renews the session end (7 or 30 days from now, at most one write per hour, never shorter). 3 new tests in `service.test.ts`.
- `src/lib/auth/session.ts`: the sealed cookie also holds `remember`; cookie lifetime 30 days. `src/app/(auth)/actions.ts` passes the choice; checkbox on `src/app/(auth)/signin/signin-form.tsx`.
- No schema change, no migration.
- Docs: SECURITY_AND_PRIVACY sessions row, `anti-slop/gate-011-2026-11-21.md`, CURRENT_STATUS 3r, TASKS (T-306), KNOWN_ISSUES (KI-060 resolved), NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 136/136 (16 files); lint 0 errors; build pass. Browser: sign-in with and without the box (database shows 30.00 and 7.00 day sessions), sign-out removes the row, 375px. Gate 011 PASS.

## 2026-11-21: T-115 self-hosted fonts (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- Downloaded with owner approval: `@fontsource-variable/fredoka@5.3.0` and `@fontsource-variable/lexend@5.3.0` (npm), unpacked outside the repo. Committed only `src/app/fonts/{fredoka,lexend}-latin-variable.woff2`, `OFL-Fredoka.txt`, `OFL-Lexend.txt` and a `README.md` with source and SHA-256. No new package dependency.
- `src/app/layout.tsx` uses `next/font/local` instead of `next/font/google`. DESIGN.md typography note annotated.
- Verification: tsc 0; vitest 133/133; lint 0 errors; build pass, and the built font files are byte-identical to the committed ones (the only Google URLs in the build are Next.js internal constants). Browser: both fonts `loaded`, body in Lexend and headings in Fredoka, zero requests to Google, × ÷ … render; the dev server no longer logs "Failed to download Lexend".

## 2026-11-21: T-305 student progress view (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- `src/lib/family/progress.ts`: shared `buildProgress`; new `getOwnProgress` (student role only, id from the session). Test added in `progress.test.ts`.
- New `src/app/student/progress/page.tsx`; "Your progress" section on `/student`; `/student/practice/new?mode=weak` opens practice on review mode (`initialMode` in `setup-form.tsx`).
- No schema change, no migration.
- Verification: tsc 0; vitest 133/133 (16 files); lint 0 errors; build pass. Browser click-through with an owner-approved test child: gate 010 PASS (three fixes: rounded label, time on sessions, real separator).
- Dev DB: test child `dewi.three@example.test` (Primary 3, family of `parent.one`, password = the student password in the family tests) with three Maths practice sessions.
- Docs: `anti-slop/gate-010-2026-11-21.md`, CURRENT_STATUS 3p, TASKS (T-305), KNOWN_ISSUES (KI-077 resolved), NEXT_STEPS, HANDOVER.

## 2026-11-21: T-304 password reset (Claude Code, Opus 5.5)

On `develop`. Committed (owner-approved).

- New `src/lib/auth/password-reset.ts` (requestPasswordReset, checkResetToken, resetPassword) + `password-reset.test.ts` (9 tests); three reset rate limits in `src/lib/auth/rate-limit.ts`.
- UI: `src/app/(auth)/forgot-password/{page,forgot-form}.tsx`, `src/app/(auth)/reset-password/{page,reset-form}.tsx`, `forgotPasswordAction` and `resetPasswordAction` in `src/app/(auth)/actions.ts`, "Forgot your password?" link and a "password is changed" notice on `/signin`.
- No schema change, no migration.
- Verification: tsc 0; vitest 132/132 (16 files); lint 0 errors (11 old warnings); build pass. Browser: full click-through including one owner-approved real reset of `parent.one@example.test` (same password set again); gate 009 PASS.
- Docs: `anti-slop/gate-009-2026-11-21.md`, CURRENT_STATUS 3o, TASKS (T-304), KNOWN_ISSUES (KI-060 partly resolved), NEXT_STEPS, HANDOVER, DEVELOPMENT_WORKFLOW (do not build while the dev server runs).

## 2026-11-21: T-602c admin mock exam builder (Claude Code, Opus 5.5)

On `develop`. Committed together with T-602a (owner-approved).

- New `src/lib/admin/exams.ts` (listExamPapers, createExam, getExamForEdit, updateExamSettings, setExamQuestions, transitionExam, duplicateExam, allowedExamActions) + `exams.test.ts` (8 tests). `rightsForStudents` exported from `src/lib/admin/questions.ts`.
- UI: `src/app/admin/exams/page.tsx`, `src/app/admin/exams/[examId]/page.tsx`, `src/app/admin/exam-actions.ts`, `src/components/admin/exam-forms.tsx`; "Mock exams" link in `admin-shell.tsx`; exam status labels in `status.ts`; neutral wording in `src/app/admin/{loading,error}.tsx`.
- No schema change, no migration. Exam changes go to `audit_logs` (resource type `exam_paper`).
- Verification: tsc 0; vitest 123/123 (15 files); lint 0 errors (11 old warnings); build pass. Browser click-through on the dev DB (owner-approved): gate 008 PASS; two fixes during it (back-to-draft hidden once started, named Add buttons).
- Dev DB: draft exams "Browser test exam: Maths P3" and "Copy of Browser test exam: Maths P3" (Maths P3, 2 questions each). Both are drafts, so no child sees them.
- Docs: `anti-slop/gate-008-2026-11-21.md`, CURRENT_STATUS 3n, TASKS, KNOWN_ISSUES (KI-080 resolved, KI-088 to KI-090), NEXT_STEPS, HANDOVER.

## 2026-11-21: T-602a admin question bank (Claude Code, Opus 5.5)

On `develop`. Committed together with T-602c (owner-approved).

- New `src/lib/admin/questions.ts` (createAdmin, listQuestions, getQuestionForEdit, updateQuestion, transitionQuestion, publishProblems, allowedActions) + `questions.test.ts` (16 tests); `src/lib/admin/cli.ts` and `npm run admin:create`.
- Sign-in sends admins to `/admin`; `/account` redirects admins there. `src/app/(auth)/actions.ts`, `src/app/account/page.tsx`, `package.json`.
- UI: `src/app/admin/{page,loading,error,actions}.tsx|ts`, `src/app/admin/questions/page.tsx`, `src/app/admin/questions/[questionId]/page.tsx`, `src/components/admin/{admin-shell,question-editor,status-actions,status}.tsx|ts`.
- No schema change, no migration. Admin changes are written to `audit_logs`; `admin_actions` is unused (KI-082).
- Docs: `anti-slop/gate-007-2026-11-21.md`, AGENTS.md project-state row, CURRENT_STATUS 3m, TASKS (T-602 split), KNOWN_ISSUES (KI-082 to KI-087), NEXT_STEPS, HANDOVER, DEVELOPMENT_WORKFLOW (admin command).
- Verification: tsc 0; vitest 115/115 (14 files); lint 0 errors (11 old warnings); build pass. Browser click-through on the dev DB with an owner-approved test admin: gate 007 PASS (three layout and message fixes made during it).
- Dev DB: admin `admin.one@example.test` created; sample question "At what temperature does pure water freeze?" (Science P4) edited (no content change, now version 3) and moved through every status; it ends Published.

## 2026-11-21: T-601 mock exams (Claude Code, Opus 5.5)

On `develop`. Committed as `7c9821c`.

- New `src/lib/exams/service.ts` + `service.test.ts` (8 tests); `src/lib/db/seeds/sample-exams.ts`; `seed.ts` seeds sample exams; `sampleId` exported from `sample-content.ts`.
- UI: `src/app/student/exams/{actions.ts,page.tsx,[sessionId]/page.tsx,[sessionId]/review/page.tsx}`, `src/components/exams/exam-runner.tsx`, mock exams section on `/student`.
- Dev DB: 11 sample exams seeded; one exam session for the test child (owner-approved).
- Docs: `anti-slop/gate-006-2026-11-21.md`, CURRENT_STATUS 3l, KNOWN_ISSUES (KI-078 to KI-081), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 99/99; lint 0 errors; build pass; browser click-through.

## 2026-11-21: T-403 more sample content (Claude Code, Opus 5.5)

On `develop`. Committed as `2c17087`; seeded into the dev DB with owner approval.

- `src/lib/db/seeds/sample-content.ts`: 33 more original sample questions (55 total), 12 new sample topics (34 total). Correction: the commit message says 9 topics; the right number is 12.
- Tests: `seeds.test.ts`, `practice/service.test.ts`, `learning/state.test.ts`, `family/progress.test.ts` updated for 5 questions per subject and grade.
- Docs: CURRENT_STATUS 3k, KNOWN_ISSUES (KI-071 partly resolved), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 91/91 (three runs); lint 0 errors; build pass. Dev DB after seeding (read-only check): 55 sample questions, 5 per subject and grade, 34 topics, 275 learning-content rows.

## 2026-11-21: develop branch and branch clean-up (Claude Code, Opus 5.5)

- Created `develop` at `498bd86`. Deleted the 9 `task/*` branches (all fully merged into `develop`). `main` unchanged at `1e361c6`; `refs/original/` backups kept.
- Docs: DEVELOPMENT_WORKFLOW (branch model), NEXT_STEPS, HANDOVER. Committed as `c73cb81`.

## 2026-11-21: T-501 parent view of child progress (Claude Code, Opus 5.5)

Branch `task/T-501-parent-dashboard` (from `e4b7fff`). Committed as `498bd86`.

- New `src/lib/family/progress.ts` + `progress.test.ts` (3 tests); `src/app/account/children/[childId]/page.tsx`; "See … progress" links on `/account`; `src/app/not-found.tsx`.
- Docs: `anti-slop/gate-005-2026-11-21.md`, CURRENT_STATUS 3j, KNOWN_ISSUES (KI-074 resolved; KI-075 to KI-077), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 91/91; lint 0 errors; build pass; browser: empty state, privacy, 320px.

## 2026-11-21: T-402 learning-state engine (Claude Code, Opus 5.5)

Branch `task/T-402-learning-state` (from `b8ea61e`). Committed as `e4b7fff`.

- New `src/lib/learning/{algorithms,state}.ts` with tests; `src/lib/practice/logic.ts` `selectAdaptiveNext` with tests; `src/lib/practice/service.ts` weak and adaptive modes and outcome recording.
- UI: setup options (weak, adaptive), level-change message, no-review-yet message.
- Docs: LEARNING_ALGORITHMS implementation status, gate 004 addendum, CURRENT_STATUS 3i, KNOWN_ISSUES (KI-073 partly resolved, KI-074), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 88/88; lint 0 errors; build pass; no browser test.

## 2026-11-21: T-401 practice engine (Claude Code, Opus 5.5)

Branch `task/T-401-practice-engine` (from `cfc5117`). Committed as `b8ea61e`.

- Schema: `practice_sessions.subject_id` nullable for random mode + CHECK; migration `0004_random_mode_subject.sql` (CHECK hand-added). Not applied to the dev DB (owner choice).
- Logic and services: `src/lib/practice/{logic,service}.ts` with 16 tests.
- UI: `src/app/student/practice/{actions.ts,new,[sessionId],[sessionId]/summary}`, `src/components/practice/{setup-form,question-runner}.tsx`, practice links on `/student`.
- Docs: `anti-slop/gate-004-2026-11-21.md` (R-35 FAIL: no browser run), CURRENT_STATUS 3h, KNOWN_ISSUES (KI-070 to KI-073), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 70/70; lint 0 errors; build pass; no browser test.

## 2026-11-21: T-302 child invitations, joining and consent (Claude Code, Opus 5.5)

Branch `task/T-302-child-invitations` (from `main` = `1e361c6`). Committed as `cfc5117`.

- Schema: `families.ts` invitation consent columns and `cancelled` status; migration `0003_invitation_consent.sql`, applied to the dev DB after backup.
- Services: `src/lib/family/service.ts` + `service.test.ts` (8 tests); `authenticate` returns the role; rate limits for invites and joins.
- UI: `src/app/account/{page.tsx,actions.ts}`, `src/components/family/invite-form.tsx`, `src/app/join/*`, `src/app/student/page.tsx`, role redirect in `src/app/(auth)/actions.ts`, `AuthShell` label.
- Docs: `anti-slop/gate-003-2026-11-21.md`, CURRENT_STATUS 3g, KNOWN_ISSUES (KI-066 to KI-069), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 54/54; lint 0 errors; build pass; browser click-through on the dev DB.

## 2026-11-21: Development database connected; T-301 browser test (Claude Code, Opus 5.5)

Committed as `1e361c6`.

- Backed up `jismo_training` on 192.168.3.9, applied migrations 0000 to 0002, seeded; verified schema counts read-only.
- Browser click-through of every T-301 database path; `anti-slop/gate-002-2026-11-21.md` addendum (PASS).
- New `src/components/auth/sign-out-button.tsx` (pending state); `src/app/account/page.tsx` uses it.
- Docs: LOCAL_DATABASE (verified state), CURRENT_STATUS 3f, KNOWN_ISSUES (KI-057 resolved; KI-063 to KI-065), TASKS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 46/46; lint 0 errors; build pass.

## 2026-11-21: Dedicated database machine (Claude Code, Opus 5.5)

- ADR 0011 (supersedes the Postgres.app part of ADR 0007); `docs/LOCAL_DATABASE.md` section A for a remote PostgreSQL; TASKS, KNOWN_ISSUES, NEXT_STEPS, HANDOVER updated; stale "uncommitted" notes for T-301 corrected.
- No code changed; no database contacted.

## 2026-11-21: Owner decisions, schema reconciliation, T-301 parent auth (Claude Code, Opus 5.5)

Branch `task/T-301-parent-auth`. Committed as `c2b77c1`.

- Decisions: `docs/DECISIONS/0007` to `0010`; `docs/LEARNING_ALGORITHMS.md`; `src/lib/learning/config.ts`; consent lifecycle in `docs/SECURITY_AND_PRIVACY.md`; spec Reconciliation statuses updated.
- Database: `docs/LOCAL_DATABASE.md`; `.gitignore` `backups/`; `db:seed` loads `.env`; lazy `getDb()` in `src/lib/db/index.ts`; CHECK-drift guard test.
- Schema: `src/lib/db/schema/security.ts` (`rate_limits`); `token_hash` replaces plaintext `token` in sessions, email verification and password reset tokens; migrations `0001_auth_token_hashes_and_rate_limits.sql`, `0002_drop_plaintext_tokens.sql`.
- Auth: `src/lib/auth/{tokens,rate-limit,validation,service,session}.ts`, `src/lib/email/mailer.ts`, `src/lib/auth/service.test.ts` (17 tests).
- UI: `src/components/auth/*`, `src/app/(auth)/{actions.ts,register,signin,verify-email}`, `src/app/account`, `src/app/privacy`, home page links. Delivery Gate `anti-slop/gate-002-2026-11-21.md` (R-35 partial).
- `.env.example`: `MAIL_TRANSPORT`, `TRUST_PROXY`.
- Verification: tsc 0; vitest 46/46; lint 0 errors; build pass; browser non-database paths only.

## 2026-11-21: T-111 test database and T-109 sample content (Claude Code, Opus 5.5)

Branch `task/T-111-T-109-test-db-and-samples`. Committed as `cfaf1a6`.

- New `src/lib/test/db.ts` (PGlite harness) and `src/lib/test/db.test.ts`.
- New `src/lib/db/types.ts`, `src/lib/db/seeds/reference.ts`, `src/lib/db/seeds/sample-content.ts`, `src/lib/db/seeds/seeds.test.ts`; `src/lib/db/seed.ts` now calls the seeders.
- `package.json`: `@electric-sql/pglite` dev dependency.
- Docs: DEVELOPMENT_WORKFLOW (database tests, seeding), TASKS, KNOWN_ISSUES (KI-047 partly, KI-056), CURRENT_STATUS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 28/28; lint 0 errors; build pass.

## 2026-11-21: Commit messages rewritten (owner request)

All commits on every branch were rewritten with `git filter-branch --msg-filter` to remove `Co-Authored-By` trailers. File contents are unchanged (tree hashes verified identical); commit IDs changed. Old to new: `fccda64`->`31ef663`, `d061476`->`c3344dd`, `38f2267`->`4b63d4f`, `f27eadc`->`bdb5b7d`, `fc183c5`->`a7be90f`, `b656048`->`d1e0de1`. IDs elsewhere in these docs were updated. Backup refs remain under `refs/original/` until deleted.

## 2026-11-21: T-201 to T-205 spec and schema reconciliation (Claude Code, Opus 5.5)

Branch `task/T-201-schema-reconciliation`. Committed as `a7be90f`.

- `docs/PRODUCT_SPECIFICATION.md`: authoritative Reconciliation section (R1 conflicts, R2 the 15 review findings, R3 proposed algorithms); superseded body lines marked; COPRA corrected.
- Schema: new `src/lib/db/schema/{i18n,content,billing,practice}.ts`; rewritten `questions.ts`; reworked `families.ts` (student_profiles, token_hash, consent_form_version, unique memberships), `academic.ts` (LocalizedText names, subject_grade_availability, topic code unique), `exams.ts` (kind, timer, pause, review, checks), `users.ts` (preferred_locale); `adaptive.ts`/`analytics.ts` unique indexes; removed `quiz.ts`; `schema/index.ts` re-exports only; `db/index.ts` namespace import.
- `src/lib/db/seed.ts` rewritten (idempotent reference data); `src/lib/db/index.test.ts` rewritten (10 tests).
- New `drizzle/0000_initial_schema.sql` + `drizzle/meta/` (first migration; CHECKs hand-appended).
- Docs: `DATABASE_SCHEMA.md` summary and importer mapping; `DATABASE_RELATIONSHIPS.md` and `API_SPECIFICATION.md` notes; `KNOWN_ISSUES.md` (15 resolved, KI-051 to KI-055 added); TASKS, CURRENT_STATUS, NEXT_STEPS, HANDOVER.
- Verification: tsc 0; vitest 18/18; lint 0 errors; build pass; migration applied and constraints exercised in PGlite 0.2.17 (scratch folder).

## 2026-11-21: T-104 config hardening, T-110 design tokens (Claude Code, Opus 5.5)

Branch `task/T-104-T-110-config-and-tokens`. Committed as `bdb5b7d`.

- New `src/lib/auth/config.ts` + `config.test.ts` (4 tests); `src/lib/auth/session.ts` uses `getSessionOptions()`; no hard-coded secret fallback.
- `.env.example`: `DATABASE_URL`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` documented; `docker-compose.dev.yml` requires `SESSION_SECRET` and `CSRF_SECRET`.
- `tailwind.config.ts`, `src/app/globals.css`, `src/app/layout.tsx`: placeholder palette/fonts/shadows replaced with approved Cut-Paper Workbook tokens; dark-mode flip removed (light only by decision).
- `src/app/page.tsx` rebuilt; new `src/components/sample-question.tsx`. Removed links to non-existent `/login` and `/register`.
- New `anti-slop/gate-001-2026-11-21.md` (Delivery Gate PASS with evidence); `DESIGN.md` decision log and use log updated.
- New `.claude/launch.json` for the desktop preview.
- Verification: tsc 0 errors; vitest 12/12; lint 0 errors (20 warnings); build pass; browser click-through at desktop, 375px and 320px, console clean.

## 2026-11-21: T-103, T-106, T-107 compile baseline (Claude Code, Opus 5.5)

Branch `task/T-103-compile-baseline`. Committed as `4b63d4f`.

- `src/lib/db/schema/{academic,adaptive,admin,ai,analytics,exams,questions,quiz}.ts`: `table.index()`/`table.primaryKey()` to `index()`/`primaryKey()` from `drizzle-orm/pg-core` (same index names and columns).
- `src/lib/db/seed.ts`: grade data `as const` for the enum type.
- `src/lib/storage/minio.ts`: import `CopyConditions` from `minio`; `ListedObject` type for `listFiles`; dropped non-existent `PresignedUrlOptions` import.
- `src/lib/test/setup.ts`: typed `NODE_ENV` assignment; browser mocks only when `window` exists; removed `REDIS_URL`.
- `.eslintrc.json`: registered `@typescript-eslint` plugin.
- `src/lib/auth/password.ts` (new), `password.test.ts` (new), `session.ts`: argon2id hashing (ADR 0003).
- Removed `src/lib/redis/`, Redis health check, Redis in both compose files and `.env.example` (ADR 0004).
- `src/app/api/health/route.ts`: `export const dynamic = 'force-dynamic'`.
- `package.json`/lock: +`drizzle-zod@0.5.1`, +`vite@^5.4.0` (dev), -`bcrypt`, -`@types/bcrypt`, -`ioredis`.
- Docs: README, SYSTEM_ARCHITECTURE, PRODUCT_SPECIFICATION, DEVELOPMENT_WORKFLOW notes for Redis/argon2; TASKS, KNOWN_ISSUES, CURRENT_STATUS, NEXT_STEPS, HANDOVER updated.
- Verification: tsc 0 errors; vitest 8/8; lint 0 errors (20 warnings); build pass; drizzle-kit generate dry run (scratch folder) produced 51 tables, 27 enums.

## 2026-11-21: Owner decisions, git init, design proposal (Claude Code, Opus 5.5)

- `git init` (branch `main`); `JISMO/` added to `.gitignore`; first commit `31ef663` of the recovered state, approved by the owner. Not pushed (no remote).
- Added ADRs 0001 to 0006 in `docs/DECISIONS/` (importer out of scope with dummy data, content internal-only, argon2id, PostgreSQL instead of Redis, Science P2 to P6, Anti-Slop DURING) and updated the ADR index.
- `DESIGN.md`: Anti-Slop mode set to DURING; section 3 holds the "Cut-Paper Workbook" direction, approved by the owner later the same day and logged in section 6. Palette contrast computed with a WCAG script. Added T-110 (apply tokens).
- Updated `TASKS.md` (T-101 done, T-102 cancelled, T-106 to T-109 added), `KNOWN_ISSUES.md` (KI-001 resolved), `NEXT_STEPS.md`, `CURRENT_STATUS.md`, `HANDOVER.md`.
- No application code changed. Committed as `c3344dd` on `task/T-103-compile-baseline`.

---

## 2026-11-21: Recovery and handover system (Claude Code, Opus 5.5)

**No application code changed.**

Created:
- `AGENTS.md`, `DESIGN.md`
- `docs/API_SPECIFICATION.md`, `docs/SECURITY_AND_PRIVACY.md`, `docs/CONTENT_RIGHTS.md`, `docs/DEVELOPMENT_WORKFLOW.md`, `docs/DECISIONS/README.md`
- `project-management/MASTER_PLAN.md`, `TASKS.md`, `CURRENT_STATUS.md`, `CHANGELOG.md`, `KNOWN_ISSUES.md`, `NEXT_STEPS.md`, `HANDOVER.md`

Annotated (dated banner prepended or section added; original content kept):
- `README.md`
- `docs/PRODUCT_SPECIFICATION.md`
- `docs/SYSTEM_ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md`

Generated by baseline checks (additive, gitignored or new):
- `node_modules/`, `package-lock.json` (from `npm install --ignore-scripts`)
- `.next/` (from a failed `next build`)

Verification: see `CURRENT_STATUS.md` section 3.

---

## Pre-recovery (reconstructed from evidence, not from logs)

### jismo-paper-importer, 2026-09-04 to 2026-09-12 (git history, 27 commits)

Built in this order (from `git log`): PDF reading foundation, question marker detection, region detection, text extraction and cleaning, visual asset manifest, answer-key ingestion and verification, versioned Question Pack, human review UI, answer verification in review, controlled AI enrichment (v1, v2 answer-aware), answer-leakage detection, Kilo Gateway retries, AI enrichment review and provenance, SQLite-backed feedback system, corrections workflow with savepoint atomicity, quiz domain layer and production-safe import, admin UI image path fix and student quiz UI. Last commit `e74d016`, 2026-09-12.

### olympico, 2026-11-21 (file timestamps only; no git)

Between 11:39 and 12:46 the previous agent created: Next.js 14 config, Tailwind config, Docker/Caddy files, `.env.example`, Drizzle schema (10 files), DB/Redis/MinIO/session libraries, health route, placeholder home page, one test file, `README.md`, `docs/PRODUCT_SPECIFICATION.md`, `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_SCHEMA.md`, `docs/DATABASE_RELATIONSHIPS.md`, and a spec review in `.agents/tasks/design-review.md` (verdict CHANGES_REQUESTED, never addressed). `.env` was last modified at 12:09.
