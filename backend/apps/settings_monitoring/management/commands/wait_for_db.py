"""Wait until MongoDB (Atlas) accepts connections, with clear diagnostics.

The container entrypoint runs this before migrations, so a wrong connection
string or a missing Atlas IP allow-list entry shows up in the log at once.
"""

import time

from django.core.management.base import BaseCommand, CommandError
from django.db import connections


def _safe_host(uri: str) -> str:
    """Connection string without the password, for logs."""
    if '@' in uri:
        scheme, _, rest = uri.partition('://')
        return f"{scheme}://***@{rest.split('@', 1)[1]}"
    return uri


class Command(BaseCommand):
    help = "MongoDB ulanishga tayyor bo'lguncha kutadi."

    def add_arguments(self, parser):
        parser.add_argument('--timeout', type=int, default=90, help='Kutish vaqti (soniya).')
        parser.add_argument('--interval', type=float, default=3.0)

    def handle(self, *args, **options):
        connection = connections['default']
        host = _safe_host(connection.settings_dict.get('HOST') or '')
        name = connection.settings_dict.get('NAME')
        deadline = time.monotonic() + max(options['timeout'], 1)
        attempt = 0
        last_error = ''

        while True:
            attempt += 1
            try:
                connection.close()
                connection.ensure_connection()
                connection.connection.admin.command('ping')
                self.stdout.write(f'[fastprava] MongoDB {host} ({name}) is ready (attempt {attempt})')
                return
            except Exception as exc:  # pymongo raises its own error types
                text = str(exc).strip()
                last_error = text.splitlines()[0][:300] if text else repr(exc)
                connection.close()

            if time.monotonic() >= deadline:
                break
            if attempt == 1 or attempt % 5 == 0:
                self.stdout.write(f'[fastprava] waiting for MongoDB {host}: {last_error}')
            time.sleep(options['interval'])

        hint = (
            "MONGODB_URI ni tekshiring (mongodb+srv://USER:PASSWORD@CLUSTER/...). Atlas'da "
            "Network Access bo'limida server IP manzili (yoki 0.0.0.0/0) ruxsat etilgan, "
            "Database Access'da foydalanuvchi va parol to'g'ri bo'lishi kerak."
        )
        raise CommandError(f'MongoDB {host} is not reachable: {last_error}\n{hint}')
