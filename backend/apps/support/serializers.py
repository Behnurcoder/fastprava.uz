from rest_framework import serializers
from PIL import Image, UnidentifiedImageError
from .models import SupportTicket, TicketReply

MAX_SUPPORT_IMAGE_SIZE = 10 * 1024 * 1024


def validate_support_image(upload):
    if upload.size > MAX_SUPPORT_IMAGE_SIZE:
        raise serializers.ValidationError('Rasm hajmi 10 MB dan oshmasligi kerak.')
    try:
        image = Image.open(upload)
        if image.format not in {'JPEG', 'PNG', 'GIF', 'WEBP'}:
            raise serializers.ValidationError('Faqat JPG, PNG, GIF yoki WEBP rasm yuborish mumkin.')
        image.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        raise serializers.ValidationError('Yuborilgan fayl yaroqli rasm emas.')
    finally:
        upload.seek(0)
    return upload


def _avatar_url(user):
    """Return the uploaded avatar URL or None without failing for missing profiles."""
    try:
        avatar = user.profile.avatar
        return avatar.url if avatar else None
    except Exception:
        return None


class TicketReplySerializer(serializers.ModelSerializer):
    message = serializers.CharField(required=False, allow_blank=True)
    attachment = serializers.FileField(required=False, allow_null=True)
    username = serializers.CharField(source='user.username', read_only=True)
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)
    avatar = serializers.SerializerMethodField()
    user_role = serializers.CharField(source='user.role', read_only=True)

    class Meta:
        model = TicketReply
        fields = [
            'id', 'ticket', 'user', 'username', 'first_name', 'last_name',
            'avatar', 'user_role', 'message', 'attachment', 'is_admin_reply', 'created_at'
        ]
        read_only_fields = ['ticket', 'user', 'is_admin_reply', 'created_at']

    def validate_attachment(self, value):
        return validate_support_image(value) if value else value

    def get_avatar(self, obj):
        return _avatar_url(obj.user)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['attachment'] = f'/support/attachments/reply/{instance.pk}/' if instance.attachment else None
        return data


class SupportTicketSerializer(serializers.ModelSerializer):
    message = serializers.CharField(required=False, allow_blank=True)
    attachment = serializers.FileField(required=False, allow_null=True)
    username = serializers.CharField(source='user.username', read_only=True)
    first_name = serializers.CharField(source='user.first_name', read_only=True)
    last_name = serializers.CharField(source='user.last_name', read_only=True)
    avatar = serializers.SerializerMethodField()
    replies = TicketReplySerializer(many=True, read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = SupportTicket
        fields = [
            'id', 'user', 'username', 'first_name', 'last_name', 'avatar',
            'subject', 'message', 'attachment', 'status', 'status_display',
            'priority', 'replies', 'created_at', 'updated_at'
        ]
        read_only_fields = ['user', 'created_at', 'updated_at']

    def get_avatar(self, obj):
        return _avatar_url(obj.user)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        data['attachment'] = f'/support/attachments/ticket/{instance.pk}/' if instance.attachment else None
        return data

    def validate_attachment(self, value):
        return validate_support_image(value) if value else value

    def validate(self, attrs):
        if not (attrs.get('message') or '').strip() and not attrs.get('attachment'):
            raise serializers.ValidationError({'message': 'Xabar yozing yoki rasm biriktiring.'})
        return attrs
