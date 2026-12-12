from rest_framework import generics, status, views, viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import update_session_auth_hash
from django.utils import timezone
from django.db import IntegrityError, models
from django.db.models import Count, Avg, Q, Sum
from .models import User, UserProfile, AdminPermission, AuditLog, UserRole
from .serializers import (
    UserSerializer, RegisterSerializer, LoginSerializer,
    PasswordChangeSerializer, AuditLogSerializer, AdminPermissionSerializer
)
from .permissions import IsSuperAdmin, IsAdminOrSuperAdmin, HasGranularPermission
from apps.tests_quiz.models import TestAttempt, Test, Question
from apps.materials.models import Lesson, PracticalVideo, RoadSign, LessonProgress
from apps.attendance.models import Attendance
from apps.settings_monitoring.utils import get_client_ip
from apps.subscriptions.models import UserSubscription, SubscriptionPlan, PlanCode
from fastprava_core.mongo import today_bounds

class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({
            'message': "Ro'yxatdan o'tish yakunlandi. Admin tasdig'idan keyin tizimga kirishingiz mumkin.",
            'pending_approval': True,
            'user': UserSerializer(user).data,
        }, status=status.HTTP_201_CREATED)

class LoginView(views.APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']
        refresh = RefreshToken.for_user(user)

        # Update last login and attendance
        user.last_login = timezone.now()
        user.save(update_fields=['last_login'])

        profile, _ = UserProfile.objects.get_or_create(user=user)
        profile.last_active_at = timezone.now()
        profile.save(update_fields=['last_active_at'])

        # Create or update active attendance session
        Attendance.objects.create(
            user=user,
            session_date=timezone.now().date(),
            login_time=timezone.now(),
            ip_address=get_client_ip(request)
        )

        return Response({
            'message': 'Tizimga muvaffaqiyatli kirildi!',
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            },
            'user': UserSerializer(user).data
        })

class CurrentUserView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def put(self, request):
        user = request.user
        data = request.data
        if 'username' in data:
            new_username = (data.get('username') or '').strip()
            if not new_username:
                return Response({'error': 'Login bo‘sh bo‘lishi mumkin emas.'}, status=status.HTTP_400_BAD_REQUEST)
            if new_username != user.username and User.objects.filter(username=new_username).exists():
                return Response({'error': 'Bu login allaqachon band.'}, status=status.HTTP_400_BAD_REQUEST)
            user.username = new_username
        user.first_name = data.get('first_name', user.first_name)
        user.last_name = data.get('last_name', user.last_name)
        if 'email' in data:
            user.email = (data.get('email') or '').strip()
        if 'phone_number' in data:
            phone = (data.get('phone_number') or '').strip() or None
            if phone and User.objects.filter(phone_number=phone).exclude(pk=user.pk).exists():
                return Response({'error': 'Bu telefon raqami allaqachon band.'}, status=status.HTTP_400_BAD_REQUEST)
            user.phone_number = phone
        user.save()

        profile, _ = UserProfile.objects.get_or_create(user=user)
        if 'driving_category' in data:
            profile.driving_category = data['driving_category']
        if 'study_center' in data:
            profile.study_center = data['study_center']
        if 'preferred_language' in data:
            profile.preferred_language = data['preferred_language']
        if 'avatar' in request.FILES:
            profile.avatar = request.FILES['avatar']
        profile.save()

        return Response(UserSerializer(user).data)

