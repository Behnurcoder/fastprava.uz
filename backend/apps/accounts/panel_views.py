from datetime import timedelta

from django.contrib import messages
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.db import IntegrityError
from django.db.models import Avg, Count, Q
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from apps.attendance.models import Attendance
from apps.materials.models import Lesson, PracticalVideo, RoadSign
from apps.settings_monitoring.models import SystemMonitoring
from apps.subscriptions.models import SubscriptionPlan
from apps.tests_quiz.models import Question, Test
from .models import AdminPermission, AuditLog, User, UserProfile, UserRole


PERMISSION_FIELDS = (
    ('can_view_users', 'Foydalanuvchilarni ko‘rish'),
    ('can_edit_users', 'Foydalanuvchilarni tahrirlash'),
    ('can_manage_tests', "Testlarni qo'shish va tahrirlash"),
    ('can_delete_tests', 'Testlarni o‘chirish'),
    ('can_manage_lessons', "Darsliklarni qo'shish va tahrirlash"),
    ('can_manage_videos', "Amaliy videolarni qo'shish va tahrirlash"),
    ('can_manage_road_signs', "Yo‘l belgilarini qo'shish va tahrirlash"),
    ('can_view_attendance', 'Davomatni ko‘rish'),
    ('can_reply_support', 'Murojaatlarga javob berish'),
    ('can_view_reports', 'Hisobotlarni ko‘rish'),
    ('can_manage_tariffs', 'Tariflarni boshqarish'),
)


def _panel_url(user):
    return 'panel-superadmin' if user.is_superadmin() else 'panel-admin'


def _has_permission(user, permission):
    if user.is_superadmin():
        return True
    permissions = getattr(user, 'admin_permissions', None)
    return bool(permissions and getattr(permissions, permission, False))


def _is_panel_user(user):
    return user.is_authenticated and (
        user.role in (UserRole.ADMIN, UserRole.SUPERADMIN) or user.is_superuser
    )


@require_http_methods(['GET', 'POST'])
def panel_login(request):
    if _is_panel_user(request.user):
        return redirect(_panel_url(request.user))

    if request.method == 'POST':
        username = request.POST.get('username', '').strip()
        password = request.POST.get('password', '')
        user = authenticate(request, username=username, password=password)
        if user and _is_panel_user(user) and user.is_active:
            login(request, user)
            return redirect('panel-superadmin' if user.is_superadmin() else 'panel-admin')
        messages.error(request, 'Login, parol yoki panelga kirish huquqi noto‘g‘ri.')

    return render(request, 'management/login.html')


@login_required(login_url='panel-login')
def panel_logout(request):
    logout(request)
    return redirect('panel-login')


def _panel_guard(request, superadmin=False):
    if not _is_panel_user(request.user):
        return redirect('panel-login')
    if superadmin and not request.user.is_superadmin():
        messages.error(request, 'Bu bo‘lim faqat superadmin uchun.')
        return redirect('panel-admin')
    return None


def _change_own_password(request):
    """Joriy parolni tasdiqlab, foydalanuvchining o'z parolini almashtiradi."""
    current_password = request.POST.get('current_password', '')
    new_password = request.POST.get('new_password', '')
    confirm_password = request.POST.get('confirm_password', '')

    if not current_password or not new_password or not confirm_password:
        messages.error(request, 'Barcha parol maydonlarini to‘ldiring.')
        return
    if not request.user.check_password(current_password):
        messages.error(request, 'Joriy parol noto‘g‘ri.')
        return
    if len(new_password) < 6:
        messages.error(request, 'Yangi parol kamida 6 ta belgidan iborat bo‘lsin.')
        return
    if new_password != confirm_password:
        messages.error(request, 'Yangi parol va tasdiqlash paroli mos kelmadi.')
        return

    request.user.set_password(new_password)
    request.user.save(update_fields=['password'])
    update_session_auth_hash(request, request.user)
    AuditLog.objects.create(
        actor=request.user,
        action='CHANGE_OWN_PASSWORD',
        object_id=str(request.user.id),
        details=request.user.username,
    )
    messages.success(request, 'Parolingiz muvaffaqiyatli yangilandi.')


def _common_stats():
    today = timezone.localdate()
    return {
        'total_users': User.objects.filter(role=UserRole.USER).count(),
        'total_admins': User.objects.filter(role=UserRole.ADMIN).count(),
        'blocked_users': UserProfile.objects.filter(is_blocked=True, user__role=UserRole.USER).count(),
        'today_visits': Attendance.objects.filter(session_date=today).count(),
        'tests_count': Test.objects.count(),
        'questions_count': Question.objects.count(),
        'lessons_count': Lesson.objects.count(),
        'practical_videos_count': PracticalVideo.objects.count(),
        'road_signs_count': RoadSign.objects.count(),
    }


