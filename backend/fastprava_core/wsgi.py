"""
WSGI config for the FastPrava project (PostgreSQL).

Besides exposing the WSGI callable, this module keeps production containers
alive without manual commands:

* ``_auto_migrate`` applies pending migrations on startup (the Docker
  entrypoint already does this and sets AUTO_MIGRATE=0).
* ``_bootstrap_superadmin`` can reset the superadmin password from env vars for
  panels that provide no shell access.
"""

import os
import time

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fastprava_core.settings')

from django.core.wsgi import get_wsgi_application  # noqa: E402

application = get_wsgi_application()


def _ensure_media_root():
    try:
        from django.conf import settings

        os.makedirs(settings.MEDIA_ROOT, exist_ok=True)
    except Exception as exc:
        print(f'[fastprava] media directory init skipped: {exc}')


_ensure_media_root()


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


def _ensure_telegram_bot():
    """Keep the long-polling bot alive on WSGI/shared hosting too."""
    try:
        from apps.telegram_bot.bootstrap import ensure_worker

        ensure_worker()
    except Exception as exc:  # never break site startup
        print(f'[fastprava] telegram bot auto-start skipped: {exc}')


_ensure_telegram_bot()
