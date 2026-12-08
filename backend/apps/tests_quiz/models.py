from django.db import models
from django.conf import settings
from apps.accounts.models import DrivingCategory

class TestType(models.TextChoices):
    TEMPLATE = 'TEMPLATE', 'Shablon test'
    MIXED = 'MIXED', 'Aralash test'

class TariffTier(models.TextChoices):
    ALL = 'ALL', 'Barcha tariflar'
    FREE = 'FREE', 'Faqat Free'
    COMFORT = 'COMFORT', 'Comfort va yuqori'
    COMFORT_PLUS = 'COMFORT_PLUS', 'Faqat Comfort+'

class TestAttemptStatus(models.TextChoices):
    IN_PROGRESS = 'IN_PROGRESS', 'Jarayonda'
    COMPLETED = 'COMPLETED', 'Yakunlangan'
    TIMED_OUT = 'TIMED_OUT', 'Vaqt tugagan'
    ABANDONED = 'ABANDONED', 'Bekor qilingan'

class TestCategory(models.Model):
    name_uz = models.CharField(max_length=200)
    name_ru = models.CharField(max_length=200, null=True, blank=True)
    name_en = models.CharField(max_length=200, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    icon = models.CharField(max_length=100, default='BookOpen')
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name_plural = 'Test Categories'

    def __str__(self):
        return self.name_uz

class Test(models.Model):
    title_uz = models.CharField(max_length=255)
    title_ru = models.CharField(max_length=255, null=True, blank=True)
    title_en = models.CharField(max_length=255, null=True, blank=True)
    test_type = models.CharField(max_length=20, choices=TestType.choices, default=TestType.TEMPLATE)
    category = models.ForeignKey(TestCategory, on_delete=models.SET_NULL, null=True, blank=True, related_name='tests')
    driving_category = models.CharField(max_length=10, choices=DrivingCategory.choices, default=DrivingCategory.B)
    duration_minutes = models.PositiveIntegerField(default=20)
    passing_score_percent = models.PositiveIntegerField(default=70)
    question_count = models.PositiveIntegerField(default=20)
    is_random_order = models.BooleanField(default=True)
    tariff_restriction = models.CharField(max_length=20, choices=TariffTier.choices, default=TariffTier.ALL)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title_uz} ({self.get_test_type_display()})"

class Question(models.Model):
    test = models.ForeignKey(Test, on_delete=models.SET_NULL, null=True, blank=True, related_name='questions')
    category = models.ForeignKey(TestCategory, on_delete=models.CASCADE, related_name='questions')
    text_uz = models.TextField()
    text_ru = models.TextField(null=True, blank=True)
    text_en = models.TextField(null=True, blank=True)
    image = models.ImageField(upload_to='questions/', null=True, blank=True)
    explanation_uz = models.TextField(null=True, blank=True)
    explanation_ru = models.TextField(null=True, blank=True)
    explanation_en = models.TextField(null=True, blank=True)
    time_limit_seconds = models.PositiveIntegerField(default=60)
    driving_category = models.CharField(max_length=10, choices=DrivingCategory.choices, default=DrivingCategory.B)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Q#{self.id}: {self.text_uz[:50]}..."

class AnswerOption(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='options')
    text_uz = models.TextField()
    text_ru = models.TextField(null=True, blank=True)
    text_en = models.TextField(null=True, blank=True)
    is_correct = models.BooleanField(default=False)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f"Opt for Q#{self.question_id}: {self.text_uz[:30]} ({'✓' if self.is_correct else '✗'})"

class TestAttempt(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='test_attempts')
    test = models.ForeignKey(Test, on_delete=models.CASCADE, related_name='attempts')
    status = models.CharField(max_length=20, choices=TestAttemptStatus.choices, default=TestAttemptStatus.IN_PROGRESS)
    total_questions = models.PositiveIntegerField(default=0)
    correct_answers = models.PositiveIntegerField(default=0)
    incorrect_answers = models.PositiveIntegerField(default=0)
    score_percentage = models.FloatField(default=0.0)
    passed = models.BooleanField(default=False)
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['-started_at']

    def __str__(self):
        return f"{self.user.username} - {self.test.title_uz} - {self.score_percentage}%"

class TestAnswer(models.Model):
    attempt = models.ForeignKey(TestAttempt, on_delete=models.CASCADE, related_name='user_answers')
    question = models.ForeignKey(Question, on_delete=models.CASCADE)
    selected_option = models.ForeignKey(AnswerOption, on_delete=models.SET_NULL, null=True, blank=True)
    is_correct = models.BooleanField(default=False)
    is_resolved = models.BooleanField(default=False)
    time_spent_seconds = models.PositiveIntegerField(default=0)
    answered_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Attempt #{self.attempt_id} - Q#{self.question_id} ({self.is_correct})"


class FavoriteQuestion(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='favorite_questions')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='favorited_by')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('user', 'question')
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} ★ Q#{self.question_id}"
