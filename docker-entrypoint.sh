#!/bin/sh
# FastPrava container entrypoint (PostgreSQL).
#
#   1. wait until PostgreSQL resolves and accepts connections,
#   2. apply migrations (with retries),
#   3. one time only: copy data from an old SQLite volume into the still-empty
#      PostgreSQL database (IMPORT_SQLITE=0 disables it),
#   4. start the Telegram bot worker and the web server.
set -e

if [ -z "${DATABASE_URL:-}" ] && [ -z "${DB_HOST:-}" ]; then
  echo "[fastprava] ERROR: DATABASE_URL is not set. FastPrava needs PostgreSQL:"
  echo "[fastprava]   DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME"
fi

python manage.py wait_for_db --timeout "${DB_WAIT_SECONDS:-90}" \
  || echo "[fastprava] WARNING: database is not reachable; see the hint above"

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

  # Data of the former SQLite deployment (SQLITE_PATH, default
  # /app/data/db.sqlite3) is copied once into the empty PostgreSQL database.
  # It does nothing when there is no such file or PostgreSQL already has users.
  if [ "${IMPORT_SQLITE:-1}" != "0" ]; then
    python manage.py import_sqlite --if-empty \
      || echo "[fastprava] WARNING: SQLite -> PostgreSQL import failed; see the log above"
  fi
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
