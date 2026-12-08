#!/bin/sh
# Back up the Olympico database and question images (T-704).
#
# Run on the server from anywhere:   sh deploy/backup.sh
# Daily at 02:30 with cron:          30 2 * * * cd /opt/jismo && sh deploy/backup.sh >> backups/backup.log 2>&1
#
# Writes backups/db_<time>.dump (pg_dump custom format) and
# backups/storage_<time>.tar.gz, readable only by the server user, and removes
# backups older than KEEP_DAYS (default 14). Copy the backups folder to another
# machine too: a backup on the same disk does not survive losing that disk.
# Restore steps: docs/DEPLOYMENT.md, "Restore from a backup".
set -eu
cd "$(dirname "$0")/.."

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
stamp=$(date +%Y%m%d_%H%M%S)
umask 077
mkdir -p "$BACKUP_DIR"

# Write to a .partial file first so a failed run never looks like a good backup.
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom' \
  > "$BACKUP_DIR/db_$stamp.dump.partial"
mv "$BACKUP_DIR/db_$stamp.dump.partial" "$BACKUP_DIR/db_$stamp.dump"

docker compose exec -T app tar -C /data -czf - storage \
  > "$BACKUP_DIR/storage_$stamp.tar.gz.partial"
mv "$BACKUP_DIR/storage_$stamp.tar.gz.partial" "$BACKUP_DIR/storage_$stamp.tar.gz"

find "$BACKUP_DIR" -maxdepth 1 \( -name 'db_*.dump' -o -name 'storage_*.tar.gz' -o -name '*.partial' \) -mtime +"$KEEP_DAYS" -delete

echo "$(date '+%Y-%m-%d %H:%M:%S') backup written: db_$stamp.dump, storage_$stamp.tar.gz"
