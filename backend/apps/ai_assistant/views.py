import os
import time
import logging
import requests
from django.utils import timezone
from rest_framework import viewsets, views, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import NotFound
from .models import AISettings, AIConversation, AIMessage
from .serializers import AISettingsSerializer, AIConversationSerializer, AIMessageSerializer
from apps.accounts.permissions import IsSuperAdmin
from apps.subscriptions.models import UserSubscription, PlanCode

logger = logging.getLogger(__name__)

# Appended to the configured system prompt when "brain" (thinking) mode is on.
# It forces the model to reason carefully, check every option and self-verify
# before answering, which noticeably improves correctness on exam questions.
REASONING_PROTOCOL = """

ISHLASH TARTIBINGIZ ("miya" rejimi — javobdan oldin puxta o'ylang):
1) Savolni to'liq o'qib, kalit shartlarni ajratib oling: kim harakatda, qayerda (chorraha, yo'l qismi, aholi punkti), qanday belgi/svetofor/chiziq bor, istisnolar bormi.
2) Agar test savoli bo'lsa, HAR BIR variantni (A, B, C, D...) alohida tekshiring: qaysi biri YHQga mos, qolganlari nega noto'g'ri.
3) Yakuniy xulosani berishdan oldin uni yana bir bor tekshiring: qarama-qarshi qoida yoki maxsus holat (imtiyoz, to'xtash chizig'i, belgi ta'sir zonasi) xulosani o'zgartiradimi?
4) Javob formati:
   - "To'g'ri javob: ..." (test bo'lsa variant harfi bilan, masalan: B)
   - "Nima uchun: ..." — 2-4 gapda asosli izoh, imkoni bo'lsa belgi/qoida raqamini ayting.
   - "Eslatma: ..." — bitta amaliy maslahat.
5) Ishonchingiz to'liq bo'lmasa taxmin qilmang: qaysi joyda ikkilanayotganingizni ayting.
6) Foydalanuvchi tilida javob bering (o'zbek, rus yoki ingliz). Fikrlash jarayonini emas, tayyor xulosa va izohni yozing.
Tushunarli misollar yordamida o'rgating, imtihonda aniq yordam beradigan javob yozing."""

THINKING_BUDGETS = {'low': 512, 'medium': 1024, 'high': 2048}


def _thinking_config(model_name: str, level: str):
    """Best-effort reasoning config for the configured Gemini family."""
    model = (model_name or '').lower()
    level = (level or 'high').lower()
    if model.startswith('gemini-3'):
        return {'thinkingLevel': level.upper(), 'includeThoughts': False}
    if 'gemini-2.5' in model:
        return {'thinkingBudget': THINKING_BUDGETS.get(level, 2048), 'includeThoughts': False}
    return None