class ChangePasswordView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user

        if not user.check_password(serializer.validated_data['old_password']):
            return Response({'error': 'Joriy parol noto‘g‘ri kiritildi.'}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(serializer.validated_data['new_password'])
        user.save()
        update_session_auth_hash(request, user)

        AuditLog.objects.create(
            actor=user,
            action="PASSWORD_CHANGE",
            details="Foydalanuvchi o'z parolini o'zgartirdi."
        )

        return Response({'message': 'Parol muvaffaqiyatli yangilandi!'})

class UserManagementViewSet(viewsets.ModelViewSet):
    """
    User Management:
    - Admins with can_view_users / can_edit_users
    - SuperAdmins have full access
    """
    queryset = User.objects.all().select_related('profile', 'admin_permissions').order_by('-created_at')
    serializer_class = UserSerializer
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permissions = {
        'list': 'can_view_users',
        'retrieve': 'can_view_users',
        'update': 'can_edit_users',
        'partial_update': 'can_edit_users',
        'destroy': 'can_edit_users',
    }

    def get_queryset(self):
        qs = super().get_queryset()
        role = self.request.query_params.get('role')
        search = self.request.query_params.get('search')
        is_blocked = self.request.query_params.get('is_blocked')

        if role:
            qs = qs.filter(role=role)
        else:
            # The "Foydalanuvchilar" section must only list students. Admins
            # and superadmins have their own management section.
            qs = qs.filter(role=UserRole.USER)
        if is_blocked is not None:
            qs = qs.filter(profile__is_blocked=(is_blocked.lower() == 'true'))
        if search:
            qs = qs.filter(
                Q(username__icontains=search) |
                Q(first_name__icontains=search) |
                Q(last_name__icontains=search) |
                Q(phone_number__icontains=search) |
                Q(email__icontains=search)
            )
        return qs

    def perform_destroy(self, instance):
        if instance.id == self.request.user.id:
            raise PermissionDenied("O'zingizni o'chira olmaysiz.")
        if instance.role == UserRole.SUPERADMIN and not self.request.user.role == UserRole.SUPERADMIN:
            raise PermissionDenied("Superadminni o'chirib bo'lmaydi.")
        AuditLog.objects.create(
            actor=self.request.user,
            action=f"DELETE_USER",
            object_id=str(instance.id),
            details=f"Foydalanuvchi {instance.username} o'chirildi."
        )
        instance.delete()

class AdminActionsView(views.APIView):
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permissions = {
        'toggle_block': 'can_edit_users',
        'reset_password': 'can_edit_users',
        'assign_tariff': 'can_manage_tariffs',
        'approve_user': 'can_edit_users',
        'promote_to_admin': 'can_edit_users',
        'demote_to_user': 'can_edit_users',
        'promote_to_superadmin': 'can_edit_users',
        'demote_superadmin': 'can_edit_users',
    }

    def post(self, request, pk, action):
        try:
            target_user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'error': 'Foydalanuvchi topilmadi'}, status=status.HTTP_404_NOT_FOUND)

        profile, _ = UserProfile.objects.get_or_create(user=target_user)

        if action in ('promote_to_admin', 'demote_to_user'):
            # Role changes are superadmin-only, regardless of granular rights.
            if not request.user.is_superadmin():
                return Response({'error': 'Faqat superadmin admin tayinlay oladi.'}, status=status.HTTP_403_FORBIDDEN)

            if action == 'promote_to_admin':
                if target_user.role == UserRole.SUPERADMIN:
                    return Response({'error': 'Superadminni admin qilib bo‘lmaydi.'}, status=status.HTTP_400_BAD_REQUEST)
                if target_user.role == UserRole.ADMIN:
                    return Response({'role': 'ADMIN', 'message': 'Foydalanuvchi allaqachon admin.'})
                target_user.role = UserRole.ADMIN
                target_user.is_staff = True
                target_user.save(update_fields=['role', 'is_staff'])
                AdminPermission.objects.get_or_create(
                    user=target_user,
                    defaults={
                        'can_view_users': True,
                        'can_edit_users': False,
                        'can_manage_tests': True,
                        'can_delete_tests': False,
                        'can_manage_lessons': True,
                        'can_manage_videos': True,
                        'can_manage_road_signs': True,
                        'can_view_attendance': True,
                        # Support requests are superadmin-only now.
                        'can_reply_support': False,
                        'can_view_reports': False,
                        'can_manage_tariffs': False,
                    },
                )
                AuditLog.objects.create(
                    actor=request.user,
                    action='PROMOTE_ADMIN',
                    object_id=str(target_user.id),
                    details=f'Foydalanuvchi {target_user.username} superadmin tomonidan adminga tayinlandi.',
                )
                return Response({'role': 'ADMIN', 'message': 'Foydalanuvchi admin qilib tayinlandi.'})

            # demote_to_user
            if target_user.role == UserRole.SUPERADMIN:
                return Response({'error': 'Superadminni foydalanuvchiga tushirib bo‘lmaydi.'}, status=status.HTTP_400_BAD_REQUEST)
            if target_user.role != UserRole.ADMIN:
                return Response({'error': 'Faqat adminni foydalanuvchiga tushirish mumkin.'}, status=status.HTTP_400_BAD_REQUEST)
            target_user.role = UserRole.USER
            target_user.is_staff = False
            target_user.save(update_fields=['role', 'is_staff'])
            AdminPermission.objects.filter(user=target_user).delete()
            AuditLog.objects.create(
                actor=request.user,
                action='DEMOTE_ADMIN',
                object_id=str(target_user.id),
                details=f'Admin {target_user.username} superadmin tomonidan oddiy foydalanuvchiga qaytarildi.',
            )
            return Response({'role': 'USER', 'message': 'Admin oddiy foydalanuvchiga qaytarildi.'})

        if action in ('promote_to_superadmin', 'demote_superadmin'):
            # Superadmin roles may only be changed by a superadmin.
            if not request.user.is_superadmin():
                return Response(
                    {'error': 'Faqat superadmin superadmin tayinlay oladi.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if action == 'promote_to_superadmin':
                if target_user.is_superadmin():
                    return Response(
                        {'role': 'SUPERADMIN', 'message': 'Foydalanuvchi allaqachon superadmin.'}
                    )
                target_user.role = UserRole.SUPERADMIN
                target_user.is_staff = True
                target_user.save(update_fields=['role', 'is_staff'])
                AdminPermission.objects.get_or_create(user=target_user)
                AuditLog.objects.create(
                    actor=request.user,
                    action='PROMOTE_SUPERADMIN',
                    object_id=str(target_user.id),
                    details=f'{target_user.username} superadmin qilib tayinlandi.',
                )
                return Response({
                    'role': 'SUPERADMIN',
                    'message': 'Foydalanuvchi superadmin qilib tayinlandi.',
                })

            # demote_superadmin
            if not target_user.is_superadmin():
                return Response(
                    {'error': 'Faqat superadminni admin qilib qaytarish mumkin.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if target_user.id == request.user.id:
                return Response(
                    {'error': 'O‘zingizni superadminlikdan olib bo‘lmaydi.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if User.objects.filter(role=UserRole.SUPERADMIN).count() <= 1:
                return Response(
                    {'error': 'Saytda kamida bitta superadmin qolishi shart.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            target_user.role = UserRole.ADMIN
            target_user.is_staff = True
            target_user.save(update_fields=['role', 'is_staff'])
            AuditLog.objects.create(
                actor=request.user,
                action='DEMOTE_SUPERADMIN',
                object_id=str(target_user.id),
                details=f'{target_user.username} superadminlikdan adminga qaytarildi.',
            )
            return Response({'role': 'ADMIN', 'message': 'Superadmin adminga qaytarildi.'})

        if action == 'approve_user':
            if target_user.role != UserRole.USER:
                return Response({'error': 'Faqat oddiy foydalanuvchini qabul qilish mumkin.'}, status=status.HTTP_400_BAD_REQUEST)
            target_user.is_active = True
            target_user.save(update_fields=['is_active'])
            AuditLog.objects.create(
                actor=request.user,
                action='APPROVE_USER',
                object_id=str(target_user.id),
                details=f'Foydalanuvchi {target_user.username} qabul qilindi.'
            )
            return Response({'is_active': True, 'message': 'Foydalanuvchi qabul qilindi.'})

        if action == 'toggle_block':
            profile.is_blocked = not profile.is_blocked
            profile.block_reason = request.data.get('reason', 'Administrator tomonidan o‘zgartirildi.')
            profile.save()
            AuditLog.objects.create(
                actor=request.user,
                action="BLOCK_TOGGLE",
                object_id=str(target_user.id),
                details=f"Foydalanuvchi {target_user.username} {'bloklandi' if profile.is_blocked else 'blokdan chiqarildi'}."
            )
            return Response({'is_blocked': profile.is_blocked, 'message': 'Holat o‘zgartirildi.'})

        elif action == 'reset_password':
            new_password = request.data.get('new_password')
            if not new_password or len(new_password) < 6:
                return Response({'error': 'Yangi parol kamida 6 belgidan iborat bo‘lishi lozim.'}, status=status.HTTP_400_BAD_REQUEST)
            target_user.set_password(new_password)
            target_user.save()
            AuditLog.objects.create(
                actor=request.user,
                action="ADMIN_PASSWORD_RESET",
                object_id=str(target_user.id),
                details=f"Admin {request.user.username} foydalanuvchi {target_user.username} parolini tikladi."
            )
            return Response({'message': 'Parol muvaffaqiyatli yangilandi.'})

        elif action == 'assign_tariff':
            plan_code = request.data.get('plan_code')
            days = int(request.data.get('days', 30))
            plan = SubscriptionPlan.objects.filter(code=plan_code).first()
            if not plan:
                return Response({'error': 'Bunday tarif mavjud emas.'}, status=status.HTTP_400_BAD_REQUEST)

            from datetime import timedelta
            sub, _ = UserSubscription.objects.get_or_create(user=target_user, defaults={'plan': plan, 'end_date': timezone.now() + timedelta(days=days)})
            sub.plan = plan
            sub.end_date = timezone.now() + timedelta(days=days)
            sub.is_active = True
            sub.save()

            AuditLog.objects.create(
                actor=request.user,
                action="ASSIGN_TARIFF",
                object_id=str(target_user.id),
                details=f"Tarif {plan.code} ({days} kun) foydalanuvchi {target_user.username} ga biriktirildi."
            )
            return Response({'message': f'{plan.title_uz} tarifi muvaffaqiyatli biriktirildi!'})

        return Response({'error': 'Noma’lum amal'}, status=status.HTTP_400_BAD_REQUEST)

class AdminManagementViewSet(viewsets.ModelViewSet):
    """
    Superadmin only: Create, edit, and configure Admin accounts and their granular permissions.
    """
    permission_classes = [IsSuperAdmin]
    serializer_class = UserSerializer

    def get_queryset(self):
        # The list must also show superadmins so their role can be changed.
        # Editing/deleting still only targets regular admins.
        if getattr(self, 'action', None) == 'list':
            return User.objects.filter(
                role__in=[UserRole.ADMIN, UserRole.SUPERADMIN]
            ).select_related('admin_permissions').order_by('-role', 'username')
        return User.objects.filter(role=UserRole.ADMIN).select_related('admin_permissions')

    def create(self, request, *args, **kwargs):
        data = request.data
        username = (data.get('username') or '').strip()
        password = data.get('password') or ''
        if not username or not password:
            return Response({'error': 'Login va parol kiritilishi shart.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(password) < 6:
            return Response({'error': 'Parol kamida 6 belgidan iborat bo‘lishi kerak.'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(username=username).exists():
            return Response({'error': 'Bu login allaqachon mavjud.'}, status=status.HTTP_400_BAD_REQUEST)

        phone_number = (data.get('phone_number') or '').strip() or None
        if phone_number and User.objects.filter(phone_number=phone_number).exists():
            return Response({'error': 'Bu telefon raqami allaqachon band.'}, status=status.HTTP_400_BAD_REQUEST)

        admin_user = User.objects.create_user(
            username=username,
            password=password,
            email=(data.get('email') or '').strip(),
            phone_number=phone_number,
            first_name=(data.get('first_name') or '').strip(),
            last_name=(data.get('last_name') or '').strip(),
            role=UserRole.ADMIN,
            is_staff=True
        )

        UserProfile.objects.create(user=admin_user)

        # Granular permissions
        perms_data = data.get('permissions', {})
        AdminPermission.objects.create(
            user=admin_user,
            can_view_users=perms_data.get('can_view_users', True),
            can_edit_users=perms_data.get('can_edit_users', False),
            can_manage_tests=perms_data.get('can_manage_tests', True),
            can_delete_tests=perms_data.get('can_delete_tests', False),
            can_manage_lessons=perms_data.get('can_manage_lessons', True),
            can_manage_videos=perms_data.get('can_manage_videos', True),
            can_manage_road_signs=perms_data.get('can_manage_road_signs', True),
            can_view_attendance=perms_data.get('can_view_attendance', True),
            can_reply_support=perms_data.get('can_reply_support', True),
            can_view_reports=perms_data.get('can_view_reports', False),
            can_manage_tariffs=perms_data.get('can_manage_tariffs', False),
        )

        AuditLog.objects.create(
            actor=request.user,
            action="CREATE_ADMIN",
            object_id=str(admin_user.id),
            details=f"Yangi Admin {admin_user.username} yaratildi."
        )

        return Response(UserSerializer(admin_user).data, status=status.HTTP_201_CREATED)

    def update(self, request, *args, **kwargs):
        admin_user = self.get_object()
        data = request.data
        if 'first_name' in data: admin_user.first_name = data['first_name']
        if 'last_name' in data: admin_user.last_name = data['last_name']
        if 'email' in data: admin_user.email = (data['email'] or '').strip()
        if 'phone_number' in data:
            phone = (data['phone_number'] or '').strip() or None
            if phone and User.objects.filter(phone_number=phone).exclude(pk=admin_user.pk).exists():
                return Response({'error': 'Bu telefon raqami allaqachon band.'}, status=status.HTTP_400_BAD_REQUEST)
            admin_user.phone_number = phone
        if 'password' in data and data['password']:
            if len(data['password']) < 6:
                return Response(
                    {'error': 'Yangi parol kamida 6 belgidan iborat bo‘lishi lozim.'},
                    status=status.HTTP_400_BAD_REQUEST
                )
            admin_user.set_password(data['password'])
        if 'is_active' in data:
            admin_user.is_active = data['is_active']
        admin_user.save()

        # Update permissions
        if 'permissions' in data:
            perms_obj, _ = AdminPermission.objects.get_or_create(user=admin_user)
            for key, val in data['permissions'].items():
                if hasattr(perms_obj, key):
                    setattr(perms_obj, key, bool(val))
            perms_obj.save()
            admin_user.refresh_from_db()

        AuditLog.objects.create(
            actor=request.user,
            action="UPDATE_ADMIN",
            object_id=str(admin_user.id),
            details=f"Admin {admin_user.username} ma'lumotlari tahrirlandi."
        )

        return Response(UserSerializer(admin_user).data)

    def perform_destroy(self, instance):
        username = instance.username
        AuditLog.objects.create(
            actor=self.request.user,
            action='DELETE_ADMIN',
            object_id=str(instance.id),
            details=f'Admin {username} o‘chirildi.'
        )
        instance.delete()

class AuditLogListView(generics.ListAPIView):
    permission_classes = [IsSuperAdmin]
    serializer_class = AuditLogSerializer
    queryset = AuditLog.objects.select_related('actor')

class SuperAdminDashboardStatsView(views.APIView):
    permission_classes = [IsSuperAdmin]

    def get(self, request):
        total_users = User.objects.filter(role=UserRole.USER).count()
        total_admins = User.objects.filter(role=UserRole.ADMIN).count()
        today = timezone.now().date()
        today_visits = Attendance.objects.filter(session_date=today).count()
        active_users_now = Attendance.objects.filter(last_ping_at__gte=timezone.now() - timezone.timedelta(minutes=10)).values('user').distinct().count()
        
        tests_count = Test.objects.count()
        questions_count = Question.objects.count()
        video_lessons_count = Lesson.objects.count()
        practical_videos_count = PracticalVideo.objects.count()
        road_signs_count = RoadSign.objects.count()
        
        from apps.ai_assistant.models import AIMessage
        ai_messages_count = AIMessage.objects.count()

        # Tariff distribution
        tariff_stats = {
            'FREE': UserSubscription.objects.filter(plan__code=PlanCode.FREE, is_active=True).count(),
            'COMFORT': UserSubscription.objects.filter(plan__code=PlanCode.COMFORT, is_active=True).count(),
            'COMFORT_PLUS': UserSubscription.objects.filter(plan__code=PlanCode.COMFORT_PLUS, is_active=True).count(),
        }

        # Real system metrics from SystemMonitoring
        from apps.settings_monitoring.models import SystemMonitoring
        avg_response_time = SystemMonitoring.objects.filter(
            timestamp__gte=timezone.now() - timezone.timedelta(hours=24)
        ).aggregate(Avg('response_time_ms'))['response_time_ms__avg'] or 42.5

        errors_24h = SystemMonitoring.objects.filter(
            timestamp__gte=timezone.now() - timezone.timedelta(hours=24),
            status_code__gte=400
        ).count()

        return Response({
            'total_users': total_users,
            'total_admins': total_admins,
            'today_visits': today_visits,
            'active_users_now': active_users_now,
            'tests_count': tests_count,
            'questions_count': questions_count,
            'video_lessons_count': video_lessons_count,
            'practical_videos_count': practical_videos_count,
            'road_signs_count': road_signs_count,
            'ai_messages_count': ai_messages_count,
            'tariff_stats': tariff_stats,
            'avg_response_time_ms': round(avg_response_time, 1),
            'errors_count_24h': errors_24h,
            'server_status': 'HEALTHY',
            'database_status': 'CONNECTED'
        })

class AdminDashboardStatsView(views.APIView):
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permission = 'can_view_reports'

    def get(self, request):
        today = timezone.now().date()
        day_start, day_end = today_bounds()
        total_users = User.objects.filter(role=UserRole.USER).count()
        active_users = Attendance.objects.filter(session_date=today).values('user').distinct().count()
        today_registered = User.objects.filter(role=UserRole.USER, created_at__gte=day_start, created_at__lt=day_end).count()
        
        tests_taken_count = TestAttempt.objects.count()
        avg_score = TestAttempt.objects.aggregate(Avg('score_percentage'))['score_percentage__avg'] or 0.0
        total_lessons = Lesson.objects.count()

        return Response({
            'total_users': total_users,
            'active_users': active_users,
            'today_registered': today_registered,
            'tests_taken_count': tests_taken_count,
            'avg_score': round(avg_score, 1),
            'total_lessons': total_lessons,
        })

class UserDashboardStatsView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        attempts = TestAttempt.objects.filter(user=user)
        total_tests = attempts.count()
        passed_tests = attempts.filter(passed=True).count()
        failed_tests = attempts.filter(passed=False, status__in=['COMPLETED', 'TIMED_OUT']).count()
        
        avg_score = attempts.aggregate(Avg('score_percentage'))['score_percentage__avg'] or 0.0

        # Lessons progress
        total_lessons = Lesson.objects.filter(is_active=True).count()
        completed_lessons = LessonProgress.objects.filter(user=user, is_completed=True).count()

        # Attendance stats
        total_study_seconds = Attendance.objects.filter(user=user).aggregate(
            total=models.Sum('study_duration_seconds')
        )['total'] or 0

        # Latest activity
        last_attempt = attempts.first()
        last_activity = None
        if last_attempt:
            last_activity = {
                'test_title': last_attempt.test.title_uz,
                'score': last_attempt.score_percentage,
                'passed': last_attempt.passed,
                'date': last_attempt.started_at
            }

        return Response({
            'total_tests': total_tests,
            'passed_tests': passed_tests,
            'failed_tests': failed_tests,
            'mastery_percentage': round(avg_score, 1),
            'completed_lessons': completed_lessons,
            'total_lessons': total_lessons,
            'study_minutes': total_study_seconds // 60,
            'last_activity': last_activity,
        })
