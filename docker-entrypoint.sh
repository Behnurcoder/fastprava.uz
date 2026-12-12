#!/bin/sh
# FastPrava container entrypoint.
#
#   1. wait for MongoDB Atlas (MONGODB_URI),
#   2. apply migrations (with retries; creates collections and indexes),
#   3. one time only: copy the old PostgreSQL/SQLite data into the still-empty
#      MongoDB database when LEGACY_DATABASE_URL is set (IMPORT_LEGACY=0
#      disables it),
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

  # One-time move of the old PostgreSQL data. Does nothing when MongoDB
  # already has users, so it is safe on every start.
  if [ -n "${LEGACY_DATABASE_URL:-}" ] && [ "${IMPORT_LEGACY:-1}" != "0" ]; then
    python manage.py import_legacy --if-empty \
      || echo "[fastprava] WARNING: PostgreSQL -> MongoDB import failed; see the log above"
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
