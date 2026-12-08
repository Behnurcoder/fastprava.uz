"""Compatibility settings for hosting panels that default to ``config.settings``.

The real project configuration lives in ``backend/fastprava_core/settings.py``.
This module simply makes the root-level ``manage.py`` / ``config.wsgi`` entry
points load the real FastPrava settings, so hosting works regardless of which
entry point the panel picks.
"""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / 'backend'
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastprava_core.settings import *  # noqa: F401,F403
