import os
import secrets
from pathlib import Path
from datetime import timedelta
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
    'fastprava_core.apps.MongoAdminConfig',
    'fastprava_core.apps.MongoAuthConfig',
    'fastprava_core.apps.MongoContentTypesConfig',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    'django_filters',

    # Fastprava core apps
    'fastprava_core.apps.CoreConfig',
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
# Database: MongoDB Atlas (django-mongodb-backend)
# ---------------------------------------------------------------------------
# MONGODB_URI is the Atlas connection string, e.g.
#   mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
# MONGODB_NAME is the database name (default: fastprava). A database name in
# the URI path (...mongodb.net/fastprava?...) is used when MONGODB_NAME is empty.
# DATABASE_URL is accepted too when it starts with mongodb:// or mongodb+srv://.
from django.core.exceptions import ImproperlyConfigured  # noqa: E402
from urllib.parse import urlsplit  # noqa: E402

_database_url = os.getenv('DATABASE_URL', '').strip()
MONGODB_URI = os.getenv('MONGODB_URI', '').strip() or (
    _database_url if _database_url.startswith(('mongodb://', 'mongodb+srv://')) else ''
)
if not MONGODB_URI:
    MONGODB_URI = 'mongodb://localhost:27017/'


def _mongodb_name():
    configured = os.getenv('MONGODB_NAME', '').strip()
    if configured:
        return configured
    # mongodb+srv://user:pass@host/DBNAME?options -> DBNAME
    from_uri = urlsplit(MONGODB_URI).path.strip('/')
    return from_uri or 'fastprava'


DATABASES = {
    'default': {
        'ENGINE': 'django_mongodb_backend',
        'HOST': MONGODB_URI,
        'NAME': _mongodb_name(),
        'OPTIONS': {
            'serverSelectionTimeoutMS': int(os.getenv('MONGODB_TIMEOUT_MS', '10000')),
            'appname': 'fastprava',
        },
    }
}

# One-time import from the former PostgreSQL/SQLite database:
#   LEGACY_DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DBNAME
#   python manage.py import_legacy
LEGACY_DATABASE_URL = os.getenv('LEGACY_DATABASE_URL', '').strip()
if LEGACY_DATABASE_URL:
    import dj_database_url  # noqa: E402

    DATABASES['legacy'] = dj_database_url.parse(LEGACY_DATABASE_URL)
    if DATABASES['legacy']['ENGINE'] == 'django_mongodb_backend':
        raise ImproperlyConfigured('LEGACY_DATABASE_URL PostgreSQL yoki SQLite bo\'lishi kerak.')

MIGRATION_MODULES = {
    'admin': 'mongo_migrations.admin',
    'auth': 'mongo_migrations.auth',
    'contenttypes': 'mongo_migrations.contenttypes',
}

AUTH_USER_MODEL = 'accounts.User'

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 6},
    },
]

REST_FRAMEWORK = {
    # ObjectId primary keys are rendered as strings.
    'DEFAULT_RENDERER_CLASSES': (
        'fastprava_core.mongo.MongoJSONRenderer',
        'rest_framework.renderers.BrowsableAPIRenderer',
    ),
    'EXCEPTION_HANDLER': 'fastprava_core.mongo.exception_handler',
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

DEFAULT_AUTO_FIELD = 'django_mongodb_backend.fields.ObjectIdAutoField'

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
