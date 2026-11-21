# Tasks

Status: TODO, IN PROGRESS, BLOCKED, DONE. Owner is the agent or person currently holding it. Every task needs user approval before IN PROGRESS.

## Phase 0: Recovery

| ID | Task | Status | Notes |
|---|---|---|---|
| T-000 | Recover project state and create handover system | DONE | 2026-11-21. See CHANGELOG. |

## Phase 1: Safety and foundation

| ID | Task | Status | Notes |
|---|---|---|---|
| T-101 | `git init` olympico; confirm `.gitignore` (exclude `JISMO/` PDFs, `.env`, `node_modules`, `.next`); first commit of current state as-is | DONE | 2026-11-21, commit `fccda64`, approved by user. KI-001. |
| T-102 | Back up `jismo-paper-importer/data/jismo.db` and `output/` to a location outside both repos | CANCELLED | 2026-11-21: user said do not work on the importer (ADR 0001). KI-002 stays open, user-owned. |
| T-103 | Fix build blockers without behavior change: `drizzle-zod` dependency decision, drizzle 0.31 index/primaryKey syntax, minio typing, ESLint plugin, vitest/test setup typing | DONE | 2026-11-21, branch `task/T-103-compile-baseline`. KI-010 to KI-014 resolved. |
| T-104 | Fail closed on missing `SESSION_SECRET`; align env var names with `.env.example` | DONE | 2026-11-21. `src/lib/auth/config.ts` + 4 tests. KI-017, KI-020 resolved. |
| T-105 | Fix Dockerfile build stage and missing `public/` | TODO | KI-016. Needs Docker to verify. |
| T-106 | Switch hashing helpers to argon2id, remove bcrypt | DONE | 2026-11-21. `src/lib/auth/password.ts` + 4 tests. KI-015 resolved. |
| T-107 | Remove Redis (client, health check, compose services, env vars) | DONE | 2026-11-21. Local `.env` still has `REDIS_URL` (unused; user's file, not edited). |
| T-108 | Approve visual direction and record it in `DESIGN.md` | DONE | "Cut-Paper Workbook" approved by owner 2026-11-21. |
| T-110 | Replace placeholder Tailwind tokens, fonts and `globals.css` with the approved direction (tokens only, no new pages) | DONE | 2026-11-21. Home page restyled with a working sample question; dead Login/Register links removed. Gate PASS: `anti-slop/gate-001-2026-11-21.md`. |
| T-109 | Dummy seed content: original placeholder questions for Maths P1-P6 and Science P2-P6, marked as sample | TODO | ADR 0001, 0005. Not copied from JISMO papers. |

## Phase 2: Requirements and schema reconciliation

| ID | Task | Status | Notes |
|---|---|---|---|
| T-201 | Update `PRODUCT_SPECIFICATION.md` body to match the confirmed baseline (multilingual, payments, practice modes, difficulty) | TODO | Conflicts listed at top of the spec. |
| T-202 | Resolve the 15 design-review findings | TODO | KI-030 to KI-035. |
| T-203 | Redesign schema for: content rights and approval, question types for JISMO, hints/tutorials, locale tables, entitlements, practice/exam config, child-only-by-invite | TODO | KI-040 to KI-047. |
| T-204 | Map importer SQLite/Question Pack fields to the new schema (document only) | TODO | |
| T-205 | Generate first migration and review the SQL | TODO | Needs a local PostgreSQL. |

Later phases: tasks to be broken down when the phase is approved (see MASTER_PLAN.md).
