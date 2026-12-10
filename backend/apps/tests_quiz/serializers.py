import json
from rest_framework import serializers
from .models import TestCategory, Test, Question, AnswerOption, TestAttempt, TestAnswer

class AnswerOptionPublicSerializer(serializers.ModelSerializer):
    """Used during active test - is_correct is strictly hidden!"""
    class Meta:
        model = AnswerOption
        fields = ['id', 'text_uz', 'text_ru', 'text_en', 'order']

class AnswerOptionAdminSerializer(serializers.ModelSerializer):
    """Used for admin CRUD and results review"""
    class Meta:
        model = AnswerOption
        fields = ['id', 'text_uz', 'text_ru', 'text_en', 'is_correct', 'order']

class QuestionPublicSerializer(serializers.ModelSerializer):
    options = AnswerOptionPublicSerializer(many=True, read_only=True)
    is_favorite = serializers.SerializerMethodField()

    class Meta:
        model = Question
        fields = [
            'id', 'text_uz', 'text_ru', 'text_en', 'image',
            'time_limit_seconds', 'driving_category', 'options', 'is_favorite'
        ]

    def get_is_favorite(self, obj):
        favorite_ids = self.context.get('favorite_ids', set())
        return obj.id in favorite_ids


class QuestionReviewSerializer(serializers.ModelSerializer):
    options = AnswerOptionAdminSerializer(many=True, read_only=True)
    category_name = serializers.CharField(source='category.name_uz', read_only=True)
    category_name_ru = serializers.CharField(source='category.name_ru', read_only=True)
    category_name_en = serializers.CharField(source='category.name_en', read_only=True)
    is_favorite = serializers.SerializerMethodField()

    class Meta:
        model = Question
        fields = [
            'id', 'category', 'category_name', 'category_name_ru', 'category_name_en',
            'text_uz', 'text_ru', 'text_en', 'image',
            'explanation_uz', 'explanation_ru', 'explanation_en',
            'driving_category', 'options', 'is_favorite'
        ]

    def get_is_favorite(self, obj):
        favorite_ids = self.context.get('favorite_ids', set())
        return obj.id in favorite_ids