def generate_gemini_reply(api_key, model_name, system_prompt, conversation_history, user_message,
                          thinking_enabled=True, thinking_level='high'):
    """Call Gemini (with reasoning/"brain" mode) or local guidance fallback."""
    if api_key:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        contents = []

        # Longer memory of the conversation so follow-ups stay coherent.
        for msg in conversation_history[-10:]:
            role = "user" if msg.sender == "USER" else "model"
            contents.append({
                "role": role,
                "parts": [{"text": msg.content}]
            })

        contents.append({
            "role": "user",
            "parts": [{"text": user_message}]
        })

        full_system_prompt = system_prompt or ''
        if thinking_enabled:
            full_system_prompt += REASONING_PROTOCOL

        def build_payload(use_thinking):
            generation_config = {
                "temperature": 0.25,
                "topP": 0.9,
                "maxOutputTokens": 4096 if use_thinking else 1024,
            }
            if use_thinking:
                tc = _thinking_config(model_name, thinking_level)
                if tc:
                    generation_config['thinkingConfig'] = tc
            return {
                "system_instruction": {"parts": [{"text": full_system_prompt}]},
                "contents": contents,
                "generationConfig": generation_config,
            }

        thinking_supported = bool(thinking_enabled and _thinking_config(model_name, thinking_level))
        attempts = [True, False] if thinking_supported else [False]

        last_status = None
        for use_thinking in attempts:
            for try_no in range(2):
                try:
                    resp = requests.post(
                        url,
                        json=build_payload(use_thinking),
                        headers={'x-goog-api-key': api_key},
                        timeout=60,
                    )
                except requests.RequestException:
                    logger.exception('Gemini API request failed (thinking=%s)', use_thinking)
                    if try_no == 0:
                        time.sleep(1)
                        continue
                    return 'AI xizmatiga ulanib bo‘lmadi. Internet ulanishi va Gemini API sozlamalarini tekshiring.'

                if resp.status_code == 200:
                    try:
                        data = resp.json()
                        return data['candidates'][0]['content']['parts'][0]['text']
                    except (ValueError, KeyError, IndexError, TypeError):
                        logger.exception('Unexpected Gemini response shape')
                        break

                last_status = resp.status_code
                logger.warning('Gemini API HTTP %s (thinking=%s, try=%s): %s',
                               resp.status_code, use_thinking, try_no, resp.text[:400])
                if resp.status_code in (429, 500, 502, 503, 504) and try_no == 0:
                    time.sleep(1)
                    continue
                # 400 with thinking config -> retry once without it; other
                # errors are reported directly.
                break

        return f"AI xizmatida xatolik yuz berdi (HTTP {last_status}). Superadmin API kaliti va model nomini tekshirsin."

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
            'thinking_enabled': settings_obj.thinking_enabled,
            'thinking_level': settings_obj.thinking_level,
            'has_api_key': bool(settings_obj.api_key or os.getenv('GEMINI_API_KEY'))
        })

    def put(self, request):
        settings_obj, _ = AISettings.objects.get_or_create(id=1)
        data = request.data
        if 'is_enabled' in data: settings_obj.is_enabled = data['is_enabled']
        if 'api_key' in data and data['api_key']: settings_obj.api_key = data['api_key']
        if 'model_name' in data:
            model_name = str(data['model_name']).strip()
            if not model_name:
                return Response({'model_name': ['Model nomi bo‘sh bo‘lishi mumkin emas.']}, status=status.HTTP_400_BAD_REQUEST)
            settings_obj.model_name = model_name
        if 'free_daily_limit' in data: settings_obj.free_daily_limit = int(data['free_daily_limit'])
        if 'comfort_daily_limit' in data: settings_obj.comfort_daily_limit = int(data['comfort_daily_limit'])
        if 'comfort_plus_daily_limit' in data: settings_obj.comfort_plus_daily_limit = int(data['comfort_plus_daily_limit'])
        if 'system_prompt' in data: settings_obj.system_prompt = data['system_prompt']
        if 'thinking_enabled' in data: settings_obj.thinking_enabled = bool(data['thinking_enabled'])
        if 'thinking_level' in data:
            level = str(data['thinking_level']).strip().lower()
            if level not in ('low', 'medium', 'high'):
                return Response({'thinking_level': ['Daraja low, medium yoki high bo‘lishi kerak.']}, status=status.HTTP_400_BAD_REQUEST)
            settings_obj.thinking_level = level
        settings_obj.save()

        return Response({
            'message': 'AI sozlamalari muvaffaqiyatli saqlandi!',
            'is_enabled': settings_obj.is_enabled,
            'model_name': settings_obj.model_name,
            'thinking_enabled': settings_obj.thinking_enabled,
            'thinking_level': settings_obj.thinking_level,
            'has_api_key': bool(settings_obj.api_key or os.getenv('GEMINI_API_KEY')),
        })

class AIConversationViewSet(viewsets.ModelViewSet):
    serializer_class = AIConversationSerializer
    permission_classes = [IsAuthenticated]

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        settings_obj, _ = AISettings.objects.get_or_create(id=1)
        if not settings_obj.is_enabled:
            raise NotFound('AI xizmati hozircha mavjud emas.')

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
            user_message=user_text,
            thinking_enabled=ai_settings.thinking_enabled,
            thinking_level=ai_settings.thinking_level,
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
