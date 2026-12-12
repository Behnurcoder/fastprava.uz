import random
import io
from datetime import timedelta
from django.db.models import Count, Prefetch
from django.utils import timezone
from django.http import HttpResponse
from rest_framework import viewsets, generics, views, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.decorators import action

from .models import (
    TestCategory, Test, Question, AnswerOption, TestAttempt,
    TestAnswer, TestType, TestAttemptStatus, FavoriteQuestion
)
from .serializers import (
    TestCategorySerializer, TestSerializer, QuestionAdminSerializer,
    QuestionPublicSerializer, QuestionReviewSerializer,
    TestAttemptDetailSerializer, TestAnswerSerializer
)
from apps.accounts.permissions import IsAdminOrSuperAdmin, HasGranularPermission
from apps.subscriptions.models import UserSubscription, PlanCode
from apps.attendance.models import Attendance
from .excel_service import (
    generate_test_questions_template,
    generate_tests_template,
    parse_and_validate_questions_excel,
    parse_and_validate_tests_excel,
)
from bson import ObjectId
from fastprava_core.mongo import today_bounds

def with_attempt_answers(queryset):
    """Load attempts with their answers, questions and options in 4 queries."""
    return queryset.select_related('test').prefetch_related(
        Prefetch(
            'user_answers',
            queryset=TestAnswer.objects.select_related('question', 'selected_option')
            .prefetch_related('question__options'),
        )
    )


class TestCategoryViewSet(viewsets.ModelViewSet):
    queryset = TestCategory.objects.annotate(questions_total=Count('questions'))
    serializer_class = TestCategorySerializer
    required_permissions = {
        'create': 'can_manage_tests',
        'update': 'can_manage_tests',
        'partial_update': 'can_manage_tests',
        'destroy': 'can_delete_tests',
    }

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny(), HasGranularPermission()]
        return [IsAdminOrSuperAdmin(), HasGranularPermission()]

class TestViewSet(viewsets.ModelViewSet):
    serializer_class = TestSerializer
    required_permissions = {
        'create': 'can_manage_tests',
        'update': 'can_manage_tests',
        'partial_update': 'can_manage_tests',
        'destroy': 'can_delete_tests',
        'create_mixed': 'can_manage_tests',
        'questions': 'can_manage_tests',
    }

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny(), HasGranularPermission()]
        return [IsAdminOrSuperAdmin(), HasGranularPermission()]

    def get_queryset(self):
        qs = Test.objects.filter(is_active=True).select_related('category')
        if self.request.user.is_authenticated and self.request.user.is_admin():
            qs = Test.objects.all().select_related('category')

        test_type = self.request.query_params.get('type')
        category_id = self.request.query_params.get('category')
        driving_category = self.request.query_params.get('driving_category')

        if test_type:
            qs = qs.filter(test_type=test_type)
        if category_id:
            qs = qs.filter(category_id=category_id)
        if driving_category and driving_category != 'ALL':
            qs = qs.filter(driving_category__in=[driving_category, 'B'])
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=['post'], permission_classes=[IsAdminOrSuperAdmin])
    def create_mixed(self, request):
        """Admin creates a dynamic mixed test"""
        data = request.data
        title_uz = data.get('title_uz', 'Aralash imtihon testi')
        driving_category = data.get('driving_category', 'B')
        question_count = int(data.get('question_count', 20))
        duration_minutes = int(data.get('duration_minutes', 20))
        tariff_restriction = data.get('tariff_restriction', 'ALL')

        test = Test.objects.create(
            title_uz=title_uz,
            test_type=TestType.MIXED,
            driving_category=driving_category,
            question_count=question_count,
            duration_minutes=duration_minutes,
            tariff_restriction=tariff_restriction,
            is_random_order=True,
            created_by=request.user
        )
        return Response(TestSerializer(test).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['get'])
    def questions(self, request, pk=None):
        """Admin view: a test together with every linked question and option."""
        test = self.get_object()
        questions = (
            test.questions.all()
            .select_related('category')
            .prefetch_related('options')
            .order_by('id')
        )
        return Response({
            'test': TestSerializer(test).data,
            'question_count': questions.count(),
            'questions': QuestionAdminSerializer(
                questions, many=True, context={'request': request}
            ).data,
        })

