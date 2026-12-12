import datetime
import os
from django.core.management.base import BaseCommand
from django.db import IntegrityError
from django.utils import timezone
from apps.accounts.models import User, UserProfile, AdminPermission, UserRole, DrivingCategory
from apps.subscriptions.models import SubscriptionPlan, UserSubscription, PlanCode
from apps.tests_quiz.models import TestCategory, Test, Question, AnswerOption, TestType, TariffTier
from apps.materials.models import Lesson, PracticalVideo, RoadSign, SignCategory
from apps.settings_monitoring.models import SiteSettings, Announcement
from apps.ai_assistant.models import AISettings
from fastprava_core.mongo import get_singleton

class Command(BaseCommand):
    help = "Seeds comprehensive initial data for FASTPRAVA.UZ LMS platform"

    def _create_user_from_env(self, prefix, role, extra_defaults=None, profile_defaults=None, permissions=None):
        """Foydalanuvchini faqat SEED_<PREFIX>_* env o'zgaruvchilaridan yaratadi.

        Login va parol hech qachon kod ichida saqlanmaydi. Agar env o'rnatilmagan
        bo'lsa, hisob yaratilmaydi va ogohlantirish chiqariladi.
        """
        username = os.getenv(f'SEED_{prefix}_USERNAME', '').strip()
        password = os.getenv(f'SEED_{prefix}_PASSWORD', '')
        if not username or not password:
            self.stdout.write(self.style.WARNING(
                f"[seed] {prefix} hisobi yaratilmadi - SEED_{prefix}_USERNAME va "
                f"SEED_{prefix}_PASSWORD env o'zgaruvchilarini o'rnating."
            ))
            return None

        extra_defaults = extra_defaults or {}
        defaults = {
            'email': os.getenv(f'SEED_{prefix}_EMAIL', '').strip(),
            'phone_number': os.getenv(f'SEED_{prefix}_PHONE', '').strip() or None,
            'first_name': os.getenv(f'SEED_{prefix}_FIRST_NAME', '').strip(),
            'last_name': os.getenv(f'SEED_{prefix}_LAST_NAME', '').strip(),
            'role': role,
        }
        defaults.update(extra_defaults)

        try:
            user, created = User.objects.get_or_create(username=username, defaults=defaults)
        except IntegrityError:
            self.stdout.write(self.style.ERROR(
                f"[seed] {prefix} hisobini yaratib bo'lmadi: telefon raqami band bo'lishi mumkin."
            ))
            return None
        if created:
            # Parol faqat hisob birinchi marta yaratilganda o'rnatiladi.
            # Mavjud hisobning paroli keyingi seed'larda o'zgartirilmaydi.
            user.set_password(password)
        user.role = role
        for field, value in extra_defaults.items():
            setattr(user, field, value)
        user.save()

        if profile_defaults is None:
            profile_defaults = {'driving_category': DrivingCategory.B}
        UserProfile.objects.get_or_create(user=user, defaults=profile_defaults)

        if permissions:
            AdminPermission.objects.get_or_create(user=user, defaults=permissions)

        return user

    def handle(self, *args, **options):
        self.stdout.write("FASTPRAVA.UZ ma'lumotlarini yuklash boshlandi...")

        # 1. Site Settings
        site_settings = get_singleton(SiteSettings)
        site_settings.site_name = "FASTPRAVA.UZ"
        site_settings.description_uz = "O'zbekistonda professional online haydovchilik imtihonlariga tayyorlovchi zamonaviy LMS platformasi"
        site_settings.description_ru = "Современная LMS платформа для профессиональной подготовки к экзаменам по вождению в Узбекистане"
        site_settings.description_en = "Modern LMS platform for professional driving test preparation in Uzbekistan"
        site_settings.phone_1 = "+998 71 200 80 80"
        site_settings.phone_2 = "+998 90 999 11 22"
        site_settings.email_1 = "info@fastprava.uz"
        site_settings.email_2 = "support@fastprava.uz"
        site_settings.telegram_link = "https://t.me/fastprava_uz"
        site_settings.instagram_link = "https://instagram.com/fastprava.uz"
        site_settings.faq_json = [
            {
                "q_uz": "Platformada qanday toifalar bo'yicha tayyorgarlik ko'rish mumkin?",
                "a_uz": "A, B, C, D, BE, CE, DE toifalari bo'yicha barcha nazariy va amaliy darslar mavjud."
            },
            {
                "q_uz": "Haqiqiy YHXX (GAYI) imtihoniga qanchalik yaqin?",
                "a_uz": "Savollar bazasi rasmiy YHXX imtihon standartlariga 100% mos keladi, har bir savol uchun tushuntirish berilgan."
            },
            {
                "q_uz": "AI yordamchi qanday ishlaydi?",
                "a_uz": "AI Yordamchi YHQ qoidalari, chorrahalardan o'tish tartibi va yo'l belgilarini 24/7 rejimida batafsil tushuntirib beradi."
            }
        ]
        site_settings.save()

        # 2. AI Settings
        ai_settings = get_singleton(AISettings)
        ai_settings.is_enabled = True
        ai_settings.model_name = "gemini-3.8-flash"
        ai_settings.save()

        # 3. Announcements
        if not Announcement.objects.exists():
            Announcement.objects.create(
                title_uz="FASTPRAVA.UZ yangilandi!",
                title_ru="FASTPRAVA.UZ обновлена!",
                title_en="FASTPRAVA.UZ has been updated!",
                content_uz="Yangi 2026-yilgi YHQ testlari va amaliy boshqaruv videolari platformaga qo'shildi.",
                badge_type="SUCCESS"
            )

        # 4. Subscription Plans
        plans_data = [
            {
                'code': PlanCode.FREE,
                'title_uz': 'FREE (Bepul)',
                'title_ru': 'FREE (Бесплатный)',
                'title_en': 'FREE (Free Tier)',
                'price': 0,
                'duration_days': 365,
                'daily_test_limit': 3,
                'daily_ai_limit': 5,
                'full_video_access': False,
                'audio_guides': False,
                'detailed_statistics': False,
                'features_list': ["Kuniga 3 ta test", "Cheklangan darsliklar", "Kuniga 5 ta AI so'rov", "Asosiy natijalar"]
            },
            {
                'code': PlanCode.COMFORT,
                'title_uz': 'COMFORT',
                'title_ru': 'COMFORT',
                'title_en': 'COMFORT',
                'price': 99000,
                'duration_days': 30,
                'daily_test_limit': 50,
                'daily_ai_limit': 30,
                'full_video_access': True,
                'audio_guides': True,
                'detailed_statistics': True,
                'features_list': ["Kuniga 50 ta test", "Barcha video darsliklar", "Audio qo'llanmalar", "Kuniga 30 ta AI so'rov", "Batafsil statistika va tahlil"]
            },
            {
                'code': PlanCode.COMFORT_PLUS,
                'title_uz': 'COMFORT+',
                'title_ru': 'COMFORT+',
                'title_en': 'COMFORT+',
                'price': 189000,
                'duration_days': 60,
                'daily_test_limit': 999,
                'daily_ai_limit': 150,
                'full_video_access': True,
                'audio_guides': True,
                'detailed_statistics': True,
                'features_list': ["Cheksiz testlar", "Barcha video va amaliy darslar", "Premium 24/7 AI yordamchi", "Imtihon kafolati bo'yicha tahlil", "Shaxsiy kurator maslahati"]
            }
        ]

        for p in plans_data:
            SubscriptionPlan.objects.update_or_create(code=p['code'], defaults=p)

        # 5. Foydalanuvchi hisoblari — login/parol FAQAT environment orqali.
        # Hech qanday login yoki parol kodda saqlanmaydi.
        superadmin = self._create_user_from_env(
            'SUPERADMIN',
            UserRole.SUPERADMIN,
            extra_defaults={'is_staff': True, 'is_superuser': True},
        )
        if superadmin is None:
            # Mavjud superadmin bo'lsa, kontent uchun created_by sifatida ishlatamiz
            superadmin = User.objects.filter(role=UserRole.SUPERADMIN).order_by('id').first()

        self._create_user_from_env(
            'ADMIN',
            UserRole.ADMIN,
            extra_defaults={'is_staff': True},
            permissions={
                'can_view_users': True,
                'can_edit_users': True,
                'can_manage_tests': True,
                'can_delete_tests': False,
                'can_manage_lessons': True,
                'can_manage_videos': True,
                'can_manage_road_signs': True,
                'can_view_attendance': True,
                'can_reply_support': True,
                'can_view_reports': True,
                'can_manage_tariffs': False,
            },
        )

        test_user = self._create_user_from_env(
            'USER',
            UserRole.USER,
            profile_defaults={'driving_category': DrivingCategory.B, 'study_center': 'Avtomaktab #1 Samarqand'},
        )
        if test_user:
            # Attach Comfort Plan to test_user
            comfort_p = SubscriptionPlan.objects.get(code=PlanCode.COMFORT)
            UserSubscription.objects.get_or_create(
                user=test_user,
                defaults={
                    'plan': comfort_p,
                    'start_date': timezone.now(),
                    'end_date': timezone.now() + datetime.timedelta(days=30),
                    'is_active': True,
                }
            )

        # 6. Test Categories
        cats_data = [
            {"name_uz": "Yo'l belgilari va chiziqlari", "name_ru": "Дорожные знаки и разметка", "name_en": "Road signs and markings", "icon": "AlertTriangle"},
            {"name_uz": "Chorrahalardan o'tish qoidalari", "name_ru": "Проезд перекрестков", "name_en": "Intersection navigation", "icon": "GitFork"},
            {"name_uz": "Tezlik me'yorlari va masofa", "name_ru": "Скоростной режим и дистанция", "name_en": "Speed limits and distance", "icon": "Gauge"},
            {"name_uz": "O'zib o'tish va to'xtash qoidalari", "name_ru": "Обгон и остановка", "name_en": "Overtaking and parking", "icon": "Car"},
            {"name_uz": "Tibbiy yordam va xavfsizlik", "name_ru": "Первая помощь и безопасность", "name_en": "First aid and safety", "icon": "HeartPulse"},
        ]
        created_cats = []
        for c in cats_data:
            cat_obj, _ = TestCategory.objects.get_or_create(name_uz=c['name_uz'], defaults=c)
            created_cats.append(cat_obj)

        # 7. Template Tests & Mixed Tests
        test_template_1, _ = Test.objects.get_or_create(
            title_uz="B toifasi — 1-shablon test (Boshlang'ich)",
            defaults={
                'title_ru': "Категория B — Тест 1 (Начальный)",
                'title_en': "Category B — Template Test 1 (Beginner)",
                'test_type': TestType.TEMPLATE,
                'category': created_cats[0],
                'driving_category': DrivingCategory.B,
                'duration_minutes': 20,
                'passing_score_percent': 70,
                'question_count': 10,
                'tariff_restriction': TariffTier.ALL,
                'created_by': superadmin
            }
        )

        test_template_2, _ = Test.objects.get_or_create(
            title_uz="B toifasi — 2-shablon test (Chorrahalar)",
            defaults={
                'title_ru': "Категория B — Тест 2 (Перекрестки)",
                'title_en': "Category B — Template Test 2 (Intersections)",
                'test_type': TestType.TEMPLATE,
                'category': created_cats[1],
                'driving_category': DrivingCategory.B,
                'duration_minutes': 20,
                'passing_score_percent': 75,
                'question_count': 10,
                'tariff_restriction': TariffTier.COMFORT,
                'created_by': superadmin
            }
        )

        # Mixed Test
        Test.objects.get_or_create(
            title_uz="B toifasi — Rasmiy Aralash Imtihon Simulyatori",
            defaults={
                'title_ru': "Категория B — Официальный экзаменационный симулятор",
                'title_en': "Category B — Official Exam Simulator",
                'test_type': TestType.MIXED,
                'driving_category': DrivingCategory.B,
                'duration_minutes': 20,
                'passing_score_percent': 70,
                'question_count': 20,
                'is_random_order': True,
                'tariff_restriction': TariffTier.ALL,
                'created_by': superadmin
            }
        )

        # 8. Questions and Answer Options
        questions_dataset = [
            {
                "category": created_cats[0],
                "test": test_template_1,
                "text_uz": "Qaysi yo‘l belgisi 'Asosiy yo‘l' hisoblanadi va haydovchiga tartibga solinmagan chorrahalardan birinchi bo‘lib o‘tish huquqini beradi?",
                "explanation_uz": "2.1 'Asosiy yo‘l' sariq romb shaklidagi belgi bo‘lib, haydovchiga kesib o‘tilayotgan yo‘llardagi transport vositalariga nisbatan imtiyoz beradi.",
                "options": [
                    ("2.1 romb shaklidagi sariq belgi", True),
                    ("2.4 teskari uchburchak shaklidagi belgi", False),
                    ("3.1 qizil doira ichida oq chiziq (G'isht)", False),
                    ("1.1 qizil hoshiyali uchburchak", False),
                ]
            },
            {
                "category": created_cats[0],
                "test": test_template_1,
                "text_uz": "Aholi punktlarida yengil avtomobillarning eng yuqori ruxsat etilgan tezligi qancha?",
                "explanation_uz": "O‘zbekiston Respublikasi Yo‘l Harakati Qoidalariga ko‘ra, aholi punktlarida barcha transport vositalari uchun ruxsat etilgan tezlik soatiga 60 km dan oshmasligi kerak.",
                "options": [
                    ("70 km/soat", False),
                    ("60 km/soat", True),
                    ("50 km/soat", False),
                    ("80 km/soat", False),
                ]
            },
            {
                "category": created_cats[1],
                "test": test_template_2,
                "text_uz": "Tartibga solinmagan teng ahamiyatli chorrahada qaysi qoidaga binoan yo'l beriladi?",
                "explanation_uz": "Teng ahamiyatli chorrahada harakatlanayotgan haydovchi o‘ng tomondan yaqinlashib kelayotgan transport vositasiga yo‘l berishi shart ('O‘ng qo‘l qoidasi').",
                "options": [
                    ("'O‘ng tomon qoidasi' — o‘ngdan kelayotganga yo‘l beriladi", True),
                    ("'Chap tomon qoidasi' — chapdan kelayotganga yo‘l beriladi", False),
                    ("Katta hajmdagi transportga birinchi yo‘l beriladi", False),
                    ("Birinchi bo'lib signal bergan transport o'tadi", False),
                ]
            },
            {
                "category": created_cats[2],
                "test": test_template_1,
                "text_uz": "Turar joy dahalari (hovlilar) va piyodalar hududida transport vositalarining eng yuqori tezligi qancha belgilangan?",
                "explanation_uz": "YHQning 17-bo'limiga asosan, turar-joy dahalari va hovlilarda harakatlanish tezligi 20 km/soat dan oshmasligi kerak.",
                "options": [
                    ("10 km/soat", False),
                    ("20 km/soat", True),
                    ("30 km/soat", False),
                    ("40 km/soat", False),
                ]
            },
            {
                "category": created_cats[3],
                "test": test_template_1,
                "text_uz": "Qaysi holatda quvib o'tish (obgon) qat'iyan taqiqlanadi?",
                "explanation_uz": "Chorrahada asosiy bo'lmagan yo'lda harakatlanayotganda, temir yo'l kesishmalarida va ularga 100 metr qolganda, piyodalar o'tish joyida quvib o'tish taqiqlanadi.",
                "options": [
                    ("Temir yo‘l kesishmalarida va ularga 100 metrdan kam masofa qolganda", True),
                    ("Faqat tunda", False),
                    ("Yomg'irli havoda", False),
                    ("Oldinda yuk mashinasi sekin ketayotgan bo'lsa", False),
                ]
            },
            {
                "category": created_cats[4],
                "test": test_template_1,
                "text_uz": "YTH sodir bo'lganda jabrlanuvchiga birinchi tibbiy yordam ko'rsatishda eng birinchi navbatda nima tekshiriladi?",
                "explanation_uz": "Eng avvalo jabrlanuvchining hushida ekanligi, nafas yo'llarining ochiqligi va yurak urishi (puls) tekshiriladi.",
                "options": [
                    ("Nafas olishi va qon aylanishi (hush va puls)", True),
                    ("Sinishlar mavjudligi", False),
                    ("Hujjatlari bor-yo'qligi", False),
                    ("Ko'z qorachig'ining o'lchami", False),
                ]
            },
            {
                "category": created_cats[0],
                "test": test_template_1,
                "text_uz": "3.27 'To‘xtash taqiqlangan' belgisi ta’sir doirasida transport vositasini to‘xtatish mumkinmi?",
                "explanation_uz": "3.27 belgisi o'rnatilgan joyda transport vositalarining to'xtashi va to'xtab turishi qat'iyan taqiqlanadi (majburiy to'xtash bundan mustasno).",
                "options": [
                    ("Yo‘q, har qanday to‘xtash taqiqlanadi", True),
                    ("Ha, 5 daqiqadan kam vaqtga mumkin", False),
                    ("Faqat yo'lovchi tushirish uchun mumkin", False),
                    ("Faqat avariya chiroqlari yoqilsa mumkin", False),
                ]
            },
            {
                "category": created_cats[1],
                "test": test_template_2,
                "text_uz": "Svetoforning qizil va sariq chiroqlari bir vaqtda yonganda nima qilish kerak?",
                "explanation_uz": "Qizil va sariq chiroqlarning bir vaqtda yonishi harakatlanishni taqiqlaydi va tez orada yashil chiroq yonishidan ogohlantiradi.",
                "options": [
                    ("Harakatlanish hali taqiqlanadi, yashil chiroq yonishini kutish lozim", True),
                    ("Sekin harakatlanishni boshlash mumkin", False),
                    ("Faqat o'ngga burilish mumkin", False),
                    ("Tezlikni oshirish lozim", False),
                ]
            }
        ]

        for q_data in questions_dataset:
            q_obj, created = Question.objects.get_or_create(
                text_uz=q_data['text_uz'],
                defaults={
                    'category': q_data['category'],
                    'test': q_data.get('test'),
                    'explanation_uz': q_data['explanation_uz'],
                    'driving_category': DrivingCategory.B,
                    'time_limit_seconds': 60
                }
            )
            if created:
                for idx, (opt_text, is_corr) in enumerate(q_data['options']):
                    AnswerOption.objects.create(
                        question=q_obj,
                        text_uz=opt_text,
                        is_correct=is_corr,
                        order=idx
                    )

        # 9. Road Signs
        signs_data = [
            {
                "sign_number": "1.1",
                "name_uz": "Shlagbaumli temir yo'l kesishmasi",
                "category": SignCategory.WARNING,
                "purpose_uz": "Oldinda shlagbaum bilan jihozlangan temir yo'l kesishmasi borligidan ogohlantiradi.",
                "description_uz": "Aholi punktlarida 50-100 metr, aholi punktlaridan tashqarida 150-300 metr masofada o'rnatiladi.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Uzbekistan_road_sign_1.1.svg/320px-Uzbekistan_road_sign_1.1.svg.png"
            },
            {
                "sign_number": "2.1",
                "name_uz": "Asosiy yo'l",
                "category": SignCategory.PRIORITY,
                "purpose_uz": "Tartibga solinmagan chorrahalardan imtiyozli o'tish huquqini beradi.",
                "description_uz": "Ushbu belgi o'rnatilgan yo'ldagi transport vositalari ikkinchi darajali yo'ldan kelayotganlarga nisbatan birinchi o'tadi.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/0/07/Uzbekistan_road_sign_2.1.svg/320px-Uzbekistan_road_sign_2.1.svg.png"
            },
            {
                "sign_number": "2.4",
                "name_uz": "Yo'l bering",
                "category": SignCategory.PRIORITY,
                "purpose_uz": "Kesib o'tilayotgan yo'ldan kelayotgan transport vositalariga yo'l berish shart.",
                "description_uz": "Haydovchi chorrahaga yaqinlashganda kesishayotgan yo'ldagi transportga yo'l berishi kerak.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/2/29/Uzbekistan_road_sign_2.4.svg/320px-Uzbekistan_road_sign_2.4.svg.png"
            },
            {
                "sign_number": "3.1",
                "name_uz": "Kirish taqiqlangan (G'isht)",
                "category": SignCategory.PROHIBITORY,
                "purpose_uz": "Barcha transport vositalarining ushbu yo'nalishda kirishini taqiqlaydi.",
                "description_uz": "Bir tomonlama harakat tashkil etilgan yo'llarda qarama-qarshi oqimga kirishni to'sish uchun keng qo'llaniladi.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4b/Uzbekistan_road_sign_3.1.svg/320px-Uzbekistan_road_sign_3.1.svg.png"
            },
            {
                "sign_number": "3.24",
                "name_uz": "Yuqori tezlik cheklangan (60)",
                "category": SignCategory.PROHIBITORY,
                "purpose_uz": "Belgida ko'rsatilganidan yuqori tezlikda harakatlanishni taqiqlaydi.",
                "description_uz": "Belgi ko'rsatilgan chorrahagacha yoki cheklov bekor qilinguncha amal qiladi.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6f/Uzbekistan_road_sign_3.24_60.svg/320px-Uzbekistan_road_sign_3.24_60.svg.png"
            },
            {
                "sign_number": "4.1.1",
                "name_uz": "To'g'riga harakatlanish",
                "category": SignCategory.MANDATORY,
                "purpose_uz": "Faqat to'g'riga harakatlanishga ruxsat beradi.",
                "description_uz": "Chorrahada burilish yoki qayrilib olish taqiqlanadi.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/77/Uzbekistan_road_sign_4.1.1.svg/320px-Uzbekistan_road_sign_4.1.1.svg.png"
            },
            {
                "sign_number": "5.1",
                "name_uz": "Avtomagistral",
                "category": SignCategory.INFORMATION,
                "purpose_uz": "Avtomagistral qoidalari amal qiladigan yo'l boshlanganini bildiradi.",
                "description_uz": "Ushbu yo'lda maksimal ruxsat etilgan tezlik 110 km/soat bo'lib, piyodalar va velosipedchilar harakati taqiqlanadi.",
                "image_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/Uzbekistan_road_sign_5.1.svg/320px-Uzbekistan_road_sign_5.1.svg.png"
            }
        ]

        for s in signs_data:
            RoadSign.objects.get_or_create(sign_number=s['sign_number'], defaults=s)

        # 10. Lessons
        lessons_data = [
            {
                "title_uz": "1-Dars: Yo'l harakati qoidalariga kirish va asosiy tushunchalar",
                "description_uz": "Haydovchi, piyoda, yo'lovchi tushunchalari, yo'l qismlari, ajratuvchi bo'lak va harakatlanish asoslari.",
                "category": "Umumiy tushunchalar",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 25,
                "order": 1
            },
            {
                "title_uz": "2-Dars: Ogohlantiruvchi va imtiyoz belgilari tahlili",
                "description_uz": "Yo'l belgilarining 1 va 2-guruhlari bo'yicha imtihonda ko'p uchraydigan murakkab holatlar.",
                "category": "Yo'l belgilari",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 30,
                "order": 2
            },
            {
                "title_uz": "3-Dars: Chorrahalardan o'tish tartibi: Tartibga solingan va solinmagan",
                "description_uz": "Svetofor va tartibga soluvchi ishoralari, teng va noteng ahamiyatli chorrahalar bo'yicha to'liq qo'llanma.",
                "category": "Chorrahalar",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 35,
                "order": 3
            }
        ]
        for l in lessons_data:
            Lesson.objects.get_or_create(title_uz=l['title_uz'], defaults=l)

        # 11. Practical Videos
        practical_videos_data = [
            {
                "title_uz": "Estakadaga chiqish va to'xtab harakatlanish",
                "description": "Estakadada qo'l tormozi yordamida orqaga dumalatmasdan silliq harakatlanish texnikasi.",
                "category": "Avtodrom mashqlari",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "thumbnail_url": "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=600&auto=format&fit=crop&q=80",
                "duration_minutes": 12,
                "license_category": DrivingCategory.B,
                "order": 1
            },
            {
                "title_uz": "Parallel parkovka (Yon tomondan joylashish)",
                "description": "Ikki mashina oralig'iga orqa bilan kirishda ko'zgularni to'g'ri sozlash va rulni burish nuqtalari.",
                "category": "Avtodrom mashqlari",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "thumbnail_url": "https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=600&auto=format&fit=crop&q=80",
                "duration_minutes": 15,
                "license_category": DrivingCategory.B,
                "order": 2
            },
            {
                "title_uz": "90 gradus burchak ostida garajga kirish",
                "description": "To'g'ri burchakli to'xtash joyiga orqa tomon bilan xavfsiz va aniq kirish uslubi.",
                "category": "Avtodrom mashqlari",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "thumbnail_url": "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=600&auto=format&fit=crop&q=80",
                "duration_minutes": 10,
                "license_category": DrivingCategory.B,
                "order": 3
            }
        ]
        for p in practical_videos_data:
            PracticalVideo.objects.get_or_create(title_uz=p['title_uz'], defaults=p)

        self.stdout.write(self.style.SUCCESS("FASTPRAVA.UZ ma'lumotlari muvaffaqiyatli yuklandi!"))
        self.stdout.write("Hisoblar (agar kerak bo'lsa) faqat SEED_* env o'zgaruvchilari orqali yaratiladi.")
