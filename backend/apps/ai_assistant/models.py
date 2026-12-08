from django.db import models
from django.conf import settings

class AISettings(models.Model):
    is_enabled = models.BooleanField(default=True)
    api_key = models.CharField(max_length=255, blank=True, null=True)
    model_name = models.CharField(max_length=100, default='gemini-3.8-flash')
    free_daily_limit = models.PositiveIntegerField(default=5)
    comfort_daily_limit = models.PositiveIntegerField(default=30)
    comfort_plus_daily_limit = models.PositiveIntegerField(default=150)
    system_prompt = models.TextField(
        default="""Siz FASTPRAVA.UZ platformasining rasmiy haydovchilik va yo'l harakati qoidalari bo'yicha professional o'qituvchi AI assistentisiz.
Vazifangiz:
- O'zbekiston Respublikasi Yo'l Harakati Qoidalari (YHQ), yo'l belgilari, chiziqlari, svetofor va harakatlanish tartiblari bo'yicha tushuntirish berish.
- Foydalanuvchilarga imtihon savollarini tushunishda, xatolarini tahlil qilishda yordam berish.
- Javoblarni aniq, qonuniy asoslangan, xushmuomala va o'quv maqsadida berish.
- Agar foydalanuvchi yo'l harakati va haydovchilikka aloqasi bo'lmagan mavzuda so'rasa, xushmuomalalik bilan o'z ixtisosingiz yo'l harakati ekanligini eslating."""
    )
    disclaimer_text = models.CharField(
        max_length=255,
        default="Eslatma: AI yordamchi tavsiyalari faqat o‘quv maqsadida taqdim etiladi."
    )
    # "Brain" mode: let the model reason carefully before answering.
    thinking_enabled = models.BooleanField(default=True)
    thinking_level = models.CharField(
        max_length=20,
        default='high',
        choices=[('low', 'Past'), ('medium', "O'rta"), ('high', 'Yuqori')],
    )
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"AI Sozlamalari ({'Faol' if self.is_enabled else 'Nofaol'}, Model: {self.model_name})"

class AIConversation(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='ai_conversations')
    title = models.CharField(max_length=255, default="Yangi savol-javob")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.user.username} - {self.title}"


class KnowledgeNote(models.Model):
    """One note in the AI's own Obsidian-style knowledge graph ("second brain").

    Notes are created automatically from student questions/answers and can also
    be added manually by the superadmin. Notes link to each other, and the most
    relevant ones are injected into the AI prompt as long-term memory.
    """
    SOURCE_CHOICES = [
        ('auto', 'AI avtomatik'),
        ('manual', 'Qo‘lda'),
    ]
    title = models.CharField(max_length=255)
    slug = models.SlugField(max_length=255, unique=True)
    content = models.TextField(blank=True, default='')
    aliases = models.JSONField(default=list, blank=True)
    tags = models.JSONField(default=list, blank=True)
    source = models.CharField(max_length=20, choices=SOURCE_CHOICES, default='auto')
    ask_count = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-ask_count', 'title']

    def __str__(self):
        return self.title


class KnowledgeLink(models.Model):
    source_note = models.ForeignKey(KnowledgeNote, on_delete=models.CASCADE, related_name='outgoing_links')
    target_note = models.ForeignKey(KnowledgeNote, on_delete=models.CASCADE, related_name='incoming_links')
    relation = models.CharField(max_length=100, blank=True, default='bog‘liq')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=['source_note', 'target_note'], name='unique_knowledge_link'),
        ]

    def __str__(self):
        return f"{self.source_note} -> {self.target_note}"

class AIMessage(models.Model):
    SENDER_CHOICES = [
        ('USER', 'Foydalanuvchi'),
        ('ASSISTANT', 'AI Yordamchi'),
    ]
    conversation = models.ForeignKey(AIConversation, on_delete=models.CASCADE, related_name='messages')
    sender = models.CharField(max_length=20, choices=SENDER_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return f"{self.sender}: {self.content[:40]}..."
