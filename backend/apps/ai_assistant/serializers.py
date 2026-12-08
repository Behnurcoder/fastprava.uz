from rest_framework import serializers
from .models import AISettings, AIConversation, AIMessage

class AISettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = AISettings
        fields = ['id', 'is_enabled', 'api_key', 'model_name', 'free_daily_limit', 'comfort_daily_limit', 'comfort_plus_daily_limit', 'system_prompt', 'disclaimer_text', 'thinking_enabled', 'thinking_level']
        extra_kwargs = {
            'api_key': {'write_only': True}  # never return raw secret to client!
        }

class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = ['id', 'sender', 'content', 'created_at']

class AIConversationSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)

    class Meta:
        model = AIConversation
        fields = ['id', 'title', 'created_at', 'updated_at', 'messages']
