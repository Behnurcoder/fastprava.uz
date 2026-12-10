from datetime import timedelta
from django.utils import timezone
from django.db.models import Sum, Count, Avg
from rest_framework import viewsets, views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import Attendance
from apps.settings_monitoring.utils import get_client_ip
from .serializers import AttendanceSerializer
from apps.accounts.permissions import IsAdminOrSuperAdmin, HasGranularPermission

class AttendanceViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = AttendanceSerializer
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permission = 'can_view_attendance'

    def get_queryset(self):
        qs = Attendance.objects.all().select_related('user')
        user_id = self.request.query_params.get('user_id')
        date_from = self.request.query_params.get('date_from')
        date_to = self.request.query_params.get('date_to')

        if user_id:
            qs = qs.filter(user_id=user_id)
        if date_from:
            qs = qs.filter(session_date__gte=date_from)
        if date_to:
            qs = qs.filter(session_date__lte=date_to)

        return qs

class AttendanceHeartbeatView(views.APIView):
    """Called every 60s by frontend to track real study duration"""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        today = timezone.now().date()
        att = Attendance.objects.filter(
            user=request.user,
            session_date=today,
            is_active_session=True
        ).first()

        if not att:
            att = Attendance.objects.create(
                user=request.user,
                session_date=today,
                login_time=timezone.now(),
                ip_address=get_client_ip(request)
            )

        att.update_ping(seconds=60)
        return Response({'status': 'ok', 'study_duration_seconds': att.study_duration_seconds})

class AttendanceReportView(views.APIView):
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permission = 'can_view_attendance'

    def get(self, request):
        period = request.query_params.get('period', 'daily')  # daily, weekly, monthly
        today = timezone.now().date()

        if period == 'daily':
            start_date = today
        elif period == 'weekly':
            start_date = today - timedelta(days=7)
        else:  # monthly
            start_date = today - timedelta(days=30)

        attendances = Attendance.objects.filter(session_date__gte=start_date)

        summary = attendances.aggregate(
            total_sessions=Count('id'),
            unique_students=Count('user', distinct=True),
            total_duration_sec=Sum('study_duration_seconds'),
            total_lessons=Sum('lessons_viewed_count'),
            total_tests=Sum('tests_taken_count')
        )

        return Response({
            'period': period,
            'start_date': start_date,
            'end_date': today,
            'total_sessions': summary['total_sessions'] or 0,
            'unique_students': summary['unique_students'] or 0,
            'total_study_hours': round((summary['total_duration_sec'] or 0) / 3600.0, 1),
            'total_lessons_viewed': summary['total_lessons'] or 0,
            'total_tests_taken': summary['total_tests'] or 0,
        })
