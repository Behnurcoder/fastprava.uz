# FastPrava image — build context is the repository root:
#   docker build -t fastprava .
#
# No apt-get step on purpose: every Python dependency ships manylinux wheels
# (psycopg2-binary, Pillow, ...), so the image builds without compiling and
# without depending on Debian mirrors, which is the most common cause of
# "docker build" failures/timeouts on hosting panels.

ARG BASE_IMAGE=mirror.gcr.io/library/python:3.12-slim
FROM ${BASE_IMAGE}

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_DEFAULT_TIMEOUT=120 \
    DJANGO_SETTINGS_MODULE=fastprava_core.settings

WORKDIR /app

# Python dependencies (requirements.txt lives at the repository root).
COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir --retries 5 --timeout 120 -r requirements.txt

# Django project (backend/ -> /app) and the prebuilt React frontend. The app
# serves the SPA from BASE_DIR/../frontend/dist, i.e. /frontend/dist here.
COPY backend /app/
COPY frontend/dist /frontend/dist

# Keep a pristine copy of the bundled database. The entrypoint restores it when
# a panel/deploy starts with an empty SQLite file (no tables at all), so the
# site is immediately usable after a fresh deploy. /opt is outside /app so a
# panel that bind-mounts /app cannot hide it.
RUN mkdir -p /opt/fastprava \
 && cp -f /app/db.sqlite3 /opt/fastprava/db.seed.sqlite3 \
 && cp -f /app/db.sqlite3 /app/db.seed.sqlite3 \
 || echo "seed database skipped"

# Collect static assets for the Django panel/admin. A failure here must never
# break the image build; the app still runs and files can be collected later.
RUN mkdir -p /static /media \
 && SECRET_KEY=build-only-key python manage.py collectstatic --noinput --clear \
 || echo "collectstatic skipped"

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=5 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)" || exit 1

# The entrypoint applies migrations (and restores the seed DB if needed) before
# starting gunicorn; --preload makes the startup hook run once, not per worker.
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["gunicorn", "fastprava_core.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "4", "--preload", "--timeout", "120"]
