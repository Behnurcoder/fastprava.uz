from django.db import models
from django.conf import settings
from django.utils import timezone

class PlanCode(models.TextChoices):
    FREE = 'FREE', 'FREE (Bepul)'
    COMFORT = 'COMFORT', 'COMFORT'
    COMFORT_PLUS = 'COMFORT_PLUS', 'COMFORT+'

class PaymentStatus(models.TextChoices):
    PENDING = 'PENDING', 'Kutilmoqda'
    SUCCESS = 'SUCCESS', 'Muvaffaqiyatli'
    FAILED = 'FAILED', 'Bekor qilingan'

class PaymentMethod(models.TextChoices):
    CLICK = 'CLICK', 'Click'
    PAYME = 'PAYME', 'Payme'
    UZUM = 'UZUM', 'Uzum Bank'
    ADMIN_ASSIGNED = 'ADMIN_ASSIGNED', 'Admin tomonidan biriktirilgan'
    CASH = 'CASH', 'Naqd / Terminal'

class SubscriptionPlan(models.Model):
    code = models.CharField(max_length=50, choices=PlanCode.choices, unique=True)
    title_uz = models.CharField(max_length=200)
    title_ru = models.CharField(max_length=200, null=True, blank=True)
    title_en = models.CharField(max_length=200, null=True, blank=True)
    description_uz = models.TextField(null=True, blank=True)
    description_ru = models.TextField(null=True, blank=True)
    description_en = models.TextField(null=True, blank=True)
    price = models.DecimalField(max_digits=12, decimal_places=2, default=0.00)
    duration_days = models.PositiveIntegerField(default=30)
    daily_test_limit = models.PositiveIntegerField(default=3)
    daily_ai_limit = models.PositiveIntegerField(default=5)
    full_video_access = models.BooleanField(default=False)
    audio_guides = models.BooleanField(default=False)
    detailed_statistics = models.BooleanField(default=False)
    features_list = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.title_uz} - {self.price:,.0f} UZS"

class UserSubscription(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='subscriptions')
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.CASCADE)
    start_date = models.DateTimeField(default=timezone.now)
    end_date = models.DateTimeField()
    is_active = models.BooleanField(default=True)
    auto_renew = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-end_date']

    def is_valid(self):
        return self.is_active and self.end_date >= timezone.now()

    def __str__(self):
        return f"{self.user.username} - {self.plan.code} (Gacha: {self.end_date.strftime('%Y-%m-%d')})"

class Payment(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='payments')
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.SET_NULL, null=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_method = models.CharField(max_length=50, choices=PaymentMethod.choices, default=PaymentMethod.CLICK)
    status = models.CharField(max_length=20, choices=PaymentStatus.choices, default=PaymentStatus.PENDING)
    transaction_id = models.CharField(max_length=120, unique=True)
    details = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Payment #{self.id} - {self.user.username} - {self.amount} UZS ({self.status})"
