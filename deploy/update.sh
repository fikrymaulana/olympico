#!/bin/sh
# Install a new version of Olympico on the server (T-704).
#
# Run from the project folder after getting the new code (for example git pull):
#   sh deploy/update.sh
#
# 1. backs up the database and images, if the app is already running;
# 2. builds the new images;
# 3. starts everything: the tools service applies new migrations first, and
#    the app only starts if that succeeded.
set -eu
cd "$(dirname "$0")/.."

if [ -n "$(docker compose ps --status running --quiet postgres app 2>/dev/null)" ]; then
  echo "Backing up before the update..."
  sh deploy/backup.sh
else
  echo "Nothing running yet: no backup taken (first install)."
fi

docker compose build
docker compose up -d
echo "Started. Follow the migration output with: docker compose logs tools"
docker compose ps
