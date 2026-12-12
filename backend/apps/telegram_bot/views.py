"""Superadmin API for the Telegram bot panel and site-wide notifications."""

from __future__ import annotations

import threading

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status, views
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.models import AdminPermission, User, UserRole
from apps.accounts.permissions import IsSuperAdmin
from apps.settings_monitoring.models import SiteNotification, SiteSettings

from .api import TelegramAPI, TelegramError
from .emoji import DEFAULT_EMOJI
from .maintenance import (
    MAINTENANCE_TEXT,
    RESOLVED_TEXT,
    apply_maintenance,
    broadcast_text_to_telegram,
    maintenance_broadcast_text,
    maintenance_status,
)
from .models import BotMessage, BotUser, TelegramSettings
from fastprava_core.mongo import is_object_id


def _api():
    return TelegramAPI()


def _telegram_error(exc: TelegramError) -> Response:
    return Response(
        {'detail': str(exc.description or exc), 'code': 'telegram_error'},
        status=status.HTTP_400_BAD_REQUEST,
    )


def _run_in_background(func, *args, **kwargs) -> None:
    """Send Telegram messages in a background thread.

    Broadcasts can take minutes with many recipients; doing that inside the
    HTTP request would time out and make the superadmin panel look broken.
    """

    def runner():
        try:
            func(*args, **kwargs)
        except Exception:
            pass
        finally:
            from django.db import connections

            connections.close_all()

    threading.Thread(target=runner, daemon=True).start()


def _thread_payload(thread: BotUser) -> dict:
    last = thread.messages.order_by('-created_at').first()
    unread = thread.messages.filter(
        direction=BotMessage.DIRECTION_USER,
        is_read=False,
    ).count()
    return {
        'id': thread.id,
        'telegram_id': thread.telegram_id,
        'name': thread.display_name(),
        'username': thread.username,
        'unread': unread,
        'last_message': (last.text or last.caption or f'[{last.content_type}]') if last else '',
        'last_content_type': last.content_type if last else '',
        'last_at': last.created_at if last else thread.created_at,
    }


class SiteNotificationListView(views.APIView):
    """Public feed of live site-wide notices (maintenance + announcements)."""

    permission_classes = [AllowAny]

    def get(self, request):
        now = timezone.now()
        notifications = (
            SiteNotification.objects.filter(is_active=True)
            .filter(Q(expires_at__isnull=True) | Q(expires_at__gt=now))
            .order_by('-created_at')[:10]
        )
        return Response([
            {
                'id': item.id,
                'kind': item.kind,
                'message_uz': item.message_uz,
                'message_ru': item.message_ru or item.message_uz,
                'message_en': item.message_en or item.message_uz,
                'created_at': item.created_at,
            }
            for item in notifications
        ])