class QuestionViewSet(viewsets.ModelViewSet):
    queryset = Question.objects.all().prefetch_related('options').select_related('category')
    serializer_class = QuestionAdminSerializer
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permissions = {
        'list': 'can_manage_tests',
        'retrieve': 'can_manage_tests',
        'create': 'can_manage_tests',
        'update': 'can_manage_tests',
        'partial_update': 'can_manage_tests',
        'destroy': 'can_delete_tests',
    }

    def get_queryset(self):
        qs = super().get_queryset()
        test_id = self.request.query_params.get('test_id')
        category_id = self.request.query_params.get('category_id')
        search = self.request.query_params.get('search')
        if test_id:
            qs = qs.filter(test_id=test_id)
        if category_id:
            qs = qs.filter(category_id=category_id)
        if search:
            qs = qs.filter(text_uz__icontains=search)
        return qs

class ExamSessionView(views.APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, test_id, action_name):
        try:
            test = Test.objects.get(pk=test_id, is_active=True)
        except Test.DoesNotExist:
            return Response({'error': 'Test topilmadi yoki faol emas.'}, status=status.HTTP_404_NOT_FOUND)

        user = request.user

        # 1. START TEST
        if action_name == 'start':
            # Check user subscription & limits
            active_sub = UserSubscription.objects.filter(user=user, is_active=True).first()
            user_plan_code = active_sub.plan.code if active_sub and active_sub.is_valid() else PlanCode.FREE

            # Tariff restriction check
            if test.tariff_restriction == 'COMFORT' and user_plan_code == PlanCode.FREE:
                return Response({'error': "Ushbu test faqat COMFORT yoki undan yuqori tarif foydalanuvchilari uchun ochiq."}, status=status.HTTP_403_FORBIDDEN)
            if test.tariff_restriction == 'COMFORT_PLUS' and user_plan_code != PlanCode.COMFORT_PLUS:
                return Response({'error': "Ushbu test faqat COMFORT+ foydalanuvchilari uchun ochiq."}, status=status.HTTP_403_FORBIDDEN)

            # Daily test limit check
            today = timezone.now().date()
            day_start, day_end = today_bounds()
            today_attempts = TestAttempt.objects.filter(user=user, started_at__gte=day_start, started_at__lt=day_end).count()
            daily_limit = active_sub.plan.daily_test_limit if active_sub and active_sub.is_valid() else 3
            if today_attempts >= daily_limit:
                return Response({
                    'error': f"Sizning kunlik test limitigiz tugadi ({daily_limit} ta). Ko‘proq test ishlash uchun tarifingizni yangilang."
                }, status=status.HTTP_403_FORBIDDEN)

            # Pick questions
            if test.test_type == TestType.TEMPLATE:
                questions_qs = test.questions.filter(is_active=True)
                # Topic tests are generated by TopicExamStartView and intentionally
                # use all questions from their category. Admin-created template
                # tests must only use questions explicitly attached to that test;
                # otherwise a new empty test can unexpectedly show another test's
                # questions.
                if not questions_qs.exists() and test.created_by_id is None and test.category:
                    questions_qs = Question.objects.filter(category=test.category, is_active=True)
                questions_list = list(questions_qs)
            else:
                # MIXED test: pick from all questions matching driving category
                questions_qs = Question.objects.filter(is_active=True)
                if test.driving_category != 'ALL':
                    questions_qs = questions_qs.filter(driving_category__in=[test.driving_category, 'B'])
                questions_list = list(questions_qs)
                random.shuffle(questions_list)
                questions_list = questions_list[:test.question_count]

            if not questions_list:
                return Response({'error': 'Ushbu test uchun savollar bazasi hali shakllantirilmagan.'}, status=status.HTTP_400_BAD_REQUEST)

            if test.is_random_order:
                random.shuffle(questions_list)

            # Create attempt
            attempt = TestAttempt.objects.create(
                user=user,
                test=test,
                total_questions=len(questions_list),
                status=TestAttemptStatus.IN_PROGRESS
            )

            # Increment user attendance tests_taken_count
            today_att = Attendance.objects.filter(user=user, session_date=today).first()
            if today_att:
                today_att.tests_taken_count += 1
                today_att.save(update_fields=['tests_taken_count'])

            # Serialize questions with public serializer (NO is_correct revealed)
            favorite_ids = set(
                FavoriteQuestion.objects.filter(user=user).values_list('question_id', flat=True)
            )
            questions_data = QuestionPublicSerializer(
                questions_list, many=True, context={'favorite_ids': favorite_ids}
            ).data

            return Response({
                'attempt_id': attempt.id,
                'test_id': test.id,
                'test_title': test.title_uz,
                'test_title_ru': test.title_ru,
                'test_title_en': test.title_en,
                'duration_minutes': test.duration_minutes,
                'duration_seconds': test.duration_minutes * 60,
                'total_questions': len(questions_list),
                'started_at': attempt.started_at,
                'questions': questions_data
            })

        # 2. SUBMIT SINGLE ANSWER
        elif action_name == 'submit_answer':
            attempt_id = request.data.get('attempt_id')
            question_id = request.data.get('question_id')
            selected_option_id = request.data.get('selected_option_id')
            time_spent = int(request.data.get('time_spent_seconds', 0))

            try:
                attempt = TestAttempt.objects.get(id=attempt_id, user=user)
            except TestAttempt.DoesNotExist:
                return Response({'error': 'Urinish topilmadi.'}, status=status.HTTP_404_NOT_FOUND)

            if attempt.status != TestAttemptStatus.IN_PROGRESS:
                return Response({'error': 'Ushbu test urinishi allaqachon yakunlangan.'}, status=status.HTTP_400_BAD_REQUEST)

            # Server-side timer check (allow 30s grace period for latency)
            max_allowed = attempt.started_at + timedelta(minutes=attempt.test.duration_minutes, seconds=30)
            if timezone.now() > max_allowed:
                attempt.status = TestAttemptStatus.TIMED_OUT
                attempt.completed_at = timezone.now()
                attempt.save()
                return Response({'error': 'Vaqt tugadi! Test avtomatik ravishda yakunlandi.'}, status=status.HTTP_408_REQUEST_TIMEOUT)

            try:
                question = Question.objects.get(id=question_id)
            except Question.DoesNotExist:
                return Response({'error': 'Savol topilmadi.'}, status=status.HTTP_404_NOT_FOUND)

            # Check if option is correct
            selected_option = None
            is_correct = False
            if selected_option_id:
                try:
                    selected_option = AnswerOption.objects.get(id=selected_option_id, question=question)
                    is_correct = selected_option.is_correct
                except AnswerOption.DoesNotExist:
                    pass

            # Record or update TestAnswer
            answer_record, _ = TestAnswer.objects.update_or_create(
                attempt=attempt,
                question=question,
                defaults={
                    'selected_option': selected_option,
                    'is_correct': is_correct,
                    'time_spent_seconds': time_spent,
                }
            )

            # Get correct option to return
            correct_option = question.options.filter(is_correct=True).first()

            return Response({
                'question_id': question.id,
                'is_correct': is_correct,
                'selected_option_id': selected_option.id if selected_option else None,
                'correct_option_id': correct_option.id if correct_option else None,
                'explanation': question.explanation_uz or "To‘g‘ri javob YHQ qoidalariga muvofiq belgilandi.",
                'explanation_ru': question.explanation_ru or "Правильный ответ определён в соответствии с ПДД.",
                'explanation_en': question.explanation_en or "The correct answer is based on the traffic rules.",
            })

        # 3. FINISH TEST
        elif action_name == 'finish':
            attempt_id = request.data.get('attempt_id')
            try:
                attempt = TestAttempt.objects.get(id=attempt_id, user=user)
            except TestAttempt.DoesNotExist:
                return Response({'error': 'Urinish topilmadi.'}, status=status.HTTP_404_NOT_FOUND)

            answers = attempt.user_answers.all()
            correct_count = answers.filter(is_correct=True).count()
            incorrect_count = attempt.total_questions - correct_count
            score_percentage = round((correct_count / max(attempt.total_questions, 1)) * 100.0, 1)
            passed = score_percentage >= attempt.test.passing_score_percent

            attempt.status = TestAttemptStatus.COMPLETED
            attempt.correct_answers = correct_count
            attempt.incorrect_answers = incorrect_count
            attempt.score_percentage = score_percentage
            attempt.passed = passed
            attempt.completed_at = timezone.now()
            attempt.duration_seconds = int((attempt.completed_at - attempt.started_at).total_seconds())
            attempt.save()

            return Response(TestAttemptDetailSerializer(attempt).data)

        return Response({'error': 'Noma’lum amal'}, status=status.HTTP_400_BAD_REQUEST)

