# Known Issues

Status values: OPEN, RESOLVED (with date). Severity: CRITICAL, HIGH, MEDIUM, LOW.
Do not delete resolved items; mark them.

## Repository and data safety

| ID | Severity | Status | Issue |
|---|---|---|---|
| KI-001 | CRITICAL | RESOLVED 2026-11-21 (git initialized, commit `31ef663`, `JISMO/` excluded) | `olympico` is not under version control. Any accidental overwrite is unrecoverable. Needs `git init` and a first commit (requires user approval). Note `.gitignore` excludes `*.db`, `*.sqlite*`, `.env`; confirm `JISMO/` (241 MB of PDFs) should also be excluded before the first commit. |
| KI-002 | CRITICAL | OPEN (user-owned; importer out of scope per ADR 0001) | Importer data `jismo-paper-importer/data/jismo.db` and `output/` (Question Pack, 42 AI enrichments, crops) are gitignored and have no known backup. |
| KI-003 | MEDIUM | OPEN | Importer stores diverge: `ai-enrichment.json` has 42 entries, SQLite `ai_enrichments` has 0; `review.json` has 5 entries, SQLite `reviews` has 1. Source of truth undefined. |

## Build and tooling (olympico)

| ID | Severity | Status | Issue |
|---|---|---|---|
| KI-010 | HIGH | RESOLVED 2026-11-21 (T-103/T-106) | `drizzle-zod` imported in `src/lib/db/schema/users.ts` but not in `package.json`. Breaks build and tests. |
| KI-011 | HIGH | RESOLVED 2026-11-21 (T-103/T-106) | 64 type errors: schema files use `table.index(...)` / `table.primaryKey(...)` inside the extra-config callback. drizzle-orm 0.31.4 requires `index('name').on(...)` and `primaryKey({ columns: [...] })` imported from `drizzle-orm/pg-core`. |
| KI-012 | MEDIUM | RESOLVED 2026-11-21 (T-103/T-106) | `src/lib/storage/minio.ts`: imports non-existent `PresignedUrlOptions`; `new minioClient.CopyConditions()` is invalid (CopyConditions is a module export); `listFiles` type mismatch. |
| KI-013 | MEDIUM | RESOLVED 2026-11-21 (T-103/T-106) | ESLint config references `@typescript-eslint/no-unused-vars` but the plugin is not installed; lint fails on every file. |
| KI-014 | LOW | RESOLVED 2026-11-21 (T-103/T-106) | `vitest.config.ts` plugin type mismatch (two Vite versions); `test/setup.ts` assigns read-only `NODE_ENV`; `redis/index.ts` passes unknown option `retryDelayOnFailover`. |
| KI-015 | MEDIUM | RESOLVED 2026-11-21 (T-103/T-106) | Lifecycle scripts were skipped at install, so native `bcrypt` and `argon2` are not built. Both are dependencies; only one hashing library should be chosen. |
| KI-016 | MEDIUM | RESOLVED 2026-11-22 (T-704: full install for the build, no `public/` copy; UNVERIFIED in Docker) | `Dockerfile` deps stage runs `npm ci --only=production`, then builds with it; the build needs devDependencies (TypeScript, Tailwind). It also copies `public/`, which does not exist. |
| KI-017 | MEDIUM | RESOLVED 2026-11-21 (T-104) | Env var mismatch: code reads `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` and `DATABASE_URL`; `.env.example` defines `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` and no `DATABASE_URL`. |
| KI-018 | LOW | RESOLVED 2026-11-22 (T-704: MinIO removed from Compose, ADR 0015 accepted) | `minio/minio:latest` image is unpinned. MinIO's community distribution terms have changed over time; confirm the image source and license before relying on it (UNVERIFIED, check current upstream status). |
| KI-019 | LOW | RESOLVED 2026-11-22 (T-704: Dockerfiles use Node 24, matching development; Node 20 is past end of life) | `package-lock.json` and `node_modules/` were created by the 2026-11-21 recovery install with Node 24, while Dockerfiles use Node 20. |

## Security (olympico)

