# Development Database

**Current setup (ADR 0011, 2026-11-21):** development uses PostgreSQL on a **dedicated database machine** on your network. PostgreSQL in production; PGlite only for automated tests. The Postgres.app steps further down remain as an alternative for working without the database machine.

State on 2026-11-21:
- Database machine: **192.168.3.9**, development only (owner, 2026-11-21).
- Development Mac: 192.168.18.21, on a **different subnet**; traffic goes through the router 192.168.18.1. The database machine answers ping (130 to 230 ms) and SSH (port 22), but **port 5432 does not respond**: PostgreSQL is not yet listening on the network, or a firewall blocks it.
- Because the subnets differ, the address the database machine sees may be 192.168.18.21 (routed) or the router's address (NAT). If a correct `pg_hba.conf` line is still rejected, the server log line `no pg_hba.conf entry for host "..."` shows the address to allow.
- Verified later on 2026-11-21 (read-only session): port 5432 accepts connections; login works with `DATABASE_URL` from `.env` (database `jismo_training`, role `fikry`). Server: PostgreSQL 16.14 on Ubuntu 22.04. The `public` schema is empty (no tables, no enums); TimescaleDB is installed (its `_timescaledb_*` schemas exist); no `drizzle` migrations table yet; size 10 MB.
- Open points: the role is a **superuser** (fine for a throwaway dev database, not a pattern for production); the connection is **not encrypted** (`ssl = false`); `.env` is readable by other macOS users (`-rw-r--r--`).
- The development Mac has the `psql` and `pg_isready` clients (Homebrew libpq).

---

## A. Dedicated database machine

Placeholders: `DB_HOST` = the database machine's address (IP or hostname), `DEV_MAC_IP` = the development Mac's address on the same network. Match production: PostgreSQL **16** if you can.

### A1. On the database machine (as a PostgreSQL superuser)

Check the version and find the config files:

```bash
psql -c "select version();" -c "show config_file;" -c "show hba_file;"
```

Create a dedicated role and database for development. Pick a password that is not used anywhere else:

```bash
psql -c "CREATE ROLE jismo LOGIN PASSWORD 'choose-a-strong-password';"
```

```bash
psql -c "CREATE DATABASE jismo_dev OWNER jismo;"
```

Let PostgreSQL listen on the network. In the file from `show config_file`, set (then restart PostgreSQL):

```
listen_addresses = '*'          # or the machine's LAN address only
password_encryption = scram-sha-256
```

Allow only the development Mac, with a password. In the file from `show hba_file`, add (use `hostssl` if TLS is set up, `host` if not):

```
hostssl  jismo_dev  jismo  DEV_MAC_IP/32  scram-sha-256
```

Apply the change without a restart:

```bash
psql -c "select pg_reload_conf();"
```

Firewall: allow TCP 5432 **from DEV_MAC_IP only**. Do not expose 5432 to the internet.

### A2. On the development Mac

In `.env` (never committed). Keep `?sslmode=require` if the server has TLS; remove it only on a trusted home or office network without TLS:

```
DATABASE_URL=postgresql://jismo:choose-a-strong-password@DB_HOST:5432/jismo_dev?sslmode=require
```

Verify before anything else:

```bash
pg_isready -h DB_HOST -p 5432
```

```bash
psql "postgresql://jismo:choose-a-strong-password@DB_HOST:5432/jismo_dev?sslmode=require" -c "select version();"
```

### A3. Back up, migrate, seed (with approval)

The database is on your infrastructure, so migrations are run only with your go-ahead and after a backup (sections 5 and 6 below; `pg_dump` works over the network from the Mac). Always `npm run db:migrate`, never `db:push`.

---

## B. Alternative: Postgres.app on the development Mac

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
