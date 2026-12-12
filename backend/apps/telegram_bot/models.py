from django.conf import settings
from django.db import models
from django.utils import timezone


class TelegramSettings(models.Model):
    """Singleton with bot configuration that can be changed from the bot."""

    channel_id = models.CharField(max_length=64, blank=True, default='')
    channel_title = models.CharField(max_length=255, blank=True, default='')
    channel_url = models.CharField(max_length=500, blank=True, default='')
    required_channels = models.JSONField(default=list, blank=True)
    premium_emoji = models.JSONField(default=dict, blank=True)
    # Telegram does not expose real button colours; a coloured circle emoji is
    # used as the accent on buttons that do not already carry an emoji.
    button_color = models.CharField(max_length=20, default='green')
    # Bot token can also be stored here so shared hosting panels that cannot
    # pass environment variables still work. Read from the panel only; never
    # expose it through the API.
    bot_token = models.CharField(max_length=255, blank=True, default='')
    # Telegram IDs allowed to be bot superadmins. When set, nobody else can
    # claim the superadmin role on /start.
    superadmin_ids = models.JSONField(default=list, blank=True)
    # Runtime diagnostics used by the panel and the public /health endpoint.
    bot_username = models.CharField(max_length=255, blank=True, default='')
    last_poll_at = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True, default='')
    update_offset = models.BigIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = 'Telegram bot sozlamalari'
        verbose_name_plural = 'Telegram bot sozlamalari'

    @classmethod
    def load(cls):
        from fastprava_core.mongo import get_singleton

        return get_singleton(cls)

    def __str__(self):
        return 'Telegram bot sozlamalari'


class BotUser(models.Model):
    telegram_id = models.BigIntegerField(unique=True, db_index=True)
    username = models.CharField(max_length=255, blank=True, default='')
    first_name = models.CharField(max_length=255, blank=True, default='')
    last_name = models.CharField(max_length=255, blank=True, default='')
    language_code = models.CharField(max_length=16, blank=True, default='')
    phone_number = models.CharField(max_length=32, blank=True, default='')
    site_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='telegram_accounts',
    )
    is_admin = models.BooleanField(default=False)
    is_superadmin = models.BooleanField(default=False)
    is_blocked = models.BooleanField(default=False)
    state = models.CharField(max_length=64, blank=True, default='')
    state_data = models.JSONField(default=dict, blank=True)
    last_seen = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def display_name(self):
        name = ' '.join(part for part in [self.first_name, self.last_name] if part).strip()
        if name and self.username:
            return f'{name} (@{self.username})'
        if name:
            return name
        if self.username:
            return f'@{self.username}'
        return str(self.telegram_id)

    def is_bot_admin(self):
        return bool(self.is_admin or self.is_superadmin)

    def __str__(self):
        return f'{self.display_name()} [{self.telegram_id}]'

    def touch(self):
        self.last_seen = timezone.now()
        self.save(update_fields=['last_seen'])


class BotMessage(models.Model):
    DIRECTION_USER = 'USER'
    DIRECTION_ADMIN = 'ADMIN'
    DIRECTION_SYSTEM = 'SYSTEM'
    DIRECTION_CHOICES = [
        (DIRECTION_USER, 'Foydalanuvchi'),
        (DIRECTION_ADMIN, 'Admin'),
        (DIRECTION_SYSTEM, 'Tizim'),
    ]

    bot_user = models.ForeignKey(BotUser, on_delete=models.CASCADE, related_name='messages')
    admin = models.ForeignKey(
        BotUser,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name='sent_messages',
    )
    direction = models.CharField(max_length=10, choices=DIRECTION_CHOICES, default=DIRECTION_USER)
    text = models.TextField(blank=True, default='')
    caption = models.TextField(blank=True, default='')
    content_type = models.CharField(max_length=20, blank=True, default='text')
    file_id = models.CharField(max_length=255, blank=True, default='')
    telegram_message_id = models.BigIntegerField(null=True, blank=True)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f'[{self.direction}] {self.bot_user_id}: {self.text[:40]}'
