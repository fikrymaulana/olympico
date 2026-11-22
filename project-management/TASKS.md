# Tasks

Status: TODO, IN PROGRESS, BLOCKED, DONE. Owner is the agent or person currently holding it. Every task needs user approval before IN PROGRESS.

## Phase 0: Recovery

| ID | Task | Status | Notes |
|---|---|---|---|
| T-000 | Recover project state and create handover system | DONE | 2026-11-21. See CHANGELOG. |

## Phase 1: Safety and foundation

| ID | Task | Status | Notes |
|---|---|---|---|
| T-101 | `git init` olympico; confirm `.gitignore` (exclude `JISMO/` PDFs, `.env`, `node_modules`, `.next`); first commit of current state as-is | DONE | 2026-11-21, commit `31ef663`, approved by user. KI-001. |
| T-102 | Back up `jismo-paper-importer/data/jismo.db` and `output/` to a location outside both repos | CANCELLED | 2026-11-21: user said do not work on the importer (ADR 0001). KI-002 stays open, user-owned. |
| T-103 | Fix build blockers without behavior change: `drizzle-zod` dependency decision, drizzle 0.31 index/primaryKey syntax, minio typing, ESLint plugin, vitest/test setup typing | DONE | 2026-11-21, branch `task/T-103-compile-baseline`. KI-010 to KI-014 resolved. |
| T-104 | Fail closed on missing `SESSION_SECRET`; align env var names with `.env.example` | DONE | 2026-11-21. `src/lib/auth/config.ts` + 4 tests. KI-017, KI-020 resolved. |
| T-105 | Fix Dockerfile build stage and missing `public/` | TODO | KI-016. Needs Docker to verify. |
| T-106 | Switch hashing helpers to argon2id, remove bcrypt | DONE | 2026-11-21. `src/lib/auth/password.ts` + 4 tests. KI-015 resolved. |
| T-107 | Remove Redis (client, health check, compose services, env vars) | DONE | 2026-11-21. Local `.env` still has `REDIS_URL` (unused; user's file, not edited). |
| T-108 | Approve visual direction and record it in `DESIGN.md` | DONE | "Cut-Paper Workbook" approved by owner 2026-11-21. |
| T-110 | Replace placeholder Tailwind tokens, fonts and `globals.css` with the approved direction (tokens only, no new pages) | DONE | 2026-11-21. Home page restyled with a working sample question; dead Login/Register links removed. Gate PASS: `anti-slop/gate-001-2026-11-21.md`. |
| T-109 | Dummy seed content: original placeholder questions for Maths P1-P6 and Science P2-P6, marked as sample | DONE | 2026-11-21. 22 original questions (2 per subject-grade) with hint, explanation, tutorial steps and a topic each; `src/lib/db/seeds/sample-content.ts`. |

## Phase 2: Requirements and schema reconciliation

| ID | Task | Status | Notes |
|---|---|---|---|
| T-201 | Update `PRODUCT_SPECIFICATION.md` body to match the confirmed baseline (multilingual, payments, practice modes, difficulty) | DONE | 2026-11-21. Reconciliation section at the top of `PRODUCT_SPECIFICATION.md`; superseded body lines marked. |
| T-202 | Resolve the 15 design-review findings | DONE | 2026-11-21. All 15 findings resolved: 6 in schema, 9 as rules or proposed defaults (KI-053 tracks confirmation). |
| T-203 | Redesign schema for: content rights and approval, question types for JISMO, hints/tutorials, locale tables, entitlements, practice/exam config, child-only-by-invite | DONE | 2026-11-21. New modules i18n, content, billing, practice; questions, families, academic, exams reworked. |
| T-204 | Map importer SQLite/Question Pack fields to the new schema (document only) | DONE | 2026-11-21. Mapping table at the end of `DATABASE_SCHEMA.md` (documentation only, ADR 0001). |
| T-205 | Generate first migration and review the SQL | DONE | 2026-11-21. `drizzle/0000_initial_schema.sql` generated, CHECKs hand-added (KI-051), applied and exercised in PGlite. Not applied to any persistent database. |

## Phase 3+: next candidates

| ID | Task | Status | Notes |
|---|---|---|---|
| T-111 | DB test harness: apply migrations to PGlite in Vitest so DB code is tested without Docker | DONE | 2026-11-21. `src/lib/test/db.ts` `createTestDb()`. |
| T-112 | Connect development to PostgreSQL | DONE | 2026-11-21. 192.168.3.9 `jismo_training`; backed up, migrated (0000 to 0002), seeded. |
| T-113 | Upgrade drizzle-orm/drizzle-kit to versions that emit CHECK constraints | TODO | KI-051 |
| T-301 | Parent registration, email verification, sign-in, sign-out | DONE | 2026-11-21, branch `task/T-301-parent-auth`. Service tested on PGlite (17 tests). Database paths need a browser click-through after T-112. Password reset moved out (KI-060). |
| T-302 | Child invitation by email, child password setup, parental consent | DONE | 2026-11-21, committed `cfc5117` on `task/T-302-child-invitations`. Grant only; withdrawal is T-303. Gate 003 PASS. |
| T-304 | Password reset by email for parents and students (US-1.1.3, KI-060) | DONE | 2026-11-21 on `develop`, committed. 9 service tests. No migration (uses `password_reset_tokens`). Gate 009 PASS. |
| T-305 | Student view of their own progress (KI-077) | DONE | 2026-11-21 on `develop`, committed. Reuses the T-501 progress data; 1 new test. Gate 010 PASS. |
| T-115 | Self-host Fredoka and Lexend (KI-066) | DONE | 2026-11-21 on `develop`, committed. Owner-approved download of `@fontsource-variable/fredoka` and `lexend` 5.3.0; only the Latin variable files and licences are committed. |
| T-306 | Session ends after 7 idle days; "Keep me signed in" for 30 days (US-1.1.2, KI-060) | DONE | 2026-11-21 on `develop`, committed. 3 new tests. No migration. Gate 011 PASS. |
| T-603 | Admin password reset from the command line (KI-084) | DONE | 2026-11-21 on `develop`, committed. 2 tests. No UI, so no Delivery Gate. |
| T-604 | Warn before losing unsaved changes in admin forms (KI-090) | DONE | 2026-11-21 on `develop`, committed. 4 jsdom tests. Gate 012 PASS. |
| T-307 | Refresh the session cookie daily for active users (KI-091) | DONE | 2026-11-21 on `develop`, committed. 5 tests. No UI, so no Delivery Gate. |
| T-308 | Owner answers: duplicate sign-up error (ADR 0012), exam answers feed learning (ADR 0013), migration 0004 status | DONE | 2026-11-21 on `develop`, committed. 1 new exam test, 1 changed auth test. |
| T-701 | Import Question Packs from the importer (read-only bridge, ADR 0014) | DONE | 2026-11-22 on `develop`, committed. 13 tests. Real pack imported into the dev DB with owner approval: 1 paper, 42 drafts, 39 images. |
| T-702 | Show question images to admins, and to students only for questions they may see | DONE | 2026-11-22 on `develop`, committed. 4 tests. Gate 014 PASS (one privacy fix: no browser caching). |
| T-703 | Finishing imported questions: picture choices, picture descriptions, new topics, paper filters and next-question link | DONE | 2026-11-22 on `develop`, committed. 5 new tests. Gate 015 PASS. |
| T-706 | Store JSON values as objects on real PostgreSQL (KI-095) | DONE | 2026-11-22 on `develop`, committed. Driver fix + migration 0005 (applied to the dev DB after a backup, owner-approved); 2 tests. |
| T-704 | Deployment: working Dockerfile, production Compose (PostgreSQL, app, tools, Caddy HTTPS), migrations on start, backups, guide | DONE (UNVERIFIED in Docker) | 2026-11-22 on `develop`, committed. Docker is not installed here: images not built, stack not started. Production build and the standalone server were checked locally. ADR 0015 accepted. Guide: `docs/DEPLOYMENT.md`. |
| T-705 | Pilot launch checklist: SMTP options (KI-097), secrets, first admin, rights grants, sign-up code for invited families, "Pilot" label | DONE (uncommitted) 2026-11-22 | Owner chose a pilot without email and one sign-up code per family (ADR 0016). Checklist `docs/PILOT_LAUNCH.md`. Gate 016 PASS. Migration 0006 applied to the dev DB. |
| T-303 | Parental consent withdrawal (ADR 0009 lifecycle) | DEFERRED | 2026-11-22 owner: later improvement; focus first on getting real users onto the platform. Design stays in SECURITY_AND_PRIVACY 2a; legal review flag stays. |
| T-401 | Practice engine: subject, topic and random modes; lengths; Easy/Medium/Hard; feedback modes; hints, explanations, tutorials; summary; expiry | DONE (not browser-tested) | 2026-11-21, committed `b8ea61e` on `task/T-401-practice-engine`. Migration 0004 not applied to dev DB (owner choice). Gate 004 R-35 FAIL. |
| T-402 | Learning-state engine: adaptive difficulty, spaced repetition, weak-question mode, mastery updates (ADR 0008 rules) | DONE (not browser-tested) | 2026-11-21, committed `e4b7fff` on `task/T-402-learning-state`. No migration. |
| T-601 | Mock exams for students: timer, pause rules, flags, review modes; sample custom exams | DONE | 2026-11-21 on `develop`. Gate 006 PASS. Original-paper exams blocked on rights (KI-079). |
| T-602 | Admin screens to create and publish custom mock exams (ADR 0010) | SPLIT | Split 2026-11-21 into T-602a, T-602b, T-602c. |
| T-602a | Admin bootstrap (command line), admin sign-in routing, question bank list and editor, publication workflow, versions, audit log | DONE | 2026-11-21 on `develop`, committed. 16 service tests. Gate 007 PASS (browser click-through on the dev DB). |
| T-602b | Admin screens for source papers and content rights grants | DONE | 2026-11-21 on `develop`, committed `3367544`. 5 tests. Gate 013 PASS. Also fixed: grant start dates were ignored in practice, exams and the publish check. |
| T-602c | Admin builder for custom mock exams (ADR 0010) | DONE | 2026-11-21 on `develop`, committed. 8 service tests. Gate 008 PASS (browser click-through on the dev DB). |
| T-501 | Parent dashboard: each child's practice activity and per-topic mastery, with plain-language limitations | DONE | 2026-11-21, branch `task/T-501-parent-dashboard`. Gate 005 PASS (filled-in view tests only). |
| T-403 | More sample content so sessions can reach 5 to 30 questions | DONE (partly) | 2026-11-21 on `develop`: 55 questions, 5 per subject and grade. Longer sessions need more content. Committed `2c17087`; seeded into the dev DB. |
| T-114 | Merge the stacked task branches into `main` (fast-forward) | DONE | 2026-11-21, owner-approved: `main` = `1e361c6`. Task branches kept. |

Later phases: tasks to be broken down when the phase is approved (see MASTER_PLAN.md).
