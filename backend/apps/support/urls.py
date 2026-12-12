from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SupportAttachmentView, SupportTicketViewSet

router = DefaultRouter()
router.register(r'tickets', SupportTicketViewSet, basename='support-tickets')

urlpatterns = [
    path('attachments/<str:kind>/<oid:pk>/', SupportAttachmentView.as_view(), name='support-attachment'),
    path('', include(router.urls)),
]
