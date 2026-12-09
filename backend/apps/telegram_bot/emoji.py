"""Premium (custom) emoji helpers.

Telegram Bot API supports custom emoji inside HTML messages:

    <tg-emoji emoji-id="5368324170671202286">👍</tg-emoji>

Custom emoji require the bot to have access to the emoji pack. If Telegram
rejects the entity, the engine automatically retries the same message without
custom emoji, so the bot never breaks.
"""

from __future__ import annotations

import html
import re
from typing import Any

DEFAULT_EMOJI = {
    'wave': '👋',
    'home': '🏠',
    'gear': '⚙️',
    'wrench': '🛠',
    'bell': '🔔',
    'megaphone': '📣',
    'users': '👥',
    'crown': '👑',
    'shield': '🛡',
    'user': '👤',
    'chat': '💬',
    'inbox': '📥',
    'send': '📨',
    'check': '✅',
    'cross': '❌',
    'warning': '⚠️',
    'rocket': '🚀',
    'chart': '📊',
    'globe': '🌐',
    'link': '🔗',
    'star': '⭐',
    'fire': '🔥',
    'sparkles': '✨',
    'telegram': '✈️',
}

_PREMIUM_TAG_RE = re.compile(r'<tg-emoji\b[^>]*>(.*?)</tg-emoji>', re.IGNORECASE | re.DOTALL)
_HTML_TAG_RE = re.compile(r'<[^>]+>')


def h(value: Any) -> str:
    """Escape user-provided text for HTML parse mode."""
    return html.escape(str(value or ''), quote=False)


def premium_tag(settings_obj, name: str) -> str:
    fallback = DEFAULT_EMOJI.get(name, '•')
    mapping = getattr(settings_obj, 'premium_emoji', None) or {}
    entry = mapping.get(name) if isinstance(mapping, dict) else None
    if not isinstance(entry, dict):
        return fallback
    custom_id = str(entry.get('id') or '').strip()
    if not custom_id:
        return fallback
    symbol = str(entry.get('fallback') or fallback).strip() or fallback
    return f'<tg-emoji emoji-id="{h(custom_id)}">{h(symbol)}</tg-emoji>'


def premium_label(settings_obj, name: str, text: str) -> str:
    return f'{premium_tag(settings_obj, name)} {h(text)}'


def strip_premium_tags(text: str) -> str:
    return _PREMIUM_TAG_RE.sub(r'\1', text or '')


def plain_text(text: str) -> str:
    """Best-effort plain text for retry when Telegram rejects HTML entities."""
    cleaned = _HTML_TAG_RE.sub('', strip_premium_tags(text or ''))
    return html.unescape(cleaned).strip()


def utf16_slice(text: str, offset: int, length: int) -> str:
    """Slice a Telegram entity range (UTF-16 code units) from Python text."""
    encoded = (text or '').encode('utf-16-le')
    start = max(0, offset) * 2
    end = start + max(0, length) * 2
    return encoded[start:end].decode('utf-16-le', errors='ignore')


def extract_custom_emoji(message: dict[str, Any]) -> tuple[str, str] | None:
    """Return (custom_emoji_id, fallback_symbol) from a message, if present."""
    text = message.get('text') or message.get('caption') or ''
    entities = message.get('entities') or message.get('caption_entities') or []
    for entity in entities:
        if entity.get('type') != 'custom_emoji':
            continue
        custom_id = str(entity.get('custom_emoji_id') or '').strip()
        if not custom_id:
            continue
        fallback = utf16_slice(text, int(entity.get('offset', 0)), int(entity.get('length', 0))).strip()
        if not fallback:
            fallback = '⭐'
        return custom_id, fallback
    return None


def content_type(message: dict[str, Any]) -> str:
    if message.get('photo'):
        return 'photo'
    if message.get('video'):
        return 'video'
    if message.get('animation'):
        return 'animation'
    if message.get('document'):
        return 'document'
    if message.get('audio'):
        return 'audio'
    if message.get('voice'):
        return 'voice'
    if message.get('video_note'):
        return 'video_note'
    if message.get('sticker'):
        return 'sticker'
    return 'text'


def file_id(message: dict[str, Any]) -> str:
    for key in ('photo', 'video', 'animation', 'document', 'audio', 'voice', 'video_note', 'sticker'):
        value = message.get(key)
        if isinstance(value, list) and value:
            return str(value[-1].get('file_id') or '')
        if isinstance(value, dict):
            return str(value.get('file_id') or '')
    return ''


def message_text(message: dict[str, Any]) -> str:
    return (
        message.get('text')
        or message.get('caption')
        or ''
    ).strip()
