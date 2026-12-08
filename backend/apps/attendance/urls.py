from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import AttendanceViewSet, AttendanceHeartbeatView, AttendanceReportView

router = DefaultRouter()
router.register(r'logs', AttendanceViewSet, basename='attendance-logs')

urlpatterns = [
    path('heartbeat/', AttendanceHeartbeatView.as_view(), name='attendance_heartbeat'),
    path('reports/', AttendanceReportView.as_view(), name='attendance_reports'),
    path('', include(router.urls)),
]
