from django.apps import AppConfig

class TestsQuizConfig(AppConfig):
    default_auto_field = 'django_mongodb_backend.fields.ObjectIdAutoField'
    name = 'apps.tests_quiz'
