from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils.translation import gettext_lazy as _

class UserRole(models.TextChoices):
    SUPERADMIN = 'SUPERADMIN', _('Super Admin')
    ADMIN = 'ADMIN', _('Admin')
    USER = 'USER', _('Foydalanuvchi')

class DrivingCategory(models.TextChoices):
    A = 'A', 'A - Mototsikllar'
    B = 'B', 'B - Yengil avtomobillar'
    C = 'C', 'C - Yuk avtomobillari'
    D = 'D', 'D - Avtobuslar'
    BE = 'BE', 'BE - Yengil tirkamali'
    CE = 'CE', 'CE - Yuk tirkamali'
    DE = 'DE', 'DE - Avtobus tirkamali'

class User(AbstractUser):
    role = models.CharField(
        max_length=20,
        choices=UserRole.choices,
        default=UserRole.USER,
        db_index=True
    )
    phone_number = models.CharField(max_length=25, unique=True, null=True, blank=True)
    is_phone_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def is_superadmin(self):
        return self.role == UserRole.SUPERADMIN or self.is_superuser

    def is_admin(self):
        return self.role in [UserRole.ADMIN, UserRole.SUPERADMIN] or self.is_staff

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"

class UserProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    avatar = models.ImageField(upload_to='avatars/', null=True, blank=True)
    driving_category = models.CharField(
        max_length=10,
        choices=DrivingCategory.choices,
        default=DrivingCategory.B
    )
    study_center = models.CharField(max_length=255, null=True, blank=True)
    preferred_language = models.CharField(
        max_length=10,
        choices=[('uz', "O'zbek"), ('ru', 'Русский'), ('en', 'English')],
        default='uz'
    )
    is_blocked = models.BooleanField(default=False)
    block_reason = models.TextField(null=True, blank=True)
    last_active_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Profile: {self.user.username}"

class AdminPermission(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='admin_permissions')
    can_view_users = models.BooleanField(default=True)
    can_edit_users = models.BooleanField(default=False)
    can_manage_tests = models.BooleanField(default=True)
    can_delete_tests = models.BooleanField(default=False)
    can_manage_lessons = models.BooleanField(default=True)
    can_manage_videos = models.BooleanField(default=True)
    can_manage_road_signs = models.BooleanField(default=True)
    can_view_attendance = models.BooleanField(default=True)
    can_reply_support = models.BooleanField(default=True)
    can_view_reports = models.BooleanField(default=False)
    can_manage_tariffs = models.BooleanField(default=False)

    def __str__(self):
        return f"AdminPermissions for {self.user.username}"

class AuditLog(models.Model):
    actor = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='audit_logs')
    action = models.CharField(max_length=100)
    model_name = models.CharField(max_length=100, null=True, blank=True)
    object_id = models.CharField(max_length=100, null=True, blank=True)
    details = models.TextField(null=True, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        actor_name = self.actor.username if self.actor else "System/Anon"
        return f"[{self.created_at.strftime('%Y-%m-%d %H:%M')}] {actor_name} -> {self.action}"
