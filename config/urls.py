"""Compatibility URLconf for hosting panels that default to ``config.urls``.

The real routes live in ``backend/fastprava_core/urls.py``. Importing them here
means the root scaffold and the real project behave identically.
"""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / 'backend'
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastprava_core.urls import *  # noqa: F401,F403
from fastprava_core.urls import urlpatterns  # noqa: F401
