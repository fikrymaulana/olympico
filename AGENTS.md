# AGENTS.md: Universal Instructions for Coding Agents

This file is the entry point for **any** AI coding agent (Claude Code, Codex, Cursor, Kilo, Gemini, Copilot, or a human contractor) working on JISMO. It is tool-agnostic on purpose. Agent-specific files (`CLAUDE.md`, `GEMINI.md`, `.cursorrules`) may exist, but they must point here and must not contradict this file.

Last reviewed: 2026-11-21 (project-state table updated after T-601).

---

## 1. What this project is

JISMO is a self-hosted Mathematics and Science learning platform for Primary 1 to 6, built from JISMO past papers. It has two codebases:

(Note 2026-12-08: the app is now called **Olympico** (ADR 0017). "JISMO" in this repository means the competition and its papers; older text that uses it for the app is kept as history.)

| Codebase | Path | Role | State |
|---|---|---|---|
| **olympico** (this folder) | `/Users/fikry/Devbox/olympico` | New learning web app (Next.js, PostgreSQL) | Git repository; active branch `develop`. Builds and tests pass. Parent and child accounts, practice, learning state, parent progress and mock exams work on sample content. See `CURRENT_STATUS.md` for verified detail. (Updated 2026-11-21; at recovery it did not build and had no git.) |
| **jismo-paper-importer** | `/Users/fikry/Devbox/jismo-paper-importer` | Python importer: PDF to reviewed Question Pack, SQLite store | Working, 534 tests passing, git-tracked |

Read `project-management/CURRENT_STATUS.md` for the verified state before believing anything else, including the rest of this repo's documentation.

## 2. Non-negotiable rules

1. Do not restart, recreate, or re-scaffold the project.
2. Do not delete, overwrite, or replace existing functionality or documents. Append, annotate, or supersede with a dated note.
3. Do not assume the repository is clean or that documentation is accurate. Verify against code.
4. Do not fabricate implementation status, test results, or decisions. If you did not run it, write "not run".
5. Do not run destructive database operations (`DROP`, `TRUNCATE`, `drizzle-kit push --force`, deleting volumes, `db:push` against a database with data) without explicit user approval.
6. Do not reset databases, migrations, Git history, or project files.
7. Do not commit, push, deploy, or change production infrastructure without user approval.
8. **Preserve the importer and its SQLite data.** `jismo-paper-importer/data/jismo.db` and `jismo-paper-importer/output/` are gitignored, so they have **no version-control backup**. Never write to them from olympico work. Read them from a copy.
9. The application must stay self-hosted (own auth, PostgreSQL, S3-compatible object storage). No hosted auth or BaaS. (Note 2026-11-22: for the pilot, question images are kept on a local Docker volume instead of object storage; see ADR 0015.)
10. The old SQLite schema must not dictate the PostgreSQL design. Map from it; do not mirror it.
11. Never print or commit secrets. `.env` exists locally; read key names only.
12. Students must never receive original PDFs or answer keys before submission.
13. Keep the workflow independent of any single AI agent: all state lives in files in this repo, not in an agent's memory.

## 3. Incoming agent checklist (do this before any work)

1. Read this file fully.
2. Read `project-management/CURRENT_STATUS.md`, then `project-management/HANDOVER.md`.
3. Read `project-management/KNOWN_ISSUES.md` and `project-management/NEXT_STEPS.md`.
4. Inspect version control: `git status`, `git log --oneline -20`, `git stash list`, `git worktree list` in **both** codebases. Note uncommitted work before touching anything.
5. Inspect the actual code for the area you will touch. Docs describe intent; code is the truth.
6. Verify the previous agent's claims: re-run the baseline commands in `docs/DEVELOPMENT_WORKFLOW.md` and compare with the numbers in `CURRENT_STATUS.md`. Record any mismatch in `KNOWN_ISSUES.md`.
7. Identify the next task from `project-management/NEXT_STEPS.md` and `TASKS.md`.
8. **Wait for user approval** before starting the task, and before any work not listed there.

## 4. Outgoing agent checklist (do this before you stop, or when you sense your budget ending)

Do these early and incrementally. The previous agent left no handover because it ran out of budget; assume you will too.

1. Update task status in `project-management/TASKS.md`.
2. Update `project-management/CURRENT_STATUS.md` (date, what is verified, what is not).
3. Add an entry to `project-management/CHANGELOG.md` listing files changed.
4. Record **actual** test, lint, typecheck, and build output (command plus result counts) in `CURRENT_STATUS.md`.
5. Record new or resolved issues in `project-management/KNOWN_ISSUES.md`.
6. Rewrite `project-management/HANDOVER.md` for the next agent: what you did, what is half done, where you stopped, what you were about to do.
7. State the next recommended task in `project-management/NEXT_STEPS.md`.
8. If a decision was made, add an ADR in `docs/DECISIONS/`.

## 5. Where things are

| Need | File |
|---|---|
| Verified current state | `project-management/CURRENT_STATUS.md` |
| Handover note from last agent | `project-management/HANDOVER.md` |
| Task list | `project-management/TASKS.md` |
| Roadmap | `project-management/MASTER_PLAN.md` |
| Product requirements | `docs/PRODUCT_SPECIFICATION.md` (confirmed baseline at the top) |
| Architecture | `docs/SYSTEM_ARCHITECTURE.md` |
| Database | `docs/DATABASE_SCHEMA.md`, `docs/DATABASE_RELATIONSHIPS.md` |
| API | `docs/API_SPECIFICATION.md` |
| Security and privacy | `docs/SECURITY_AND_PRIVACY.md` |
| Content rights | `docs/CONTENT_RIGHTS.md` |
| How to run checks | `docs/DEVELOPMENT_WORKFLOW.md` |
| Decisions | `docs/DECISIONS/` |
| Visual design and Anti-Slop gate | `DESIGN.md` |
| Previous spec review (unresolved) | `.agents/tasks/design-review.md` |

## 6. UI work

For any UI work: read `DESIGN.md` for direction, then apply the Anti-Slop skill as the filter (see `DESIGN.md` section "Anti-Slop workflow"). The skill is installed at user level (`~/.claude/skills/antislop*`, v3.2.31 as of 2026-11-21). Do not reinstall it. If your agent cannot load it, say so honestly and follow the rules summarized in `DESIGN.md` manually. Never claim a Delivery Gate PASS without the evidence it requires.

## 7. Working style

- One small, reviewable capability at a time, with a test for each important behavior (the importer's rule, which worked well).
- Prefer migrations (`drizzle-kit generate` then review SQL) over `db:push` once real data exists.
- Mark anything unverified as **UNVERIFIED** in docs.
