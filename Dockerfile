# FastPrava backend image — build context is the repository root:
#   docker build -t fastprava-backend .
FROM mirror.gcr.io/library/python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend /app/
COPY frontend/dist /frontend/dist

RUN SECRET_KEY=build-only-key python manage.py collectstatic --noinput || true

EXPOSE 8000

CMD ["gunicorn", "fastprava_core.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "4"]
