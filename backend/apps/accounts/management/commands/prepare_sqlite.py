"""Put the most recently used SQLite database at the configured location.

Used by the container entrypoint in temporary SQLite mode (DB_BACKEND=sqlite).
The hosting panel copies the previous container's /app/db.sqlite3 into every
new container, while the persistent volume keeps /data/db.sqlite3. Whichever
copy was used last becomes the live database; a replaced file is kept as a
timestamped backup next to it, never deleted.
"""

import shutil
import time
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand

from .import_sqlite import default_sqlite_candidates, last_activity


class Command(BaseCommand):
    help = "SQLite rejimida eng oxirgi ishlatilgan SQLite faylini doimiy diskka joylaydi."

    def handle(self, *args, **options):
        db = settings.DATABASES['default']
        if db['ENGINE'] != 'django.db.backends.sqlite3':
            self.stdout.write('[prepare_sqlite] SQLite rejimi emas - o\'tkazib yuborildi.')
            return

        target = Path(str(db['NAME']))
        target.parent.mkdir(parents=True, exist_ok=True)

        candidates = []
        for path in [target, *default_sqlite_candidates(include_bundled=False)]:
            if path.is_file() and path.stat().st_size > 0 and path not in candidates:
                candidates.append(path)
        if not candidates:
            self.stdout.write(f'[prepare_sqlite] SQLite fayl yo\'q - yangi baza yaratiladi: {target}')
            return

        activity = {path: last_activity(path) for path in candidates}
        for path in candidates:
            self.stdout.write(
                f'[prepare_sqlite] nomzod: {path} ({path.stat().st_size // 1024} KB, '
                f'oxirgi faollik: {activity[path] or "-"})'
            )
        newest = max(candidates, key=lambda path: activity[path])

        if newest == target or (target.is_file() and activity[newest] <= activity[target]):
            self.stdout.write(f'[prepare_sqlite] ishlatiladi: {target}')
            return

        if target.is_file():
            backup = target.with_name(f'{target.name}.bak-{time.strftime("%Y%m%d-%H%M%S")}')
            shutil.copy2(target, backup)
            self.stdout.write(f'[prepare_sqlite] eski fayl zaxiralandi: {backup}')
        for suffix in ('-wal', '-shm', '-journal'):
            stale = target.with_name(target.name + suffix)
            if stale.exists():
                stale.unlink()
        shutil.copy2(newest, target)
        self.stdout.write(f'[prepare_sqlite] {newest} -> {target} ko\'chirildi va ishlatiladi.')
