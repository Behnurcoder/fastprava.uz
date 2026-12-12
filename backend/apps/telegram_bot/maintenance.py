"""Maintenance mode: site banner + site toast + Telegram channel/users."""

from __future__ import annotations

import time
from datetime import timedelta

from django.conf import settings
from django.utils import timezone

from apps.settings_monitoring.models import SiteNotification, SiteSettings

from .api import TelegramAPI, TelegramError
from .emoji import premium_label, premium_tag
from .models import BotUser, TelegramSettings
from fastprava_core.mongo import get_singleton

MAINTENANCE_TEXT = {
    'uz': "Saytda texnik ishlar olib borilmoqda. Sayt vaqtincha ishlamaydi.",
    'ru': "На сайте ведутся технические работы. Сайт временно недоступен.",
    'en': "The site is undergoing maintenance and is temporarily unavailable.",
}

RESOLVED_TEXT = {
    'uz': "Texnik ishlar hal qilindi. Sayt yana ishlayapti!",
    'ru': "Технические работы завершены. Сайт снова работает!",
    'en': "Maintenance is complete. The site is back online!",
}

SITE_URL = getattr(settings, 'SITE_PUBLIC_URL', 'https://fastprava-uz.itc-host.uz').rstrip('/')


def _save_site_settings(enabled: bool, actor: str) -> None:
    site_settings = get_singleton(SiteSettings)
    translations = dict(site_settings.translations_json or {})
    maintenance = dict(translations.get('maintenance') or {})
    maintenance['enabled'] = bool(enabled)
    texts = MAINTENANCE_TEXT if enabled else RESOLVED_TEXT
    for lang, value in texts.items():
        maintenance[f'message_{lang}'] = value
    maintenance['color'] = '#f59e0b' if enabled else '#10b981'
    maintenance['updated_at'] = timezone.now().isoformat()
    maintenance['updated_by'] = actor
    translations['maintenance'] = maintenance
    site_settings.translations_json = translations
    site_settings.save(update_fields=['translations_json', 'updated_at'])


def _create_notification(enabled: bool) -> SiteNotification:
    # Only one live maintenance/resolved notice at a time.
    SiteNotification.objects.filter(
        kind__in=[SiteNotification.KIND_MAINTENANCE, SiteNotification.KIND_RESOLVED],
        is_active=True,
    ).update(is_active=False)

    texts = MAINTENANCE_TEXT if enabled else RESOLVED_TEXT
    notification = SiteNotification.objects.create(
        kind=SiteNotification.KIND_MAINTENANCE if enabled else SiteNotification.KIND_RESOLVED,
        message_uz=texts['uz'],
        message_ru=texts['ru'],
        message_en=texts['en'],
        expires_at=None if enabled else timezone.now() + timedelta(hours=24),
    )
    return notification


def apply_maintenance(enabled: bool, actor: str = 'Telegram bot') -> dict:
    _save_site_settings(enabled, actor)
    notification = _create_notification(enabled)
    return {
        'enabled': enabled,
        'texts': MAINTENANCE_TEXT if enabled else RESOLVED_TEXT,
        'notification_id': notification.id,
    }


def maintenance_broadcast_text(enabled: bool) -> str:
    settings_obj = TelegramSettings.load()
    title = premium_label(settings_obj, 'wrench', 'Texnik ishlar')
    state = premium_label(settings_obj, 'warning', 'Sayt vaqtincha ishlamaydi') if enabled \
        else premium_label(settings_obj, 'check', 'Sayt yana ishlayapti')
    body = MAINTENANCE_TEXT['uz'] if enabled else RESOLVED_TEXT['uz']
    footer = "Ma'lumot uchun: adminga murojaat qiling."
    if not enabled:
        footer = "FastPrava.uz jamoasi sizga yaxshi o'qish tilaydi!"
    return f'{title}\n\n{state}\n\n{body}\n\n<i>{footer}</i>'


def broadcast_text_to_telegram(api: TelegramAPI, text: str, *, include_admin: bool = True) -> dict:
    """Send a maintenance/announcement message to the channel and bot users."""
    settings_obj = TelegramSettings.load()
    sent = 0
    failed = 0

    reply_markup = {
        'inline_keyboard': [[
            {'text': '🌐 Saytni ochish', 'url': SITE_URL},
        ]]
    }

    if settings_obj.channel_id:
        try:
            api.send_message(settings_obj.channel_id, text, reply_markup=reply_markup)
            sent += 1
        except TelegramError:
            failed += 1

    query = BotUser.objects.filter(is_blocked=False)
    if not include_admin:
        query = query.filter(is_admin=False, is_superadmin=False)

    for user in query.iterator():
        try:
            api.send_message(user.telegram_id, text, reply_markup=reply_markup)
            sent += 1
        except TelegramError:
            failed += 1
        # Small delay keeps us well below Telegram's flood limits.
        time.sleep(0.05)

    return {'sent': sent, 'failed': failed}


def broadcast_maintenance(api: TelegramAPI, enabled: bool) -> dict:
    result = apply_maintenance(enabled, actor='Telegram bot')
    text = maintenance_broadcast_text(enabled)
    delivery = broadcast_text_to_telegram(api, text)
    result.update(delivery)
    return result


def maintenance_status() -> dict:
    site_settings = get_singleton(SiteSettings)
    translations = site_settings.translations_json if isinstance(site_settings.translations_json, dict) else {}
    maintenance = translations.get('maintenance') if isinstance(translations.get('maintenance'), dict) else {}
    return {
        'enabled': bool(maintenance.get('enabled')),
        'message_uz': maintenance.get('message_uz') or MAINTENANCE_TEXT['uz'],
        'updated_at': maintenance.get('updated_at'),
        'updated_by': maintenance.get('updated_by'),
    }


def create_site_notification(message_uz: str, message_ru: str = '', message_en: str = '') -> SiteNotification:
    return SiteNotification.objects.create(
        kind=SiteNotification.KIND_INFO,
        message_uz=message_uz,
        message_ru=message_ru,
        message_en=message_en,
        expires_at=timezone.now() + timedelta(days=3),
    )
