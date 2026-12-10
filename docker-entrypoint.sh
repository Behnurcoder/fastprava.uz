#!/bin/sh
# FastPrava container entrypoint.
#
# Startup is deterministic and never resurrects deleted content:
#   1. pick a writable SQLite location,
#   2. optionally restore the bundled seed database - only when
#      RESTORE_SEED_DB=1 is set explicitly (default: off),
#   3. apply migrations (with retries) before the server starts.
#
# Restoring the seed database automatically is intentionally OFF: administrators
# delete demo users/lessons/signs from the live site, and a redeploy must not
# bring them back. Set RESTORE_SEED_DB=1 only on a brand new install.
set -e

db_path="${SQLITE_PATH:-/app/db.sqlite3}"
seed_path="${SQLITE_SEED_PATH:-}"
restore_seed="${RESTORE_SEED_DB:-0}"

seed_candidates="/opt/fastprava/db.seed.sqlite3 /app/db.seed.sqlite3"

if [ -z "$seed_path" ]; then
  for candidate in $seed_candidates; do
    if [ -f "$candidate" ]; then
      seed_path="$candidate"
      break
    fi
  done
fi

pick_dir() {
  dir="$(dirname "$1")"
  mkdir -p "$dir" 2>/dev/null || true
  if touch "$dir/.fp_write_test" 2>/dev/null; then
    rm -f "$dir/.fp_write_test"
    return 0
  fi
  return 1
}

if [ -z "${DATABASE_URL:-}" ]; then
  if ! pick_dir "$db_path" || { [ -e "$db_path" ] && [ ! -w "$db_path" ]; }; then
    echo "[fastprava] '$db_path' is not writable, using /tmp/fastprava/db.sqlite3"
    db_path="/tmp/fastprava/db.sqlite3"
    export SQLITE_PATH="$db_path"
    pick_dir "$db_path" || true
  fi

  # Docker creates a directory when a bind-mounted file is missing; SQLite
  # cannot open a directory as a database.
  if [ -d "$db_path" ]; then
    if ! rmdir "$db_path" 2>/dev/null; then
      echo "[fastprava] '$db_path' is a directory, using /tmp/fastprava/db.sqlite3"
      db_path="/tmp/fastprava/db.sqlite3"
      export SQLITE_PATH="$db_path"
      pick_dir "$db_path" || true
    fi
  fi

  case "$(printf '%s' "$restore_seed" | tr '[:upper:]' '[:lower:]')" in
    1|true|yes|on)
      if ! python - "$db_path" <<'PY'
import sqlite3
import sys

try:
    con = sqlite3.connect(sys.argv[1])
    row = con.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts_user'"
    ).fetchone()
    sys.exit(0 if row else 1)
except Exception:
    sys.exit(1)
PY
      then
        if [ -n "$seed_path" ] && [ -f "$seed_path" ]; then
          echo "[fastprava] database has no tables - restoring bundled seed database (RESTORE_SEED_DB=1)"
          cp -f "$seed_path" "$db_path"
        fi
      fi
      ;;
    *)
      echo "[fastprava] seed database restore is disabled (RESTORE_SEED_DB=$restore_seed)"
      ;;
  esac
fi

# PostgreSQL: wait until the database host resolves and accepts connections.
# Hosting panels often start the app before the database container.
if [ -n "${DATABASE_URL:-}" ]; then
  python manage.py wait_for_db --timeout "${DB_WAIT_SECONDS:-90}"     || echo "[fastprava] WARNING: database is not reachable; see the hint above"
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
fi

# ---------------------------------------------------------------------------
# SQLite -> PostgreSQL: on the first start with DATABASE_URL, copy the data of
# the old SQLite volume (SQLITE_PATH, default /app/data/db.sqlite3) into the
# still-empty PostgreSQL database. It does nothing once PostgreSQL has users,
# and never imports the bundled demo database. Disable with IMPORT_SQLITE=0.
# ---------------------------------------------------------------------------
if [ -n "${DATABASE_URL:-}" ] && [ "${IMPORT_SQLITE:-1}" != "0" ]; then
  python manage.py import_sqlite --if-empty     || echo "[fastprava] WARNING: SQLite -> PostgreSQL import failed; see the log above"
fi

# ---------------------------------------------------------------------------
# Telegram bot (long polling) — started once per container, supervised by a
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

# Migrations were applied above; skip the duplicate check in wsgi.py so
# gunicorn starts faster (set AUTO_MIGRATE=1 explicitly to keep it).
if [ "$attempt" -le 5 ]; then
  export AUTO_MIGRATE="${AUTO_MIGRATE:-0}"
fi

exec "$@"