class QuestionAdminSerializer(serializers.ModelSerializer):
    options = AnswerOptionAdminSerializer(many=True, required=False)
    category_name = serializers.CharField(source='category.name_uz', read_only=True)
    category_name_ru = serializers.CharField(source='category.name_ru', read_only=True)
    category_name_en = serializers.CharField(source='category.name_en', read_only=True)

    class Meta:
        model = Question
        fields = [
            'id', 'test', 'category', 'category_name', 'category_name_ru', 'category_name_en', 'text_uz', 'text_ru', 'text_en',
            'image', 'explanation_uz', 'explanation_ru', 'explanation_en',
            'time_limit_seconds', 'driving_category', 'is_active', 'options', 'created_at'
        ]

    def create(self, validated_data):
        options_raw = self.context['request'].data.get('options', [])
        if isinstance(options_raw, str):
            try:
                options_data = json.loads(options_raw)
            except Exception:
                options_data = []
        else:
            options_data = options_raw

        # Pop options from validated_data if present
        validated_data.pop('options', None)
        # Admin-created questions should be usable immediately unless an
        # explicit inactive value is intentionally provided by an API client.
        validated_data.setdefault('is_active', True)

        question = Question.objects.create(**validated_data)
        for idx, opt in enumerate(options_data):
            AnswerOption.objects.create(
                question=question,
                text_uz=opt.get('text_uz', ''),
                text_ru=opt.get('text_ru', ''),
                text_en=opt.get('text_en', ''),
                is_correct=opt.get('is_correct', False),
                order=opt.get('order', idx)
            )
        return question

    def update(self, instance, validated_data):
        options_raw = self.context['request'].data.get('options')
        if isinstance(options_raw, str):
            try:
                options_data = json.loads(options_raw)
            except Exception:
                options_data = []
        else:
            options_data = options_raw

        validated_data.pop('options', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if options_data is not None:
            instance.options.all().delete()
            for idx, opt in enumerate(options_data):
                AnswerOption.objects.create(
                    question=instance,
                    text_uz=opt.get('text_uz', ''),
                    text_ru=opt.get('text_ru', ''),
                    text_en=opt.get('text_en', ''),
                    is_correct=opt.get('is_correct', False),
                    order=opt.get('order', idx)
                )
        return instance

class TestCategorySerializer(serializers.ModelSerializer):
    questions_count = serializers.SerializerMethodField()

    class Meta:
        model = TestCategory
        fields = ['id', 'name_uz', 'name_ru', 'name_en', 'description', 'icon', 'order', 'is_active', 'questions_count']

    def get_questions_count(self, obj):
        annotated = getattr(obj, 'questions_total', None)
        return annotated if annotated is not None else obj.questions.count()

class TestSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name_uz', read_only=True)
    category_name_ru = serializers.CharField(source='category.name_ru', read_only=True)
    category_name_en = serializers.CharField(source='category.name_en', read_only=True)
    actual_question_count = serializers.SerializerMethodField()

    class Meta:
        model = Test
        fields = [
            'id', 'title_uz', 'title_ru', 'title_en', 'test_type', 'category',
            'category_name', 'category_name_ru', 'category_name_en', 'driving_category', 'duration_minutes', 'passing_score_percent',
            'question_count', 'actual_question_count', 'is_random_order', 'tariff_restriction',
            'is_active', 'created_at'
        ]

    def get_actual_question_count(self, obj):
        if obj.test_type == 'TEMPLATE':
            return obj.questions.count()
        return obj.question_count

class TestAnswerSerializer(serializers.ModelSerializer):
    question_text = serializers.CharField(source='question.text_uz', read_only=True)
    question_text_ru = serializers.CharField(source='question.text_ru', read_only=True)
    question_text_en = serializers.CharField(source='question.text_en', read_only=True)
    question_image = serializers.ImageField(source='question.image', read_only=True)
    explanation = serializers.CharField(source='question.explanation_uz', read_only=True)
    explanation_ru = serializers.CharField(source='question.explanation_ru', read_only=True)
    explanation_en = serializers.CharField(source='question.explanation_en', read_only=True)
    selected_option_text = serializers.CharField(source='selected_option.text_uz', read_only=True)
    selected_option_text_ru = serializers.CharField(source='selected_option.text_ru', read_only=True)
    selected_option_text_en = serializers.CharField(source='selected_option.text_en', read_only=True)
    correct_option = serializers.SerializerMethodField()

    class Meta:
        model = TestAnswer
        fields = [
            'id', 'question', 'question_text', 'question_text_ru', 'question_text_en', 'question_image', 'explanation', 'explanation_ru', 'explanation_en',
            'selected_option', 'selected_option_text', 'selected_option_text_ru', 'selected_option_text_en', 'is_correct',
            'correct_option', 'time_spent_seconds', 'answered_at'
        ]

    def get_correct_option(self, obj):
        # Iterate over all() so a prefetch_related('question__options') is used.
        correct = next((option for option in obj.question.options.all() if option.is_correct), None)
        if correct:
            return {'id': correct.id, 'text_uz': correct.text_uz, 'text_ru': correct.text_ru, 'text_en': correct.text_en}
        return None

class TestAttemptDetailSerializer(serializers.ModelSerializer):
    test_title = serializers.CharField(source='test.title_uz', read_only=True)
    user_answers = TestAnswerSerializer(many=True, read_only=True)

    class Meta:
        model = TestAttempt
        fields = [
            'id', 'test', 'test_title', 'status', 'total_questions', 'correct_answers',
            'incorrect_answers', 'score_percentage', 'passed', 'started_at',
            'completed_at', 'duration_seconds', 'user_answers'
        ]
