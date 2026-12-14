"""Restore road signs from an old SQLite database into the current database.

The project moved to MongoDB. The automatic ``import_legacy --if-empty`` step
is skipped whenever the new database already has users, so old road signs can
be left behind. This helper copies only missing signs (deduplicated by number
and name) and never deletes or overwrites existing data.
"""

from __future__ import annotations

import shutil
import sqlite3
from pathlib import Path

from django.conf import settings

from .models import RoadSign, SignCategory

DEFAULT_CANDIDATES = [
    '/data/db.sqlite3',
    '/app/data/db.sqlite3',
    '/app/db.sqlite3',
    str(Path(settings.BASE_DIR) / 'db.sqlite3'),
    str(Path(settings.BASE_DIR).parent / 'db.sqlite3'),
]

_FIELDS = [
    'sign_number', 'name_uz', 'name_ru', 'name_en', 'image_url', 'category',
    'purpose_uz', 'purpose_ru', 'purpose_en',
    'description_uz', 'description_ru', 'description_en', 'is_active',
]


def _find_database(paths=None):
    for candidate in (paths or DEFAULT_CANDIDATES):
        if candidate and Path(candidate).is_file():
            return Path(candidate)
    return None


def _valid_category(value):
    value = (value or '').strip()
    return value if value in SignCategory.values else SignCategory.WARNING


def import_road_signs(paths=None, dry_run=False):
    """Import missing road signs. Returns a JSON-serialisable stats dict."""
    db_path = _find_database(paths)
    if not db_path:
        return {'success': False, 'error': 'Eski SQLite baza topilmadi.', 'tried': paths or DEFAULT_CANDIDATES}

    try:
        connection = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)
        connection.row_factory = sqlite3.Row
        tables = [r[0] for r in connection.execute(
            "select name from sqlite_master where type='table'"
        )]
        if 'materials_roadsign' not in tables:
            return {'success': False, 'error': 'Eski bazada materials_roadsign jadvali yo‘q.'}
        old_rows = [dict(row) for row in connection.execute(
            'select * from materials_roadsign'
        )]
    except Exception as exc:
        return {'success': False, 'error': f'Eski bazani o‘qishda xatolik: {exc}'}
    finally:
        try:
            connection.close()
        except Exception:
            pass

    existing = {
        (row['sign_number'].strip(), row['name_uz'].strip())
        for row in RoadSign.objects.values('sign_number', 'name_uz')
    }

    created = 0
    skipped = 0
    images_copied = 0
    errors = []
    media_root = Path(settings.MEDIA_ROOT)

    for row in old_rows:
        number = str(row.get('sign_number') or '').strip()
        name = str(row.get('name_uz') or '').strip()
        if not number or not name:
            skipped += 1
            continue
        if (number, name) in existing:
            skipped += 1
            continue

        values = {}
        for field in _FIELDS:
            value = row.get(field)
            values[field] = value.strip() if isinstance(value, str) else value
        values['sign_number'] = number
        values['name_uz'] = name
        values['category'] = _valid_category(values.get('category'))
        values['is_active'] = bool(values.get('is_active', True))

        image_name = str(row.get('sign_image') or '').strip()
        if image_name:
            candidates = [
                media_root / image_name,
                db_path.parent / 'media' / image_name,
                db_path.parent / 'road_signs' / Path(image_name).name,
            ]
            source = next((p for p in candidates if p.is_file()), None)
            if source:
                target = media_root / Path(image_name).name
                target.parent.mkdir(parents=True, exist_ok=True)
                if not target.exists():
                    try:
                        shutil.copy2(source, target)
                        images_copied += 1
                    except Exception as exc:
                        errors.append(f'{number}: rasm nusxalanmadi ({exc})')
                values['sign_image'] = f"road_signs/{Path(image_name).name}"
            elif values.get('image_url'):
                values['sign_image'] = None
            else:
                values['sign_image'] = None
        else:
            values['sign_image'] = None

        if not dry_run:
            try:
                RoadSign.objects.create(**values)
                created += 1
                existing.add((number, name))
            except Exception as exc:
                errors.append(f'{number}: {exc}')
        else:
            created += 1

    return {
        'success': True,
        'dry_run': bool(dry_run),
        'source': str(db_path),
        'old_total': len(old_rows),
        'imported': created,
        'skipped': skipped,
        'images_copied': images_copied,
        'errors': errors[:20],
    }
