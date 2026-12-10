"""Copy all data from an old SQLite database into the configured database.

Used once when moving FastPrava from SQLite to PostgreSQL:

    DATABASE_URL=postgresql://... python manage.py migrate
    DATABASE_URL=postgresql://... python manage.py import_sqlite /path/db.sqlite3

The SQLite file is never modified: it is copied to a temporary file, migrated
to the current schema there, dumped and loaded into the default database in a
single transaction. loaddata also resets PostgreSQL id sequences.
"""

import os
import shutil
import sqlite3
import tempfile
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connections

LEGACY_ALIAS = 'legacy_sqlite'

# Rebuilt by Django itself, or not worth moving.
ALWAYS_EXCLUDED = [
    'contenttypes',
    'auth.permission',
    'sessions',
]
# Request metrics: can be very large and are only used for the last 24h.
LOG_MODELS = ['settings_monitoring.systemmonitoring']


def default_sqlite_candidates(include_bundled):
    """Where the live SQLite database used to be kept.

    Locally, backend/db.sqlite3 holds demo content, so automatic imports
    (--if-empty) skip it. Inside the container (/app) that path only exists
    when the hosting panel copied the previous container's live database in
    (the image itself never ships SQLite files), so it is a real candidate.
    """
    candidates = [
        os.getenv('SQLITE_PATH', '').strip(),
        '/app/data/db.sqlite3',
        '/data/db.sqlite3',
    ]
    bundled = Path(settings.BASE_DIR) / 'db.sqlite3'
    if include_bundled or Path(settings.BASE_DIR).as_posix() == '/app':
        candidates.append(str(bundled))
    unique = []
    for candidate in candidates:
        if candidate and candidate not in unique:
            unique.append(candidate)
    return [Path(c) for c in unique]


# Columns that show when a database was last used; the newest one wins.
ACTIVITY_QUERIES = [
    'SELECT MAX(last_login) FROM accounts_user',
    'SELECT MAX(date_joined) FROM accounts_user',
    'SELECT MAX(created_at) FROM accounts_auditlog',
    'SELECT MAX(login_time) FROM attendance_attendance',
    'SELECT MAX(started_at) FROM tests_quiz_testattempt',
]


def last_activity(path):
    """Newest activity timestamp (ISO text) in a FastPrava SQLite file, or ''."""
    try:
        con = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
    except sqlite3.Error:
        return ''
    newest = ''
    try:
        for query in ACTIVITY_QUERIES:
            try:
                value = con.execute(query).fetchone()[0]
            except sqlite3.Error:
                continue
            if value and str(value) > newest:
                newest = str(value)
    finally:
        con.close()
    return newest


class Command(BaseCommand):
    help = "SQLite bazadagi barcha ma'lumotlarni joriy (PostgreSQL) bazaga ko'chiradi."

    def add_arguments(self, parser):
        parser.add_argument('sqlite_path', nargs='?', help='SQLite fayl yo\'li')
        parser.add_argument(
            '--if-empty', action='store_true',
            help="Maqsad bazada foydalanuvchi bo'lsa, hech narsa qilmaydi (avtomatik deploy uchun).",
        )
        parser.add_argument(
            '--include-logs', action='store_true',
            help="So'rov monitoring loglarini (SystemMonitoring) ham ko'chiradi.",
        )

    def handle(self, *args, **options):
        target = connections['default']
        if target.vendor == 'sqlite':
            raise CommandError(
                "Joriy baza SQLite. Avval DATABASE_URL ni PostgreSQL ga sozlang."
            )

        source = self._resolve_source(options.get('sqlite_path'), include_bundled=not options['if_empty'])
        if source is None:
            if options['if_empty']:
                self.stdout.write('[import_sqlite] SQLite fayl topilmadi - o\'tkazib yuborildi.')
                return
            raise CommandError('SQLite fayl topilmadi. Yo\'lini argument sifatida bering.')

        from apps.accounts.models import User

        if User.objects.using('default').exists():
            if options['if_empty']:
                self.stdout.write(
                    "[import_sqlite] PostgreSQL bazada allaqachon ma'lumot bor - o'tkazib yuborildi."
                )
                return
            raise CommandError(
                "PostgreSQL bazada foydalanuvchilar bor. Ma'lumotlar ustma-ust tushmasligi "
                "uchun import faqat bo'sh bazaga qilinadi."
            )

        workdir = Path(tempfile.mkdtemp(prefix='fastprava-import-'))
        try:
            legacy_copy = workdir / 'legacy.sqlite3'
            shutil.copyfile(source, legacy_copy)
            self._register_legacy(legacy_copy)

            if not self._has_users_table():
                if options['if_empty']:
                    self.stdout.write('[import_sqlite] SQLite faylda jadvallar yo\'q - o\'tkazib yuborildi.')
                    return
                raise CommandError(f'{source} FastPrava bazasi emas (accounts_user jadvali yo\'q).')

            self.stdout.write(f'[import_sqlite] manba: {source}')
            call_command('migrate', database=LEGACY_ALIAS, interactive=False, verbosity=0)

            exclude = list(ALWAYS_EXCLUDED)
            if not options['include_logs']:
                exclude += LOG_MODELS

            dump_file = workdir / 'data.json'
            # Write the dump as UTF-8 explicitly: dumpdata's own `output`
            # uses the locale encoding (cp1252 on Windows), which cannot hold
            # Uzbek/Cyrillic text.
            with open(dump_file, 'w', encoding='utf-8') as stream:
                call_command(
                    'dumpdata',
                    database=LEGACY_ALIAS,
                    natural_foreign=True,
                    exclude=exclude,
                    indent=None,
                    verbosity=0,
                    stdout=stream,
                )
            # loaddata runs in one transaction and resets id sequences.
            call_command('loaddata', str(dump_file), database='default', verbosity=1)
            self.stdout.write(self.style.SUCCESS(
                "[import_sqlite] ma'lumotlar PostgreSQL bazaga muvaffaqiyatli ko'chirildi."
            ))
        finally:
            if LEGACY_ALIAS in connections.settings:
                connections[LEGACY_ALIAS].close()
                del connections.settings[LEGACY_ALIAS]
            shutil.rmtree(workdir, ignore_errors=True)

    def _resolve_source(self, explicit, include_bundled):
        if explicit:
            path = Path(explicit)
            if not path.is_file():
                raise CommandError(f'Fayl topilmadi: {path}')
            return path
        found = [
            candidate for candidate in default_sqlite_candidates(include_bundled)
            if candidate.is_file() and candidate.stat().st_size > 0
        ]
        if not found:
            return None
        # Several copies can exist (panel volume, copied container file):
        # take the one that was used most recently.
        ranked = sorted(found, key=last_activity, reverse=True)
        for candidate in found:
            self.stdout.write(
                f'[import_sqlite] nomzod: {candidate} '
                f'({candidate.stat().st_size // 1024} KB, oxirgi faollik: {last_activity(candidate) or "-"})'
            )
        return ranked[0]

    def _register_legacy(self, path):
        configured = connections.configure_settings({
            'default': connections.settings['default'],
            LEGACY_ALIAS: {'ENGINE': 'django.db.backends.sqlite3', 'NAME': str(path)},
        })
        connections.settings[LEGACY_ALIAS] = configured[LEGACY_ALIAS]

    def _has_users_table(self):
        with connections[LEGACY_ALIAS].cursor() as cursor:
            cursor.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts_user'"
            )
            return cursor.fetchone() is not None
