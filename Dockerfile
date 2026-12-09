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

# Collect static assets for the Django panel/admin. A failure here must never
# break the image build; the app still runs and files can be collected later.
RUN mkdir -p /static /media \
 && SECRET_KEY=build-only-key python manage.py collectstatic --noinput --clear \
 || echo "collectstatic skipped"

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)" || exit 1

# Apply pending migrations before the workers start; --preload makes sure the
# startup hook (auto-migrate/bootstrap) runs once instead of once per worker.
CMD ["sh", "-c", "python manage.py migrate --noinput || true; exec gunicorn fastprava_core.wsgi:application --bind 0.0.0.0:8000 --workers 4 --preload --timeout 120"]
