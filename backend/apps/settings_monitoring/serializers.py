from rest_framework import serializers
from .models import SiteSettings, Announcement, SystemMonitoring

class SiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSettings
        fields = '__all__'
        read_only_fields = ['id', 'updated_at']

    def update(self, instance, validated_data):
        # Prevent string URL values from breaking ImageField
        for img_field in ['logo', 'favicon']:
            val = validated_data.get(img_field)
            if isinstance(val, str) or val is None:
                validated_data.pop(img_field, None)
        return super().update(instance, validated_data)

class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = '__all__'

class SystemMonitoringSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemMonitoring
        fields = '__all__'