class TelegramTokenView(views.APIView):
    """Store the bot token from the superadmin panel (hosting env fallback)."""

    permission_classes = [IsSuperAdmin]

    def get(self, request):
        settings_obj = TelegramSettings.load()
        return Response({
            'configured': bool(_api().configured),
            'bot_username': settings_obj.bot_username,
            'superadmin_ids': settings_obj.superadmin_ids or [],
        })

    def post(self, request):
        data = request.data or {}
        settings_obj = TelegramSettings.load()
        fields: list[str] = []

        if 'superadmin_ids' in data:
            raw = data.get('superadmin_ids')
            if isinstance(raw, str):
                raw = raw.replace(';', ',').split(',')
            ids: list[int] = []
            for item in raw or []:
                try:
                    ids.append(int(str(item).strip()))
                except (TypeError, ValueError):
                    continue
            settings_obj.superadmin_ids = ids
            fields.append('superadmin_ids')

        if 'token' not in data:
            settings_obj.save(update_fields=fields or ['updated_at'])
            return Response({
                'configured': bool(_api().configured),
                'bot_username': settings_obj.bot_username,
                'superadmin_ids': settings_obj.superadmin_ids or [],
            })

        token = str(data.get('token') or '').strip()
        settings_obj.bot_token = token
        fields.append('bot_token')
        settings_obj.save(update_fields=fields)

        if not token:
            return Response({
                'configured': False,
                'bot_username': settings_obj.bot_username,
                'superadmin_ids': settings_obj.superadmin_ids or [],
            })

        try:
            info = TelegramAPI(token=token).get_me()
            settings_obj.bot_username = info.get('username') or ''
            settings_obj.last_error = ''
            settings_obj.save(update_fields=['bot_username', 'last_error', 'updated_at'])
        except TelegramError as exc:
            settings_obj.last_error = str(exc.description or exc)[:500]
            settings_obj.save(update_fields=['last_error', 'updated_at'])
            return Response(
                {'detail': f'Token notogri yoki bot bilan aloqa yoq: {settings_obj.last_error}',
                 'code': 'telegram_error'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({
            'configured': True,
            'bot_username': settings_obj.bot_username,
            'superadmin_ids': settings_obj.superadmin_ids or [],
        })


class TelegramHealthView(views.APIView):
    """Public liveness probe for the long-polling bot process.

    Exposes no secrets: only whether a token is configured and when the bot last
    talked to Telegram. Handy when the hosting panel has no terminal.
    """

    permission_classes = [AllowAny]

    def get(self, request):
        settings_obj = TelegramSettings.load()
        now = timezone.now()
        online = bool(
            settings_obj.last_poll_at
            and (now - settings_obj.last_poll_at).total_seconds() < 120
        )
        return Response({
            'configured': bool(_api().configured),
            'online': online,
            'bot_username': settings_obj.bot_username,
            'last_poll_at': settings_obj.last_poll_at,
            'has_error': bool(settings_obj.last_error),
        })


class TelegramStatusView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        settings_obj = TelegramSettings.load()
        bot_users = BotUser.objects.count()
        bot_admins = BotUser.objects.filter(Q(is_admin=True) | Q(is_superadmin=True)).count()
        site_admins = User.objects.filter(role__in=[UserRole.ADMIN, UserRole.SUPERADMIN]).count()
        unread_threads = (
            BotMessage.objects.filter(
                direction=BotMessage.DIRECTION_USER,
                is_read=False,
            )
            .values('bot_user_id')
            .distinct()
            .count()
        )

        bot_username = ''
        bot_name = ''
        api = _api()
        if api.configured:
            try:
                info = api.get_me()
                bot_username = info.get('username') or ''
                bot_name = info.get('first_name') or ''
            except TelegramError:
                pass

        # Can the bot verify membership of the main channel? Without this the
        # /start subscription gate cannot work.
        main_channel_ok = None
        if settings_obj.channel_id and api.configured and bot_username:
            try:
                member = api.get_chat_member(settings_obj.channel_id, api.get_me().get('id'))
                main_channel_ok = str(member.get('status')) in ('creator', 'administrator', 'member')
            except TelegramError:
                main_channel_ok = False

        required_count = len([c for c in (settings_obj.required_channels or []) if isinstance(c, dict) and c.get('id')])
        if settings_obj.channel_id:
            required_count += 1

        return Response({
            'configured': api.configured,
            'online': bool(
                settings_obj.last_poll_at
                and (timezone.now() - settings_obj.last_poll_at).total_seconds() < 120
            ),
            'last_poll_at': settings_obj.last_poll_at,
            'last_error': settings_obj.last_error,
            'bot_username': bot_username or settings_obj.bot_username,
            'bot_name': bot_name,
            'maintenance': maintenance_status(),
            'channel': {
                'id': settings_obj.channel_id,
                'title': settings_obj.channel_title,
                'url': settings_obj.channel_url,
            },
            'required_channels': settings_obj.required_channels or [],
            'main_channel_ok': main_channel_ok,
            'required_count': required_count,
            'premium_emoji': settings_obj.premium_emoji or {},
            'superadmin_ids': settings_obj.superadmin_ids or [],
            'default_emoji': DEFAULT_EMOJI,
            'button_color': settings_obj.button_color,
            'stats': {
                'bot_users': bot_users,
                'bot_admins': bot_admins,
                'site_admins': site_admins,
                'unread_threads': unread_threads,
            },
        })


class TelegramMaintenanceView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request):
        data = request.data or {}
        enabled = bool(data.get('enabled'))
        notify_telegram = data.get('notify_telegram', True)
        result = apply_maintenance(enabled, actor=request.user.username)

        delivery = {'sent': 0, 'failed': 0, 'telegram': False, 'queued': False}
        api = _api()
        if notify_telegram and api.configured:
            try:
                api.get_me()  # fast token validation before queueing
            except TelegramError as exc:
                return _telegram_error(exc)
            _run_in_background(broadcast_text_to_telegram, api, maintenance_broadcast_text(enabled))
            delivery = {'sent': 0, 'failed': 0, 'telegram': True, 'queued': True}

        return Response({
            'enabled': enabled,
            'message': (MAINTENANCE_TEXT if enabled else RESOLVED_TEXT)['uz'],
            'delivery': delivery,
            'maintenance': maintenance_status(),
        })


def _send_broadcast(api: TelegramAPI, target: str, text: str, channel_id: str) -> dict:
    """Deliver a broadcast to bot users and/or the channel (background)."""
    sent = failed = 0

    if target in ('bot', 'all'):
        for recipient in BotUser.objects.filter(is_blocked=False, is_admin=False, is_superadmin=False).iterator():
            try:
                api.send_message(recipient.telegram_id, text)
                sent += 1
            except TelegramError:
                failed += 1

    if target in ('channel', 'all') and channel_id:
        try:
            api.send_message(channel_id, text)
            sent += 1
        except TelegramError:
            failed += 1

    return {'sent': sent, 'failed': failed}


class TelegramBroadcastView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request):
        data = request.data or {}
        target = str(data.get('target') or 'site')
        text = str(data.get('text') or '').strip()
        if target not in ('site', 'bot', 'channel', 'all'):
            return Response({'detail': "Noto'g'ri manzil."}, status=status.HTTP_400_BAD_REQUEST)
        if not text:
            return Response({'detail': 'Xabar matni bo‘sh.'}, status=status.HTTP_400_BAD_REQUEST)

        settings_obj = TelegramSettings.load()
        api = _api()
        queued = False

        if target in ('site', 'all'):
            SiteNotification.objects.create(
                kind=SiteNotification.KIND_INFO,
                message_uz=text,
            )

        if target in ('bot', 'channel', 'all'):
            if not api.configured:
                return Response(
                    {'detail': 'Bot tokeni sozlanmagan.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            try:
                api.get_me()  # fast token validation before queueing
            except TelegramError as exc:
                return _telegram_error(exc)
            if target == 'channel' and not settings_obj.channel_id:
                return Response(
                    {'detail': 'Xabar kanali ulanmagan.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            _run_in_background(_send_broadcast, api, target, text, settings_obj.channel_id)
            queued = True

        return Response({
            'sent': 0,
            'failed': 0,
            'queued': queued,
            'site': target in ('site', 'all'),
        })


class TelegramSupportThreadsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        user_ids = (
            BotMessage.objects.filter(direction=BotMessage.DIRECTION_USER)
            .values_list('bot_user_id', flat=True)
            .distinct()
        )
        threads = (
            BotUser.objects.filter(id__in=user_ids)
            .annotate(
                unread_count=Count(
                    'messages',
                    filter=Q(
                        messages__direction=BotMessage.DIRECTION_USER,
                        messages__is_read=False,
                    ),
                )
            )
            .order_by('-last_seen', '-created_at')[:30]
        )
        return Response([_thread_payload(thread) for thread in threads])


class TelegramSupportThreadDetailView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request, thread_id: int):
        thread = BotUser.objects.filter(pk=thread_id).first() if is_object_id(thread_id) else None
        if not thread:
            return Response({'detail': 'Suhbat topilmadi.'}, status=status.HTTP_404_NOT_FOUND)
        thread.messages.filter(direction=BotMessage.DIRECTION_USER).update(is_read=True)
        messages = thread.messages.order_by('created_at')[:200]
        return Response({
            **_thread_payload(thread),
            'messages': [
                {
                    'id': item.id,
                    'direction': item.direction,
                    'text': item.text,
                    'caption': item.caption,
                    'content_type': item.content_type,
                    'file_id': item.file_id,
                    'created_at': item.created_at,
                }
                for item in messages
            ],
        })

    def post(self, request, thread_id: int):
        thread = BotUser.objects.filter(pk=thread_id).first() if is_object_id(thread_id) else None
        if not thread:
            return Response({'detail': 'Suhbat topilmadi.'}, status=status.HTTP_404_NOT_FOUND)
        text = str((request.data or {}).get('text') or '').strip()
        if not text:
            return Response({'detail': 'Javob matni bo‘sh.'}, status=status.HTTP_400_BAD_REQUEST)

        api = _api()
        if not api.configured:
            return Response(
                {'detail': 'TELEGRAM_BOT_TOKEN sozlanmagan.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            api.send_message(thread.telegram_id, f'👨‍💻 <b>Admin javobi:</b>\n\n{text}')
        except TelegramError as exc:
            return _telegram_error(exc)

        BotMessage.objects.create(
            bot_user=thread,
            direction=BotMessage.DIRECTION_ADMIN,
            text=text,
            content_type='text',
            is_read=True,
        )
        return Response({'ok': True, 'thread': _thread_payload(thread)})


class TelegramBotAdminsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        admins = BotUser.objects.filter(Q(is_admin=True) | Q(is_superadmin=True)).order_by(
            '-is_superadmin', 'first_name'
        )
        return Response([
            {
                'id': admin.id,
                'telegram_id': admin.telegram_id,
                'name': admin.display_name(),
                'is_superadmin': admin.is_superadmin,
            }
            for admin in admins
        ])

    def post(self, request):
        data = request.data or {}
        raw_id = data.get('telegram_id') or data.get('id')
        try:
            telegram_id = int(str(raw_id).strip())
        except (TypeError, ValueError):
            return Response({'detail': 'Telegram ID raqam bo‘lishi kerak.'}, status=status.HTTP_400_BAD_REQUEST)

        target, _ = BotUser.objects.get_or_create(
            telegram_id=telegram_id,
            defaults={'first_name': str(data.get('name') or 'Admin')},
        )
        target.is_admin = True
        target.save(update_fields=['is_admin'])

        api = _api()
        if api.configured:
            try:
                api.send_message(
                    target.telegram_id,
                    '🛡 <b>Siz FastPrava bot admini etib tayinlandingiz!</b>\n\n'
                    'Panelni ochish uchun /admin yuboring.',
                )
            except TelegramError:
                pass
        return Response({'ok': True, 'id': target.id})

    def delete(self, request):
        admin_id = (request.data or {}).get('id')
        target = BotUser.objects.filter(pk=admin_id).first() if is_object_id(admin_id) else None
        if not target:
            return Response({'detail': 'Admin topilmadi.'}, status=status.HTTP_404_NOT_FOUND)
        if target.is_superadmin:
            return Response(
                {'detail': 'Superadminni olib tashlab bo‘lmaydi.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        target.is_admin = False
        target.save(update_fields=['is_admin'])
        return Response({'ok': True})


class TelegramSiteAdminsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        admins = User.objects.filter(role__in=[UserRole.ADMIN, UserRole.SUPERADMIN]).order_by(
            '-role', 'username'
        )
        return Response([
            {
                'id': user.id,
                'username': user.username,
                'role': user.role,
                'role_display': user.get_role_display(),
            }
            for user in admins
        ])

    def post(self, request):
        value = str((request.data or {}).get('username') or '').strip().lstrip('@')
        if not value:
            return Response({'detail': 'Username yoki telefon raqam yuborilmadi.'}, status=status.HTTP_400_BAD_REQUEST)
        target = User.objects.filter(Q(username__iexact=value) | Q(phone_number=value)).first()
        if not target:
            return Response({'detail': 'Bunday foydalanuvchi topilmadi.'}, status=status.HTTP_404_NOT_FOUND)
        target.role = UserRole.ADMIN
        target.is_staff = True
        target.save(update_fields=['role', 'is_staff'])
        AdminPermission.objects.get_or_create(user=target)
        return Response({'ok': True, 'id': target.id})

    def delete(self, request):
        user_id = (request.data or {}).get('id')
        target = User.objects.filter(pk=user_id).first() if is_object_id(user_id) else None
        if not target:
            return Response({'detail': 'Foydalanuvchi topilmadi.'}, status=status.HTTP_404_NOT_FOUND)
        if target.role != UserRole.ADMIN:
            return Response(
                {'detail': 'Bu foydalanuvchini adminlikdan olib bo‘lmaydi.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        target.role = UserRole.USER
        target.is_staff = False
        target.save(update_fields=['role', 'is_staff'])
        return Response({'ok': True})


class TelegramChannelsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def _verify(self, chat_id: str) -> tuple[dict | None, Response | None]:
        api = _api()
        if not api.configured:
            return None, Response(
                {'detail': 'TELEGRAM_BOT_TOKEN sozlanmagan.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            chat = api.get_chat(chat_id)
            bot_id = api.get_me().get('id')
            member = api.get_chat_member(chat.get('id'), bot_id)
            if str(member.get('status')) not in ('creator', 'administrator', 'member'):
                return None, Response(
                    {'detail': 'Bot kanalda admin emas.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        except TelegramError as exc:
            return None, _telegram_error(exc)
        return chat, None

    def get(self, request):
        settings_obj = TelegramSettings.load()
        return Response({
            'channel': {
                'id': settings_obj.channel_id,
                'title': settings_obj.channel_title,
                'url': settings_obj.channel_url,
            },
            'required_channels': settings_obj.required_channels or [],
        })

    def post(self, request):
        data = request.data or {}
        mode = str(data.get('mode') or 'channel')
        chat_id = str(data.get('channel') or '').strip()
        invite_url = str(data.get('invite_url') or '').strip()
        if not chat_id:
            return Response({'detail': 'Kanal username yoki ID yuborilmadi.'}, status=status.HTTP_400_BAD_REQUEST)

        chat, error = self._verify(chat_id)
        if error:
            return error
        settings_obj = TelegramSettings.load()

        if mode == 'main':
            username = chat.get('username') or ''
            settings_obj.channel_id = str(chat.get('id'))
            settings_obj.channel_title = chat.get('title') or ''
            settings_obj.channel_url = f'https://t.me/{username}' if username else invite_url
            settings_obj.save(update_fields=['channel_id', 'channel_title', 'channel_url', 'updated_at'])
        elif mode == 'required':
            channels = list(settings_obj.required_channels or [])
            if any(str(item.get('id')) == str(chat.get('id')) for item in channels if isinstance(item, dict)):
                return Response({'detail': 'Bu kanal allaqachon qo‘shilgan.'}, status=status.HTTP_400_BAD_REQUEST)
            username = chat.get('username') or ''
            channels.append({
                'id': str(chat.get('id')),
                'title': chat.get('title') or str(chat.get('id')),
                'url': invite_url or (f'https://t.me/{username}' if username else ''),
            })
            settings_obj.required_channels = channels
            settings_obj.save(update_fields=['required_channels', 'updated_at'])
        else:
            return Response({'detail': "Noto'g'ri rejim."}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'ok': True})

    def delete(self, request):
        data = request.data or {}
        settings_obj = TelegramSettings.load()
        if data.get('mode') == 'required':
            index = data.get('index')
            channels = list(settings_obj.required_channels or [])
            try:
                channels.pop(int(index))
            except (TypeError, ValueError, IndexError):
                return Response({'detail': 'Kanal topilmadi.'}, status=status.HTTP_404_NOT_FOUND)
            settings_obj.required_channels = channels
            settings_obj.save(update_fields=['required_channels', 'updated_at'])
        else:
            settings_obj.channel_id = ''
            settings_obj.channel_title = ''
            settings_obj.channel_url = ''
            settings_obj.save(update_fields=['channel_id', 'channel_title', 'channel_url', 'updated_at'])
        return Response({'ok': True})


class TelegramEmojiView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request):
        data = request.data or {}
        name = str(data.get('name') or '').strip().lower()
        custom_id = str(data.get('id') or '').strip()
        fallback = str(data.get('fallback') or '⭐').strip() or '⭐'
        if not name or not custom_id:
            return Response({'detail': 'Nom va emoji ID kerak.'}, status=status.HTTP_400_BAD_REQUEST)
        settings_obj = TelegramSettings.load()
        mapping = dict(settings_obj.premium_emoji or {})
        mapping[name] = {'id': custom_id, 'fallback': fallback}
        settings_obj.premium_emoji = mapping
        settings_obj.save(update_fields=['premium_emoji', 'updated_at'])
        return Response({'ok': True, 'premium_emoji': mapping})

    def delete(self, request):
        name = str((request.data or {}).get('name') or '').strip().lower()
        settings_obj = TelegramSettings.load()
        mapping = dict(settings_obj.premium_emoji or {})
        mapping.pop(name, None)
        settings_obj.premium_emoji = mapping
        settings_obj.save(update_fields=['premium_emoji', 'updated_at'])
        return Response({'ok': True, 'premium_emoji': mapping})


class TelegramButtonStyleView(views.APIView):
    permission_classes = [IsSuperAdmin]

    ALLOWED = {'green', 'blue', 'red', 'yellow', 'purple', 'orange', 'none'}

    def post(self, request):
        color = str((request.data or {}).get('color') or '').strip().lower()
        if color not in self.ALLOWED:
            return Response({'detail': "Noto'g'ri rang."}, status=status.HTTP_400_BAD_REQUEST)
        settings_obj = TelegramSettings.load()
        settings_obj.button_color = color
        settings_obj.save(update_fields=['button_color', 'updated_at'])
        return Response({'ok': True, 'button_color': color})
