"""Copy all data from the former PostgreSQL (or SQLite) database into MongoDB.

    LEGACY_DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME \
    MONGODB_URI=mongodb+srv://... python manage.py import_legacy

    # or an old SQLite file:
    python manage.py import_legacy --sqlite /path/db.sqlite3

The legacy database is only read. Integer primary keys become new ObjectIds;
every foreign key and many-to-many link is rewritten to the new ids. Run
``python manage.py migrate`` first. With ``--if-empty`` nothing happens when
MongoDB already has users, so the command is safe to run on every start.
"""

from collections import defaultdict

import dj_database_url
from bson import ObjectId
from django.apps import apps as django_apps
from django.apps.registry import Apps
from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connections, models

LEGACY_ALIAS = 'legacy'

# Rebuilt by Django itself, or not worth moving.
SKIPPED_APPS = {'contenttypes', 'sessions', 'admin'}
SKIPPED_MODELS = {'auth.permission'}
# Request metrics: can be very large and are only used for the last 24h.
LOG_MODELS = {'settings_monitoring.systemmonitoring'}

BATCH_SIZE = 500


def _legacy_field(field, legacy_columns):
    """Field for the read-only shadow model, or None when the column is gone."""
    if field.primary_key and field.column == '_id':
        # ObjectIdAutoField is stored in "_id"; SQL tables used "id".
        return models.BigIntegerField(primary_key=True, db_column='id')
    if field.column not in legacy_columns:
        return None
    if field.primary_key:
        return models.BigIntegerField(primary_key=True, db_column=field.column)
    if field.is_relation:
        # Raw integer id; mapped to the new ObjectId afterwards.
        return models.BigIntegerField(null=True, db_column=field.column)
    clone = field.clone()
    clone.db_column = field.column
    return clone


