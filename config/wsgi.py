"""Compatibility WSGI entry point for hosting panels that default to ``config``.

The real application lives in ``backend/fastprava_core``. Importing it here
means both ``config.wsgi:application`` and ``fastprava_core.wsgi:application``
serve the same project (including the optional superadmin bootstrap).
"""

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / 'backend'
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastprava_core.wsgi import application  # noqa: E402,F401
