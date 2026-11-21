# Local Database (Postgres.app)

ADR 0007: local development uses real PostgreSQL via **Postgres.app** on macOS. Production uses PostgreSQL. PGlite is for automated tests only.

State on 2026-11-21: Postgres.app is **not installed** on the development Mac, and nothing listens on port 5432. The `psql` and `pg_isready` clients are available from Homebrew (`/opt/homebrew/opt/libpq/bin`).

---

## 1. Install Postgres.app (once, done by you)

1. Download Postgres.app from the official site, postgresapp.com. Choose the release that includes **PostgreSQL 16**, to match production (`postgres:16-alpine` in `docker-compose.yml`).
2. Move it to `/Applications` and open it.
3. Click **Initialize** to create a PostgreSQL 16 server. It listens on `localhost:5432`.
4. Optional, so the `psql` that ships with Postgres.app comes first on your PATH:

```bash
sudo mkdir -p /etc/paths.d && echo /Applications/Postgres.app/Contents/Versions/latest/bin | sudo tee /etc/paths.d/postgresapp
```

(The Homebrew `psql` already installed also works.)

## 2. Create the role and database (once)

Postgres.app lets your macOS user connect without a password from this machine. Create a dedicated role and database for the app. Pick your own password; do not reuse a real one.

```bash
psql -h localhost -d postgres -c "CREATE ROLE jismo LOGIN PASSWORD 'choose-a-local-password';"
```

```bash
psql -h localhost -d postgres -c "CREATE DATABASE jismo_dev OWNER jismo;"
```

## 3. Configure the connection

In your local `.env` (never committed), set:

```
DATABASE_URL=postgresql://jismo:choose-a-local-password@localhost:5432/jismo_dev
```

`drizzle-kit`, the seed script and the app all read `DATABASE_URL`.

## 4. Verify connectivity (before any migration)

```bash
pg_isready -h localhost -p 5432
```

Expected: `localhost:5432 - accepting connections`.

```bash
psql "postgresql://jismo:choose-a-local-password@localhost:5432/jismo_dev" -c "select version();"
```

Expected: a line starting `PostgreSQL 16`.

## 5. Migrations and seed

Always use **migrate**, never push:

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

Why not `db:push`: it builds tables straight from the schema code with drizzle-kit 0.22, which skips the six CHECK constraints that are written by hand in `drizzle/0000_initial_schema.sql` (KI-051). `db:migrate` applies the migration files exactly, including those constraints.

Check what has been applied (read-only):

```bash
psql "$DATABASE_URL" -c 'select id, created_at from drizzle.__drizzle_migrations order by id;'
```

`npm run db:seed` loads reference data and the sample questions. It is safe to re-run. Set `SEED_SAMPLES=false` to skip samples.

## 6. Backups

Local data is development data, but take a backup before anything risky (new migrations, experiments):

```bash
mkdir -p backups && pg_dump -Fc -d "$DATABASE_URL" -f "backups/jismo_dev_$(date +%Y%m%d_%H%M).dump"
```

`backups/` is gitignored. Restoring **replaces** the current contents of the database, so check the file name first:

```bash
pg_restore --clean --if-exists -d "$DATABASE_URL" backups/FILE.dump
```

Production backups are a separate concern (MASTER_PLAN phase 10).

## 7. Starting over (destructive, ask first)

Dropping the local database deletes all local data. Only do it deliberately, after a backup:

```bash
psql -h localhost -d postgres -c "DROP DATABASE jismo_dev;"
```

Then repeat step 2 (database only) and step 5.
