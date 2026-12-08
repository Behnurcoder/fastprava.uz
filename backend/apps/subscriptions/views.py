import uuid
from datetime import timedelta
from django.utils import timezone
from rest_framework import viewsets, views, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.decorators import action
from .models import SubscriptionPlan, UserSubscription, Payment, PaymentStatus
from .serializers import SubscriptionPlanSerializer, UserSubscriptionSerializer, PaymentSerializer
from apps.accounts.permissions import IsSuperAdmin, IsAdminOrSuperAdmin

class SubscriptionPlanViewSet(viewsets.ModelViewSet):
    serializer_class = SubscriptionPlanSerializer

    def get_queryset(self):
        # Superadmins manage every plan (including deactivated ones);
        # everyone else only sees active plans.
        user = self.request.user
        if user and user.is_authenticated and user.is_superadmin():
            return SubscriptionPlan.objects.all().order_by('price', 'id')
        return SubscriptionPlan.objects.filter(is_active=True).order_by('price', 'id')

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [AllowAny()]
        return [IsSuperAdmin()]

class UserSubscriptionViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserSubscriptionSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.is_admin():
            return UserSubscription.objects.all().select_related('user', 'plan')
        return UserSubscription.objects.filter(user=self.request.user).select_related('plan')

    @action(detail=False, methods=['post'], permission_classes=[IsAuthenticated])
    def subscribe(self, request):
        plan_id = request.data.get('plan_id')
        payment_method = request.data.get('payment_method', 'CLICK')

        try:
            plan = SubscriptionPlan.objects.get(id=plan_id, is_active=True)
        except SubscriptionPlan.DoesNotExist:
            return Response({'error': 'Tarif topilmadi.'}, status=status.HTTP_404_NOT_FOUND)

        # Create payment record
        tx_id = f"PAY-{uuid.uuid4().hex[:10].upper()}"
        payment = Payment.objects.create(
            user=request.user,
            plan=plan,
            amount=plan.price,
            payment_method=payment_method,
            status=PaymentStatus.SUCCESS,  # Instant activation for LMS simulated / integrated flow
            transaction_id=tx_id,
            details={'initiated_at': str(timezone.now())}
        )

        # Activate or extend subscription
        start = timezone.now()
        existing = UserSubscription.objects.filter(user=request.user, is_active=True).first()
        if existing and existing.is_valid():
            start = max(start, existing.end_date)
        end = start + timedelta(days=plan.duration_days)

        sub, _ = UserSubscription.objects.get_or_create(user=request.user, defaults={'plan': plan, 'end_date': end})
        sub.plan = plan
        sub.start_date = timezone.now()
        sub.end_date = end
        sub.is_active = True
        sub.save()

        return Response({
            'message': f"Tabriklaymiz! Sizning {plan.title_uz} obunangiz muvaffaqiyatli faollashtirildi.",
            'subscription': UserSubscriptionSerializer(sub).data,
            'payment': PaymentSerializer(payment).data
        })

class PaymentHistoryView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.is_admin():
            payments = Payment.objects.all().select_related('user', 'plan')
        else:
            payments = Payment.objects.filter(user=request.user).select_related('plan')
        return Response(PaymentSerializer(payments, many=True).data)
