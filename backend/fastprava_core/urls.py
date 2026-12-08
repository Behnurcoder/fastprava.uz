from django.contrib import admin
from django.urls import path, include
from django.conf import settings
from django.conf.urls.static import static
from apps.accounts.panel_views import panel_login, panel_logout, admin_panel, superadmin_panel

urlpatterns = [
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
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
