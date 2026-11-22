# Deploying JISMO on your own server

Written for T-704 (2026-11-22). Everything runs on one Linux server with Docker:
PostgreSQL, the web app, and Caddy for HTTPS. Question images are kept on a
Docker volume on the same server (ADR 0015).

> **Status: UNVERIFIED end to end.** Docker was not available on the
> development Mac, so the images have not been built and the stack has not
> been started anywhere. What was checked: the production build without any
> secrets, the standalone server it produces (sign-in, question pictures,
> health check, security headers) run locally against the development
> database, and the YAML and shell syntax. The first deployment is the first
> real test; expect to report anything that fails.

## What runs

| Service | What it does | Reachable from the internet |
|---|---|---|
| `caddy` | HTTPS for your domain, certificate from Let's Encrypt, renewed automatically | Yes, ports 80 and 443 |
| `app` | The JISMO web app | No, only through Caddy |
| `postgres` | The database | No |
| `tools` | Applies database updates (migrations) on every start, then exits. Also runs the admin and import commands | No |

Data lives in Docker volumes: `postgres_data` (the database), `app_storage`
(question images), `caddy_data` (certificates). `deploy/backup.sh` backs up
the first two.

## Before you start

- **A Linux server** with at least 2 GB of memory, 2 CPU cores and 20 GB of disk.
  Ubuntu 24.04 LTS is a good default.
- **Docker Engine with the Compose plugin**, installed from Docker's own
  instructions for your distribution (docs.docker.com, "Install Docker Engine").
  Check with `docker compose version`.
- **A domain name** (for example `learn.example.org`) whose DNS `A` record
  points at the server's public IP address. Caddy cannot get a certificate
  until it does.
- **Ports 80 and 443 open** in the server's firewall and your provider's.
  Keep port 5432 closed: the database is not meant to be reached from outside.
- **Email is optional.** The pilot runs without email (`MAIL_TRANSPORT=off`,
  ADR 0016). To send email later, see `docs/PILOT_LAUNCH.md`, "Adding email
  later".

## 1. Put the code on the server

Use `/opt/jismo` (any folder works; the commands below assume this one).

```bash
sudo mkdir -p /opt/jismo && sudo chown "$USER" /opt/jismo
```

Then either clone your repository into it, or copy the project from the Mac.
When copying, leave out the private and local folders:

```bash
rsync -av --exclude node_modules --exclude .next --exclude .env --exclude JISMO --exclude backups --exclude storage ./ user@your-server:/opt/jismo/
```

## 2. Write the settings

```bash
cd /opt/jismo
cp deploy/production.env.example .env
chmod 600 .env
```

Open `.env` and fill in every value. Generate each password and secret with:

```bash
openssl rand -hex 32
```

Use a different value for `POSTGRES_PASSWORD`, `SESSION_SECRET` and
`CSRF_SECRET`. Keep a copy of `.env` somewhere safe (a password manager):
without it, the database backups cannot be used with a new server's settings,
and changing `SESSION_SECRET` signs everyone out.

## 3. Start it

```bash
sh deploy/update.sh
```

The first run builds the images, which takes several minutes. Then check:

```bash
docker compose ps
```

```bash
docker compose logs tools
```

`tools` should show `Database is up to date.` and have exited with code 0.
`app`, `postgres` and `caddy` should be running, and `app` should say
`healthy`. Open `https://your-domain/api/health` in a browser: it should show
`"status":"ok"`.

Before inviting families, work through `docs/PILOT_LAUNCH.md`.

## 4. Create the first admin

```bash
docker compose run --rm tools npx tsx src/lib/admin/cli.ts --email you@example.org --first Your --last Name
```

It asks for the password on the terminal and does not show it. Sign in at
`https://your-domain/signin`. Forgotten admin password:

```bash
docker compose run --rm tools npx tsx src/lib/admin/reset-password-cli.ts --email you@example.org
```

## 5. Import papers

Copy each Question Pack folder (the importer's `question-pack/` export) to the
server, for example to `/opt/jismo-packs/<pack name>`. Then check it first
without changing anything:

```bash
docker compose run --rm -v /opt/jismo-packs/PACK:/pack:ro tools npx tsx src/lib/content/import-cli.ts --pack /pack --dry-run
```

If the dry run looks right, run the same command without `--dry-run`.
Questions arrive as drafts. An admin then adds answers, topics and picture
descriptions, records the paper's rights grant, and publishes
(docs/DEVELOPMENT_WORKFLOW.md, "Finishing imported questions").

Work done on the development database does not move to the server. Do the
finishing work on the server's admin pages.

## 6. Backups

Run a backup by hand:

```bash
sh deploy/backup.sh
```

It writes `backups/db_<time>.dump` and `backups/storage_<time>.tar.gz` and
removes backups older than 14 days. Schedule it daily with `crontab -e` and
this line:

```
30 2 * * * cd /opt/jismo && sh deploy/backup.sh >> backups/backup.log 2>&1
```

A backup on the same disk does not survive losing the server. Copy the
`backups` folder to another machine regularly, for example with `rsync` from
the Mac or your provider's snapshot feature. Test a restore at least once
before the pilot starts.

### Restore from a backup

This replaces the current database and images with the backup. Take a fresh
backup first if the current data might still be needed.

```bash
docker compose stop app caddy
```

```bash
docker compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner' < backups/db_TIME.dump
```

```bash
docker compose run --rm --no-deps --user root -v "$PWD/backups:/backups:ro" tools sh -c 'rm -rf /data/storage/* && tar -C /data -xzf /backups/storage_TIME.tar.gz'
```

```bash
docker compose up -d
```

## 7. Updating to a new version

Get the new code (for example `git pull`), then:

```bash
sh deploy/update.sh
```

It backs up first, rebuilds, and starts everything. New database migrations
run in `tools` before the app starts; if a migration fails, the app does not
start and the old data is untouched apart from what that migration changed.
Read `docker compose logs tools`, and restore the backup the script just made
if needed.

## Troubleshooting

| Symptom | Look at |
|---|---|
| Site does not load at all | `docker compose ps`; `docker compose logs caddy` (DNS not pointing at the server, or ports 80/443 closed) |
| `app` never becomes healthy | `docker compose logs app`; `/api/health` shows which part is unhealthy |
| `app` does not start | `docker compose logs tools`: a migration failed |
| Sign-up shows an error | `docker compose logs app`; with `MAIL_TRANSPORT=smtp`, check the SMTP settings |
| Pictures do not show | The `app_storage` volume is empty: import the paper again on the server |

## Security notes

- `.env` holds every secret; keep it `chmod 600` and never commit it.
- The app sends a Content Security Policy and other security headers;
  Caddy adds HSTS. Cookies are `Secure`, so the site works only over HTTPS.
- Sign-in rate limits use the visitor's address forwarded by Caddy
  (`TRUST_PROXY=true`, set in `docker-compose.yml`).
- Students never receive original PDFs or answer keys: the server stores only
  cropped question images, served one by one after a permission check.
