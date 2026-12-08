from rest_framework import serializers
from .models import SubscriptionPlan, UserSubscription, Payment

class SubscriptionPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = [
            'id', 'code', 'title_uz', 'title_ru', 'title_en',
            'description_uz', 'description_ru', 'description_en',
            'price', 'duration_days', 'daily_test_limit', 'daily_ai_limit',
            'full_video_access', 'audio_guides', 'detailed_statistics',
            'features_list', 'is_active'
        ]

class UserSubscriptionSerializer(serializers.ModelSerializer):
    plan_title = serializers.CharField(source='plan.title_uz', read_only=True)
    plan_code = serializers.CharField(source='plan.code', read_only=True)
    is_valid = serializers.BooleanField(read_only=True)

    class Meta:
        model = UserSubscription
        fields = ['id', 'user', 'plan', 'plan_title', 'plan_code', 'start_date', 'end_date', 'is_active', 'is_valid']

class PaymentSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    plan_title = serializers.CharField(source='plan.title_uz', read_only=True)

    class Meta:
        model = Payment
        fields = ['id', 'user', 'username', 'plan', 'plan_title', 'amount', 'payment_method', 'status', 'transaction_id', 'created_at']
