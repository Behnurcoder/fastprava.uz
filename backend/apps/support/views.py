import mimetypes
from django.db.models import Prefetch
from django.http import FileResponse, Http404
from rest_framework import viewsets, status, views
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.decorators import action
from .models import SupportTicket, TicketReply, TicketStatus
from .serializers import SupportTicketSerializer, TicketReplySerializer
from apps.accounts.permissions import IsSuperAdmin, HasGranularPermission


class SupportAttachmentView(views.APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, kind, pk):
        if kind == 'ticket':
            attachment = SupportTicket.objects.filter(pk=pk).select_related('user').first()
            owner = attachment.user if attachment else None
            file_field = attachment.attachment if attachment else None
        elif kind == 'reply':
            attachment = TicketReply.objects.filter(pk=pk).select_related('ticket__user').first()
            owner = attachment.ticket.user if attachment else None
            file_field = attachment.attachment if attachment else None
        else:
            raise Http404

        if not file_field or not file_field.name:
            raise Http404
        if not request.user.is_superadmin() and owner != request.user:
            raise Http404
        try:
            image_file = file_field.open('rb')
        except (OSError, ValueError):
            raise Http404

        content_type = mimetypes.guess_type(file_field.name)[0] or 'application/octet-stream'
        response = FileResponse(image_file, content_type=content_type)
        response['X-Content-Type-Options'] = 'nosniff'
        response['Cache-Control'] = 'private, no-store'
        return response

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
        if user.is_superadmin():
            # Superadmin works with every ticket (list, detail and replies in
            # the support inbox), not only their own.
            qs = SupportTicket.objects.all().select_related('user__profile').prefetch_related(
                Prefetch('replies', queryset=TicketReply.objects.select_related('user__profile'))
            )
            ticket_status = self.request.query_params.get('status')
            if ticket_status:
                qs = qs.filter(status=ticket_status)
            return qs
        return SupportTicket.objects.filter(user=user).select_related('user__profile').prefetch_related(
                Prefetch('replies', queryset=TicketReply.objects.select_related('user__profile'))
            )

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        if request.user.is_admin() and not request.user.is_superadmin():
            raise PermissionDenied('Murojaatlarni faqat superadmin ko‘ra oladi.')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated, HasGranularPermission])
    def reply(self, request, pk=None):
        ticket = self.get_object()
        message = request.data.get('message')
        if not message and not request.FILES.get('attachment'):
            return Response({'error': 'Xabar matni bo‘sh bo‘lishi mumkin emas.'}, status=status.HTTP_400_BAD_REQUEST)

        is_admin = request.user.is_admin()
        serializer = TicketReplySerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        reply_obj = serializer.save(ticket=ticket, user=request.user, is_admin_reply=is_admin)

        # Update status
        if is_admin:
            ticket.status = TicketStatus.RESOLVED
        else:
            ticket.status = TicketStatus.IN_PROGRESS
        ticket.save()

        return Response(TicketReplySerializer(reply_obj).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['post'], permission_classes=[IsSuperAdmin, HasGranularPermission])
    def change_status(self, request, pk=None):
        ticket = self.get_object()
        new_status = request.data.get('status')
        if new_status in TicketStatus.values:
            ticket.status = new_status
            ticket.save()
            return Response({'status': ticket.status, 'message': 'Holat muvaffaqiyatli o‘zgartirildi.'})
        return Response({'error': 'Noto‘g‘ri holat tanlandi.'}, status=status.HTTP_400_BAD_REQUEST)
