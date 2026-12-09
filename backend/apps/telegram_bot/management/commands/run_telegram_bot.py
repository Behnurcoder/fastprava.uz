"""Start the FastPrava Telegram bot (long polling).

Usage:
    python manage.py run_telegram_bot

The token is read from TELEGRAM_BOT_TOKEN (environment) or from the
superadmin panel (TelegramSettings.bot_token). The worker waits for a token,
so it can be started before the token is configured. In Docker it is started
automatically by docker-entrypoint.sh.
"""

from django.core.management.base import BaseCommand

from apps.telegram_bot.api import TelegramAPI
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

        if not api.configured:
            self.stdout.write(
                'Token hozircha yoq — superadmin panelda tokenni qo‘ygunga '
                'qadar kutamiz...'
            )
        else:
            self.stdout.write(f'Bot ishga tushmoqda: @{engine.settings_obj.bot_username or "?"}')
        engine.run_forever()
