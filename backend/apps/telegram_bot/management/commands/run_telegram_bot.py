"""Start the FastPrava Telegram bot (long polling).

Usage:
    python manage.py run_telegram_bot

The token is read from TELEGRAM_BOT_TOKEN (environment) or from the
superadmin panel (TelegramSettings.bot_token). The worker waits for a token,
so it can be started before the token is configured. In Docker it is started
automatically by docker-entrypoint.sh; on WSGI hosting it is started by
apps.telegram_bot.bootstrap from wsgi.py.

A PID lock prevents two workers from polling the same token at once.
"""

import os
import time
import traceback

from django.core.management.base import BaseCommand

from apps.telegram_bot.api import TelegramAPI
from apps.telegram_bot.bootstrap import clear_worker, claim_worker, read_pid
from apps.telegram_bot.engine import BotEngine


class Command(BaseCommand):
    help = 'Run the FastPrava Telegram bot with long polling.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--once',
            action='store_true',
            help='Handle the current update batch once and exit (for testing).',
        )

    def handle(self, *args, **options):
        api = TelegramAPI()
        engine = BotEngine(api=api)

        if options['once']:
            if not api.configured:
                self.stdout.write('Token yoq — bajariladigan update yoq.')
                return
            engine.ensure_env_superadmins()
            engine.bot_info = api.get_me()
            updates = api.get_updates(timeout=0)
            for update in updates:
                engine.handle_update(update)
            self.stdout.write(self.style.SUCCESS(f'{len(updates)} ta update bajarildi.'))
            return

        existing = read_pid()
        if existing and existing != os.getpid():
            self.stdout.write(f'Bot allaqachon ishlamoqda (PID {existing}).')
            return
        if existing is None and not claim_worker():
            self.stdout.write('Bot allaqachon ishlamoqda.')
            return

        if not api.configured:
            self.stdout.write(
                'Token hozircha yoq — superadmin panelda tokenni qo‘ygunga '
                'qadar kutamiz...'
            )
        else:
            self.stdout.write(f'Bot ishga tushmoqda: @{engine.settings_obj.bot_username or "?"}')

        try:
            # Kutilmagan xatolikda 10 soniyadan keyin qayta ishga tushamiz.
            while True:
                try:
                    engine.run_forever()
                except Exception:
                    self.stderr.write('Bot worker xatolik bilan to‘xtadi:\n' + traceback.format_exc())
                time.sleep(10)
        finally:
            clear_worker()
