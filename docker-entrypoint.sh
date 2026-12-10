#!/bin/sh
# FastPrava container entrypoint.
#
#   1. choose the database: PostgreSQL (DATABASE_URL) or, temporarily, SQLite,
#   2. apply migrations (with retries),
#   3. on PostgreSQL, one time only: copy the newest SQLite data into the
#      still-empty database (IMPORT_SQLITE=0 disables it),
#   4. start the Telegram bot worker and the web server.
#
# DB_BACKEND: auto (default) | postgres | sqlite
#   auto - use PostgreSQL; if it cannot be reached and this site has never run
#          on PostgreSQL, fall back to SQLite on the persistent volume
#          (/data/db.sqlite3). Once PostgreSQL has been used, a marker file
#          blocks the fallback so data never splits between two databases.
set -e

backend="$(printf '%s' "${DB_BACKEND:-auto}" | tr '[:upper:]' '[:lower:]')"
marker_dir="/data"
[ -d "$marker_dir" ] || marker_dir="/app/data"
pg_marker="$marker_dir/.fastprava-postgres"

use_sqlite() {
  export DB_BACKEND=sqlite
  backend=sqlite
}

if [ "$backend" != "sqlite" ]; then
  can_fallback=0
  if [ "$backend" = "auto" ] && [ ! -f "$pg_marker" ]; then
    can_fallback=1
  fi

  if [ -z "${DATABASE_URL:-}" ] && [ -z "${DB_HOST:-}" ]; then
    if [ "$can_fallback" = "1" ]; then
      echo "[fastprava] DATABASE_URL is not set - using SQLite for now"
      use_sqlite
    else
      echo "[fastprava] ERROR: DATABASE_URL is not set (postgresql://USER:PASSWORD@HOST:5432/DBNAME)"
    fi
  else
    if [ "$can_fallback" = "1" ]; then
      wait_seconds="${DB_WAIT_SECONDS:-15}"
    else
      wait_seconds="${DB_WAIT_SECONDS:-90}"
    fi
    if python manage.py wait_for_db --timeout "$wait_seconds"; then
      export DB_BACKEND=postgres
      backend=postgres
    elif [ "$can_fallback" = "1" ]; then
      echo "[fastprava] WARNING: PostgreSQL is not reachable - running on SQLite for now."
      echo "[fastprava] Link the database to this app in the panel; the next deploy moves the data to PostgreSQL."
      use_sqlite
    else
      echo "[fastprava] WARNING: database is not reachable; see the hint above"
    fi
  fi
fi

if [ "$backend" = "sqlite" ]; then
  python manage.py prepare_sqlite \
    || echo "[fastprava] WARNING: prepare_sqlite failed; see the log above"
fi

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

  if [ "$backend" != "sqlite" ]; then
    # The newest SQLite data (live /data/db.sqlite3 or the panel's copy of
    # /app/db.sqlite3) is copied once into the empty PostgreSQL database.
    # It does nothing when PostgreSQL already has users.
    if [ "${IMPORT_SQLITE:-1}" != "0" ]; then
      python manage.py import_sqlite --if-empty \
        || echo "[fastprava] WARNING: SQLite -> PostgreSQL import failed; see the log above"
    fi
    mkdir -p "$marker_dir" 2>/dev/null || true
    touch "$pg_marker" 2>/dev/null || true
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
