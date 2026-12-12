import re

from rest_framework import serializers
from .models import SiteSettings, Announcement, SystemMonitoring
from apps.ai_assistant.models import AISettings

# Maintenance mode is stored inside the existing `translations_json` column so
# enabling it does not require a database migration on the shared host.
MAINTENANCE_DEFAULTS = {
    'uz': "Sayt test rejimida ishlamoqda. Yordam kerak bo‘lsa, Murojaatlar bo‘limidan yozing.",
    'ru': "Сайт работает в тестовом режиме. Если вы обнаружили ошибку, обратитесь к администратору.",
    'en': "The site is running in test mode. If you find an error, contact the administrator.",
}
MAINTENANCE_FIELDS = {
    'maintenance_mode',
    'maintenance_message_uz',
    'maintenance_message_ru',
    'maintenance_message_en',
    'maintenance_color',
}
APK_FIELDS = {'android_apk_enabled'}

MAINTENANCE_DEFAULT_COLOR = '#fbbf24'
_HEX_COLOR_RE = re.compile(r'^#[0-9a-fA-F]{6}$')


class SiteSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteSettings
        fields = '__all__'
        read_only_fields = ['id', 'updated_at']

    def _maintenance(self, instance):
        if not isinstance(instance.translations_json, dict):
            return {}
        maintenance = instance.translations_json.get('maintenance')
        return maintenance if isinstance(maintenance, dict) else {}

    def to_representation(self, instance):
        data = super().to_representation(instance)
        maintenance = self._maintenance(instance)
        data['maintenance_mode'] = bool(maintenance.get('enabled'))
        for lang in ('uz', 'ru', 'en'):
            message = maintenance.get(f'message_{lang}')
            old_default = "Sayt test rejimida ishlamoqda. Agar xato topsangiz, adminga murojaat qiling." if lang == 'uz' else None
            data[f'maintenance_message_{lang}'] = MAINTENANCE_DEFAULTS[lang] if not message or message == old_default else message
        stored_color = str(maintenance.get('color') or '')
        data['maintenance_color'] = (
            stored_color if _HEX_COLOR_RE.match(stored_color) else MAINTENANCE_DEFAULT_COLOR
        )
        data['android_apk_enabled'] = (
            bool(instance.translations_json.get('android_apk_enabled', True))
            if isinstance(instance.translations_json, dict) else True
        )
        data['ai_enabled'] = AISettings.objects.order_by('pk').values_list('is_enabled', flat=True).first()
        if data['ai_enabled'] is None:
            data['ai_enabled'] = True
        return data

    def update(self, instance, validated_data):
        # Prevent string URL values from breaking ImageField
        for img_field in ['logo', 'favicon']:
            val = validated_data.get(img_field)
            if isinstance(val, str) or val is None:
                validated_data.pop(img_field, None)

        initial = self.initial_data or {}
        if any(field in initial for field in MAINTENANCE_FIELDS | APK_FIELDS):
            translations = dict(instance.translations_json or {})
            maintenance = dict(translations.get('maintenance') or {})
            if 'maintenance_mode' in initial:
                raw_enabled = initial.get('maintenance_mode')
                if isinstance(raw_enabled, str):
                    maintenance['enabled'] = raw_enabled.strip().lower() in ('1', 'true', 'yes', 'on')
                else:
                    maintenance['enabled'] = bool(raw_enabled)
            for lang in ('uz', 'ru', 'en'):
                key = f'maintenance_message_{lang}'
                if key in initial:
                    maintenance[f'message_{lang}'] = str(initial.get(key) or '')
            if 'maintenance_color' in initial:
                color_value = str(initial.get('maintenance_color') or '').strip()
                if _HEX_COLOR_RE.match(color_value):
                    maintenance['color'] = color_value.lower()
            if any(field in initial for field in MAINTENANCE_FIELDS):
                translations['maintenance'] = maintenance
            if 'android_apk_enabled' in initial:
                raw_enabled = initial.get('android_apk_enabled')
                if isinstance(raw_enabled, str):
                    translations['android_apk_enabled'] = raw_enabled.strip().lower() in ('1', 'true', 'yes', 'on')
                else:
                    translations['android_apk_enabled'] = bool(raw_enabled)
            validated_data['translations_json'] = translations

        return super().update(instance, validated_data)


class AnnouncementSerializer(serializers.ModelSerializer):
    class Meta:
        model = Announcement
        fields = '__all__'


class SystemMonitoringSerializer(serializers.ModelSerializer):
    class Meta:
        model = SystemMonitoring
        fields = '__all__'
