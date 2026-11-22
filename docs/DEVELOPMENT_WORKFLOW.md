# Development Workflow

Last reviewed: 2026-11-21.

## Session loop

1. Start: follow the incoming checklist in `AGENTS.md`.
2. Get user approval for one task from `project-management/TASKS.md`.
3. Work in small steps. Run the baseline after each meaningful change.
4. Finish: follow the outgoing checklist in `AGENTS.md`.

## Baseline commands (olympico)

Run from the repo root. Record the real output summary in `project-management/CURRENT_STATUS.md`.

```bash
npm install
```

```bash
npx tsc --noEmit
```

```bash
npx vitest run
```

```bash
npx next lint
```

```bash
npx next build
```

Note: the 2026-11-21 recovery used `npm install --ignore-scripts`, so native `bcrypt`/`argon2` were not compiled. Run a normal `npm install` before anything that hashes passwords.

## Baseline commands (importer)

From `/Users/fikry/Devbox/jismo-paper-importer`:

```bash
.venv/bin/python -m pytest -q -p no:cacheprovider
```

Expected on 2026-11-21: 534 passed.

## Database

- **Tests with a real database:** `createTestDb()` in `src/lib/test/db.ts` starts in-memory PostgreSQL (PGlite) and applies the migrations in `drizzle/`. Add `// @vitest-environment node` at the top of any test file that uses it. No Docker needed.
- **Seeding:** `npm run db:seed` seeds reference data and, outside production, the sample questions (`is_sample = true`). Set `SEED_SAMPLES=false` to skip samples. Seeds are safe to re-run.
- **Build and dev server:** stop the dev server before `npm run build`. Both write to `.next`; a build during `npm run dev` makes the dev server fail with "Cannot find module" until it is restarted.
- **Admin accounts:** `npm run admin:create -- --email <email> --first <name> --last <name>` creates a verified admin. The password is asked for on the terminal and never printed; for scripts, set `ADMIN_PASSWORD` instead. There is no admin sign-up page. A forgotten admin password: `npm run admin:reset-password -- --email <email>` (same hidden prompt or `ADMIN_PASSWORD`); it signs that admin out everywhere. Admins cannot use the email reset.
- **Importing JISMO papers (ADR 0014):** copy the importer's `output/question-pack` folder somewhere else first (the importer's data has no backup), then `npm run content:import -- --pack <copy> --dry-run`, and without `--dry-run` once the report looks right. Imported questions are drafts; images go to `storage/` (not in git).
- **Finishing imported questions (T-703):** in Admin, Question bank, choose the paper and "Still needs: Answer check". Open the first question; for each one choose the correct answer (or type accepted answers), pick or add a topic, set the difficulty, describe each picture, and save; then "Next question in this paper". Leave a choice empty only when the answers are drawn in the picture. Then record a rights grant for the paper (Papers and rights) and send each question through review, approval and publishing.
- Seeders and services take a `Database` (`src/lib/db/types.ts`), so the same code runs against production Postgres and PGlite.

- Generate migrations with `npm run db:generate`; read the SQL before applying.
- `npm run db:migrate` applies migrations. Use it only on a local or disposable database unless the user approves.
- `npm run db:push` is for throwaway local databases only. Never against a database holding data.
- Check migration state without applying: inspect `drizzle/meta/_journal.json` and the `__drizzle_migrations` table (read-only `SELECT`).
- SQLite (importer): never open `data/jismo.db` for writing from olympico work. Inspect a copy.

## Local services

`docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d` starts Postgres, MinIO and the app. Docker was not installed on the recovery machine, so this is **unverified**. Updated 2026-11-22 (T-704): MinIO was removed (ADR 0015) and `docker-compose.yml` is now the production stack; deploying is described in `docs/DEPLOYMENT.md`.

## Environment variables

Copy `.env.example` to `.env`. Known mismatches are in `KNOWN_ISSUES.md` (KI-017). Never print `.env` values; list keys only.

## Git

Branch model (owner decision, 2026-11-21):
- `develop`: integration branch with all finished work. Start new work from here.
- `main`: stable line. Moved forward from `develop` only with owner approval, using `git merge --ff-only develop`.
- Task branches: `task/T-xxx-short-name`, created from `develop`; merged back with `git switch develop && git merge --ff-only task/...`, then deleted with `git branch -d` (which refuses to delete unmerged work).
- Never rewrite history or delete backup refs (`refs/original/`) without owner approval.

- Branch per task: `task/T-xxx-short-name`.
- Commit messages: a short imperative subject line, then a few plain bullet points saying what changed. Keep it simple but meaningful.
- Do not add `Co-Authored-By` or other AI-attribution trailers to commit messages (owner preference, 2026-11-21).
- Commit, push, and deploy only with user approval.

## UI work

Read `DESIGN.md`, use the Anti-Slop skill, and attach the Delivery Gate report.
