"""Wait until the database accepts connections, with clear diagnostics.

The container entrypoint runs this before migrations. Hosting panels often
start the app before the database container, so the database host name is
not resolvable for the first seconds ("could not translate host name").
"""

import socket
import time

from django.core.management.base import BaseCommand, CommandError
from django.db import connections
from django.db.utils import OperationalError


class Command(BaseCommand):
    help = "Ma'lumotlar bazasi ulanishga tayyor bo'lguncha kutadi."

    def add_arguments(self, parser):
        parser.add_argument('--timeout', type=int, default=90, help='Kutish vaqti (soniya).')
        parser.add_argument('--interval', type=float, default=3.0)

    def handle(self, *args, **options):
        connection = connections['default']
        if connection.vendor == 'sqlite':
            return

        host = connection.settings_dict.get('HOST') or 'localhost'
        port = int(connection.settings_dict.get('PORT') or 5432)
        deadline = time.monotonic() + max(options['timeout'], 1)
        attempt = 0
        last_error = ''

        while True:
            attempt += 1
            stage = 'dns'
            try:
                socket.getaddrinfo(host, port)
                stage = 'connect'
                connection.close()
                connection.ensure_connection()
                connection.close()
                self.stdout.write(f'[fastprava] database {host}:{port} is ready (attempt {attempt})')
                return
            except (socket.gaierror, OperationalError, OSError) as exc:
                last_error = str(exc).strip().splitlines()[0] if str(exc).strip() else repr(exc)
                connection.close()

            if time.monotonic() >= deadline:
                break
            if attempt == 1 or attempt % 5 == 0:
                self.stdout.write(
                    f'[fastprava] waiting for database {host}:{port} ({stage}): {last_error}'
                )
            time.sleep(options['interval'])

        if stage == 'dns':
            hint = (
                f"'{host}' host nomi topilmadi. Ilova va baza bir Docker tarmog'ida emas "
                "yoki baza ishlamayapti. Hosting panelidagi bazaning TASHQI (public) "
                "host:port qiymatini DATABASE_URL ga yozing yoki ilovani baza bilan bir "
                "tarmoqqa ulang (docs/ITC_HOST_DEPLOY.md)."
            )
        else:
            hint = "Host topildi, lekin ulanib bo'lmadi: login/parol, port yoki DB_SSLMODE ni tekshiring."
        raise CommandError(f'Database {host}:{port} is not reachable: {last_error}\n{hint}')
