from django.db import models
from django.conf import settings

class TicketStatus(models.TextChoices):
    NEW = 'NEW', 'Yangi'
    IN_PROGRESS = 'IN_PROGRESS', 'Ko‘rib chiqilmoqda'
    RESOLVED = 'RESOLVED', 'Javob berildi'
    CLOSED = 'CLOSED', 'Yopildi'

class TicketPriority(models.TextChoices):
    LOW = 'LOW', 'Past'
    MEDIUM = 'MEDIUM', 'O‘rtacha'
    HIGH = 'HIGH', 'Yuqori'

class SupportTicket(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='support_tickets')
    subject = models.CharField(max_length=255)
    message = models.TextField()
    attachment = models.FileField(upload_to='support_attachments/', null=True, blank=True)
    status = models.CharField(max_length=20, choices=TicketStatus.choices, default=TicketStatus.NEW, db_index=True)
    priority = models.CharField(max_length=20, choices=TicketPriority.choices, default=TicketPriority.MEDIUM)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"[{self.get_status_display()}] {self.user.username}: {self.subject}"

class TicketReply(models.Model):
    ticket = models.ForeignKey(SupportTicket, on_delete=models.CASCADE, related_name='replies')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    message = models.TextField()
    attachment = models.FileField(upload_to='support_replies/', null=True, blank=True)
    is_admin_reply = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"Reply by {self.user.username} on #{self.ticket_id}"
