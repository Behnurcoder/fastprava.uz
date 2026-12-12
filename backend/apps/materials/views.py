import re

from rest_framework import viewsets, status, views
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import action
from django.utils import timezone
from .models import Lesson, LessonProgress, RoadSign, PracticalVideo, SignCategory
from .serializers import LessonSerializer, RoadSignSerializer, PracticalVideoSerializer
from apps.accounts.permissions import IsAdminOrSuperAdmin, HasGranularPermission
from apps.attendance.models import Attendance
from .excel_service import parse_and_validate_practical_videos_excel


def _natural_key(value: str):
    """Sort '1.2' before '1.10' (plain string sorting puts 1.10 first)."""
    parts = re.split(r'(\d+)', str(value or ''))
    return tuple(
        (0, int(part)) if part.isdigit() else (1, part.lower())
        for part in parts
        if part
    )


class RoadSignPagination(PageNumberPagination):
    """Show the whole catalogue on one page so the order is visible."""
    page_size = 200
    page_size_query_param = 'page_size'
    max_page_size = 500


class LessonViewSet(viewsets.ModelViewSet):
    serializer_class = LessonSerializer
    required_permissions = {
        'create': 'can_manage_lessons',
        'update': 'can_manage_lessons',
        'partial_update': 'can_manage_lessons',
        'destroy': 'can_manage_lessons',
        'list': 'can_manage_lessons',
        'retrieve': 'can_manage_lessons',
        'update_progress': 'can_manage_lessons',
    }

    def get_permissions(self):
        if self.action in ['list', 'retrieve', 'update_progress']:
            return [IsAuthenticated(), HasGranularPermission()]
        return [IsAdminOrSuperAdmin(), HasGranularPermission()]

    def get_queryset(self):
        qs = Lesson.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.is_admin()):
            qs = qs.filter(is_active=True)

        category = self.request.query_params.get('category')
        driving_category = self.request.query_params.get('driving_category')
        if category:
            qs = qs.filter(category=category)
        if driving_category:
            qs = qs.filter(driving_category__in=[driving_category, 'B'])
        return qs

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def update_progress(self, request, pk=None):
        lesson = self.get_object()
        watched_seconds = int(request.data.get('watched_seconds', 0))
        is_completed = request.data.get('is_completed', False)

        progress, created = LessonProgress.objects.get_or_create(
            user=request.user,
            lesson=lesson,
            defaults={'watched_seconds': watched_seconds, 'is_completed': is_completed}
        )
        if not created:
            progress.watched_seconds = max(progress.watched_seconds, watched_seconds)
            if is_completed:
                progress.is_completed = True
            progress.save()

        # Update attendance
        if is_completed:
            today_att = Attendance.objects.filter(user=request.user, session_date=timezone.now().date()).first()
            if today_att:
                today_att.lessons_viewed_count += 1
                today_att.save(update_fields=['lessons_viewed_count'])

        return Response({
            'status': 'success',
            'is_completed': progress.is_completed,
            'watched_seconds': progress.watched_seconds
        })

class RoadSignViewSet(viewsets.ModelViewSet):
    serializer_class = RoadSignSerializer
    pagination_class = RoadSignPagination
    required_permissions = {
        'create': 'can_manage_road_signs',
        'update': 'can_manage_road_signs',
        'partial_update': 'can_manage_road_signs',
        'destroy': 'can_manage_road_signs',
        'list': 'can_manage_road_signs',
        'retrieve': 'can_manage_road_signs',
    }

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny(), HasGranularPermission()]
        return [IsAdminOrSuperAdmin(), HasGranularPermission()]

    def get_queryset(self):
        qs = RoadSign.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.is_admin()):
            qs = qs.filter(is_active=True)

        category = self.request.query_params.get('category')
        search = self.request.query_params.get('search')
        if category:
            qs = qs.filter(category=category)
        if search:
            qs = qs.filter(name_uz__icontains=search) | qs.filter(sign_number__icontains=search)
        # The model's default ordering is plain string ordering, which puts
        # 1.10 before 1.2. Sort by numeric parts so the catalogue goes
        # 1.1, 1.2, 1.3, ... 1.10, 1.11 and so on. Only for the list: detail,
        # update and delete need a real QuerySet to look the sign up.
        if self.action != 'list':
            return qs
        return sorted(qs, key=lambda sign: (_natural_key(sign.sign_number), sign.id))

class PracticalVideoViewSet(viewsets.ModelViewSet):
    serializer_class = PracticalVideoSerializer
    required_permissions = {
        'create': 'can_manage_videos',
        'update': 'can_manage_videos',
        'partial_update': 'can_manage_videos',
        'destroy': 'can_manage_videos',
        'list': 'can_manage_videos',
        'retrieve': 'can_manage_videos',
        'import_excel': 'can_manage_videos',
    }

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated(), HasGranularPermission()]
        return [IsAdminOrSuperAdmin(), HasGranularPermission()]

    def get_queryset(self):
        qs = PracticalVideo.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.is_admin()):
            qs = qs.filter(is_active=True)

        category = self.request.query_params.get('category')
        license_category = self.request.query_params.get('license_category')
        if category:
            qs = qs.filter(category=category)
        if license_category:
            qs = qs.filter(license_category=license_category)
        return qs

    @action(detail=False, methods=['post'], permission_classes=[IsAdminOrSuperAdmin, HasGranularPermission])
    def import_excel(self, request):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'error': 'Excel fayl biriktirilmadi.'}, status=status.HTTP_400_BAD_REQUEST)

        dry_run = request.data.get('dry_run', 'true').lower() in ['true', '1']
        result = parse_and_validate_practical_videos_excel(file_obj, dry_run=dry_run)
        if not result['success']:
            return Response(result, status=status.HTTP_400_BAD_REQUEST)
        return Response(result)
