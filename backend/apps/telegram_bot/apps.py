from django.apps import AppConfig


class TelegramBotConfig(AppConfig):
    default_auto_field = 'django_mongodb_backend.fields.ObjectIdAutoField'
    name = 'apps.telegram_bot'
    verbose_name = 'Telegram bot'
