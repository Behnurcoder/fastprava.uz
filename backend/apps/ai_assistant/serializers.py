from rest_framework import serializers
from .models import AISettings, AIConversation, AIMessage, KnowledgeNote

class AISettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = AISettings
        fields = ['id', 'is_enabled', 'api_key', 'model_name', 'free_daily_limit', 'comfort_daily_limit', 'comfort_plus_daily_limit', 'system_prompt', 'disclaimer_text', 'thinking_enabled', 'thinking_level']
        extra_kwargs = {
            'api_key': {'write_only': True}  # never return raw secret to client!
        }

class KnowledgeNoteSerializer(serializers.ModelSerializer):
    linked_titles = serializers.SerializerMethodField()
    link_count = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeNote
        fields = [
            'id', 'title', 'slug', 'content', 'aliases', 'tags', 'source',
            'ask_count', 'linked_titles', 'link_count', 'created_at', 'updated_at',
        ]
        read_only_fields = ['source', 'ask_count', 'created_at', 'updated_at']
        extra_kwargs = {'slug': {'required': False, 'allow_blank': True}}

    def _linked_notes(self, obj):
        # .all() uses the view's prefetch_related; cached per object because
        # both linked_titles and link_count need it.
        cached = getattr(obj, '_linked_notes_cache', None)
        if cached is not None:
            return cached
        notes = {}
        for link in obj.outgoing_links.all():
            notes[link.target_note_id] = link.target_note
        for link in obj.incoming_links.all():
            notes[link.source_note_id] = link.source_note
        obj._linked_notes_cache = list(notes.values())
        return obj._linked_notes_cache

    def get_linked_titles(self, obj):
        return [note.title for note in self._linked_notes(obj)]

    def get_link_count(self, obj):
        return len(self._linked_notes(obj))


class AIMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = AIMessage
        fields = ['id', 'sender', 'content', 'created_at']

class AIConversationSerializer(serializers.ModelSerializer):
    messages = AIMessageSerializer(many=True, read_only=True)

    class Meta:
        model = AIConversation
        fields = ['id', 'title', 'created_at', 'updated_at', 'messages']
