from django.contrib import admin
from django.urls import path, include, re_path, register_converter
from django.conf import settings
from django.conf.urls.static import static
import json

from django.http import FileResponse, HttpResponse, JsonResponse
from django.views.static import serve as static_serve
from apps.accounts.panel_views import panel_login, panel_logout, admin_panel, superadmin_panel
from apps.settings_monitoring.models import SiteSettings
from fastprava_core.mongo import ObjectIdConverter

register_converter(ObjectIdConverter, 'oid')


def android_apk_enabled():
    site_settings = SiteSettings.objects.order_by('pk').only('translations_json').first()
    translations = site_settings.translations_json if site_settings and isinstance(site_settings.translations_json, dict) else {}
    return bool(translations.get('android_apk_enabled', True))


def health_check(request):
    """Liveness/readiness probe used by Docker and hosting panels."""
    db_status = 'ok'
    try:
        from fastprava_core.mongo import ping_database

        ping_database()
    except Exception:
        db_status = 'error'

    payload = {
        'status': 'ok' if db_status == 'ok' else 'degraded',
        'service': 'fastprava',
        'db': db_status,
    }
    return JsonResponse(payload, status=200 if db_status == 'ok' else 503)

urlpatterns = [
    path('health', health_check, name='health'),
    path('django-admin/', admin.site.urls),

    # Server-rendered Django management panels
    path('panel/login/', panel_login, name='panel-login'),
    path('panel/logout/', panel_logout, name='panel-logout'),
    path('panel/admin/', admin_panel, name='panel-admin'),
    path('panel/superadmin/', superadmin_panel, name='panel-superadmin'),

    # API endpoints
    path('api/auth/', include('apps.accounts.urls')),
    path('api/tests/', include('apps.tests_quiz.urls')),
    path('api/materials/', include('apps.materials.urls')),
    path('api/attendance/', include('apps.attendance.urls')),
    path('api/support/', include('apps.support.urls')),
    path('api/subscriptions/', include('apps.subscriptions.urls')),
    path('api/ai/', include('apps.ai_assistant.urls')),
    path('api/system/', include('apps.settings_monitoring.urls')),
    path('api/telegram/', include('apps.telegram_bot.urls')),
]

if settings.DEBUG:
    urlpatterns += [
        re_path(r'^media/support_(attachments|replies)/', lambda request, path=None: HttpResponse(status=404)),
    ]
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
else:
    # Shared hosting: serve uploaded media and collected static files via Django.
    urlpatterns += [
        re_path(r'^media/support_(attachments|replies)/', lambda request, path=None: HttpResponse(status=404)),
        re_path(r'^media/(?P<path>.*)$', static_serve, {'document_root': str(settings.MEDIA_ROOT)}),
        re_path(r'^static/(?P<path>.*)$', static_serve, {'document_root': str(settings.STATIC_ROOT)}),
    ]

# ---------------------------------------------------------------------------
# React (Vite) frontend
# ---------------------------------------------------------------------------
FRONTEND_DIST = settings.BASE_DIR.parent / 'frontend' / 'dist'


def android_apk(request):
    if not android_apk_enabled():
        return HttpResponse('Android ilovasi yuklab olish vaqtincha o‘chirilgan.', status=404, content_type='text/plain; charset=utf-8')
    apk_file = FRONTEND_DIST / 'downloads' / 'fastprava-android.apk'
    if apk_file.exists():
        return FileResponse(
            open(apk_file, 'rb'),
            content_type='application/vnd.android.package-archive',
            as_attachment=True,
            filename='fastprava-android.apk',
        )
    return HttpResponse('Android ilova fayli topilmadi.', status=404, content_type='text/plain; charset=utf-8')


def version_json(request):
    version_data = {'version': '0.0.0'}
    version_file = FRONTEND_DIST / 'version.json'
    if version_file.exists():
        try:
            version_data = json.loads(version_file.read_text(encoding='utf-8'))
        except (OSError, json.JSONDecodeError):
            pass
    enabled = android_apk_enabled()
    version_data['apk_enabled'] = enabled
    if not enabled:
        version_data['apkUrl'] = ''
    response = JsonResponse(version_data)
    response['Cache-Control'] = 'no-cache, must-revalidate'
    return response


def frontend_index(request, path=None):
    index_file = FRONTEND_DIST / 'index.html'
    if index_file.exists():
        response = FileResponse(open(index_file, 'rb'), content_type='text/html')
        # Never let browsers/PWA keep an old index.html (and its old JS bundle).
        response['Cache-Control'] = 'no-cache, must-revalidate'
        return response
    return HttpResponse(
        'Frontend build topilmadi. `frontend` papkasida `npm run build` bajarilishi kerak.',
        status=503,
        content_type='text/plain; charset=utf-8',
    )


def hashed_asset(request, path):
    """Vite assets have content hashes in their names: cache them for a year."""
    response = static_serve(request, path, document_root=str(FRONTEND_DIST / 'assets'))
    if response.status_code == 200:
        response['Cache-Control'] = 'public, max-age=31536000, immutable'
    return response


if (FRONTEND_DIST / 'index.html').exists():
    urlpatterns += [
        re_path(r'^assets/(?P<path>.*)$', hashed_asset),
        re_path(
            r'^(?P<path>favicon\.svg|icons\.svg|logo\.jpg|manifest\.webmanifest|sw\.js)$',
            static_serve,
            {'document_root': str(FRONTEND_DIST)},
        ),
        path('downloads/fastprava-android.apk', android_apk, name='android-apk'),
        path('version.json', version_json, name='version-json'),
        # Everything else goes to the React router, except real Django routes.
        re_path(r'^(?!api/|panel/|django-admin/|static/|media/|downloads/|version\.json$).*$', frontend_index),
    ]
