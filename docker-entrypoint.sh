#!/bin/sh
# FastPrava container entrypoint.
#
#   1. wait for MongoDB Atlas (MONGODB_URI),
#   2. apply migrations (with retries; creates collections and indexes),
#   3. one time only: copy the old data (LEGACY_DATABASE_URL, or the SQLite
#      file on the /data volume) into the still-empty MongoDB database
#      (IMPORT_LEGACY=0 disables it),
#   4. start the Telegram bot worker and the web server.
set -e

if [ -z "${MONGODB_URI:-}" ]; then
  case "${DATABASE_URL:-}" in
    mongodb://*|mongodb+srv://*) ;;
    *) echo "[fastprava] ERROR: MONGODB_URI is not set (mongodb+srv://USER:PASSWORD@CLUSTER/fastprava?retryWrites=true&w=majority)" ;;
  esac
fi

python manage.py wait_for_db --timeout "${DB_WAIT_SECONDS:-90}" \
  || echo "[fastprava] WARNING: MongoDB is not reachable; see the hint above"

attempt=1
while [ "$attempt" -le 5 ]; do
  if python manage.py migrate --noinput; then
    break
  fi
  echo "[fastprava] migrate failed (attempt $attempt/5), retrying in 3s..."
  attempt=$((attempt + 1))
  sleep 3
done

if [ "$attempt" -gt 5 ]; then
  echo "[fastprava] WARNING: migrations did not apply; API calls may return 500 errors"
else
  # Migrations were applied here; skip the duplicate check in wsgi.py so
  # gunicorn starts faster (set AUTO_MIGRATE=1 explicitly to keep it).
  export AUTO_MIGRATE="${AUTO_MIGRATE:-0}"

  # One-time move of the old data into MongoDB. Does nothing when MongoDB
  # already has users, so it is safe on every start. Source: the PostgreSQL
  # database in LEGACY_DATABASE_URL, otherwise the newest SQLite file the
  # previous deployment ran on (/data/db.sqlite3 on the hosting volume).
  if [ "${IMPORT_LEGACY:-1}" != "0" ]; then
    if [ -n "${LEGACY_DATABASE_URL:-}" ]; then
      python manage.py import_legacy --if-empty \
        || echo "[fastprava] WARNING: PostgreSQL -> MongoDB import failed; see the log above"
    else
      sqlite_file=""
      for candidate in "${SQLITE_PATH:-}" /data/db.sqlite3 /app/data/db.sqlite3; do
        if [ -n "$candidate" ] && [ -s "$candidate" ]; then
          if [ -z "$sqlite_file" ] || [ "$candidate" -nt "$sqlite_file" ]; then
            sqlite_file="$candidate"
          fi
        fi
      done
      if [ -n "$sqlite_file" ]; then
        echo "[fastprava] importing old SQLite data from $sqlite_file (only if MongoDB is empty)"
        python manage.py import_legacy --if-empty --sqlite "$sqlite_file" \
          || echo "[fastprava] WARNING: SQLite -> MongoDB import failed; see the log above"
      fi
    fi
  fi
fi

# ---------------------------------------------------------------------------
# Bring over road signs left in the old SQLite database. Dedupe-safe: existing
# signs are never modified. Disable with IMPORT_ROAD_SIGNS=0.
# ---------------------------------------------------------------------------
if [ "${IMPORT_ROAD_SIGNS:-1}" != "0" ]; then
  echo "[fastprava] importing missing road signs from legacy SQLite"
  python manage.py import_road_signs \
    || echo "[fastprava] WARNING: road sign import failed; see the log above"
fi

# ---------------------------------------------------------------------------
# Telegram bot (long polling) - started once per container, supervised by a
# tiny restart loop. The bot waits for a token (env or the superadmin panel),
# so it starts even when the token is added later. Disable with
# RUN_TELEGRAM_BOT=0.
# ---------------------------------------------------------------------------
if [ "${RUN_TELEGRAM_BOT:-1}" != "0" ]; then
  echo "[fastprava] starting Telegram bot worker (long polling)"
  (
    while true; do
      python manage.py run_telegram_bot || true
      echo "[fastprava] telegram bot stopped; restarting in 10s..."
      sleep 10
    done
  ) >>/tmp/fastprava-telegram-bot.log 2>&1 &
fi

exec "$@"
