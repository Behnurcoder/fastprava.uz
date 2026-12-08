import os
import requests
from django.utils import timezone
from rest_framework import viewsets, views, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from .models import AISettings, AIConversation, AIMessage
from .serializers import AISettingsSerializer, AIConversationSerializer, AIMessageSerializer
from apps.accounts.permissions import IsSuperAdmin
from apps.subscriptions.models import UserSubscription, PlanCode

def generate_gemini_reply(api_key, model_name, system_prompt, conversation_history, user_message):
    """Calls Gemini REST API or provides intelligent educational response"""
    if api_key:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
            contents = []
            
            # Add conversation history
            for msg in conversation_history[-6:]:
                role = "user" if msg.sender == "USER" else "model"
                contents.append({
                    "role": role,
                    "parts": [{"text": msg.content}]
                })

            contents.append({
                "role": "user",
                "parts": [{"text": user_message}]
            })

            payload = {
                "system_instruction": {
                    "parts": [{"text": system_prompt}]
                },
                "contents": contents,
                "generationConfig": {
                    "temperature": 0.4,
                    "maxOutputTokens": 1024
                }
            }

            resp = requests.post(url, json=payload, timeout=15)
            if resp.status_code == 200:
                data = resp.json()
                text = data['candidates'][0]['content']['parts'][0]['text']
                return text
        except Exception:
            pass

    # Intelligent educational fallback for traffic rules
    msg_lower = user_message.lower()
    if any(k in msg_lower for k in ['tezlik', 'speed', 'aholi', 'shahar']):
        return """Yo'l Harakati Qoidalariga (YHQ) binoan:
1. Aholi punktlarida barcha turdagi transport vositalarining ruxsat etilgan eng yuqori tezligi — soatiga **60 km** gacha.
2. Aholi punktlaridan tashqarida (magistral yo'llar): yengil avtomobillar uchun — soatiga **100 km**, tezyurar yo'llarda — **110 km** gacha.
3. Turar-joy dahalari va hovlilarda — soatiga **20 km** gacha.
Eslatma: Harakat xavfsizligini ta'minlash uchun ob-havo va yo'l holatini doim hisobga oling."""
    elif any(k in msg_lower for k in ['belgi', 'asosiy', 'imtiyoz', 'chorraha']):
        return """Imtiyoz belgilari haqida ma'lumot:
- **2.1 'Asosiy yo'l'**: Romb shaklidagi sariq belgi. Tartibga solinmagan chorrahalardan birinchi bo'lib o'tish imtiyozini beradi.
- **2.4 'Yo'l bering'**: Teskari uchburchak belgi. Kesib o'tilayotgan yo'ldagi transportlarga yo'l berish majburiyatini yuklaydi.
- **2.5 'To'xtamasdan harakatlanish taqiqlangan' (STOP)**: Harakatlanishni davom ettirishdan oldin to'xtash chizig'i oldida to'liq to'xtash shart."""
    elif any(k in msg_lower for k in ['toifa', 'prava', 'b toifa', 'a toifa']):
        return """Haydovchilik toifalari:
- **A toifasi**: Mototsikllar va motorollerlar.
- **B toifasi**: Ruxsat etilgan to'liq vazni 3500 kg dan oshmaydigan va haydovchi o'rnidan tashqari o'rindiqlar soni 8 tadan ko'p bo'lmagan yengil avtomobillar.
- **C toifasi**: Ruxsat etilgan to'liq vazni 3500 kg dan ortiq yuk avtomobillari.
- **D toifasi**: O'rindiqlar soni 8 tadan oshadigan avtobuslar."""
    else:
        return f"""Savolingiz qabul qilindi: "{user_message}".
FASTPRAVA.UZ Yo'l Harakati Qoidalari bo'yicha maslahat:
Har qanday vaziyatda yo'l belgilari, chiziqlari va YHQ talablariga qat'iy rioya qiling. Imtihonga tayyorlanishda shablon va aralash testlarni muntazam yechib borish tavsiya etiladi.
(Qo'shimcha savollaringiz bo'lsa, aniq belgi yoki vaziyat nomini yozing)."""

