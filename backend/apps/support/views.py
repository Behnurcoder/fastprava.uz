from rest_framework import viewsets, status
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from .models import SupportTicket, TicketReply, TicketStatus
from .serializers import SupportTicketSerializer, TicketReplySerializer
from apps.accounts.permissions import IsAdminOrSuperAdmin, HasGranularPermission

class SupportTicketViewSet(viewsets.ModelViewSet):
    serializer_class = SupportTicketSerializer
    permission_classes = [IsAuthenticated, HasGranularPermission]
    required_permissions = {
        'list': 'can_reply_support',
        'retrieve': 'can_reply_support',
        'reply': 'can_reply_support',
        'change_status': 'can_reply_support',
    }

    def get_queryset(self):
        user = self.request.user
        if user.is_admin():
            qs = SupportTicket.objects.all().select_related('user').prefetch_related('replies')
            ticket_status = self.request.query_params.get('status')
            if ticket_status:
                qs = qs.filter(status=ticket_status)
            return qs
        return SupportTicket.objects.filter(user=user).select_related('user').prefetch_related('replies')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, HasGranularPermission])
    def reply(self, request, pk=None):
        ticket = self.get_object()
        message = request.data.get('message')
        if not message:
            return Response({'error': 'Xabar matni bo‘sh bo‘lishi mumkin emas.'}, status=status.HTTP_400_BAD_REQUEST)

        is_admin = request.user.is_admin()
        attachment = request.FILES.get('attachment')

        reply_obj = TicketReply.objects.create(
            ticket=ticket,
            user=request.user,
            message=message,
            attachment=attachment,
            is_admin_reply=is_admin
        )

        # Update status
        if is_admin:
            ticket.status = TicketStatus.RESOLVED
        else:
            ticket.status = TicketStatus.IN_PROGRESS
        ticket.save()

        return Response(TicketReplySerializer(reply_obj).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[IsAdminOrSuperAdmin, HasGranularPermission])
    def change_status(self, request, pk=None):
        ticket = self.get_object()
        new_status = request.data.get('status')
        if new_status in TicketStatus.values:
            ticket.status = new_status
            ticket.save()
            return Response({'status': ticket.status, 'message': 'Holat muvaffaqiyatli o‘zgartirildi.'})
        return Response({'error': 'Noto‘g‘ri holat tanlandi.'}, status=status.HTTP_400_BAD_REQUEST)