class UserTestHistoryView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = TestAttemptDetailSerializer

    def get_queryset(self):
        return with_attempt_answers(
            TestAttempt.objects.filter(user=self.request.user)
        ).order_by('-started_at')

class TestAttemptDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = TestAttemptDetailSerializer

    def get_queryset(self):
        if self.request.user.is_admin():
            return with_attempt_answers(TestAttempt.objects.all())
        return with_attempt_answers(TestAttempt.objects.filter(user=self.request.user))

class ExcelTemplateDownloadView(views.APIView):
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permission = 'can_manage_tests'

    def get_permissions(self):
        self.required_permission = (
            'can_manage_videos'
            if self.kwargs.get('template_type') == 'practical_videos'
            else 'can_manage_tests'
        )
        return super().get_permissions()

    def get(self, request, template_type):
        if template_type == 'questions':
            buffer = generate_test_questions_template()
            filename = 'fastprava_savollar_shabloni.xlsx'
        elif template_type == 'practical_videos':
            from apps.materials.excel_service import generate_practical_videos_template
            buffer = generate_practical_videos_template()
            filename = 'fastprava_amaliy_videolar_shabloni.xlsx'
        elif template_type == 'mixed_tests':
            buffer = generate_tests_template()
            filename = 'fastprava_aralash_testlar_shabloni.xlsx'
        else:
            return Response({'error': 'Noma’lum shablon turi.'}, status=status.HTTP_400_BAD_REQUEST)

        response = HttpResponse(
            buffer.getvalue(),
            content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        )
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response

