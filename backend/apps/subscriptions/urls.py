from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SubscriptionPlanViewSet, UserSubscriptionViewSet, PaymentHistoryView

router = DefaultRouter()
router.register(r'plans', SubscriptionPlanViewSet, basename='subscription-plans')
router.register(r'my-subscriptions', UserSubscriptionViewSet, basename='my-subscriptions')

urlpatterns = [
    path('payments/', PaymentHistoryView.as_view(), name='payment_history'),
    path('', include(router.urls)),
]
