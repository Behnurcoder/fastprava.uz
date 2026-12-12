"""Telegram bot engine: menus, maintenance, support inbox, admins and channels."""

from __future__ import annotations

import html
import logging
import re
import time
import traceback

from django.conf import settings
from django.db.models import Q
from django.utils import timezone

from apps.accounts.models import AdminPermission, User, UserRole
from apps.settings_monitoring.models import SiteSettings

from .api import TelegramAPI, TelegramError, default_token
from .emoji import (
    DEFAULT_EMOJI,
    content_type,
    extract_custom_emoji,
    file_id,
    h,
    message_text,
    plain_text,
    premium_label,
    premium_tag,
)
from .maintenance import (
    MAINTENANCE_TEXT,
    RESOLVED_TEXT,
    apply_maintenance,
    broadcast_maintenance,
    create_site_notification,
    maintenance_status,
)
from .models import BotMessage, BotUser, TelegramSettings
from fastprava_core.mongo import first_singleton, is_object_id

logger = logging.getLogger(__name__)

CANCEL_TEXT = '❌ Bekor qilish'
SITE_URL = getattr(settings, 'SITE_PUBLIC_URL', 'https://fastprava-uz.itc-host.uz').rstrip('/')
SETUP_CODE = getattr(settings, 'TELEGRAM_SETUP_CODE', '').strip()


def _inline(rows):
    return {'inline_keyboard': rows}


def _button(text: str, callback_data: str | None = None, url: str | None = None):
    button = {'text': text}
    if callback_data:
        button['callback_data'] = callback_data
    if url:
        button['url'] = url
    return button


def _is_member_status(status: str, is_member: bool | None = None) -> bool:
    if status in ('creator', 'administrator', 'member'):
        return True
    if status == 'restricted':
        return bool(is_member)
    return False