class ExcelImportQuestionsView(views.APIView):
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permission = 'can_manage_tests'

    def post(self, request):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'error': 'Excel fayli biriktirilmadi.'}, status=status.HTTP_400_BAD_REQUEST)

        test_id = request.data.get('test_id')
        dry_run = request.data.get('dry_run', 'true').lower() in ['true', '1']

        result = parse_and_validate_questions_excel(file_obj, test_id=test_id, dry_run=dry_run)
        if not result['success']:
            return Response(result, status=status.HTTP_400_BAD_REQUEST)

        return Response(result)


class ExcelImportTestsView(views.APIView):
    """Preview and import tests from the admin XLSX template."""
    permission_classes = [IsAdminOrSuperAdmin, HasGranularPermission]
    required_permission = 'can_manage_tests'

    def post(self, request):
        file_obj = request.FILES.get('file')
        if not file_obj:
            return Response({'success': False, 'errors': ['Excel fayli biriktirilmadi.']}, status=status.HTTP_400_BAD_REQUEST)

        dry_run_value = request.data.get('dry_run', 'true')
        dry_run = str(dry_run_value).lower() in ['true', '1', 'yes']
        try:
            result = parse_and_validate_tests_excel(file_obj, user=request.user, dry_run=dry_run)
        except Exception as exc:
            return Response({'success': False, 'errors': [f'Excel faylini o\'qishda xatolik: {exc}']}, status=status.HTTP_400_BAD_REQUEST)
        if not result['success']:
            return Response(result, status=status.HTTP_400_BAD_REQUEST)
        return Response(result)


