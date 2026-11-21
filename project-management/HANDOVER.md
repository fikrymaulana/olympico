# Handover

Rewrite this file at the end of every agent session. Keep the history section; prepend the newest entry.

---

## Latest: 2026-11-21, T-103 + T-106 + T-107 (Claude Code, Opus 5.5, same session)

- Branch `task/T-103-compile-baseline` (from `main`). Commit `d061476` holds the decision docs; the code changes below are **uncommitted**, awaiting owner approval.
- Typecheck, unit tests (8/8), lint (0 errors) and build now pass. Results in `CURRENT_STATUS.md` section 3a.
- Changes: drizzle 0.31 `index()`/`primaryKey()` syntax in 8 schema files; `drizzle-zod@0.5.1` added; `vite@^5.4.0` dev dep to dedupe Vite for Vitest; minio typings fixed (`CopyConditions` import, `ListedObject` type); ESLint plugin registered; test setup guards browser-only mocks; seed grade data `as const`.
- argon2id: new `src/lib/auth/password.ts` (OWASP params 19 MiB, t=2, p=1) with tests; `session.ts` re-exports it; bcrypt removed.
- Redis removed: `src/lib/redis/`, `ioredis`, health check, compose services/volume, `.env.example`, test env. Docs annotated.
- One small behavior fix beyond "no change": `/api/health` is now `force-dynamic`, so it is never prerendered or cached at build time.
- Found KI-048: indexes named `*_unique_idx` are not unique. Left as-is for T-203.
- Next: T-104 + T-110 (see `NEXT_STEPS.md`).

---

## Earlier: 2026-11-21, owner decisions (Claude Code, Opus 5.5, same session)

- Owner answered the open questions; all recorded as ADRs 0001 to 0006 (see `NEXT_STEPS.md` table).
- **Important scope rule:** do not touch `../jismo-paper-importer` or its data. Use dummy data in the web app (ADR 0001).
- olympico is now a git repo: `main`, first commit `fccda64` (state as recovered, `JISMO/` excluded). Doc updates after that commit were committed as `d061476`.
- `DESIGN.md` section 3: "Cut-Paper Workbook" direction, **approved by the owner 2026-11-21** (logged in section 6). Logo, mascot and dark mode remain open.
- No application code changed. Next recommended task: T-103 + T-106 + T-107 (compile on the decided stack). Needs approval.

---

## Earlier: 2026-11-21, recovery session (Claude Code, Opus 5.5)

### Context

The previous agent (identity not recorded; the importer contains `.kilo/` artifacts, so Kilo Code is likely for the importer, UNVERIFIED for olympico) ran out of usage and left no handover. This session reconstructed the state from files only.

### What I did

1. Inspected both codebases read-only. Inspected SQLite through a copy in a scratch directory; the original was not opened for writing.
2. Ran the importer test suite (534 passed).
3. Installed olympico npm dependencies with `--ignore-scripts` and ran typecheck, tests, lint, build. All four fail (details in `CURRENT_STATUS.md`).
4. Loaded the Anti-Slop skill (v3.2.31). It has no saved mode preference; the mode question is pending with the user. No UI was built or audited, so no Delivery Gate was run.
5. Created the handover system (see `CHANGELOG.md` for the file list) and added dated status banners to the four existing docs and README without removing their content.

### What I did not do

- No application code was changed.
- No git init, commit, push, or deploy.
- No database created, migrated, or modified.
- No fix to any failing check.

### Where things stand

- The importer is the only working, tested asset. Its data is not in version control (KI-002).
- olympico is a schema-heavy scaffold that does not compile. Its schema predates the confirmed requirements and has known mismatches (KI-030 to KI-047).

### Recommended next task

See `NEXT_STEPS.md`. In short: put olympico under git and back up importer data (needs user approval), then make the scaffold compile without changing behavior.

### Open questions for the user

See `NEXT_STEPS.md`, section "Decisions needed".

---

## History

(No earlier handover exists. The previous agent's work is reconstructed in `CHANGELOG.md` under "Pre-recovery".)
