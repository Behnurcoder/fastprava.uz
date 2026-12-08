from django.db import models
from django.conf import settings
from apps.accounts.models import DrivingCategory

class SignCategory(models.TextChoices):
    WARNING = 'WARNING', 'Ogohlantiruvchi belgilar'
    PRIORITY = 'PRIORITY', 'Imtiyoz belgilari'
    PROHIBITORY = 'PROHIBITORY', 'Taqiqlovchi belgilar'
    MANDATORY = 'MANDATORY', 'Buyuruvchi belgilar'
    INFORMATION = 'INFORMATION', 'Axborot-ishora belgilari'
    SERVICE = 'SERVICE', 'Servis belgilari'
    ADDITIONAL = 'ADDITIONAL', "Qo'shimcha axborot belgilari (Lavhalar)"

class Lesson(models.Model):
    title_uz = models.CharField(max_length=255)
    title_ru = models.CharField(max_length=255, null=True, blank=True)
    title_en = models.CharField(max_length=255, null=True, blank=True)
    description_uz = models.TextField(null=True, blank=True)
    description_ru = models.TextField(null=True, blank=True)
    description_en = models.TextField(null=True, blank=True)
    category = models.CharField(max_length=100, default='Umumiy qoidalar')
    video_url = models.URLField(max_length=500, null=True, blank=True)
    video_file = models.FileField(upload_to='lesson_videos/', null=True, blank=True)
    cover_image = models.ImageField(upload_to='lesson_covers/', null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(default=15)
    driving_category = models.CharField(max_length=10, choices=DrivingCategory.choices, default=DrivingCategory.B)
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f"{self.order}. {self.title_uz}"

class LessonProgress(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='lesson_progresses')
    lesson = models.ForeignKey(Lesson, on_delete=models.CASCADE, related_name='progresses')
    is_completed = models.BooleanField(default=False)
    watched_seconds = models.PositiveIntegerField(default=0)
    last_watched_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('user', 'lesson')

    def __str__(self):
        return f"{self.user.username} - {self.lesson.title_uz} ({'Tugallangan' if self.is_completed else 'Ko‘rilmoqda'})"

class RoadSign(models.Model):
    sign_number = models.CharField(max_length=50)
    name_uz = models.CharField(max_length=255)
    name_ru = models.CharField(max_length=255, null=True, blank=True)
    name_en = models.CharField(max_length=255, null=True, blank=True)
    sign_image = models.ImageField(upload_to='road_signs/', null=True, blank=True)
    image_url = models.URLField(max_length=500, null=True, blank=True)
    category = models.CharField(max_length=50, choices=SignCategory.choices, default=SignCategory.WARNING)
    purpose_uz = models.TextField(null=True, blank=True)
    purpose_ru = models.TextField(null=True, blank=True)
    purpose_en = models.TextField(null=True, blank=True)
    description_uz = models.TextField(null=True, blank=True)
    description_ru = models.TextField(null=True, blank=True)
    description_en = models.TextField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['sign_number']

    def __str__(self):
        return f"{self.sign_number} - {self.name_uz}"

class PracticalVideo(models.Model):
    title_uz = models.CharField(max_length=255)
    title_ru = models.CharField(max_length=255, null=True, blank=True)
    title_en = models.CharField(max_length=255, null=True, blank=True)
    description = models.TextField(null=True, blank=True)
    category = models.CharField(max_length=100, default='Avtodrom mashqlari')
    video_url = models.URLField(max_length=500, null=True, blank=True)
    video_file = models.FileField(upload_to='practical_videos/', null=True, blank=True)
    thumbnail_url = models.URLField(max_length=500, null=True, blank=True)
    thumbnail = models.ImageField(upload_to='practical_thumbnails/', null=True, blank=True)
    duration_minutes = models.PositiveIntegerField(default=10)
    license_category = models.CharField(max_length=10, choices=DrivingCategory.choices, default=DrivingCategory.B)
    order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f"{self.license_category} - {self.title_uz}"
