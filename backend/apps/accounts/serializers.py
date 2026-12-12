from rest_framework import serializers
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from .models import User, UserProfile, AdminPermission, AuditLog, UserRole, DrivingCategory
from apps.subscriptions.models import UserSubscription, PlanCode
from .phone_utils import normalize_uzbek_phone

class UserProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserProfile
        fields = ['avatar', 'driving_category', 'study_center', 'preferred_language', 'is_blocked', 'block_reason', 'last_active_at']
        read_only_fields = ['is_blocked', 'block_reason', 'last_active_at']

class AdminPermissionSerializer(serializers.ModelSerializer):
    class Meta:
        model = AdminPermission
        fields = [
            'can_view_users', 'can_edit_users', 'can_manage_tests', 'can_delete_tests',
            'can_manage_lessons', 'can_manage_videos', 'can_manage_road_signs',
            'can_view_attendance', 'can_reply_support', 'can_view_reports', 'can_manage_tariffs'
        ]

class UserSerializer(serializers.ModelSerializer):
    profile = UserProfileSerializer(required=False)
    admin_permissions = AdminPermissionSerializer(required=False)
    current_tariff = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'phone_number', 'first_name', 'last_name',
            'role', 'is_active', 'is_phone_verified', 'created_at', 'profile',
            'admin_permissions', 'current_tariff'
        ]
        read_only_fields = ['id', 'created_at']

    def get_current_tariff(self, obj):
        active_sub = UserSubscription.objects.filter(user=obj, is_active=True).first()
        if active_sub and active_sub.is_valid():
            return {
                'code': active_sub.plan.code,
                'title': active_sub.plan.title_uz,
                'end_date': active_sub.end_date
            }
        return {
            'code': PlanCode.FREE,
            'title': 'FREE',
            'end_date': None
        }

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, min_length=6)
    password_confirm = serializers.CharField(write_only=True, required=True)
    driving_category = serializers.ChoiceField(choices=DrivingCategory.choices, default=DrivingCategory.B)
    study_center = serializers.CharField(required=False, allow_blank=True)
    preferred_language = serializers.ChoiceField(choices=['uz', 'ru', 'en'], default='uz')
    avatar = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = User
        fields = [
            'username', 'first_name', 'last_name', 'phone_number', 'email',
            'password', 'password_confirm', 'driving_category', 'study_center',
            'preferred_language', 'avatar'
        ]

    def validate_phone_number(self, value):
        try:
            return normalize_uzbek_phone(value)
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password": "Kiritilgan parollar bir-biriga mos kelmadi."})
        if not attrs.get('phone_number'):
            raise serializers.ValidationError({"phone_number": "Telefon raqami kiritilishi shart."})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        driving_category = validated_data.pop('driving_category', DrivingCategory.B)
        study_center = validated_data.pop('study_center', '')
        preferred_language = validated_data.pop('preferred_language', 'uz')
        avatar = validated_data.pop('avatar', None)

        user = User.objects.create_user(
            username=validated_data['username'],
            email=validated_data.get('email', ''),
            phone_number=validated_data.get('phone_number'),
            first_name=validated_data.get('first_name', ''),
            last_name=validated_data.get('last_name', ''),
            password=validated_data['password'],
            role=UserRole.USER,
            is_active=False
        )

        UserProfile.objects.create(
            user=user,
            driving_category=driving_category,
            study_center=study_center,
            preferred_language=preferred_language,
            avatar=avatar
        )

        # Create free subscription
        from apps.subscriptions.models import SubscriptionPlan, UserSubscription
        from django.utils import timezone
        from datetime import timedelta
        free_plan = SubscriptionPlan.objects.filter(code='FREE').first()
        if free_plan:
            UserSubscription.objects.create(
                user=user,
                plan=free_plan,
                start_date=timezone.now(),
                end_date=timezone.now() + timedelta(days=3650)
            )

        # Every new account creates an admin-visible registration request.
        # The user can track the administrator's reply in the support section.
        from apps.support.models import SupportTicket, TicketPriority
        SupportTicket.objects.create(
            user=user,
            subject="Yangi ro'yxatdan o'tish so'rovi",
            message=(
                f"Yangi foydalanuvchi ro'yxatdan o'tdi.\n"
                f"Login: {user.username}\n"
                f"F.I.Sh.: {user.first_name} {user.last_name}\n"
                f"Telefon: {user.phone_number or '-'}\n"
                f"Email: {user.email or '-'}\n"
                f"Toifa: {driving_category}\n"
                f"O'quv markazi: {study_center or '-'}"
            ),
            priority=TicketPriority.MEDIUM,
        )

        return user

class LoginSerializer(serializers.Serializer):
    login = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)

    def validate(self, attrs):
        login_input = (attrs.get('login') or '').strip()
        password = attrs.get('password')

        # Find user by username (case-insensitive), email or phone_number.
        # Phone numbers are stored as +998XXXXXXXXX, so also try the normalized
        # value when a user logs in with 9 digits or a formatted number.
        phone_candidates = [login_input]
        try:
            normalized_phone = normalize_uzbek_phone(login_input)
            if normalized_phone not in phone_candidates:
                phone_candidates.append(normalized_phone)
        except ValueError:
            pass

        user = (
            User.objects.filter(username__iexact=login_input).first() or
            User.objects.filter(email__iexact=login_input).first()
        )
        if not user:
            for phone in phone_candidates:
                user = User.objects.filter(phone_number=phone).first()
                if user:
                    break

        if not user:
            raise serializers.ValidationError({"error": "Login, email yoki telefon raqami topilmadi."})

        if not user.check_password(password):
            raise serializers.ValidationError({"error": "Parol noto‘g‘ri kiritildi."})

        if not user.is_active:
            raise serializers.ValidationError({"error": "Hisobingiz admin tasdig'ini kutmoqda."})

        profile = getattr(user, 'profile', None)
        if profile and profile.is_blocked:
            raise serializers.ValidationError({"error": f"Hisobingiz bloklangan. Sababi: {profile.block_reason or 'Administrator tomonidan bloklandi'}"})

        attrs['user'] = user
        return attrs

class PasswordChangeSerializer(serializers.Serializer):
    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(required=True, write_only=True, min_length=6)
    new_password_confirm = serializers.CharField(required=True, write_only=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({"new_password": "Yangi parollar mos kelmadi."})
        return attrs

class AuditLogSerializer(serializers.ModelSerializer):
    actor_username = serializers.CharField(source='actor.username', read_only=True)

    class Meta:
        model = AuditLog
        fields = ['id', 'actor', 'actor_username', 'action', 'model_name', 'object_id', 'details', 'ip_address', 'created_at']
