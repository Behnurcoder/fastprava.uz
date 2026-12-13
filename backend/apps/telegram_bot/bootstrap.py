"""Telegram bot worker'ini o'z-o'zini tiklash bilan ishga tushirish.

Faqat bot bilan bog'liq kod. Veb ilovasi (WSGI/Docker) ishga tushganda
``ensure_worker()`` chaqiriladi: agar bot allaqachon ishlamayotgan bo'lsa,
alohida jarayonda ``run_telegram_bot`` ni yo'lga qo'yadi. Shu bilan bot
WSGI hostingda ham, Dockerda ham ishlaydi va veb ishchilari qayta
boshlanganda ham yo'qolib qolmaydi.
"""

from __future__ import annotations

import os
import subprocess
import sys
import tempfile
from pathlib import Path

from django.conf import settings

_TMP = Path(tempfile.gettempdir())
PID_FILE = Path(os.getenv('TELEGRAM_BOT_PID_FILE') or str(_TMP / 'fastprava-telegram-bot.pid'))
LOG_FILE = Path(os.getenv('TELEGRAM_BOT_LOG_FILE') or str(_TMP / 'fastprava-telegram-bot.log'))


def enabled() -> bool:
    return os.getenv('RUN_TELEGRAM_BOT', '1').strip().lower() not in ('0', 'false', 'no', 'off')


def _pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    try:
        os.kill(pid, 0)
        return True
    except (OSError, ValueError):
        return False


def read_pid() -> int | None:
    """Joriy tirik bot jarayonining PID ini qaytaradi (yoki ``None``)."""
    try:
        pid = int(PID_FILE.read_text().strip())
    except (OSError, ValueError):
        return None
    return pid if _pid_alive(pid) else None


def claim_worker() -> bool:
    """Bot jarayoni uchun PID faylni egallaydi. Ikki bot ishlamasligini oldini oladi."""
    if read_pid() is not None:
        return False
    PID_FILE.parent.mkdir(parents=True, exist_ok=True)
    PID_FILE.write_text(str(os.getpid()))
    return True


def clear_worker() -> None:
    """Faqat o'z PID ini o'chiradi — boshqa jarayonning lock'iga tegmaydi."""
    try:
        if PID_FILE.exists() and PID_FILE.read_text().strip() == str(os.getpid()):
            PID_FILE.unlink()
    except OSError:
        pass


def worker_fresh() -> bool:
    """Boshqa (masalan Docker) ishchi yaqindа Telegram'ga murojaat qilganmi?"""
    try:
        from django.utils import timezone

        from apps.telegram_bot.models import TelegramSettings

        last = TelegramSettings.load().last_poll_at
        return bool(last and (timezone.now() - last).total_seconds() < 120)
    except Exception:
        return False


def ensure_worker() -> bool:
    """Kerak bo'lsa, botni alohida jarayonda ishga tushiradi.

    Hech qanday holatda istisno tashlamaydi — sayt ishga tushishini buzmaydi.
    """
    if not enabled():
        return False
    if read_pid() is not None:
        return False
    if worker_fresh():
        return False

    manage_py = Path(settings.BASE_DIR) / 'manage.py'
    if not manage_py.exists():
        return False

    try:
        LOG_FILE.parent.mkdir(parents=True, exist_ok=True)
        log = open(LOG_FILE, 'a', buffering=1)
        process = subprocess.Popen(
            [sys.executable, str(manage_py), 'run_telegram_bot'],
            cwd=str(settings.BASE_DIR),
            stdin=subprocess.DEVNULL,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
            close_fds=True,
            env=os.environ.copy(),
        )
        # Bola jarayon Python'ni ishga tushirguncha lock'ni uning PID'i bilan yozamiz.
        PID_FILE.write_text(str(process.pid))
        print(f'[fastprava] telegram bot worker started (pid {process.pid})')
        return True
    except Exception as exc:  # never break the site
        print(f'[fastprava] telegram bot auto-start skipped: {exc}')
        return False
