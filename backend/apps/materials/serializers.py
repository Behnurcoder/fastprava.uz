from rest_framework import serializers
from .models import Lesson, LessonProgress, RoadSign, PracticalVideo

class LessonProgressSerializer(serializers.ModelSerializer):
    class Meta:
        model = LessonProgress
        fields = ['is_completed', 'watched_seconds', 'last_watched_at']

class LessonSerializer(serializers.ModelSerializer):
    user_progress = serializers.SerializerMethodField()

    class Meta:
        model = Lesson
        fields = [
            'id', 'title_uz', 'title_ru', 'title_en', 'description_uz', 'description_ru',
            'description_en', 'category', 'video_url', 'video_file', 'cover_image',
            'duration_minutes', 'driving_category', 'order', 'is_active', 'user_progress', 'created_at'
        ]

    def get_user_progress(self, obj):
        request = self.context.get('request')
        if request and request.user.is_authenticated:
            progress = LessonProgress.objects.filter(user=request.user, lesson=obj).first()
            if progress:
                return LessonProgressSerializer(progress).data
        return {'is_completed': False, 'watched_seconds': 0}

class RoadSignSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source='get_category_display', read_only=True)

    class Meta:
        model = RoadSign
        fields = [
            'id', 'sign_number', 'name_uz', 'name_ru', 'name_en',
            'sign_image', 'image_url', 'category', 'category_display',
            'purpose_uz', 'purpose_ru', 'purpose_en',
            'description_uz', 'description_ru', 'description_en', 'is_active'
        ]

class PracticalVideoSerializer(serializers.ModelSerializer):
    class Meta:
        model = PracticalVideo
        fields = [
            'id', 'title_uz', 'title_ru', 'title_en', 'description',
            'category', 'video_url', 'video_file', 'thumbnail_url',
            'thumbnail', 'duration_minutes', 'license_category', 'order', 'is_active'
        ]
