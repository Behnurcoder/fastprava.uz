"""App configs for MongoDB.

Django's contrib apps default to integer AutoField primary keys, which MongoDB
cannot generate. These configs switch them to ObjectIdAutoField; their
migrations live in ``mongo_migrations`` (see MIGRATION_MODULES in settings).
"""

from django.apps import AppConfig
from django.contrib.admin.apps import AdminConfig
from django.contrib.auth.apps import AuthConfig
from django.contrib.contenttypes.apps import ContentTypesConfig

OBJECT_ID_AUTO_FIELD = 'django_mongodb_backend.fields.ObjectIdAutoField'


class MongoAdminConfig(AdminConfig):
    default_auto_field = OBJECT_ID_AUTO_FIELD


class MongoAuthConfig(AuthConfig):
    default_auto_field = OBJECT_ID_AUTO_FIELD


class MongoContentTypesConfig(ContentTypesConfig):
    default_auto_field = OBJECT_ID_AUTO_FIELD


class CoreConfig(AppConfig):
    name = 'fastprava_core'
    default_auto_field = OBJECT_ID_AUTO_FIELD

    def ready(self):
        from .mongo import patch_rest_framework

        patch_rest_framework()
