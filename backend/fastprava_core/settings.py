import os
import secrets
from pathlib import Path
from datetime import timedelta
import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables
load_dotenv(BASE_DIR.parent / '.env')
load_dotenv(BASE_DIR / '.env')

DEBUG = os.getenv('DEBUG', 'False').lower() in ('true', '1', 'yes')

# SECRET_KEY faqat environment'dan olinadi; kodda saqlanmaydi.
SECRET_KEY = os.getenv('SECRET_KEY')


def _load_or_create_secret_key(paths):
    """Return a stable SECRET_KEY persisted on disk when env is missing.

    Shared hosting often restarts the app without a SECRET_KEY env var. A new
    random key on every start invalidates JWT tokens and sessions, which shows
    up as "Given token not valid for any token type" after a restart.

    Candidates are checked in order: in Docker the first one is the persistent
    /app/data volume, so rebuilding the container does not log everyone out.
    An existing key found in a non-persistent location is copied forward.
    """
    found_path = None
    found_value = None
    for path in paths:
        try:
            existing = path.read_text(encoding='utf-8').strip()
            if existing:
                found_path = path
                found_value = existing
                break
        except OSError:
            pass

    if found_value:
        # Copy the key into a more persistent candidate (e.g. the data volume)
        # so future rebuilds keep sessions and JWT tokens valid.
        for target in paths:
            if target == found_path:
                break
            if not target.parent.exists() or target.exists():
                continue
            try:
                target.write_text(found_value, encoding='utf-8')
            except OSError:
                pass
            break
        return found_value

    generated = secrets.token_urlsafe(64)
    for path in paths:
        if not path.parent.exists():
            continue
        try:
            fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            # Another worker created the file first — use its value.
            try:
                existing = path.read_text(encoding='utf-8').strip()
                if existing:
                    return existing
            except OSError:
                pass
            continue
        except OSError:
            continue

        with os.fdopen(fd, 'w', encoding='utf-8') as handle:
            handle.write(generated)
        return generated
    return generated


if not SECRET_KEY:
    SECRET_KEY = _load_or_create_secret_key([
        BASE_DIR.parent / 'data' / '.secret_key',  # Docker persistent volume
        BASE_DIR / '.secret_key',                  # backend/.secret_key
        BASE_DIR.parent / '.secret_key',           # repo / container root
    ])

# ALLOWED_HOSTS env'dan o'qiladi (vergul bilan). Bo'sh bo'lsa - barcha hostlar.
ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv('ALLOWED_HOSTS', '*').split(',')
    if host.strip()
] or ['*']

# Hosts allowed to send unsafe requests (forms/panel) over HTTPS.
CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.getenv('CSRF_TRUSTED_ORIGINS', '').split(',')
    if origin.strip()
]

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    'django_filters',

    # Fastprava core apps
    'apps.accounts',
    'apps.tests_quiz',
    'apps.materials',
    'apps.attendance',
    'apps.support',
    'apps.subscriptions',
    'apps.ai_assistant',
    'apps.settings_monitoring',
    'apps.telegram_bot',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    # Compress HTML/JSON/JS/CSS responses (the SPA bundle is served by Django).
    'apps.settings_monitoring.middleware.TextGZipMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    # FastPrava custom monitoring and audit middleware
    'apps.settings_monitoring.middleware.MonitoringAndAuditMiddleware',
]

ROOT_URLCONF = 'fastprava_core.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'fastprava_core.wsgi.application'

# ---------------------------------------------------------------------------
# Database: PostgreSQL (local development and production)
# ---------------------------------------------------------------------------
# Set DATABASE_URL, e.g. postgresql://USER:PASSWORD@HOST:5432/DBNAME
# or the separate DB_NAME / DB_USER / DB_PASSWORD / DB_HOST / DB_PORT values.
# Local setup: scripts/local_postgres.ps1
#
# Temporary SQLite mode: DB_BACKEND=sqlite. The container entrypoint switches
# to it by itself while the hosting panel's PostgreSQL is unreachable and the
# site has never run on PostgreSQL (see docker-entrypoint.sh). The file lives
# on the persistent volume: SQLITE_PATH, default /data/db.sqlite3.
DB_CONN_MAX_AGE = int(os.getenv('DB_CONN_MAX_AGE', '60'))
DATABASE_URL = os.getenv('DATABASE_URL', '').strip()
DB_BACKEND = os.getenv('DB_BACKEND', '').strip().lower()


def default_sqlite_path():
    configured = os.getenv('SQLITE_PATH', '').strip()
    if configured:
        return Path(configured)
    if Path('/data').is_dir():
        return Path('/data/db.sqlite3')
    return BASE_DIR / 'db.sqlite3'


