from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import LessonViewSet, RoadSignViewSet, PracticalVideoViewSet

router = DefaultRouter()
router.register(r'lessons', LessonViewSet, basename='lessons')
router.register(r'road-signs', RoadSignViewSet, basename='road-signs')
router.register(r'practical-videos', PracticalVideoViewSet, basename='practical-videos')

urlpatterns = [
    path('', include(router.urls)),
]
