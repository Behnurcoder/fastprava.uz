"""
WSGI config for the FastPrava project.

Besides exposing the WSGI callable, this module keeps production containers
alive without manual commands:

* ``_prepare_sqlite`` picks a writable SQLite location so a read-only app
  directory cannot break the database. Restoring the bundled seed database is
  opt-in (``RESTORE_SEED_DB=1``) so deleted demo content never comes back on a
  redeploy.
* ``_auto_migrate`` applies pending migrations on startup.
* ``_bootstrap_superadmin`` can reset the superadmin password from env vars for
  panels that provide no shell access.

Disable migrations with ``AUTO_MIGRATE=0`` if you prefer to run them yourself.
"""

import os
import shutil
import sqlite3
import time
from pathlib import Path

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fastprava_core.settings')

from django.conf import settings  # noqa: E402


def _writable_dir(path: Path) -> bool:
    try:
        path.mkdir(parents=True, exist_ok=True)
        probe = path / '.fp_write_test'
        probe.write_text('', encoding='utf-8')
        probe.unlink(missing_ok=True)
        return True
    except OSError:
        return False


def _has_core_tables(db_path: Path) -> bool:
    try:
        with sqlite3.connect(str(db_path)) as connection:
            row = connection.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts_user'"
            ).fetchone()
        return row is not None
    except Exception:
        return False


def _prepare_sqlite():
    """Use a writable SQLite file; restore the bundled DB only when asked to."""
    if os.getenv('DATABASE_URL'):
        return

    db_name = settings.DATABASES['default'].get('NAME')
    if not db_name:
        return

    db_path = Path(str(db_name))
    if db_path.suffix.lower() not in ('.sqlite3', '.sqlite', '.db'):
        return

    fallback = Path('/tmp/fastprava') / 'db.sqlite3'

    if not _writable_dir(db_path.parent) or (db_path.exists() and not os.access(db_path, os.W_OK)):
        if _writable_dir(fallback.parent):
            print(f'[fastprava] {db_path} is not writable, using {fallback}')
            settings.DATABASES['default']['NAME'] = str(fallback)
            db_path = fallback

    # Docker creates a directory when a bind-mounted file is missing; SQLite
    # cannot open a directory as a database.
    if db_path.is_dir():
        try:
            db_path.rmdir()
        except OSError:
            if _writable_dir(fallback.parent):
                print(f'[fastprava] {db_path} is a directory, using {fallback}')
                settings.DATABASES['default']['NAME'] = str(fallback)
                db_path = fallback

    if _has_core_tables(db_path):
        return

    restore_seed = os.getenv('RESTORE_SEED_DB', '0').strip().lower()
    if restore_seed not in ('1', 'true', 'yes', 'on'):
        # Migrations will create a clean database. Never re-import demo content
        # that an administrator has deleted from the live site.
        return

    seed_candidates = [
        os.getenv('SQLITE_SEED_PATH', '').strip(),
        '/opt/fastprava/db.seed.sqlite3',
        '/app/db.seed.sqlite3',
        str(Path(__file__).resolve().parent.parent / 'db.seed.sqlite3'),
    ]
    for candidate in seed_candidates:
        if not candidate:
            continue
        seed = Path(candidate)
        if not seed.is_file():
            continue
        try:
            if seed.resolve() == db_path.resolve():
                continue
            shutil.copyfile(seed, db_path)
            print(f'[fastprava] restored seed database {seed} -> {db_path}')
            return
        except OSError as exc:
            print(f'[fastprava] could not restore seed database: {exc}')


_prepare_sqlite()

from django.core.wsgi import get_wsgi_application  # noqa: E402

application = get_wsgi_application()


def _init_persistent_storage():
    """On first boot with a persistent volume (e.g. /data/db.sqlite3), copy the
    bundled starter SQLite DB if the target file does not exist yet, and ensure
    MEDIA_ROOT directory exists."""
    try:
        from django.conf import settings
        import shutil

        os.makedirs(settings.MEDIA_ROOT, exist_ok=True)
        db_cfg = settings.DATABASES.get('default', {})
        if db_cfg.get('ENGINE') == 'django.db.backends.sqlite3':
            target = str(db_cfg.get('NAME', ''))
            starter = str(settings.BASE_DIR / 'db.sqlite3')
            if target and target != starter and not os.path.exists(target) and os.path.exists(starter):
                os.makedirs(os.path.dirname(target), exist_ok=True)
                shutil.copy2(starter, target)
    except Exception as exc:
        print(f'[fastprava] persistent storage init skipped: {exc}')


_init_persistent_storage()


def _auto_migrate():
    """Apply pending migrations automatically on startup (with retries)."""
    if os.getenv('AUTO_MIGRATE', '1').strip().lower() in ('0', 'false', 'no'):
        return

    from django.core.management import call_command

    for attempt in range(1, 6):
        try:
            call_command('migrate', interactive=False, verbosity=0)
            return
        except Exception as exc:  # never break startup
            print(f'[fastprava] auto-migrate failed (attempt {attempt}/5): {exc}')
            time.sleep(3)


_auto_migrate()


def _bootstrap_superadmin():
    username = os.getenv('BOOTSTRAP_SUPERADMIN_USERNAME', '').strip()
    password = os.getenv('BOOTSTRAP_SUPERADMIN_PASSWORD', '')
    if not username or len(password) < 6:
        try:
            from apps.accounts.models import User

            if not User.objects.exists():
                print(
                    '[fastprava] database has no users. Set '
                    'BOOTSTRAP_SUPERADMIN_USERNAME and BOOTSTRAP_SUPERADMIN_PASSWORD '
                    'in the panel environment to create the first superadmin.'
                )
        except Exception:
            pass
        return

    try:
        from apps.accounts.models import User, UserRole

        user, _ = User.objects.get_or_create(username=username)
        user.set_password(password)
        user.role = UserRole.SUPERADMIN
        user.is_active = True
        user.is_staff = True
        user.is_superuser = True
        user.save()
        print(f'[fastprava] bootstrap superadmin ready: {username}')
    except Exception as exc:
        print(f'[fastprava] bootstrap superadmin failed: {exc}')


_bootstrap_superadmin()