| ID | Severity | Status | Issue |
|---|---|---|---|
| KI-020 | HIGH | RESOLVED 2026-11-21 (T-104) | `sessionOptions.password` falls back to a hard-coded string when `SESSION_SECRET` is unset. Should fail closed. |
| KI-021 | MEDIUM | RESOLVED 2026-11-21 (T-301: Server Actions origin check + SameSite=Lax) | CSRF token is generated but never enforced; `csrf` package unused. |
| KI-022 | MEDIUM | RESOLVED 2026-12-08 (README rewritten in plain Indonesian; it lists only what exists, with a separate todo list) | `README.md` "Security Features" lists rate limiting, Zod validation, CSP as features. None are implemented. CSP exists only as a commented block in `Caddyfile`. |
| KI-023 | LOW | RESOLVED 2026-11-21 (T-201 to T-205) | `questions.source_file_path` stores the original PDF path in a table that student-facing queries may read. Must never be exposed to students. |

## Spec and schema mismatches (from `.agents/tasks/design-review.md`, still unresolved)

| ID | Severity | Status | Issue |
|---|---|---|---|
| KI-030 | HIGH | RESOLVED 2026-11-21 (T-201 to T-205) | `parental_consent` lacks `consent_form_version`. |
| KI-031 | HIGH | RESOLVED 2026-11-21 as proposed defaults (spec Reconciliation R3), pending owner confirmation | Adaptive difficulty and SM-2 parameters unspecified. |
| KI-032 | HIGH | RESOLVED 2026-11-21 (T-201 to T-205) | Spec lists 7 question types; schema has 3 (`multiple_choice`, `short_answer`, `essay`). JISMO papers are mostly A to D multiple choice, some with picture choices. |
| KI-033 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | Spec says "family invite code"; schema has per-invitation tokens only. |
| KI-034 | MEDIUM | RESOLVED 2026-11-21 as proposed defaults (spec Reconciliation R2), pending owner and legal confirmation | No date of birth / age model, mastery formula, timer reconnection policy, consent revocation flow, session expiry policy. |
| KI-035 | LOW | RESOLVED 2026-11-21 (T-201 to T-205) | Spec section 6.1 says "COPRA"; should be COPPA. |

## Gaps against the confirmed requirements (2026-11-21)