if DB_BACKEND == 'sqlite':
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': default_sqlite_path(),
            'OPTIONS': {'timeout': 20},
        }
    }
elif DATABASE_URL:
    DATABASES = {
        'default': dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=DB_CONN_MAX_AGE,
            conn_health_checks=True,
        )
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.getenv('DB_NAME', 'fastprava_db'),
            'USER': os.getenv('DB_USER', 'fastprava'),
            'PASSWORD': os.getenv('DB_PASSWORD', ''),
            'HOST': os.getenv('DB_HOST', 'localhost'),
            'PORT': os.getenv('DB_PORT', '5432'),
            'CONN_MAX_AGE': DB_CONN_MAX_AGE,
            'CONN_HEALTH_CHECKS': True,
        }
    }

if DB_BACKEND != 'sqlite':
    if DATABASES['default']['ENGINE'] != 'django.db.backends.postgresql':
        from django.core.exceptions import ImproperlyConfigured

        _scheme = DATABASE_URL.split('://', 1)[0] if DATABASE_URL else "(bo'sh)"
        raise ImproperlyConfigured(
            "DATABASE_URL PostgreSQL bo'lishi kerak, lekin sxemasi "
            f"'{_scheme}' ({DATABASES['default']['ENGINE']}). Namuna: "
            "postgresql://USER:PASSWORD@HOST:5432/DBNAME. SQLite uchun "
            "DB_BACKEND=sqlite qo'ying. Terminalda o'rnatilgan DATABASE_URL .env "
            "dagidan ustun turadi - PowerShell'da 'Remove-Item Env:DATABASE_URL'."
        )

    _db_options = DATABASES['default'].setdefault('OPTIONS', {})
    _db_options.setdefault('connect_timeout', int(os.getenv('DB_CONNECT_TIMEOUT', '10')))
    _sslmode = os.getenv('DB_SSLMODE', '').strip()
    if _sslmode:
        _db_options['sslmode'] = _sslmode

AUTH_USER_MODEL = 'accounts.User'

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 6},
    },
]

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_FILTER_BACKENDS': (
        'django_filters.rest_framework.DjangoFilterBackend',
        'rest_framework.filters.SearchFilter',
        'rest_framework.filters.OrderingFilter',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': '120/minute',
        'user': '600/minute',
    }
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(days=1),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=14),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': False,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}

CORS_ALLOW_ALL_ORIGINS = True
CORS_ALLOW_CREDENTIALS = True

# HTTPS behind the hosting reverse proxy.
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
_secure_cookies = os.getenv('SECURE_COOKIES', '' if DEBUG else '1').lower() in ('1', 'true', 'yes', 'on')
SESSION_COOKIE_SECURE = _secure_cookies
CSRF_COOKIE_SECURE = _secure_cookies
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = 'SAMEORIGIN'

LANGUAGE_CODE = 'uz'
TIME_ZONE = 'Asia/Tashkent'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR.parent / 'static'
STATICFILES_DIRS = [BASE_DIR / 'static']

MEDIA_URL = '/media/'
_env_media_root = os.getenv('MEDIA_ROOT', '').strip()
if _env_media_root:
    MEDIA_ROOT = Path(_env_media_root)
elif Path('/data').is_dir():
    MEDIA_ROOT = Path('/data/media')
else:
    MEDIA_ROOT = BASE_DIR.parent / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# File Upload limits
DATA_UPLOAD_MAX_MEMORY_SIZE = 104857600  # 100 MB
FILE_UPLOAD_MAX_MEMORY_SIZE = 104857600  # 100 MB

# ---------------------------------------------------------------------------
# Telegram bot
# ---------------------------------------------------------------------------
# Token is read from the hosting panel environment only; never hardcode it.
TELEGRAM_BOT_TOKEN = os.getenv('TELEGRAM_BOT_TOKEN', '').strip()
TELEGRAM_SETUP_CODE = os.getenv('TELEGRAM_SETUP_CODE', '').strip()
TELEGRAM_SUPERADMIN_IDS = [
    item.strip()
    for item in os.getenv('TELEGRAM_SUPERADMIN_IDS', '').replace(';', ',').split(',')
    if item.strip()
]
# The entrypoint starts the long-polling bot when this is enabled (default on
# whenever a token is configured, because the bot needs a single process).
RUN_TELEGRAM_BOT = os.getenv('RUN_TELEGRAM_BOT', '1').lower() in ('1', 'true', 'yes', 'on')

SITE_PUBLIC_URL = os.getenv('SITE_PUBLIC_URL', 'https://fastprava-uz.itc-host.uz').rstrip('/')
