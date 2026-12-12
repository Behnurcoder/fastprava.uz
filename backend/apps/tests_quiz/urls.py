from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    TestCategoryViewSet, TestViewSet, QuestionViewSet,
    ExamSessionView, UserTestHistoryView, TestAttemptDetailView,
    ExcelTemplateDownloadView, ExcelImportQuestionsView,
    ExcelImportTestsView,
    TopicExamStartView, UserMistakesView, FavoriteQuestionsView
)

router = DefaultRouter()
router.register(r'categories', TestCategoryViewSet, basename='test-categories')
router.register(r'tests', TestViewSet, basename='tests')
router.register(r'questions', QuestionViewSet, basename='questions')

urlpatterns = [
    # Exam session actions: start, submit_answer, finish
    path('exam/<oid:test_id>/<str:action_name>/', ExamSessionView.as_view(), name='exam_session'),
    
    # Topic-based tests, mistakes, and favorites
    path('topics/<oid:category_id>/start/', TopicExamStartView.as_view(), name='topic_exam_start'),
    path('mistakes/', UserMistakesView.as_view(), name='user_mistakes'),
    path('mistakes/<oid:question_id>/', UserMistakesView.as_view(), name='user_mistake_dismiss'),
    path('favorites/', FavoriteQuestionsView.as_view(), name='user_favorites'),
    path('favorites/toggle/', FavoriteQuestionsView.as_view(), name='user_favorites_toggle'),

    # User history & attempts
    path('history/', UserTestHistoryView.as_view(), name='user_test_history'),
    path('attempts/<oid:pk>/', TestAttemptDetailView.as_view(), name='test_attempt_detail'),
    
    # Excel template download & import
    path('excel/template/<str:template_type>/', ExcelTemplateDownloadView.as_view(), name='excel_template_download'),
    path('excel/import/questions/', ExcelImportQuestionsView.as_view(), name='excel_import_questions'),
    path('excel/import/tests/', ExcelImportTestsView.as_view(), name='excel_import_tests'),

    path('', include(router.urls)),
]
