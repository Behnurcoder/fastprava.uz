from rest_framework import serializers
from .models import SupportTicket, TicketReply


def _avatar_url(user):
    """Return the uploaded avatar URL or None without failing for missing profiles."""
    try:
        avatar = user.profile.avatar
        return avatar.url if avatar else None
    except Exception:
        return None


class TicketReplySerializer(serializers.ModelSerializer):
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
        read_only_fields = ['user', 'is_admin_reply', 'created_at']

    def get_avatar(self, obj):
        return _avatar_url(obj.user)


class SupportTicketSerializer(serializers.ModelSerializer):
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
