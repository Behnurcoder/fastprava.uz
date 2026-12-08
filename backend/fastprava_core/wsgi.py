"""
WSGI config for the FastPrava project.

Besides exposing the WSGI callable, this module supports a one-time
superadmin password bootstrap for shared hosting panels that provide
environment variables but no shell/terminal access.

Set these environment variables in the hosting panel, then restart:

    BOOTSTRAP_SUPERADMIN_USERNAME=superadmin
    BOOTSTRAP_SUPERADMIN_PASSWORD=<new strong password>

The password is only taken from the environment and is never stored in
the source code. Remove the variables after logging in (or leave them if
you want every restart to enforce the same password).
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'fastprava_core.settings')

application = get_wsgi_application()


def _auto_migrate():
    """Apply pending migrations automatically on startup.

    Shared hosting deploys often only pull + restart; without migrations the
    new columns/tables are missing and endpoints fail with 500 errors (e.g.
    AI settings). Running migrate here keeps the database in sync with the
    code. Disable with AUTO_MIGRATE=0 in the environment.
    """
    if os.getenv('AUTO_MIGRATE', '1').strip().lower() in ('0', 'false', 'no'):
        return
    try:
        from django.core.management import call_command

        call_command('migrate', interactive=False, verbosity=0)
    except Exception as exc:  # never break startup
        print(f'[fastprava] auto-migrate skipped: {exc}')


_auto_migrate()


def _bootstrap_superadmin():
    username = os.getenv('BOOTSTRAP_SUPERADMIN_USERNAME', '').strip()
    password = os.getenv('BOOTSTRAP_SUPERADMIN_PASSWORD', '')
    if not username or len(password) < 6:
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
    except Exception:
        # Never break application startup because of the optional bootstrap.
        pass


_bootstrap_superadmin()
