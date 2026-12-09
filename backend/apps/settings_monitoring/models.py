from django.db import models
from django.utils import timezone

class SiteSettings(models.Model):
    site_name = models.CharField(max_length=150, default='FASTPRAVA.UZ')
    logo = models.ImageField(upload_to='site/', null=True, blank=True)
    favicon = models.ImageField(upload_to='site/', null=True, blank=True)
    description_uz = models.TextField(default="O'zbekistonda professional online haydovchilik imtihonlariga tayyorlovchi zamonaviy LMS platformasi")
    description_ru = models.TextField(default="Современная LMS платформа для профессиональной подготовки к экзаменам по вождению в Узбекистане")
    description_en = models.TextField(default="Modern LMS platform for professional driving test preparation in Uzbekistan")
    
    phone_1 = models.CharField(max_length=50, default='+998 71 200 00 00')
    phone_2 = models.CharField(max_length=50, blank=True, null=True, default='+998 90 123 45 67')
    email_1 = models.EmailField(default='info@fastprava.uz')
    email_2 = models.EmailField(blank=True, null=True, default='support@fastprava.uz')
    
    telegram_link = models.CharField(max_length=255, default='https://t.me/fastprava_uz')
    instagram_link = models.CharField(max_length=255, default='https://instagram.com/fastprava.uz')
    
    footer_text_uz = models.TextField(default="FASTPRAVA.UZ — barcha huquqlar himoyalangan.")
    footer_text_ru = models.TextField(default="FASTPRAVA.UZ — все права защищены.")
    footer_text_en = models.TextField(default="FASTPRAVA.UZ — all rights reserved.")
    
    faq_json = models.JSONField(default=list, blank=True)
    navbar_json = models.JSONField(default=list, blank=True)
    banners_json = models.JSONField(default=list, blank=True)
    translations_json = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Sozlamalar: {self.site_name}"

class Announcement(models.Model):
    title_uz = models.CharField(max_length=255)
    title_ru = models.CharField(max_length=255, null=True, blank=True)
    title_en = models.CharField(max_length=255, null=True, blank=True)
    content_uz = models.TextField()
    content_ru = models.TextField(null=True, blank=True)
    content_en = models.TextField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    badge_type = models.CharField(max_length=50, default='INFO', choices=[('INFO', 'Maʼlumot'), ('WARNING', 'Ogohlantirish'), ('SUCCESS', 'Muvaffaqiyat')])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title_uz

class SiteNotification(models.Model):
    """Short-lived site-wide message shown as a toast to every visitor.

    Used by the Telegram bot when maintenance starts/finishes and when a
    superadmin broadcasts an announcement to the site.
    """

    KIND_INFO = 'INFO'
    KIND_MAINTENANCE = 'MAINTENANCE'
    KIND_RESOLVED = 'RESOLVED'
    KIND_CHOICES = [
        (KIND_INFO, "Ma'lumot"),
        (KIND_MAINTENANCE, 'Texnik ishlar'),
        (KIND_RESOLVED, 'Texnik ishlar tugadi'),
    ]

    kind = models.CharField(max_length=20, choices=KIND_CHOICES, default=KIND_INFO)
    message_uz = models.TextField()
    message_ru = models.TextField(blank=True, default='')
    message_en = models.TextField(blank=True, default='')
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    expires_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def is_live(self):
        return self.is_active and (self.expires_at is None or self.expires_at > timezone.now())

    def __str__(self):
        return f'[{self.kind}] {self.message_uz[:60]}'


class SystemMonitoring(models.Model):
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    response_time_ms = models.FloatField()
    endpoint = models.CharField(max_length=255, db_index=True)
    method = models.CharField(max_length=10)
    status_code = models.PositiveIntegerField(db_index=True)
    error_message = models.TextField(null=True, blank=True)
    client_ip = models.GenericIPAddressField(null=True, blank=True)

    class Meta:
        ordering = ['-timestamp']

    def __str__(self):
        return f"[{self.method} {self.endpoint}] {self.status_code} in {self.response_time_ms:.1f}ms"