class Command(BaseCommand):
    help = "Eski PostgreSQL/SQLite bazasidagi barcha ma'lumotlarni MongoDB'ga ko'chiradi."

    def add_arguments(self, parser):
        parser.add_argument('--sqlite', help="Eski SQLite fayli (LEGACY_DATABASE_URL o'rniga).")
        parser.add_argument('--if-empty', action='store_true',
                            help="MongoDB'da foydalanuvchilar bo'lsa hech narsa qilmaydi.")
        parser.add_argument('--include-logs', action='store_true',
                            help="So'rov monitoringi jurnalini ham ko'chiradi.")

    def handle(self, *args, **options):
        self._configure_legacy(options['sqlite'])
        user_model = django_apps.get_model(settings.AUTH_USER_MODEL)
        if user_model.objects.exists():
            if options['if_empty']:
                self.stdout.write("[fastprava] MongoDB'da ma'lumot bor - import o'tkazib yuborildi.")
                return
            raise CommandError(
                "MongoDB bazasi bo'sh emas. Ma'lumotlar ikki marta ko'chmasligi uchun "
                "import faqat bo'sh bazaga qilinadi."
            )

        legacy = connections[LEGACY_ALIAS]
        try:
            legacy_tables = set(legacy.introspection.table_names())
        except Exception as exc:
            raise CommandError(f'Eski bazaga ulanib bo\'lmadi: {exc}') from exc

        targets = self._target_models(options['include_logs'], legacy_tables)
        shadow_apps = Apps()
        plans = []
        for model in targets:
            columns = {
                col.name for col in legacy.introspection.get_table_description(
                    legacy.cursor(), model._meta.db_table
                )
            }
            plans.append((model, self._shadow_model(model, columns, shadow_apps)))

        # Pass 1: a new ObjectId for every legacy row, so foreign keys can be
        # rewritten no matter in which order the tables are copied.
        id_map = defaultdict(dict)
        for model, shadow in plans:
            label = model._meta.label_lower
            for old_pk in shadow.objects.using(LEGACY_ALIAS).values_list('pk', flat=True).iterator():
                id_map[label][old_pk] = ObjectId()

        # Pass 2: copy the rows.
        totals = {}
        for model, shadow in plans:
            totals[model._meta.label] = self._copy_model(model, shadow, id_map)

        for model in targets:
            totals.update(self._copy_m2m(model, legacy_tables, id_map))

        for label, count in totals.items():
            if count:
                self.stdout.write(f'  {label}: {count}')
        self.stdout.write(self.style.SUCCESS(
            f"[fastprava] import tugadi: {sum(totals.values())} ta yozuv MongoDB'ga ko'chirildi."
        ))

    # ----------------------------------------------------------------- setup
    def _configure_legacy(self, sqlite_path):
        if sqlite_path:
            settings.DATABASES[LEGACY_ALIAS] = dj_database_url.parse(f'sqlite:///{sqlite_path}')
        elif LEGACY_ALIAS not in settings.DATABASES:
            raise CommandError(
                "LEGACY_DATABASE_URL o'rnatilmagan (postgresql://USER:PASSWORD@HOST:5432/DBNAME) "
                "yoki --sqlite /yol/db.sqlite3 bering."
            )
        connections.settings[LEGACY_ALIAS] = connections.configure_settings(
            settings.DATABASES
        )[LEGACY_ALIAS]
        if hasattr(connections._connections, LEGACY_ALIAS):
            delattr(connections._connections, LEGACY_ALIAS)

    def _target_models(self, include_logs, legacy_tables):
        targets = []
        for model in django_apps.get_models():
            meta = model._meta
            if meta.app_label in SKIPPED_APPS or meta.label_lower in SKIPPED_MODELS:
                continue
            if meta.label_lower in LOG_MODELS and not include_logs:
                continue
            if meta.proxy or not meta.managed or meta.db_table not in legacy_tables:
                continue
            targets.append(model)
        return targets

    def _shadow_model(self, model, columns, shadow_apps):
        attrs = {'__module__': __name__}
        for field in model._meta.concrete_fields:
            legacy_field = _legacy_field(field, columns)
            if legacy_field is not None:
                attrs[field.attname] = legacy_field
        attrs['Meta'] = type('Meta', (), {
            'app_label': 'legacy_import',
            'db_table': model._meta.db_table,
            'managed': False,
            'apps': shadow_apps,
        })
        return type(f'Legacy{model.__name__}', (models.Model,), attrs)

    # ------------------------------------------------------------------ copy
    def _copy_model(self, model, shadow, id_map):
        label = model._meta.label_lower
        legacy_attnames = {f.attname for f in shadow._meta.concrete_fields}
        relations = [
            f for f in model._meta.concrete_fields
            if f.is_relation and f.attname in legacy_attnames
        ]
        plain = [
            f for f in model._meta.concrete_fields
            if not f.is_relation and not f.primary_key and f.attname in legacy_attnames
        ]

        batch = []
        count = 0
        for row in shadow.objects.using(LEGACY_ALIAS).order_by('pk').iterator():
            values = {f.attname: getattr(row, f.attname) for f in plain}
            values[model._meta.pk.attname] = id_map[label][row.pk]
            for field in relations:
                old = getattr(row, field.attname)
                target = field.related_model._meta.label_lower
                new = id_map[target].get(old) if old is not None else None
                if old is not None and new is None:
                    self.stdout.write(
                        f'  ogohlantirish: {model._meta.label}#{row.pk}.{field.name} -> '
                        f'{target}#{old} topilmadi, bo\'sh qoldirildi'
                    )
                values[field.attname] = new
            batch.append(model(**values))
            if len(batch) >= BATCH_SIZE:
                count += self._save(model, batch)
                batch = []
        if batch:
            count += self._save(model, batch)
        return count

    def _save(self, model, batch):
        # auto_now / auto_now_add must keep the legacy timestamps.
        touched = []
        for field in model._meta.concrete_fields:
            if getattr(field, 'auto_now', False) or getattr(field, 'auto_now_add', False):
                touched.append((field, field.auto_now, field.auto_now_add))
                field.auto_now = field.auto_now_add = False
        try:
            model.objects.bulk_create(batch)
        finally:
            for field, auto_now, auto_now_add in touched:
                field.auto_now, field.auto_now_add = auto_now, auto_now_add
        return len(batch)

    def _copy_m2m(self, model, legacy_tables, id_map):
        counts = {}
        legacy = connections[LEGACY_ALIAS]
        qn = legacy.ops.quote_name
        for field in model._meta.local_many_to_many:
            through = field.remote_field.through
            if not through._meta.auto_created or through._meta.db_table not in legacy_tables:
                continue
            source = field.m2m_column_name()
            target = field.m2m_reverse_name()
            own_label = model._meta.label_lower
            target_label = field.related_model._meta.label_lower
            with legacy.cursor() as cursor:
                cursor.execute(
                    f'SELECT {qn(source)}, {qn(target)} FROM {qn(through._meta.db_table)}'
                )
                rows = cursor.fetchall()
            links = []
            for old_source, old_target in rows:
                new_source = id_map[own_label].get(old_source)
                new_target = id_map[target_label].get(old_target)
                if new_source and new_target:
                    links.append(through(**{
                        f'{field.m2m_field_name()}_id': new_source,
                        f'{field.m2m_reverse_field_name()}_id': new_target,
                    }))
            if links:
                through.objects.bulk_create(links, batch_size=BATCH_SIZE)
            counts[through._meta.label] = len(links)
        return counts
