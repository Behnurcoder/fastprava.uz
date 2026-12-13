"""Ensure the Telegram bot worker is running.

Useful on shared hosting with a cron/scheduler:

    python manage.py ensure_telegram_bot

It does nothing when a live worker exists or when the bot polled Telegram
recently, so calling it every minute is safe.
"""

from django.core.management.base import BaseCommand

from apps.telegram_bot.bootstrap import enabled, ensure_worker, read_pid, worker_fresh


class Command(BaseCommand):
    help = 'Start the Telegram bot worker if it is not running.'

    def handle(self, *args, **options):
        if not enabled():
            self.stdout.write('RUN_TELEGRAM_BOT o‘chirilgan — hech narsa qilinmadi.')
            return

        pid = read_pid()
        if pid:
            self.stdout.write(f'Bot allaqachon ishlamoqda (PID {pid}).')
            return
        if worker_fresh():
            self.stdout.write('Bot yaqindа ishlagan — yangi jarayon boshlanmadi.')
            return
        if ensure_worker():
            self.stdout.write(self.style.SUCCESS('Bot worker ishga tushirildi.'))
        else:
            self.stdout.write('Bot worker ishga tushirilmadi (loglarga qarang).')
