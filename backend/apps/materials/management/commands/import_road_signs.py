"""Restore missing road signs from the old SQLite database.

    python manage.py import_road_signs [--sqlite /data/db.sqlite3] [--dry-run]

Existing signs are never changed or deleted; only missing ones are created.
"""

from django.core.management.base import BaseCommand

from apps.materials.legacy_import import import_road_signs


class Command(BaseCommand):
    help = 'Import missing road signs from an old SQLite database.'

    def add_arguments(self, parser):
        parser.add_argument('--sqlite', action='append', dest='paths', default=[])
        parser.add_argument('--dry-run', action='store_true')

    def handle(self, *args, **options):
        result = import_road_signs(
            paths=options['paths'] or None,
            dry_run=options['dry_run'],
        )
        if not result.get('success'):
            self.stderr.write(str(result.get('error')))
            return
        self.stdout.write(self.style.SUCCESS(
            f"Manba: {result['source']}\n"
            f"Eski bazada: {result['old_total']} ta\n"
            f"Qo'shildi: {result['imported']} ta\n"
            f"O'tkazib yuborildi (mavjud): {result['skipped']} ta\n"
            f"Rasm nusxalandi: {result['images_copied']} ta"
        ))
        for error in result.get('errors', []):
            self.stderr.write(error)
