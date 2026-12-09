"""Thin, dependency-free Telegram Bot API client.

The project already depends on `requests`, so using long polling directly keeps
the deployment simple: no extra process manager, no webhook domain and no
additional Python package.
"""

from __future__ import annotations

import json
import os
from typing import Any

import requests


def default_token() -> str:
    """Return the bot token from the environment or the database.

    Hosting panels that cannot inject environment variables let the
    superadmin paste the token in the Telegram bot panel instead; it is then
    stored in TelegramSettings.bot_token and never exposed via the API.
    """
    env_token = (os.getenv('TELEGRAM_BOT_TOKEN', '') or '').strip()
    if env_token:
        return env_token
    try:
        from apps.telegram_bot.models import TelegramSettings

        return (TelegramSettings.load().bot_token or '').strip()
    except Exception:  # database not ready yet
        return ''


class TelegramError(Exception):
    def __init__(self, method: str, description: str, status_code: int | None = None):
        self.method = method
        self.description = description
        self.status_code = status_code
        super().__init__(f'{method}: {description}')


class TelegramAPI:
    def __init__(self, token: str | None = None, timeout: int = 25):
        self.token = (token if token is not None else default_token())
        self.timeout = timeout
        self.session = requests.Session()
        self._me: dict[str, Any] | None = None

    @property
    def configured(self) -> bool:
        return bool(self.token)

    def _url(self, method: str) -> str:
        return f'https://api.telegram.org/bot{self.token}/{method}'

    def call(self, method: str, http_timeout: int | None = None, **params: Any) -> Any:
        if not self.token:
            raise TelegramError(method, 'TELEGRAM_BOT_TOKEN sozlanmagan')
        try:
            response = self.session.post(
                self._url(method),
                data={key: value for key, value in params.items() if value is not None},
                timeout=http_timeout or self.timeout,
            )
        except requests.RequestException as exc:
            raise TelegramError(method, f'Tarmoq xatosi: {exc}') from exc

        try:
            payload = response.json()
        except ValueError as exc:
            raise TelegramError(method, f'Telegram javobi JSON emas (HTTP {response.status_code})') from exc

        if not payload.get('ok'):
            raise TelegramError(
                method,
                str(payload.get('description') or 'Telegram xatosi'),
                payload.get('error_code') or response.status_code,
            )
        return payload.get('result')

    def get_me(self) -> dict[str, Any]:
        if self._me is None:
            self._me = self.call('getMe')
        return self._me

    def get_updates(self, offset: int = 0, timeout: int = 30) -> list[dict[str, Any]]:
        return self.call(
            'getUpdates',
            http_timeout=timeout + 10,
            offset=offset,
            timeout=timeout,
            allowed_updates=json.dumps(
                ['message', 'callback_query', 'edited_message', 'channel_post']
            ),
        ) or []

    def send_message(
        self,
        chat_id: int | str,
        text: str,
        reply_markup: dict | None = None,
        parse_mode: str | None = 'HTML',
        disable_web_page_preview: bool = True,
    ) -> dict[str, Any]:
        return self.call(
            'sendMessage',
            chat_id=chat_id,
            text=text,
            parse_mode=parse_mode,
            disable_web_page_preview=disable_web_page_preview,
            reply_markup=json.dumps(reply_markup) if reply_markup else None,
        )

    def edit_message_text(
        self,
        chat_id: int | str,
        message_id: int,
        text: str,
        reply_markup: dict | None = None,
        parse_mode: str | None = 'HTML',
    ) -> dict[str, Any]:
        return self.call(
            'editMessageText',
            chat_id=chat_id,
            message_id=message_id,
            text=text,
            parse_mode=parse_mode,
            disable_web_page_preview=True,
            reply_markup=json.dumps(reply_markup) if reply_markup else None,
        )

    def copy_message(
        self,
        chat_id: int | str,
        from_chat_id: int | str,
        message_id: int,
        caption: str | None = None,
        parse_mode: str | None = 'HTML',
        reply_markup: dict | None = None,
    ) -> dict[str, Any]:
        return self.call(
            'copyMessage',
            chat_id=chat_id,
            from_chat_id=from_chat_id,
            message_id=message_id,
            caption=caption,
            parse_mode=parse_mode if caption else None,
            reply_markup=json.dumps(reply_markup) if reply_markup else None,
        )

    def answer_callback_query(self, callback_query_id: str, text: str | None = None, show_alert: bool = False) -> Any:
        return self.call(
            'answerCallbackQuery',
            callback_query_id=callback_query_id,
            text=text,
            show_alert=show_alert,
        )

    def get_chat(self, chat_id: str) -> dict[str, Any]:
        return self.call('getChat', chat_id=chat_id)

    def get_chat_member(self, chat_id: str, user_id: int) -> dict[str, Any]:
        return self.call('getChatMember', chat_id=chat_id, user_id=user_id)

    def set_my_commands(self, commands: list[dict[str, str]]) -> Any:
        return self.call('setMyCommands', commands=json.dumps(commands))