class BotEngine:
    def __init__(self, api: TelegramAPI | None = None, telegram_settings: TelegramSettings | None = None):
        self.api = api or TelegramAPI()
        self.settings_obj = telegram_settings or TelegramSettings.load()
        self.bot_info: dict | None = None

    # ------------------------------------------------------------------ core
    def log(self, message: str) -> None:
        print(f'[telegram] {message}', flush=True)

    def allowed_superadmin_ids(self) -> set[int]:
        """Telegram IDs that may claim the bot superadmin role."""
        ids: set[int] = set()
        for value in getattr(settings, 'TELEGRAM_SUPERADMIN_IDS', []):
            try:
                ids.add(int(value))
            except (TypeError, ValueError):
                continue
        for value in self.settings_obj.superadmin_ids or []:
            try:
                ids.add(int(value))
            except (TypeError, ValueError):
                continue
        return ids

    def ensure_env_superadmins(self) -> None:
        for telegram_id in self.allowed_superadmin_ids():
            try:
                user, _ = BotUser.objects.get_or_create(
                    telegram_id=int(telegram_id),
                    defaults={'first_name': 'Superadmin'},
                )
                user.is_admin = True
                user.is_superadmin = True
                user.save(update_fields=['is_admin', 'is_superadmin'])
            except (TypeError, ValueError):
                continue

    def refresh_token(self) -> bool:
        """Re-read the token from env/database inside the running process.

        The token may be pasted into the superadmin panel after the container
        started, so polling must pick it up without a restart.
        """
        token = default_token()
        if not token:
            return False
        self.api.token = token
        return True

    def run_forever(self) -> None:
        if not self.api.configured:
            self.log('TELEGRAM_BOT_TOKEN yo‘q — token qo‘yilgacha kutamiz.')

        self.ensure_env_superadmins()
        offset = int(self.settings_obj.update_offset or 0)

        while True:
            if not self.refresh_token():
                time.sleep(10)
                continue

            if self.bot_info is None:
                try:
                    self.bot_info = self.api.get_me()
                    self.settings_obj.bot_username = self.bot_info.get('username') or ''
                    self.settings_obj.last_error = ''
                    self.settings_obj.save(update_fields=['bot_username', 'last_error', 'updated_at'])
                    self.log(f"Bot ishga tushdi: @{self.bot_info.get('username', '?')}")
                    self.api.set_my_commands([
                        {'command': 'start', 'description': 'Botni ishga tushirish'},
                        {'command': 'admin', 'description': 'Superadmin panel'},
                        {'command': 'id', 'description': 'Telegram ID ni ko‘rsatish'},
                        {'command': 'help', 'description': 'Yordam'},
                        {'command': 'cancel', 'description': 'Amalni bekor qilish'},
                    ])
                except TelegramError as exc:
                    self.log(f'Telegram bilan aloqa xatosi: {exc}')
                    self.record_poll(str(exc.description or exc))
                    time.sleep(10)
                    continue

            try:
                updates = self.api.get_updates(offset=offset, timeout=30)
                self.record_poll()
            except TelegramError as exc:
                self.log(f'getUpdates xatosi: {exc}')
                self.record_poll(str(exc.description or exc))
                time.sleep(8)
                continue

            for update in updates:
                offset = int(update.get('update_id', offset)) + 1
                self.settings_obj.update_offset = offset
                self.settings_obj.save(update_fields=['update_offset', 'updated_at'])
                try:
                    self.handle_update(update)
                except Exception:  # keep the bot alive no matter what
                    self.log('Update bajarilmadi:\n' + traceback.format_exc())

    # --------------------------------------------------------------- updates
    def handle_update(self, update: dict) -> None:
        if 'callback_query' in update:
            self.handle_callback(update['callback_query'])
            return
        message = update.get('message') or update.get('edited_message')
        if message:
            self.handle_message(message)

    def upsert_user(self, from_user: dict) -> BotUser:
        telegram_id = int(from_user.get('id'))
        user, _ = BotUser.objects.get_or_create(
            telegram_id=telegram_id,
            defaults={
                'username': from_user.get('username') or '',
                'first_name': from_user.get('first_name') or '',
                'last_name': from_user.get('last_name') or '',
                'language_code': from_user.get('language_code') or '',
            },
        )
        changed = []
        for field in ('username', 'first_name', 'last_name', 'language_code'):
            value = from_user.get(field) or ''
            if getattr(user, field) != value:
                setattr(user, field, value)
                changed.append(field)
        user.last_seen = timezone.now()
        changed.append('last_seen')
        user.save(update_fields=changed)
        return user

    def handle_message(self, message: dict) -> None:
        from_user = message.get('from') or {}
        if not from_user.get('id'):
            return
        user = self.upsert_user(from_user)
        text = (message.get('text') or '').strip()

        if text.startswith('/start'):
            payload = text.split(maxsplit=1)[1].strip() if len(text.split(maxsplit=1)) > 1 else ''
            self.on_start(user, payload)
            return

        if text == '/cancel' or text == CANCEL_TEXT:
            self.reset_state(user)
            if user.is_bot_admin():
                self.send_admin_menu(user)
            else:
                self.send_main_menu(user)
            return

        if text == '/id':
            self.send(
                user.telegram_id,
                f"🆔 Sizning Telegram ID: <code>{user.telegram_id}</code>\n"
                f"👤 {h(user.display_name())}",
            )
            return

        if text == '/help':
            self.send_help(user)
            return

        if text == '/admin':
            if user.is_bot_admin():
                self.send_admin_menu(user)
            else:
                self.send(user.telegram_id, '⛔️ Bu bo‘lim faqat adminlar uchun.')
            return

        if user.is_blocked:
            return

        if user.state:
            if self.handle_state(user, message, text):
                return

        # A normal chat message with no active state: open the right menu.
        if user.is_bot_admin():
            self.send_admin_menu(user)
        else:
            self.send_main_menu(user)

    def handle_callback(self, callback: dict) -> None:
        callback_id = callback.get('id')
        data = callback.get('data') or ''
        from_user = callback.get('from') or {}
        user = self.upsert_user(from_user)
        message = callback.get('message') or {}
        chat_id = message.get('chat', {}).get('id') or user.telegram_id

        try:
            self.api.answer_callback_query(callback_id)
        except TelegramError:
            pass

        try:
            self.route_callback(user, chat_id, data)
        except TelegramError as exc:
            self.log(f'Callback {data} xatosi: {exc}')
            self.send(chat_id, f'⚠️ Xatolik: {h(exc.description)}')
        except Exception:
            self.log(f'Callback {data} kutilmagan xatosi:\n{traceback.format_exc()}')
            self.send(chat_id, '⚠️ Kutilmagan xatolik yuz berdi.')

    def route_callback(self, user: BotUser, chat_id: int, data: str) -> None:
        if data == 'noop':
            return
        if data == 'menu:main':
            if user.is_bot_admin():
                self.send_main_menu(user)
                return
            missing = self.missing_channels(user)
            if missing:
                self.send_subscription_gate(user, missing)
                return
            self.send_main_menu(user)
            return
        if data == 'menu:admin':
            if user.is_bot_admin():
                self.send_admin_menu(user)
            else:
                self.send(chat_id, '⛔️ Ruxsat yo‘q.')
            return
        if data == 'help':
            self.send_help(user)
            return
        if data == 'check:subscription':
            missing = self.missing_channels(user)
            if missing:
                self.send_subscription_gate(user, missing)
            else:
                self.send_main_menu(user, note='✅ Obuna tasdiqlandi!')
            return
        if data == 'support:start':
            self.start_support(user)
            return
        if data.startswith('support:open:'):
            self.require_admin(user, chat_id)
            self.open_support_thread(user, chat_id, data.rsplit(':', 1)[-1])
            return
        if data == 'support:list':
            self.require_admin(user, chat_id)
            self.list_support_threads(user, chat_id)
            return
        if data.startswith('reply:'):
            self.require_admin(user, chat_id)
            self.begin_reply(user, chat_id, data.split(':', 1)[1])
            return
        if data == 'maint:toggle':
            self.require_superadmin(user, chat_id)
            self.confirm_maintenance(user, chat_id)
            return
        if data in ('maint:on', 'maint:off'):
            self.require_superadmin(user, chat_id)
            enabled = data == 'maint:on'
            result = broadcast_maintenance(self.api, enabled)
            state = '🔴 Yoqilgan' if enabled else '🟢 O‘chirilgan'
            self.send(
                chat_id,
                f"{premium_tag(self.settings_obj, 'check')} <b>Texnik xizmat holati: {state}</b>\n\n"
                f"Sayt xabari yangilandi.\n"
                f"Telegram: {result['sent']} ta yuborildi, {result['failed']} ta xato.",
                _inline([[{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}]]),
            )
            return
        if data == 'broadcast:menu':
            self.require_admin(user, chat_id)
            self.send_broadcast_menu(user, chat_id)
            return
        if data.startswith('broadcast:'):
            self.require_admin(user, chat_id)
            target = data.split(':', 1)[1]
            if target in ('users', 'channel', 'site', 'all'):
                self.begin_broadcast(user, chat_id, target)
            return
        if data.startswith('botadmins:'):
            self.require_superadmin(user, chat_id)
            if data == 'botadmins:list':
                self.list_bot_admins(user, chat_id)
            elif data == 'botadmins:add':
                self.begin_add_bot_admin(user, chat_id)
            elif data.startswith('botadmins:remove:'):
                self.remove_bot_admin(user, chat_id, data.rsplit(':', 1)[-1])
            return
        if data.startswith('siteadmins:'):
            self.require_superadmin(user, chat_id)
            if data == 'siteadmins:list':
                self.list_site_admins(user, chat_id)
            elif data == 'siteadmins:add':
                self.begin_add_site_admin(user, chat_id)
            elif data.startswith('siteadmins:demote:'):
                self.demote_site_admin(user, chat_id, data.rsplit(':', 1)[-1])
            return
        if data.startswith('channels:'):
            self.require_superadmin(user, chat_id)
            if data == 'channels:menu':
                self.send_channels_menu(user, chat_id)
            elif data == 'channels:set':
                self.begin_set_channel(user, chat_id)
            elif data == 'channels:required:add':
                self.begin_add_required_channel(user, chat_id)
            elif data.startswith('channels:required:remove:'):
                self.remove_required_channel(user, chat_id, data.rsplit(':', 1)[-1])
            return
        if data.startswith('emoji:'):
            self.require_superadmin(user, chat_id)
            if data == 'emoji:menu':
                self.send_emoji_menu(user, chat_id)
            elif data == 'emoji:add':
                self.begin_add_emoji(user, chat_id)
            elif data.startswith('emoji:remove:'):
                self.remove_emoji(user, chat_id, data.split(':', 2)[-1])
            return
        self.send(chat_id, 'Noma’lum buyruq.')

    # --------------------------------------------------------------- helpers
    def record_poll(self, error: str | None = None) -> None:
        """Persist a heartbeat so the panel can show whether polling runs."""
        self.settings_obj.last_poll_at = timezone.now()
        fields = ['last_poll_at', 'last_error']
        if error:
            self.settings_obj.last_error = error[:500]
        else:
            self.settings_obj.last_error = ''
        if self.bot_info and self.bot_info.get('username'):
            self.settings_obj.bot_username = self.bot_info['username']
            fields.append('bot_username')
        self.settings_obj.save(update_fields=fields)

    BUTTON_CIRCLES = {
        'green': '🟢',
        'blue': '🔵',
        'red': '🔴',
        'yellow': '🟡',
        'purple': '🟣',
        'orange': '🟠',
    }

    def style_markup(self, reply_markup: dict | None) -> dict | None:
        """Add a coloured circle to plain button labels.

        Telegram does not let bots choose real button colours, so the configured
        accent is applied as an emoji prefix. Buttons that already start with an
        emoji or symbol are left untouched.
        """
        if not reply_markup or not isinstance(reply_markup, dict):
            return reply_markup
        circle = self.BUTTON_CIRCLES.get((self.settings_obj.button_color or '').lower())
        if not circle:
            return reply_markup
        rows = []
        for row in reply_markup.get('inline_keyboard') or []:
            new_row = []
            for button in row:
                text = str(button.get('text') or '')
                first = text[:1]
                if first and (first.isalnum() or first in '+'):
                    button = {**button, 'text': f'{circle} {text}'}
                new_row.append(button)
            rows.append(new_row)
        return {**reply_markup, 'inline_keyboard': rows}

    def send(self, chat_id: int | str, text: str, reply_markup: dict | None = None):
        reply_markup = self.style_markup(reply_markup)
        try:
            return self.api.send_message(chat_id, text, reply_markup=reply_markup)
        except TelegramError as exc:
            description = (exc.description or '').lower()
            if any(token in description for token in ('parse', 'entity', 'emoji', 'tag')):
                return self.api.send_message(
                    chat_id,
                    plain_text(text),
                    reply_markup=reply_markup,
                    parse_mode=None,
                )
            raise

    def edit(self, chat_id: int | str, message_id: int, text: str, reply_markup: dict | None = None):
        reply_markup = self.style_markup(reply_markup)
        try:
            return self.api.edit_message_text(chat_id, message_id, text, reply_markup=reply_markup)
        except TelegramError as exc:
            description = (exc.description or '').lower()
            if any(token in description for token in ('parse', 'entity', 'emoji', 'tag')):
                return self.api.edit_message_text(
                    chat_id,
                    message_id,
                    plain_text(text),
                    reply_markup=reply_markup,
                    parse_mode=None,
                )
            raise

    def require_admin(self, user: BotUser, chat_id: int) -> None:
        if not user.is_bot_admin():
            self.send(chat_id, '⛔️ Bu bo‘lim faqat adminlar uchun.')
            raise TelegramError('permission', 'Admin emas')

    def require_superadmin(self, user: BotUser, chat_id: int) -> None:
        if not user.is_superadmin:
            self.send(chat_id, '⛔️ Bu amal faqat superadmin uchun.')
            raise TelegramError('permission', 'Superadmin emas')

    def reset_state(self, user: BotUser) -> None:
        if user.state or user.state_data:
            user.state = ''
            user.state_data = {}
            user.save(update_fields=['state', 'state_data'])

    def set_state(self, user: BotUser, state: str, data: dict | None = None) -> None:
        user.state = state
        user.state_data = data or {}
        user.save(update_fields=['state', 'state_data'])

    def admin_users(self):
        return BotUser.objects.filter(Q(is_admin=True) | Q(is_superadmin=True), is_blocked=False)

    # ------------------------------------------------------------ subscription
    def subscription_channels(self) -> list[dict]:
        """Channels a visitor must join: the required list plus the main channel.

        The main e'lon channel is included too, so pressing /start always asks
        for a subscription when a channel is configured.
        """
        channels: list[dict] = []
        seen: set[str] = set()

        for item in self.settings_obj.required_channels or []:
            if isinstance(item, dict) and item.get('id'):
                key = str(item['id'])
                if key not in seen:
                    seen.add(key)
                    channels.append(item)

        main_id = str(self.settings_obj.channel_id or '')
        if main_id and main_id not in seen:
            channels.append({
                'id': main_id,
                'title': self.settings_obj.channel_title or 'Kanalimiz',
                'url': self.settings_obj.channel_url or self._channel_url(main_id),
            })
        return channels

    def missing_channels(self, user: BotUser) -> list[dict]:
        channels = self.subscription_channels()
        if not channels:
            return []
        missing = []
        bot_id = (self.bot_info or {}).get('id')
        for channel in channels:
            try:
                member = self.api.get_chat_member(channel['id'], user.telegram_id)
                status = str(member.get('status') or '')
                if not _is_member_status(status, member.get('is_member')):
                    missing.append(channel)
            except TelegramError as exc:
                # Never lock users out when Telegram cannot answer the check,
                # but make the failure visible in the logs/panel.
                self.log(f"Obuna tekshiruvi ishlamadi ({channel.get('id')}): {exc}")
                continue
            if bot_id:
                try:
                    self.api.get_chat_member(channel['id'], bot_id)
                except TelegramError:
                    pass
        return missing

    def send_subscription_gate(self, user: BotUser, missing: list[dict]) -> None:
        rows = []
        for channel in missing:
            title = channel.get('title') or channel.get('id')
            url = channel.get('url') or self._channel_url(channel.get('id'))
            rows.append([{'text': f'📢 {title}', 'url': url}])
        rows.append([{'text': '✅ Obunani tekshirish', 'callback_data': 'check:subscription'}])
        self.send(
            user.telegram_id,
            f"{premium_tag(self.settings_obj, 'warning')} <b>Obuna bo‘lish kerak</b>\n\n"
            "Botdan foydalanish uchun quyidagi kanal(lar)ga obuna bo‘ling, "
            "keyin «✅ Obunani tekshirish» tugmasini bosing.",
            _inline(rows),
        )

    def _channel_url(self, channel_id: str | None) -> str:
        if not channel_id:
            return SITE_URL
        value = str(channel_id)
        if value.startswith('@'):
            return f'https://t.me/{value[1:]}'
        return SITE_URL

    # ---------------------------------------------------------------- menus
    def send_main_menu(self, user: BotUser, note: str = '') -> None:
        settings_obj = first_singleton(SiteSettings)
        channel_url = (
            self.settings_obj.channel_url
            or (getattr(settings_obj, 'telegram_link', '') if settings_obj else '')
            or SITE_URL
        )
        text = (
            f"{premium_tag(self.settings_obj, 'wave')} <b>Assalomu alaykum, {h(user.first_name or 'do‘stim')}!</b>\n\n"
            "FastPrava.uz rasmiy botiga xush kelibsiz.\n"
            "Bu yerda sayt yangiliklari, texnik ishlar va admin bilan aloqa mavjud."
        )
        if note:
            text = f'{note}\n\n{text}'
        rows = [
            [{'text': '🌐 Saytga o‘tish', 'url': SITE_URL}],
            [{'text': '💬 Adminga yozish', 'callback_data': 'support:start'}],
            [{'text': '📢 Kanalimiz', 'url': channel_url}],
            [{'text': 'ℹ️ Yordam', 'callback_data': 'help'}],
        ]
        if user.is_bot_admin():
            rows.insert(0, [{'text': '🛡 Superadmin panel', 'callback_data': 'menu:admin'}])
        self.send(user.telegram_id, text, _inline(rows))

    def send_admin_menu(self, user: BotUser) -> None:
        status = maintenance_status()
        enabled = status['enabled']
        state_label = '🔴 Yoqilgan' if enabled else '🟢 O‘chirilgan'
        channel = self.settings_obj.channel_title or self.settings_obj.channel_id or 'ulanmagan'
        bot_name = (self.bot_info or {}).get('username')
        title = premium_label(self.settings_obj, 'shield', 'Superadmin panel')
        text = (
            f'{title}\n\n'
            f"🛠 Texnik xizmat: <b>{state_label}</b>\n"
            f"📣 Xabar kanali: <b>{h(channel)}</b>\n"
            f"🤖 Bot: @{h(bot_name or 'fastprava_bot')}\n"
        )
        if status.get('updated_by'):
            text += f"\n🕒 Oxirgi o‘zgarish: {h(status.get('updated_at') or '')} ({h(status.get('updated_by'))})"

        rows = []
        if user.is_superadmin:
            toggle = '🟢 Texnik xizmatni o‘chirish' if enabled else '🔴 Texnik xizmatni yoqish'
            rows.append([{'text': toggle, 'callback_data': 'maint:toggle'}])
        rows.append([
            {'text': '📥 Murojaatlar', 'callback_data': 'support:list'},
            {'text': '📣 Xabar yuborish', 'callback_data': 'broadcast:menu'},
        ])
        if user.is_superadmin:
            rows.append([
                {'text': '👥 Bot adminlari', 'callback_data': 'botadmins:list'},
                {'text': '🌐 Sayt adminlari', 'callback_data': 'siteadmins:list'},
            ])
            rows.append([
                {'text': '📢 Kanallar', 'callback_data': 'channels:menu'},
                {'text': '😎 Premium emoji', 'callback_data': 'emoji:menu'},
            ])
        rows.append([{'text': '🌐 Saytga o‘tish', 'url': SITE_URL}])
        rows.append([{'text': '⬅️ Asosiy menyu', 'callback_data': 'menu:main'}])
        self.send(user.telegram_id, text, _inline(rows))

    def send_help(self, user: BotUser) -> None:
        text = (
            f"{premium_tag(self.settings_obj, 'chat')} <b>Yordam</b>\n\n"
            "Bu bot FastPrava.uz sayti bilan bog‘langan:\n\n"
            "💬 <b>Adminga yozish</b> — savol, rasm yoki video yuboring. Admin javob beradi.\n"
            "📢 <b>Kanalimiz</b> — yangiliklar kanali.\n"
            "🌐 <b>Saytga o‘tish</b> — saytni ochish.\n\n"
            "Buyruqlar:\n"
            "/start — menyu\n"
            "/id — Telegram ID\n"
            "/admin — admin panel\n"
            "/cancel — amalni bekor qilish"
        )
        if user.is_bot_admin():
            text += '\n\n🛡 Admin panelda texnik xizmat, murojaatlar va kanallarni boshqarasiz.'
        self.send(user.telegram_id, text, _inline([[{'text': '⬅️ Asosiy menyu', 'callback_data': 'menu:main'}]]))

    # ------------------------------------------------------------- first run
    def on_start(self, user: BotUser, payload: str) -> None:
        self.ensure_env_superadmins()
        allowed = self.allowed_superadmin_ids()

        if allowed:
            # Only pre-approved Telegram IDs can be superadmins; nobody else
            # can claim the role by messaging the bot first.
            if user.telegram_id in allowed and not user.is_superadmin:
                user.is_admin = True
                user.is_superadmin = True
                user.save(update_fields=['is_admin', 'is_superadmin'])
                self.send(
                    user.telegram_id,
                    "👑 <b>Siz bot superadmini bo‘ldingiz!</b>\n\n"
                    "Endi /admin buyrug‘i orqali panelni oching.",
                )
        elif not BotUser.objects.filter(is_superadmin=True).exists():
            if SETUP_CODE:
                if payload and payload == SETUP_CODE:
                    user.is_admin = True
                    user.is_superadmin = True
                    user.save(update_fields=['is_admin', 'is_superadmin'])
                    self.send(
                        user.telegram_id,
                        "👑 <b>Siz bot superadmini bo‘ldingiz!</b>\n\n"
                        "Endi /admin buyrug‘i orqali panelni oching.",
                    )
                else:
                    self.send(
                        user.telegram_id,
                        "🔐 Bu bot hali sozlanmagan.\n\n"
                        "Superadmin bo‘lish uchun /start <kod> yuboring. "
                        "Kod hosting panelidagi TELEGRAM_SETUP_CODE env’da turadi.",
                    )
                    return
            else:
                user.is_admin = True
                user.is_superadmin = True
                user.save(update_fields=['is_admin', 'is_superadmin'])
                self.send(
                    user.telegram_id,
                    "👑 <b>Siz botning birinchi foydalanuvchisisiz — superadmin bo‘ldingiz!</b>\n\n"
                    "Endi /admin orqali panelni oching.\n"
                    "Xavfsizlik uchun TELEGRAM_SUPERADMIN_IDS env’ini ham qo‘yib qo‘ying.",
                )

        if user.is_bot_admin():
            # Admins manage the bot and must not be blocked by the gate.
            self.send_main_menu(user, note='🏠 Asosiy menyu')
            return

        missing = self.missing_channels(user)
        if missing:
            self.send_subscription_gate(user, missing)
            return

        self.send_main_menu(user, note='🏠 Asosiy menyu')

    # ----------------------------------------------------------- maintenance
    def confirm_maintenance(self, user: BotUser, chat_id: int) -> None:
        status = maintenance_status()
        enabled = status['enabled']
        if enabled:
            text = (
                f"{premium_tag(self.settings_obj, 'check')} <b>Texnik xizmatni o‘chirish?</b>\n\n"
                "Sayt yana ishlaydi va barcha foydalanuvchilarga "
                "«Texnik ishlar hal qilindi» xabari yuboriladi."
            )
            callback = 'maint:off'
            confirm_text = '✅ Ha, o‘chirish'
        else:
            text = (
                f"{premium_tag(self.settings_obj, 'warning')} <b>Texnik xizmatni yoqish?</b>\n\n"
                "Saytda «texnik ishlar olib borilmoqda» banneri chiqadi, "
                "barcha bot foydalanuvchilari va kanalga xabar yuboriladi."
            )
            callback = 'maint:on'
            confirm_text = '✅ Ha, yoqish'
        self.send(
            chat_id,
            text,
            _inline([
                [{'text': confirm_text, 'callback_data': callback}],
                [{'text': '❌ Bekor qilish', 'callback_data': 'menu:admin'}],
            ]),
        )

    # ---------------------------------------------------------------- support
    def start_support(self, user: BotUser) -> None:
        self.set_state(user, 'support')
        self.send(
            user.telegram_id,
            "💬 <b>Adminga yozish</b>\n\n"
            "Xabaringizni yuboring: matn, rasm, video yoki fayl.\n"
            "Admin javobini shu bot orqali olasiz.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:main'}]]),
        )

    def handle_support_message(self, user: BotUser, message: dict) -> None:
        text = message_text(message)
        ctype = content_type(message)
        BotMessage.objects.create(
            bot_user=user,
            direction=BotMessage.DIRECTION_USER,
            text=text,
            caption=message.get('caption') or '',
            content_type=ctype,
            file_id=file_id(message),
            telegram_message_id=message.get('message_id'),
        )
        self.reset_state(user)
        self.send(
            user.telegram_id,
            "✅ Xabaringiz adminga yuborildi. Tez orada javob beriladi.",
            _inline([[{'text': '🏠 Asosiy menyu', 'callback_data': 'menu:main'}]]),
        )

        admins = list(self.admin_users())
        if not admins:
            self.log(f'Support xabari saqlandi, lekin admin yo‘q (user {user.telegram_id}).')
            return

        header = (
            f"{premium_tag(self.settings_obj, 'inbox')} <b>Yangi murojaat</b>\n\n"
            f"👤 {h(user.display_name())}\n"
            f"🆔 <code>{user.telegram_id}</code>\n"
            f"🕒 {timezone.localtime().strftime('%d.%m.%Y %H:%M')}"
        )
        keyboard = _inline([[{'text': '↩️ Javob berish', 'callback_data': f'reply:{user.id}'}]])
        for admin in admins:
            try:
                self.send(admin.telegram_id, header, keyboard)
                self.api.copy_message(
                    chat_id=admin.telegram_id,
                    from_chat_id=user.telegram_id,
                    message_id=message.get('message_id'),
                )
            except TelegramError as exc:
                self.log(f'Admin {admin.telegram_id} ga murojaat yuborilmadi: {exc}')

    def list_support_threads(self, user: BotUser, chat_id: int) -> None:
        user_ids = list(
            BotMessage.objects.filter(direction=BotMessage.DIRECTION_USER)
            .values_list('bot_user_id', flat=True)
            .distinct()
        )
        threads = BotUser.objects.filter(id__in=user_ids).order_by('-last_seen')[:10]
        rows = []
        for thread in threads:
            unread = BotMessage.objects.filter(
                bot_user=thread,
                direction=BotMessage.DIRECTION_USER,
                is_read=False,
            ).count()
            last = thread.messages.filter(direction=BotMessage.DIRECTION_USER).last()
            preview = (last.text or last.caption or '[media]')[:28] if last else ''
            badge = f'🔴 {unread} ' if unread else '⚪️ '
            rows.append([{
                'text': f'{badge}{thread.display_name()} — {preview}',
                'callback_data': f'support:open:{thread.id}',
            }])
        rows.append([{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}])
        self.send(
            chat_id,
            f"{premium_tag(self.settings_obj, 'inbox')} <b>Murojaatlar</b>\n\n"
            "Oxirgi 10 ta suhbat. Javob berish uchun suhbatni tanlang.",
            _inline(rows),
        )

    def open_support_thread(self, admin: BotUser, chat_id: int, thread_id: str) -> None:
        thread = BotUser.objects.filter(pk=thread_id).first() if is_object_id(thread_id) else None
        if not thread:
            self.send(chat_id, 'Murojaat topilmadi.')
            return
        BotMessage.objects.filter(bot_user=thread, direction=BotMessage.DIRECTION_USER).update(is_read=True)
        messages = thread.messages.order_by('-created_at')[:5]
        lines = []
        for item in reversed(list(messages)):
            who = '👨‍💻 Admin' if item.direction == BotMessage.DIRECTION_ADMIN else '👤 Foydalanuvchi'
            body = item.text or item.caption or f'[{item.content_type}]'
            lines.append(f'{who}: {h(body[:300])}')
        body = '\n\n'.join(lines) or 'Xabarlar yo‘q.'
        self.send(
            chat_id,
            f"💬 <b>{h(thread.display_name())}</b>\n"
            f"🆔 <code>{thread.telegram_id}</code>\n\n{body}",
            _inline([
                [{'text': '↩️ Javob berish', 'callback_data': f'reply:{thread.id}'}],
                [{'text': '⬅️ Murojaatlar', 'callback_data': 'support:list'}],
            ]),
        )

    def begin_reply(self, admin: BotUser, chat_id: int, thread_id: str) -> None:
        thread = BotUser.objects.filter(pk=thread_id).first() if is_object_id(thread_id) else None
        if not thread:
            self.send(chat_id, 'Foydalanuvchi topilmadi.')
            return
        self.set_state(admin, f'reply:{thread.id}')
        self.send(
            chat_id,
            f"↩️ <b>{h(thread.display_name())}</b> ga javob yozing.\n\n"
            "Matn, rasm, video yoki fayl yuborishingiz mumkin.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_reply(self, admin: BotUser, message: dict) -> None:
        thread_id = admin.state.split(':', 1)[1]
        thread = BotUser.objects.filter(pk=thread_id).first() if is_object_id(thread_id) else None
        self.reset_state(admin)
        if not thread:
            self.send(admin.telegram_id, 'Foydalanuvchi topilmadi.')
            return
        BotMessage.objects.create(
            bot_user=thread,
            admin=admin,
            direction=BotMessage.DIRECTION_ADMIN,
            text=message_text(message),
            caption=message.get('caption') or '',
            content_type=content_type(message),
            file_id=file_id(message),
            telegram_message_id=message.get('message_id'),
            is_read=True,
        )
        try:
            self.send(
                thread.telegram_id,
                f"{premium_tag(self.settings_obj, 'chat')} <b>Admin javobi:</b>",
            )
            self.api.copy_message(
                chat_id=thread.telegram_id,
                from_chat_id=admin.telegram_id,
                message_id=message.get('message_id'),
            )
            self.send(admin.telegram_id, '✅ Javob foydalanuvchiga yuborildi.')
        except TelegramError as exc:
            self.send(admin.telegram_id, f'⚠️ Yuborilmadi: {h(exc.description)}')

    # --------------------------------------------------------------- broadcast
    def send_broadcast_menu(self, user: BotUser, chat_id: int) -> None:
        rows = [
            [{'text': '👥 Bot foydalanuvchilariga', 'callback_data': 'broadcast:users'}],
        ]
        if user.is_superadmin:
            rows.append([{'text': '📢 Kanaldagi obunachilarga', 'callback_data': 'broadcast:channel'}])
            rows.append([{'text': '🌐 Saytda ko‘rsatish (toast)', 'callback_data': 'broadcast:site'}])
            rows.append([{'text': '📣 Hammaga (bot + kanal + sayt)', 'callback_data': 'broadcast:all'}])
        rows.append([{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}])
        self.send(
            chat_id,
            f"{premium_tag(self.settings_obj, 'megaphone')} <b>Xabar yuborish</b>\n\n"
            "Qayerga yuborishni tanlang, keyin xabar (matn/rasm/video) yuboring.",
            _inline(rows),
        )

    def begin_broadcast(self, user: BotUser, chat_id: int, target: str) -> None:
        self.set_state(user, f'broadcast:{target}')
        labels = {
            'users': 'bot foydalanuvchilariga',
            'channel': 'kanalga',
            'site': 'saytga (toast)',
            'all': 'bot + kanal + saytga',
        }
        self.send(
            chat_id,
            f"📣 Xabar <b>{labels.get(target, target)}</b> yuboriladi.\n\n"
            "Endi yubormoqchi bo‘lgan xabaringizni (matn, rasm yoki video) yuboring.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_broadcast(self, user: BotUser, message: dict) -> None:
        target = user.state.split(':', 1)[1]
        self.reset_state(user)
        text = message_text(message)
        ctype = content_type(message)
        sent = failed = 0

        if target in ('users', 'all'):
            caption = None
            if ctype != 'text':
                caption = '📣 <b>FastPrava.uz xabari</b>'
            for recipient in BotUser.objects.filter(is_blocked=False).exclude(pk=user.pk).iterator():
                try:
                    self.api.copy_message(
                        chat_id=recipient.telegram_id,
                        from_chat_id=user.telegram_id,
                        message_id=message.get('message_id'),
                        caption=caption,
                    )
                    sent += 1
                except TelegramError:
                    failed += 1
                time.sleep(0.04)

        if target in ('channel', 'all'):
            if self.settings_obj.channel_id:
                try:
                    caption = None
                    if ctype != 'text':
                        caption = '📣 <b>FastPrava.uz xabari</b>'
                    self.api.copy_message(
                        chat_id=self.settings_obj.channel_id,
                        from_chat_id=user.telegram_id,
                        message_id=message.get('message_id'),
                        caption=caption,
                    )
                    sent += 1
                except TelegramError:
                    failed += 1
            else:
                failed += 1

        if target in ('site', 'all'):
            body = text or message.get('caption') or 'Admin yangi xabar yubordi. Saytga o‘ting.'
            create_site_notification(body)

        self.send(
            user.telegram_id,
            f"✅ <b>Xabar yuborildi!</b>\n\n"
            f"Yuborildi: {sent}\nXatolik: {failed}"
            + ("\n🌐 Saytda toast ko‘rsatiladi." if target in ('site', 'all') else ''),
        )

    # ----------------------------------------------------------- bot admins
    def list_bot_admins(self, user: BotUser, chat_id: int) -> None:
        admins = BotUser.objects.filter(Q(is_admin=True) | Q(is_superadmin=True)).order_by('-is_superadmin', 'first_name')
        rows = []
        for admin in admins:
            role = '👑 Superadmin' if admin.is_superadmin else '🛡 Admin'
            rows.append([{
                'text': f'{role}: {admin.display_name()}',
                'callback_data': 'noop',
            }])
            if not admin.is_superadmin:
                rows.append([{
                    'text': f'❌ {admin.display_name()} ni adminlikdan olish',
                    'callback_data': f'botadmins:remove:{admin.id}',
                }])
        rows.append([{'text': '➕ Admin qo‘shish', 'callback_data': 'botadmins:add'}])
        rows.append([{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}])
        self.send(
            chat_id,
            f"{premium_tag(self.settings_obj, 'users')} <b>Bot adminlari</b>\n\n"
            "Adminlar murojaatlarga javob beradi va xabar yuboradi.",
            _inline(rows),
        )

    def begin_add_bot_admin(self, user: BotUser, chat_id: int) -> None:
        self.set_state(user, 'add_bot_admin')
        self.send(
            chat_id,
            "➕ <b>Admin qo‘shish</b>\n\n"
            "Foydalanuvchining Telegram ID raqamini yuboring yoki uning xabarini forward qiling.\n"
            "ID ni bilish uchun o‘sha odam botda /id yuborishi kerak.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_add_bot_admin(self, user: BotUser, message: dict) -> None:
        target_data = self._user_from_input(message)
        self.reset_state(user)
        if not target_data:
            self.send(user.telegram_id, '⚠️ ID topilmadi. Raqam yuboring yoki xabarni forward qiling.')
            return
        telegram_id = int(target_data['id'])
        target, _ = BotUser.objects.get_or_create(
            telegram_id=telegram_id,
            defaults={
                'first_name': target_data.get('first_name') or 'Admin',
                'last_name': target_data.get('last_name') or '',
                'username': target_data.get('username') or '',
            },
        )
        target.is_admin = True
        target.save(update_fields=['is_admin'])
        self.send(
            user.telegram_id,
            f"✅ {h(target.display_name())} bot admini qilindi.",
        )
        try:
            self.send(
                target.telegram_id,
                "🛡 <b>Siz FastPrava bot admini etib tayinlandingiz!</b>\n\n"
                "Panelni ochish uchun /admin yuboring.",
            )
        except TelegramError:
            pass

    def remove_bot_admin(self, user: BotUser, chat_id: int, admin_id: str) -> None:
        target = BotUser.objects.filter(pk=admin_id).first() if is_object_id(admin_id) else None
        if not target or target.is_superadmin:
            self.send(chat_id, '⚠️ Superadminni olib tashlab bo‘lmaydi.')
            return
        target.is_admin = False
        target.save(update_fields=['is_admin'])
        self.send(chat_id, f'✅ {h(target.display_name())} adminlikdan olindi.')
        self.list_bot_admins(user, chat_id)

    def _user_from_input(self, message: dict) -> dict | None:
        forward = message.get('forward_from') or {}
        if forward.get('id'):
            return forward
        origin = message.get('forward_origin') or {}
        sender = origin.get('sender_user') if isinstance(origin, dict) else None
        if sender and sender.get('id'):
            return sender
        text = (message.get('text') or '').strip()
        if text.isdigit():
            return {'id': int(text), 'first_name': 'Admin'}
        return None

    # ---------------------------------------------------------- site admins
    def list_site_admins(self, user: BotUser, chat_id: int) -> None:
        admins = User.objects.filter(role__in=[UserRole.ADMIN, UserRole.SUPERADMIN]).order_by('-role', 'username')
        rows = []
        for site_admin in admins[:20]:
            role = '👑' if site_admin.role == UserRole.SUPERADMIN else '🛡'
            rows.append([{
                'text': f'{role} {site_admin.username} — {site_admin.get_role_display()}',
                'callback_data': 'noop',
            }])
            if site_admin.role == UserRole.ADMIN:
                rows.append([{
                    'text': f'❌ {site_admin.username} ni adminlikdan olish',
                    'callback_data': f'siteadmins:demote:{site_admin.id}',
                }])
        rows.append([{'text': '➕ Sayt admini qo‘shish', 'callback_data': 'siteadmins:add'}])
        rows.append([{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}])
        self.send(
            chat_id,
            f"{premium_tag(self.settings_obj, 'globe')} <b>Sayt adminlari</b>\n\n"
            "Bu ro‘yxat saytdagi /admin paneliga kira oladigan foydalanuvchilar.",
            _inline(rows),
        )

    def begin_add_site_admin(self, user: BotUser, chat_id: int) -> None:
        self.set_state(user, 'add_site_admin')
        self.send(
            chat_id,
            "➕ <b>Sayt admini qo‘shish</b>\n\n"
            "Saytdagi foydalanuvchining username yoki telefon raqamini yuboring.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_add_site_admin(self, user: BotUser, text: str) -> None:
        self.reset_state(user)
        value = text.strip().lstrip('@')
        target = User.objects.filter(
            Q(username__iexact=value) | Q(phone_number=value)
        ).first()
        if not target:
            self.send(user.telegram_id, '⚠️ Bunday foydalanuvchi topilmadi.')
            return
        target.role = UserRole.ADMIN
        target.is_staff = True
        target.save(update_fields=['role', 'is_staff'])
        AdminPermission.objects.get_or_create(user=target)
        self.send(
            user.telegram_id,
            f"✅ <b>{h(target.username)}</b> sayt admini qilindi.\n"
            "U saytga qayta kirganda /admin panelidan foydalanadi.",
        )

    def demote_site_admin(self, user: BotUser, chat_id: int, site_user_id: str) -> None:
        target = User.objects.filter(pk=site_user_id).first() if is_object_id(site_user_id) else None
        if not target or target.role != UserRole.ADMIN:
            self.send(chat_id, '⚠️ Bu foydalanuvchini adminlikdan olib bo‘lmaydi.')
            return
        target.role = UserRole.USER
        target.is_staff = False
        target.save(update_fields=['role', 'is_staff'])
        self.send(chat_id, f'✅ {h(target.username)} adminlikdan olindi.')
        self.list_site_admins(user, chat_id)

    # -------------------------------------------------------------- channels
    def send_channels_menu(self, user: BotUser, chat_id: int) -> None:
        channel = self.settings_obj.channel_title or self.settings_obj.channel_id or 'ulanmagan'
        rows = [
            [{'text': f'📣 Xabar kanali: {channel}', 'callback_data': 'channels:set'}],
            [{'text': '➕ Obuna kanalini qo‘shish', 'callback_data': 'channels:required:add'}],
        ]
        for index, item in enumerate(self.settings_obj.required_channels or []):
            if isinstance(item, dict):
                rows.append([{
                    'text': f"❌ {item.get('title') or item.get('id')}",
                    'callback_data': f'channels:required:remove:{index}',
                }])
        rows.append([{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}])
        self.send(
            chat_id,
            f"{premium_tag(self.settings_obj, 'megaphone')} <b>Kanallar</b>\n\n"
            "📣 <b>Xabar kanali</b> — texnik ishlar va e’lonlar shu yerga ham yuboriladi.\n"
            "📢 <b>Obuna kanallari</b> — botdan foydalanishdan oldin obuna talab qilinadi.",
            _inline(rows),
        )

    def begin_set_channel(self, user: BotUser, chat_id: int) -> None:
        self.set_state(user, 'set_channel')
        self.send(
            chat_id,
            "📣 <b>Xabar kanalini ulash</b>\n\n"
            "Kanal username’ini (@kanal) yoki ID sini (-100...) yuboring.\n"
            "Yopiq kanal uchun: <code>@kanal https://t.me/+invite</code>\n\n"
            "Bot kanalda admin bo‘lishi shart.\n"
            "Ulangan kanal /start da obuna talab qilinadi.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_set_channel(self, user: BotUser, text: str) -> None:
        self.reset_state(user)
        parts = text.split()
        chat_id = parts[0] if parts else ''
        invite_url = parts[1] if len(parts) > 1 else ''
        chat = self._verified_channel(chat_id, user.telegram_id, invite_url)
        if not chat:
            return
        self.settings_obj.channel_id = str(chat.get('id'))
        self.settings_obj.channel_title = chat.get('title') or ''
        username = chat.get('username') or ''
        self.settings_obj.channel_url = (
            f'https://t.me/{username}' if username else (chat.get('invite_link') or invite_url)
        )
        self.settings_obj.save(update_fields=['channel_id', 'channel_title', 'channel_url', 'updated_at'])
        self.send(
            user.telegram_id,
            f"✅ Kanal ulandi: <b>{h(chat.get('title') or chat.get('id'))}</b>\n"
            "Endi botga /start yuborgan har bir foydalanuvchi avval shu kanalga "
            "obuna bo‘lishi so‘raladi.",
        )

    def begin_add_required_channel(self, user: BotUser, chat_id: int) -> None:
        self.set_state(user, 'add_required_channel')
        self.send(
            chat_id,
            "📢 <b>Obuna kanali qo‘shish</b>\n\n"
            "Kanal username’ini (@kanal) yoki ID sini yuboring.\n"
            "Agar kanal yopiq bo‘lsa: <code>@kanal https://t.me/+invite</code> ko‘rinishida yuboring.\n\n"
            "Bot kanalda admin bo‘lishi shart.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_add_required_channel(self, user: BotUser, text: str) -> None:
        self.reset_state(user)
        parts = text.split()
        chat_id = parts[0] if parts else ''
        invite_url = parts[1] if len(parts) > 1 else ''
        chat = self._verified_channel(chat_id, user.telegram_id, invite_url)
        if not chat:
            return
        channels = list(self.settings_obj.required_channels or [])
        channels.append({
            'id': str(chat.get('id')),
            'title': chat.get('title') or str(chat.get('id')),
            'url': invite_url or (f"https://t.me/{chat.get('username')}" if chat.get('username') else ''),
        })
        self.settings_obj.required_channels = channels
        self.settings_obj.save(update_fields=['required_channels', 'updated_at'])
        self.send(user.telegram_id, f"✅ Obuna kanali qo‘shildi: <b>{h(chat.get('title') or chat.get('id'))}</b>")

    def remove_required_channel(self, user: BotUser, chat_id: int, index: str) -> None:
        channels = list(self.settings_obj.required_channels or [])
        try:
            channels.pop(int(index))
        except (ValueError, IndexError):
            self.send(chat_id, '⚠️ Kanal topilmadi.')
            return
        self.settings_obj.required_channels = channels
        self.settings_obj.save(update_fields=['required_channels', 'updated_at'])
        self.send(chat_id, '✅ Kanal olib tashlandi.')
        self.send_channels_menu(user, chat_id)

    def _verified_channel(self, chat_id: str, admin_chat_id: int, invite_url: str = '') -> dict | None:
        if not chat_id:
            self.send(admin_chat_id, '⚠️ Kanal username yoki ID yuborilmadi.')
            return None
        try:
            chat = self.api.get_chat(chat_id)
        except TelegramError as exc:
            self.send(admin_chat_id, f'⚠️ Kanal topilmadi: {h(exc.description)}')
            return None
        bot_id = (self.bot_info or self.api.get_me()).get('id')
        try:
            member = self.api.get_chat_member(chat.get('id'), bot_id)
            if not _is_member_status(str(member.get('status') or ''), member.get('is_member')):
                raise TelegramError('permission', 'Bot kanalda admin emas')
        except TelegramError as exc:
            self.send(
                admin_chat_id,
                f'⚠️ Botni avval kanalga <b>admin</b> qiling.\n{h(exc.description)}',
            )
            return None
        if invite_url:
            chat['invite_link'] = invite_url
        return chat

    # ------------------------------------------------------------ premium emoji
    def send_emoji_menu(self, user: BotUser, chat_id: int) -> None:
        mapping = self.settings_obj.premium_emoji if isinstance(self.settings_obj.premium_emoji, dict) else {}
        rows = []
        for name, entry in mapping.items():
            fallback = entry.get('fallback') if isinstance(entry, dict) else ''
            rows.append([{
                'text': f'❌ {fallback or "⭐"} {name}',
                'callback_data': f'emoji:remove:{name}',
            }])
        rows.append([{'text': '➕ Premium emoji qo‘shish', 'callback_data': 'emoji:add'}])
        rows.append([{'text': '⬅️ Panelga qaytish', 'callback_data': 'menu:admin'}])
        self.send(
            chat_id,
            f"{premium_tag(self.settings_obj, 'sparkles')} <b>Premium emoji</b>\n\n"
            "Premium emoji qo‘shish uchun avval qisqa nom (masalan <code>rocket</code>) yuboring, "
            "keyin premium emojini yuborasiz.\n\n"
            "⚠️ Telegram tugmalar rangini o‘zgartirishga ruxsat bermaydi — ranglar uchun "
            "🟢 🔴 🟡 emoji ishlatiladi.",
            _inline(rows),
        )

    def begin_add_emoji(self, user: BotUser, chat_id: int) -> None:
        self.set_state(user, 'add_emoji_name')
        self.send(
            chat_id,
            "😎 <b>Yangi premium emoji</b>\n\n"
            "Qisqa nom yuboring (faqat lotin harflari, raqam va _): masalan <code>rocket</code>",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_add_emoji_name(self, user: BotUser, text: str) -> None:
        name = text.strip().lower()
        if not re.fullmatch(r'[a-z0-9_]{2,24}', name):
            self.send(user.telegram_id, '⚠️ Nom noto‘g‘ri. Masalan: <code>rocket</code>')
            return
        self.set_state(user, 'add_emoji_value', {'name': name})
        self.send(
            user.telegram_id,
            f"Endi <b>{h(name)}</b> uchun premium emojini yuboring.\n"
            "Premium emoji xabar ichida bo‘lishi kerak.",
            _inline([[{'text': CANCEL_TEXT, 'callback_data': 'menu:admin'}]]),
        )

    def handle_add_emoji_value(self, user: BotUser, message: dict) -> None:
        name = (user.state_data or {}).get('name')
        found = extract_custom_emoji(message)
        if not name or not found:
            self.send(
                user.telegram_id,
                '⚠️ Premium emoji topilmadi. Premium emoji yuboring yoki /cancel bosing.',
            )
            return
        custom_id, fallback = found
        mapping = dict(self.settings_obj.premium_emoji or {})
        mapping[name] = {'id': custom_id, 'fallback': fallback}
        self.settings_obj.premium_emoji = mapping
        self.settings_obj.save(update_fields=['premium_emoji', 'updated_at'])
        self.reset_state(user)
        self.send(
            user.telegram_id,
            f"✅ <b>{h(name)}</b> saqlandi: "
            f'<tg-emoji emoji-id="{h(custom_id)}">{h(fallback)}</tg-emoji>',
        )

    def remove_emoji(self, user: BotUser, chat_id: int, name: str) -> None:
        mapping = dict(self.settings_obj.premium_emoji or {})
        mapping.pop(name, None)
        self.settings_obj.premium_emoji = mapping
        self.settings_obj.save(update_fields=['premium_emoji', 'updated_at'])
        self.send(chat_id, f'✅ {h(name)} olib tashlandi.')
        self.send_emoji_menu(user, chat_id)

    # ---------------------------------------------------------------- states
    def handle_state(self, user: BotUser, message: dict, text: str) -> bool:
        state = user.state

        if state == 'support':
            self.handle_support_message(user, message)
            return True
        if state.startswith('reply:'):
            if not user.is_bot_admin():
                self.reset_state(user)
                return False
            self.handle_reply(user, message)
            return True
        if state.startswith('broadcast:'):
            if not user.is_bot_admin():
                self.reset_state(user)
                return False
            self.handle_broadcast(user, message)
            return True
        if state == 'add_bot_admin':
            self.handle_add_bot_admin(user, message)
            return True
        if state == 'add_site_admin':
            self.handle_add_site_admin(user, text)
            return True
        if state == 'set_channel':
            self.handle_set_channel(user, text)
            return True
        if state == 'add_required_channel':
            self.handle_add_required_channel(user, text)
            return True
        if state == 'add_emoji_name':
            self.handle_add_emoji_name(user, text)
            return True
        if state == 'add_emoji_value':
            self.handle_add_emoji_value(user, message)
            return True
        self.reset_state(user)
        return False
