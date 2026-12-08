from django.db import models
from django.conf import settings
from django.utils import timezone

class Attendance(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='attendances')
    session_date = models.DateField(default=timezone.now, db_index=True)
    login_time = models.DateTimeField(default=timezone.now)
    logout_time = models.DateTimeField(null=True, blank=True)
    study_duration_seconds = models.PositiveIntegerField(default=0)
    lessons_viewed_count = models.PositiveIntegerField(default=0)
    tests_taken_count = models.PositiveIntegerField(default=0)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    is_active_session = models.BooleanField(default=True)
    last_ping_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ['-login_time']

    def update_ping(self, seconds=60):
        now = timezone.now()
        self.last_ping_at = now
        self.study_duration_seconds += seconds
        self.save(update_fields=['last_ping_at', 'study_duration_seconds'])

    def close_session(self):
        self.logout_time = timezone.now()
        self.is_active_session = False
        self.save(update_fields=['logout_time', 'is_active_session'])

    def __str__(self):
        return f"{self.user.username} - {self.session_date} ({self.study_duration_seconds // 60} min)"