| ID | Severity | Status | Issue |
|---|---|---|---|
| KI-040 | HIGH | RESOLVED 2026-11-21 (T-201 to T-205) | No content-rights or publication-approval fields on questions or papers. |
| KI-041 | HIGH | RESOLVED 2026-11-21 (T-201 to T-205) | Nothing prevents a `student` user from being created outside the invitation flow. |
| KI-042 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | Difficulty enum has 4 values (`easy`, `medium`, `hard`, `challenge`); requirement is Easy, Medium, Hard plus adaptive. |
| KI-043 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | No hint or step-by-step tutorial fields in the question bank (only `explanation`). The importer's enrichment has `hint`, `tutorial`, `key_idea`, `common_mistake`. |
| KI-044 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | Practice modes enum lacks year and weak-question modes; no config for feedback timing, quiz length (5/10/20/30), exam pause rules, exam review modes. |
| KI-045 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | Multilingual model is hard-coded `*Id` (Indonesian) columns; requirement is English first with extensible multilingual support. Existing spec says "no extensibility framework", which conflicts. |
| KI-046 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | No payment-ready entitlement/plan model; existing spec excludes payments entirely. |
| KI-047 | LOW | OPEN (partly) | Seed script never inserts topics. Since 2026-11-21 the sample seed creates 22 sample topics, but there is still no approved topic list (curriculum) for real content. |
| KI-048 | MEDIUM | RESOLVED 2026-11-21 (T-201 to T-205) | Indexes named `*_unique_idx` (`user_mastery_unique_idx`, `spaced_repetition_unique_idx`, `difficulty_adjustments_unique_idx`) are plain `index()`, so duplicates are allowed. The names suggest `uniqueIndex()` was intended. Kept as-is in T-103 (no behavior change); decide in T-203. |
| KI-049 | LOW | OPEN | Local `.env` still contains `REDIS_URL` (unused since ADR 0004). User-owned file; remove at will. |
| KI-050 | MEDIUM | OBSOLETE 2026-12-08 (MinIO removed in ADR 0015; the health check reads the image folder; MinIO settings removed from `.env.example`) | Local `.env` lacks `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` (now documented in `.env.example`). Outside Docker, the storage health check will report unhealthy until they are added. User-owned file, not edited. |
| KI-051 | MEDIUM | OPEN | drizzle-kit 0.22 does not emit CHECK constraints. Six were added to `drizzle/0000_initial_schema.sql` by hand and are not in drizzle's snapshot; future generated migrations will not know about them. Upgrade drizzle-orm/drizzle-kit (0.36+/0.28+ support checks) or keep hand-syncing. |
| KI-052 | MEDIUM | RESOLVED 2026-11-21 (T-301: token_hash columns, migrations 0001/0002) | `sessions.token` stores the raw session id; a database leak would allow session hijacking. Store a SHA-256 hash (as done for invitation tokens) when auth is built. |
| KI-053 | MEDIUM | MOSTLY RESOLVED 2026-11-21 (owner decided algorithms, DOB, consent, expiry; R2 items 7, 11, 13, 14 remain agent proposals; consent lifecycle awaits legal review) | Spec Reconciliation R2/R3 contains agent-proposed defaults (adaptive rules, SM-2 mapping, mastery formula, no DOB, consent revocation, session expiry). Need owner confirmation; items 5 and 8 need legal review. |
| KI-054 | LOW | OPEN | `practice_sessions.locale` defaults to `en`, which must exist in `locales`; run the seed after migrating. Consider inserting `en` in a migration instead. |
| KI-055 | LOW | RESOLVED 2026-11-21 (ADR 0010: admin-only) | Who may create custom mock exams (admins only, or parents/students) is undecided; `exam_papers.created_by` supports any user. |
| KI-056 | LOW | OPEN | Sample topics (codes `MA-P1-ADD` and so on) are not flagged as samples in the `topics` table, unlike sample questions. Replace or keep them when a real topic list is approved. |
| KI-057 | HIGH | RESOLVED 2026-11-21 (database machine connected, migrated, seeded; browser test done) | No development database connected yet (owner uses a dedicated database machine, ADR 0011; its address is not configured), so: migrations never applied to real PostgreSQL, and the database-backed auth paths were not browser-tested (Delivery Gate 002 R-35 partial). |
| KI-058 | MEDIUM | RESOLVED 2026-11-21 (ADR 0012: clear error, owner decision) | Registration with an already-registered email shows the same "check your email" result (and emails the owner) instead of the spec's "clear error for duplicate email" (US-1.1.1 #6). Chosen to prevent account enumeration; needs owner confirmation. |
| KI-059 | MEDIUM | OPEN | Per-IP rate limits only distinguish clients when `TRUST_PROXY=true` behind Caddy. Without it, all clients share one per-IP bucket (safe, but one abuser can block registrations for everyone). Set it in production. |
| KI-060 | LOW | RESOLVED 2026-11-21 (T-304 password reset, T-306 sessions) | Not in T-301: password reset (US-1.1.3), "remember me" 30-day sessions, sliding session renewal. Still open: remember me and sliding renewal. |
| KI-061 | LOW | OPEN | Migrations 0001/0002 drop the old plaintext `token` columns. Safe because no persistent database exists yet; once one does, any migration that drops data needs a backup first (`docs/LOCAL_DATABASE.md`). |
| KI-062 | LOW | OPEN | No scheduled cleanup yet for expired sessions, expired verification tokens and old `rate_limits` rows (`deleteExpiredSessions` exists but nothing calls it). |
| KI-063 | LOW | OPEN | PostgreSQL truncates identifiers to 63 characters; 2 generated foreign-key names were shortened. drizzle-kit's snapshot keeps the long names, so a future diff may try to drop and recreate those constraints. Check any future migration that touches them. |
| KI-064 | MEDIUM | OPEN | Development database role `fikry` is a superuser and the connection is unencrypted (`ssl = false`) across subnets 192.168.18.x and 192.168.3.x. Acceptable for development only; production must use a least-privilege role and TLS. |
| KI-065 | LOW | OPEN | `.env` (contains the database password) is readable by other macOS users (`-rw-r--r--`). Run `chmod 600 .env`. |
| KI-066 | LOW | RESOLVED 2026-11-21 (T-115 fonts in `src/app/fonts/`) | `next build` downloads Fredoka and Lexend from Google Fonts (`next/font/google`); a network blip failed one build on 2026-11-21. Self-host the font files (`next/font/local`) to make builds offline-safe. |
| KI-067 | MEDIUM | OPEN (deferred by owner 2026-11-22, see T-303) | Consent withdrawal (ADR 0009 lifecycle) is not implemented yet; consent can only be granted. |
| KI-068 | LOW | OPEN | A parent cannot resend an invitation (only cancel and invite again), edit a child's grade, or remove a child yet. |
| KI-069 | LOW | OPEN | Consent is a single checkbox covering three purposes (data collection, learning analytics, progress reports), recorded as three rows. Whether purposes must be separately optional is a question for the legal review. |
| KI-070 | HIGH | RESOLVED 2026-11-21 (found already applied: 5 migrations recorded, `subject_id` nullable, check present; random mode practice works on the dev DB) | Migration 0004 is not applied to the development database (owner chose tests only). Random-mode practice fails there with a generic error until it is applied. Practice UI has no browser click-through (gate 004 R-35 FAIL). |
| KI-071 | MEDIUM | PARTLY RESOLVED 2026-11-21 (T-403: 5 per subject and grade) | Only 2 sample questions per subject and grade (1 per topic), so practice sessions are 1 to 4 questions long. Now 5-question sessions work; 10, 20 and 30 still fall short until real or more sample content exists. More sample or approved content is needed for meaningful 5 to 30 question sessions. |
| KI-072 | LOW | OPEN | `practice_sessions.question_count` stores the requested length; the actual number of items can be lower when fewer questions exist. Reports must count items, not this column. |
| KI-073 | LOW | PARTLY RESOLVED 2026-11-21 (T-402: adaptive, weak, spaced repetition, mastery done) | Still open: year mode (needs dated, rights-cleared papers) and time spent per question. |
| KI-074 | LOW | RESOLVED 2026-11-21 (T-501 shows mastery to parents with its limits) | Mastery is calculated and stored but not shown anywhere yet. |
| KI-075 | LOW | OPEN | The filled-in parent progress view has not been checked in a browser (no practice data in the dev DB by owner choice); covered by tests. |
| KI-076 | LOW | OPEN | On a 404 inside a route, the browser tab keeps that route's title (for example "Child progress · JISMO"). |
| KI-077 | LOW | RESOLVED 2026-11-21 (T-305 `/student/progress`) | Students cannot see their own progress or mastery yet; only parents can. |
| KI-078 | LOW | RESOLVED 2026-11-21 (ADR 0013: exam answers update review and mastery, not the adaptive level) | Mock exam answers do not update spaced repetition, adaptive level or mastery (only practice does). Decide whether exams should count. |
| KI-079 | MEDIUM | OPEN | Original-paper mock exams are not possible yet: they need JISMO papers imported with recorded rights (ADR 0002). Only custom exams exist. |
| KI-080 | LOW | RESOLVED 2026-11-21 (T-602c admin exam builder) | No admin screens to create or edit custom exams (T-602); the 11 sample exams are seeded. |
| KI-081 | LOW | OPEN | While paused, "Pause time left" is shown but does not count down on screen (the server enforces it correctly). |
| KI-082 | LOW | OPEN | `admin_actions.admin_id` is NOT NULL with `ON DELETE SET NULL`, so deleting an admin user would fail. Not used by new code (admin changes go to `audit_logs`); fix the column when `admin_actions` is needed. |
| KI-083 | LOW | OPEN | Withdrawing or editing a question does not touch practice or exam sessions already in progress: items already handed out keep the question. New sessions only pick published questions. UNVERIFIED in a browser. |
| KI-084 | LOW | PARTLY RESOLVED 2026-11-21 (T-603 `admin:reset-password`) | Still open: no second factor and no admin-management screen. Original: Admin accounts have no password reset, no second factor and no admin-management screen; the command line is the only way to create one. |
| KI-085 | LOW | OPEN | The admin editor cannot add or remove choices, change the question type, attach pictures, or edit other languages (English only). |
| KI-086 | LOW | OPEN | Question history on the edit page shows the last 20 audit entries only. |
| KI-087 | LOW | OPEN | The site has no favicon, so every page logs a 404 for `/favicon.ico`. Needs the owner's logo or icon (R-23); not invented. |
| KI-088 | LOW | OPEN | The exam builder uses one section and 1 point per question; it cannot make several sections, per-question points or a pass mark, although the schema has columns for them. |
| KI-089 | LOW | OPEN | Draft and archived exams cannot be deleted, only archived. |
| KI-090 | LOW | PARTLY RESOLVED 2026-11-21 (T-604 warning on reload, close and in-app links, in all three admin forms) | Leaving the exam page with unsaved question changes gives no warning; the changes are lost. Still open: the browser Back button is not guarded. |
| KI-091 | LOW | RESOLVED 2026-11-21 (T-307 middleware refresh) | The session cookie is set once at sign-in for 30 days and not refreshed, so even an active "Keep me signed in" user is signed out 30 days after signing in. Refreshing it needs middleware or a route handler (server components cannot set cookies). |
| KI-092 | LOW | OPEN | Rights evidence is a text description; the document itself is not uploaded (`evidence_storage_key` unused until object storage is set up). Papers cannot be deleted from the admin screens. |
| KI-093 | MEDIUM | OPEN | The importer rewrites `questions.json` inside an exported pack after export (seen 2026-09-08 for the Spring 2026 Math P2 pack) without updating `manifest.json`. olympico imports only `pack.json` (checksum verified) and warns about the rest. Related: KI-003. |
| KI-094 | MEDIUM | OPEN (tools ready in T-703; the content work is the owner's team's) | Imported questions have no answers (0 of 42 in the current pack), no topics and no difficulty; admins must add them before publishing. Questions whose choices are pictures have empty choice text, and section-02-q006 has picture choices but no exported image. |
| KI-095 | HIGH | RESOLVED 2026-11-22 (T-706: driver fix + migration 0005, dev DB repaired after a backup) | On the real PostgreSQL (postgres-js driver) every `json`/`jsonb` value is stored as a JSON string, not an object (for example `subjects.name`, `question_choices.text`, all `audit_logs` values). drizzle-orm 0.31 with postgres-js encodes these values twice. The app reads them back correctly and no SQL uses JSON operators, but direct SQL, reports and JSON indexes see strings. PGlite tests do not show it. Fix: driver configuration plus a one-off repair of existing rows (needs backup and owner approval) before production data exists. |
| KI-096 | LOW | PARTLY RESOLVED 2026-11-22 (T-703: descriptions can be written in the editor) | Imported pictures have no written description until an admin writes one, so their alt text is a placeholder ("Picture 1 for this question"). Pictures cannot be replaced from the editor. |
| KI-097 | HIGH | RESOLVED 2026-11-22 (T-705: the mailer is built only when a message is sent; `MAIL_TRANSPORT=off` allowed in production; tested without SMTP settings) | In production the app needs SMTP settings before anyone can sign in: every sign-in, sign-up and reset builds the mailer (`getAuthContext` in `src/lib/auth/session.ts`), and `createMailerFromEnv` refuses to run without `SMTP_HOST` and `EMAIL_FROM`. Found by reading the code, not by running production. The owner has no SMTP account yet (ADR 0014). |
| KI-098 | MEDIUM | OPEN | T-704 deployment is UNVERIFIED in Docker: no image was built and the Compose stack was never started (no Docker on the development Mac). The new migration runner `src/lib/db/migrate.ts` (postgres-js) has not run against a real PostgreSQL; the PGlite tests use the same migration files through drizzle's PGlite migrator. `deploy/backup.sh`, `deploy/update.sh` and the restore steps are syntax-checked only. |
| KI-099 | LOW | RESOLVED 2026-11-23 (`createSession` records `last_login_at`, so every way in counts; tests in `service.test.ts` and `pilot.test.ts`) | "Last sign-in" on the admin Accounts page stays "Never" for a parent signed in by sign-up and a child signed in by joining: only the sign-in form sets `users.last_login_at`. Found in the T-705 browser check. |
| KI-100 | MEDIUM | ACCEPTED for the pilot (ADR 0016) | With email off, an admin can make a password reset link for any parent or student and so could take over the account. Each link is recorded in `audit_logs` (`user.password_reset_link`) with the admin's account. Revisit before opening sign-up widely or adding more admins. |
| KI-101 | LOW | ACCEPTED for the pilot (ADR 0016) | With email off, a mistyped email at sign-up is not caught. An admin can look the account up and help. |
