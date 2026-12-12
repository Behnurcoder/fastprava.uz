from django.apps import AppConfig

class SettingsMonitoringConfig(AppConfig):
    default_auto_field = 'django_mongodb_backend.fields.ObjectIdAutoField'
    name = 'apps.settings_monitoring'
