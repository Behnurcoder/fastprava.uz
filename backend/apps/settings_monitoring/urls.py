from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SiteSettingsView, AnnouncementViewSet, RealSystemMonitoringView

router = DefaultRouter()
router.register(r'announcements', AnnouncementViewSet, basename='announcements')

urlpatterns = [
    path('site-settings/', SiteSettingsView.as_view(), name='site_settings'),
    path('monitoring/', RealSystemMonitoringView.as_view(), name='system_monitoring'),
    path('', include(router.urls)),
]
