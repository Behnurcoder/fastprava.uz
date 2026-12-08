from rest_framework import serializers
from .models import Attendance

class AttendanceSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = Attendance
        fields = [
            'id', 'user', 'username', 'full_name', 'session_date', 'login_time',
            'logout_time', 'study_duration_seconds', 'lessons_viewed_count',
            'tests_taken_count', 'ip_address', 'is_active_session', 'last_ping_at'
        ]

    def get_full_name(self, obj):
        return f"{obj.user.first_name} {obj.user.last_name}".strip() or obj.user.username