class AISettingsView(views.APIView):
    def get_permissions(self):
        if self.request.method == 'GET':
            return [IsAuthenticated()]
        return [IsSuperAdmin()]

    def get(self, request):
        settings_obj, _ = AISettings.objects.get_or_create(id=1)
        return Response({
            'is_enabled': settings_obj.is_enabled,
            'model_name': settings_obj.model_name,
            'free_daily_limit': settings_obj.free_daily_limit,
            'comfort_daily_limit': settings_obj.comfort_daily_limit,
            'comfort_plus_daily_limit': settings_obj.comfort_plus_daily_limit,
            'disclaimer_text': settings_obj.disclaimer_text,
            'has_api_key': bool(settings_obj.api_key or os.getenv('GEMINI_API_KEY'))
        })

    def put(self, request):
        settings_obj, _ = AISettings.objects.get_or_create(id=1)
        data = request.data
        if 'is_enabled' in data: settings_obj.is_enabled = data['is_enabled']
        if 'api_key' in data and data['api_key']: settings_obj.api_key = data['api_key']
        if 'model_name' in data: settings_obj.model_name = data['model_name']
        if 'free_daily_limit' in data: settings_obj.free_daily_limit = int(data['free_daily_limit'])
        if 'comfort_daily_limit' in data: settings_obj.comfort_daily_limit = int(data['comfort_daily_limit'])
        if 'comfort_plus_daily_limit' in data: settings_obj.comfort_plus_daily_limit = int(data['comfort_plus_daily_limit'])
        if 'system_prompt' in data: settings_obj.system_prompt = data['system_prompt']
        settings_obj.save()

        return Response({'message': 'AI sozlamalari muvaffaqiyatli saqlandi!'})

class AIConversationViewSet(viewsets.ModelViewSet):
    serializer_class = AIConversationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AIConversation.objects.filter(user=self.request.user).prefetch_related('messages')

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['post'])
    def send_message(self, request, pk=None):
        conversation = self.get_object()
        user_text = request.data.get('message', '').strip()
        if not user_text:
            return Response({'error': 'Xabar kiritilishi shart.'}, status=status.HTTP_400_BAD_REQUEST)

        ai_settings, _ = AISettings.objects.get_or_create(id=1)
        if not ai_settings.is_enabled:
            return Response({'error': 'AI xizmati hozirda administrator tomonidan vaqtincha to‘xtatilgan.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        # Quota check
        user = request.user
        active_sub = UserSubscription.objects.filter(user=user, is_active=True).first()
        plan_code = active_sub.plan.code if active_sub and active_sub.is_valid() else PlanCode.FREE

        if plan_code == PlanCode.FREE:
            daily_max = ai_settings.free_daily_limit
        elif plan_code == PlanCode.COMFORT:
            daily_max = ai_settings.comfort_daily_limit
        else:
            daily_max = ai_settings.comfort_plus_daily_limit

        today = timezone.now().date()
        today_messages_count = AIMessage.objects.filter(
            conversation__user=user,
            sender='USER',
            created_at__date=today
        ).count()

        if today_messages_count >= daily_max:
            return Response({
                'error': f"Sizning bugungi AI so'rovlar limitingiz tugadi ({daily_max} ta). Tarifingizni COMFORT yoki COMFORT+ ga oshiring."
            }, status=status.HTTP_429_TOO_MANY_REQUESTS)

        # Save user message
        user_msg = AIMessage.objects.create(
            conversation=conversation,
            sender='USER',
            content=user_text
        )

        # Generate response
        api_key = ai_settings.api_key or os.getenv('GEMINI_API_KEY')
        reply_text = generate_gemini_reply(
            api_key=api_key,
            model_name=ai_settings.model_name,
            system_prompt=ai_settings.system_prompt,
            conversation_history=list(conversation.messages.all()),
            user_message=user_text
        )

        assistant_msg = AIMessage.objects.create(
            conversation=conversation,
            sender='ASSISTANT',
            content=reply_text
        )

        conversation.updated_at = timezone.now()
        conversation.save(update_fields=['updated_at'])

        return Response({
            'user_message': AIMessageSerializer(user_msg).data,
            'assistant_message': AIMessageSerializer(assistant_msg).data,
            'disclaimer': ai_settings.disclaimer_text,
            'remaining_requests': max(0, daily_max - (today_messages_count + 1))
        })
