"""Start the FastPrava Telegram bot (long polling).

Usage:
    python manage.py run_telegram_bot

The bot reads TELEGRAM_BOT_TOKEN from the environment. In Docker it is started
automatically by docker-entrypoint.sh when a token is configured and
RUN_TELEGRAM_BOT is not disabled.
"""

from django.core.management.base import BaseCommand, CommandError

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
        if not api.configured:
            raise CommandError(
                'TELEGRAM_BOT_TOKEN sozlanmagan. Hosting panelida token qo‘ying.'
            )

        engine = BotEngine(api=api)

        if options['once']:
            engine.ensure_env_superadmins()
            engine.bot_info = api.get_me()
            updates = api.get_updates(timeout=0)
            for update in updates:
                engine.handle_update(update)
            self.stdout.write(self.style.SUCCESS(f'{len(updates)} ta update bajarildi.'))
            return

        self.stdout.write('FastPrava Telegram bot ishga tushdi (Ctrl+C bilan to‘xtatiladi).')
        engine.run_forever()
