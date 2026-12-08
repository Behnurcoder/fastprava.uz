from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import AIConversationViewSet, AISettingsView, KnowledgeNoteViewSet

router = DefaultRouter()
router.register(r'conversations', AIConversationViewSet, basename='ai-conversations')
router.register(r'knowledge', KnowledgeNoteViewSet, basename='ai-knowledge')

urlpatterns = [
    path('settings/', AISettingsView.as_view(), name='ai_settings'),
    path('', include(router.urls)),
]
