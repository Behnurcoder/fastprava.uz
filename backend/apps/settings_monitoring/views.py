import time
from django.utils import timezone
from django.db import connection
from django.db.models import Avg, Count
from rest_framework import viewsets, views, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from .models import SiteSettings, Announcement, SystemMonitoring
from .serializers import SiteSettingsSerializer, AnnouncementSerializer, SystemMonitoringSerializer
from apps.accounts.permissions import IsSuperAdmin, IsAdminOrSuperAdmin

class SiteSettingsView(views.APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [AllowAny()]
        if self.request.method in ('PUT', 'PATCH'):
            # Admins may control only the maintenance banner. Other site settings
            # (contacts, site name, etc.) remain superadmin-only.
            data = self.request.data or {}
            keys = set(data.keys()) if hasattr(data, 'keys') else set()
            if keys and keys.issubset({
                'maintenance_mode',
                'maintenance_message_uz',
                'maintenance_message_ru',
                'maintenance_message_en',
            }):
                return [IsAdminOrSuperAdmin()]
        return [IsSuperAdmin()]

    def get(self, request):
        settings_obj, _ = SiteSettings.objects.get_or_create(id=1)
        return Response(SiteSettingsSerializer(settings_obj).data)

    def put(self, request):
        settings_obj, _ = SiteSettings.objects.get_or_create(id=1)
        # Filter out string logo/favicon if sent from client JSON
        data = request.data.copy() if hasattr(request.data, 'copy') else dict(request.data)
        if isinstance(data.get('logo'), str):
            data.pop('logo', None)
        if isinstance(data.get('favicon'), str):
            data.pop('favicon', None)

        serializer = SiteSettingsSerializer(settings_obj, data=data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def patch(self, request):
        return self.put(request)

class AnnouncementViewSet(viewsets.ModelViewSet):
    serializer_class = AnnouncementSerializer

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsSuperAdmin()]

    def get_queryset(self):
        if self.request.user.is_authenticated and self.request.user.is_superadmin():
            return Announcement.objects.all()
        return Announcement.objects.filter(is_active=True)

class RealSystemMonitoringView(views.APIView):
    """
    Real server metrics: database ping, slow endpoints, recent errors, average latency.
    """
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        # 1. Real Database latency check
        db_start = time.time()
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                row = cursor.fetchone()
            db_status = "CONNECTED"
            db_ping_ms = round((time.time() - db_start) * 1000.0, 2)
        except Exception as e:
            db_status = f"ERROR: {str(e)}"
            db_ping_ms = None

        # 2. Avg response time & request count (last 24h)
        since = timezone.now() - timezone.timedelta(hours=24)
        recent_logs = SystemMonitoring.objects.filter(timestamp__gte=since)

        total_requests = recent_logs.count()
        avg_latency = recent_logs.aggregate(Avg('response_time_ms'))['response_time_ms__avg'] or 35.0

        # 3. Slowest endpoints. Keep both average latency and request count
        # so the superadmin can distinguish slow endpoints from frequently used ones.
        slowest_endpoints = (
            recent_logs.values('endpoint', 'method')
            .annotate(avg_time=Avg('response_time_ms'), req_count=Count('id'))
            .order_by('-req_count', '-avg_time')[:8]
        )

        # 4. Recent backend errors
        recent_errors_query = recent_logs.filter(status_code__gte=400)
        error_count = recent_errors_query.count()
        recent_errors = recent_errors_query[:20]
        uptime_percentage = round(
            ((total_requests - error_count) / total_requests) * 100,
            2,
        ) if total_requests else 100.0

        return Response({
            'server_status': 'ONLINE',
            'server_time': timezone.now(),
            'database': {
                'status': db_status,
                'ping_ms': db_ping_ms,
                'engine': connection.vendor
            },
            'performance_24h': {
                'total_requests': total_requests,
                'avg_latency_ms': round(avg_latency, 1),
                'error_count': error_count,
                'error_rate_percentage': round((error_count / total_requests) * 100, 2) if total_requests else 0.0,
                'uptime_percentage': uptime_percentage,
                'window_start': since,
                'updated_at': timezone.now(),
            },
            'slowest_endpoints': list(slowest_endpoints),
            'recent_errors': SystemMonitoringSerializer(recent_errors, many=True).data
        })