class TopicExamStartView(views.APIView):
    """Find or create a template Test for a TestCategory so users can start topic-based tests."""
    permission_classes = [IsAuthenticated]

    def post(self, request, category_id):
        try:
            category = TestCategory.objects.get(pk=category_id, is_active=True)
        except TestCategory.DoesNotExist:
            return Response({'error': 'Mavzu topilmadi.'}, status=status.HTTP_404_NOT_FOUND)

        questions_qs = Question.objects.filter(category=category, is_active=True)
        q_count = questions_qs.count()
        if q_count == 0:
            return Response({'error': 'Ushbu mavzuda hozircha savollar mavjud emas.'}, status=status.HTTP_400_BAD_REQUEST)

        test = Test.objects.filter(category=category, test_type=TestType.TEMPLATE, is_active=True).first()
        if not test:
            test = Test.objects.create(
                title_uz=category.name_uz,
                title_ru=category.name_ru or category.name_uz,
                title_en=category.name_en or category.name_uz,
                test_type=TestType.TEMPLATE,
                category=category,
                question_count=q_count,
                duration_minutes=max(10, q_count),
                is_random_order=True,
                is_active=True,
            )

        return Response({'test_id': test.id})


class UserMistakesView(views.APIView):
    """List or dismiss questions that the authenticated user answered incorrectly."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        category_id = request.query_params.get('category')

        wrong_answers = (
            TestAnswer.objects.filter(attempt__user=user, is_correct=False, is_resolved=False)
            .select_related('question', 'question__category')
            .order_by('-answered_at')
        )
        if category_id and category_id != 'ALL':
            wrong_answers = wrong_answers.filter(question__category_id=category_id)

        # Deduplicate by question_id, keeping count and latest selected option
        seen = {}
        ordered_q_ids = []
        for ans in wrong_answers:
            qid = ans.question_id
            if qid not in seen:
                seen[qid] = {
                    'question': ans.question,
                    'mistake_count': 1,
                    'last_selected_option_id': ans.selected_option_id,
                    'last_answered_at': ans.answered_at,
                }
                ordered_q_ids.append(qid)
            else:
                seen[qid]['mistake_count'] += 1

        favorite_ids = set(
            FavoriteQuestion.objects.filter(user=user).values_list('question_id', flat=True)
        )
        questions_list = [seen[qid]['question'] for qid in ordered_q_ids]
        serialized = QuestionReviewSerializer(
            questions_list, many=True, context={'favorite_ids': favorite_ids}
        ).data

        results = []
        for q_data in serialized:
            meta = seen[ObjectId(q_data['id'])]
            q_data['mistake_count'] = meta['mistake_count']
            q_data['last_selected_option_id'] = meta['last_selected_option_id']
            q_data['last_answered_at'] = meta['last_answered_at']
            results.append(q_data)

        return Response(results)

    def delete(self, request, question_id=None):
        if not question_id:
            return Response({'error': 'question_id talab qilinadi.'}, status=status.HTTP_400_BAD_REQUEST)
        TestAnswer.objects.filter(
            attempt__user=request.user, question_id=question_id, is_correct=False
        ).update(is_resolved=True)
        return Response({'resolved': True, 'question_id': question_id})


class FavoriteQuestionsView(views.APIView):
    """List or toggle user's favorite (bookmarked) questions."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        favs = (
            FavoriteQuestion.objects.filter(user=user)
            .select_related('question', 'question__category')
            .prefetch_related('question__options')
        )
        questions = [f.question for f in favs]
        favorite_ids = {q.id for q in questions}
        data = QuestionReviewSerializer(
            questions, many=True, context={'favorite_ids': favorite_ids}
        ).data
        return Response(data)

    def post(self, request):
        question_id = request.data.get('question_id')
        if not question_id:
            return Response({'error': 'question_id talab qilinadi.'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            question = Question.objects.get(pk=question_id)
        except Question.DoesNotExist:
            return Response({'error': 'Savol topilmadi.'}, status=status.HTTP_404_NOT_FOUND)

        fav, created = FavoriteQuestion.objects.get_or_create(user=request.user, question=question)
        if not created:
            fav.delete()
            return Response({'question_id': question.id, 'is_favorite': False})
        return Response({'question_id': question.id, 'is_favorite': True})