@login_required(login_url='panel-login')
@require_http_methods(['GET', 'POST'])
def admin_panel(request):
    denied = _panel_guard(request)
    if denied:
        return denied

    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'change_own_password':
            _change_own_password(request)
            return redirect('panel-admin')
        if not _has_permission(request.user, 'can_edit_users'):
            messages.error(request, 'Sizda foydalanuvchini tahrirlash ruxsati yo‘q.')
        else:
            target = get_object_or_404(User, pk=request.POST.get('user_id'), role=UserRole.USER)
            profile, _ = UserProfile.objects.get_or_create(user=target)
            if action == 'toggle_block':
                profile.is_blocked = not profile.is_blocked
                profile.block_reason = request.POST.get('reason', '')
                profile.save(update_fields=['is_blocked', 'block_reason'])
                AuditLog.objects.create(actor=request.user, action='BLOCK_TOGGLE', object_id=str(target.id), details=target.username)
                messages.success(request, 'Foydalanuvchi holati o‘zgartirildi.')
            elif action == 'reset_password':
                password = request.POST.get('new_password', '')
                if len(password) < 6:
                    messages.error(request, 'Parol kamida 6 ta belgidan iborat bo‘lsin.')
                else:
                    target.set_password(password)
                    target.save(update_fields=['password'])
                    AuditLog.objects.create(actor=request.user, action='ADMIN_PASSWORD_RESET', object_id=str(target.id), details=target.username)
                    messages.success(request, 'Foydalanuvchi paroli yangilandi.')
        return redirect('panel-admin')

    query = request.GET.get('q', '').strip()
    users = User.objects.filter(role=UserRole.USER).select_related('profile').order_by('-created_at')
    if query:
        users = users.filter(Q(username__icontains=query) | Q(email__icontains=query) | Q(phone_number__icontains=query))
    context = {
        'panel_title': 'Admin panel',
        'stats': _common_stats(),
        'users': users[:100],
        'query': query,
        'can_view_users': _has_permission(request.user, 'can_view_users'),
        'can_edit_users': _has_permission(request.user, 'can_edit_users'),
    }
    return render(request, 'management/admin_dashboard.html', context)


@login_required(login_url='panel-login')
@require_http_methods(['GET', 'POST'])
def superadmin_panel(request):
    denied = _panel_guard(request, superadmin=True)
    if denied:
        return denied

    if request.method == 'POST':
        action = request.POST.get('action')
        if action == 'change_own_password':
            _change_own_password(request)
            return redirect('panel-superadmin')
        if action == 'create_admin':
            username = request.POST.get('username', '').strip()
            password = request.POST.get('password', '')
            if not username or len(password) < 6:
                messages.error(request, 'Login va kamida 6 belgili parol kiriting.')
            else:
                try:
                    admin_user = User.objects.create_user(
                        username=username,
                        password=password,
                        email=request.POST.get('email', '').strip(),
                        phone_number=request.POST.get('phone_number', '').strip() or None,
                        role=UserRole.ADMIN,
                        is_staff=True,
                    )
                    UserProfile.objects.create(user=admin_user)
                    AdminPermission.objects.create(
                        user=admin_user,
                        **{field: field in request.POST.getlist('permissions') for field, _ in PERMISSION_FIELDS},
                    )
                    AuditLog.objects.create(actor=request.user, action='CREATE_ADMIN', object_id=str(admin_user.id), details=username)
                    messages.success(request, 'Yangi admin yaratildi.')
                except IntegrityError:
                    messages.error(request, 'Bu login allaqachon mavjud.')
        elif action in ('update_admin', 'delete_admin'):
            target = get_object_or_404(User, pk=request.POST.get('admin_id'), role=UserRole.ADMIN)
            if action == 'delete_admin':
                username = target.username
                target.delete()
                AuditLog.objects.create(actor=request.user, action='DELETE_ADMIN', details=username)
                messages.success(request, 'Admin o‘chirildi.')
            else:
                password = request.POST.get('password', '')
                if password and len(password) < 6:
                    messages.error(request, 'Yangi parol kamida 6 ta belgidan iborat bo‘lsin.')
                else:
                    if password:
                        target.set_password(password)
                    target.is_active = request.POST.get('is_active') == 'on'
                    target.save()
                    permission_obj, _ = AdminPermission.objects.get_or_create(user=target)
                    selected = request.POST.getlist('permissions')
                    for field, _ in PERMISSION_FIELDS:
                        setattr(permission_obj, field, field in selected)
                    permission_obj.save()
                    AuditLog.objects.create(actor=request.user, action='UPDATE_ADMIN', object_id=str(target.id), details=target.username)
                    messages.success(request, 'Admin ma’lumotlari yangilandi.')
        return redirect('panel-superadmin')

    monitoring_since = timezone.now() - timedelta(hours=24)
    monitoring = SystemMonitoring.objects.filter(timestamp__gte=monitoring_since)
    endpoint_stats = monitoring.values('endpoint', 'method').annotate(
        requests=Count('id'), average=Avg('response_time_ms')
    ).order_by('-requests')[:12]
    admins = list(User.objects.filter(role=UserRole.ADMIN).select_related('admin_permissions').order_by('username'))
    admin_rows = []
    for admin in admins:
        permission_obj = getattr(admin, 'admin_permissions', None)
        admin_rows.append({
            'user': admin,
            'permission_options': [
                (field, label, bool(permission_obj and getattr(permission_obj, field, False)))
                for field, label in PERMISSION_FIELDS
            ],
        })
    context = {
        'panel_title': 'Superadmin panel',
        'stats': _common_stats(),
        'admins': admin_rows,
        'users': User.objects.filter(role=UserRole.USER).select_related('profile').order_by('-created_at')[:50],
        'audit_logs': AuditLog.objects.select_related('actor').all()[:50],
        'endpoint_stats': endpoint_stats,
        'monitoring_count': monitoring.count(),
        'monitoring_errors': monitoring.filter(status_code__gte=400).count(),
        'plans': SubscriptionPlan.objects.all().order_by('price'),
        'permission_fields': PERMISSION_FIELDS,
    }
    return render(request, 'management/superadmin_dashboard.html', context)
