#!/bin/sh
# FastPrava container entrypoint.
#
# Hosting panels sometimes start the image with their own command and/or mount
# an empty volume over the SQLite database. That leaves the database without
# tables, so every API call (including login) fails with "no such table ...".
# This entrypoint makes startup deterministic:
#   1. pick a writable SQLite location,
#   2. restore the bundled seed database when the current one is empty,
#   3. apply migrations (with retries) before the server starts.
set -e

db_path="${SQLITE_PATH:-/app/db.sqlite3}"
seed_path="${SQLITE_SEED_PATH:-}"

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
      echo "[fastprava] database has no tables - restoring bundled seed database"
      cp -f "$seed_path" "$db_path"
    fi
  fi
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

exec "$@"
