from django.db import migrations, models
import django.db.models.deletion


SEED_NOTES = [
    {
        'title': "Asosiy yo'l belgisi (2.1)",
        'slug': 'asosiy-yol-2-1',
        'aliases': ['2.1', "asosiy yo'l", 'glavnaya doroga'],
        'tags': ['ustuvorlik', 'belgi'],
        'content': "2.1 'Asosiy yo'l' — romb shaklidagi sariq belgi. U bilan kesishgan tartibga solinmagan chorrahalarda harakat ustuvorligi shu yo'ldan ketayotganlarga tegishli. Belgining ta'siri keyingi chorrahagacha yoki 2.2 'Asosiy yo'l oxiri' belgisigacha davom etadi.",
    },
    {
        'title': "Yo'l bering belgisi (2.4)",
        'slug': 'yol-bering-2-4',
        'aliases': ['2.4', "yo'l bering", 'ustupite'],
        'tags': ['ustuvorlik', 'belgi'],
        'content': "2.4 'Yo'l bering' — to'ntarilgan uchburchak. Haydovchi kesib o'tilayotgan yo'ldagi transportlarga yo'l berib, so'ng harakatni davom ettirishi shart. Belgidan oldin to'xtash faqat vaziyat talab qilsa kerak.",
    },
    {
        'title': "STOP belgisi (2.5)",
        'slug': 'stop-2-5',
        'aliases': ['2.5', 'stop', "to'xtamasdan harakatlanish taqiqlangan"],
        'tags': ['ustuvorlik', 'belgi', 'toxtash'],
        'content': "2.5 'To'xtamasdan harakatlanish taqiqlangan' (STOP) — harakatni davom ettirishdan oldin to'xtash chizig'i (yoki belgi) oldida to'liq to'xtab, xavfsizlikni tekshirish shart.",
    },
    {
        'title': 'Tezlik limitlari',
        'slug': 'tezlik-limitlari',
        'aliases': ['tezlik', 'km/soat', '60', '100', '110'],
        'tags': ['tezlik'],
        'content': "Aholi punktida yuqori tezlik — 60 km/soat. Aholi punktidan tashqarida yengil avtomobillar uchun — 100 km/soat, avtomagistralda — 110 km/soat. Turar-joy hududi va hovlilarda — 20 km/soat. Yuk avtomobillari va avtobuslar uchun chegaralar alohida belgilanadi. Belgilar bilan cheklov kuchaytirilishi yoki yumshatilishi mumkin.",
    },
    {
        'title': 'Svetofor signallari',
        'slug': 'svetofor-signallari',
        'aliases': ['svetofor', 'qizil', 'sariq', 'yashil'],
        'tags': ['svetofor', 'tartibga solingan'],
        'content': "Qizil — harakat taqiqlanadi. Sariq — to'xtash haqida ogohlantirish (favqulodda tormozsiz to'xtab bo'lmasa, o'tishga ruxsat). Yashil — harakatga ruxsat. Qo'shimcha seksiya yo'nalishni ko'rsatadi; strelka bo'lsa faqat shu yo'nalishda harakatlanadi.",
    },
    {
        'title': 'Tartibga solinmagan chorraha',
        'slug': 'tartibga-solinmagan-chorraha',
        'aliases': ['tartibga solinmagan', 'chorraha', "o'ng qo'l"],
        'tags': ['ustuvorlik', 'chorraha'],
        'content': "Tartibga solinmagan chorrahada (svetofor va tartiblovchi yo'q bo'lsa) transportlar bir-biriga xalaqit bermasligi shart; teng sharoitda 'o'ng qo'l qoidasi' ishlaydi — o'ng tomondan kelayotgan transportga yo'l beriladi. Asosiy yo'l belgilari bo'lsa ustuvorlik ularga tegishli.",
    },
    {
        'title': 'To\'xtash va turish qoidalari',
        'slug': 'toxtash-qoidalari',
        'aliases': ["to'xtash", 'turish', 'parkovka'],
        'tags': ['toxtash'],
        'content': "To'xtash — 5 daqiqagacha majburiy to'xtash; turish — undan uzoqroq. Piyodalar o'tish joyida, chorrahada, ko'prik va tunnellarda, bekatlarda to'xtash taqiqlanadi. To'xtagan transport harakatga xalaqit bermasligi va ko'rinadigan joyda bo'lishi kerak.",
    },
    {
        'title': 'Haydovchilik toifalari',
        'slug': 'haydovchilik-toifalari',
        'aliases': ['toifa', 'prava', 'a toifa', 'b toifa', 'c toifa', 'd toifa'],
        'tags': ['toifa'],
        'content': "A — mototsikllar. B — ruxsat etilgan to'liq vazni 3500 kg dan oshmaydigan va o'rindiqlar soni 8 tadan ko'p bo'lmagan yengil avtomobillar. C — og'ir yuk avtomobillari. D — yo'lovchi avtobuslari. Toifa transport vositasining turiga qarab tanlanadi.",
    },
    {
        'title': "Piyodalar o'tish joyi",
        'slug': 'piyodalar-otish-joyi',
        'aliases': ['piyoda', "o'tish joyi", 'zebra'],
        'tags': ['piyoda', 'ustuvorlik'],
        'content': "Belgilangan piyodalar o'tish joyida haydovchi piyodalarga yo'l berishi shart. O'tish joyiga yaqinlashganda tezlikni kamaytirish va kerak bo'lsa to'xtash lozim. O'tish joyida to'xtash va quvib o'tish taqiqlanadi.",
    },
    {
        'title': "Quvib o'tish qoidalari",
        'slug': 'quvib-otish-qoidalari',
        'aliases': ["quvib o'tish", 'obgon'],
        'tags': ['quvib-otish', 'harakat'],
        'content': "Quvib o'tish faqat chap tomondan, qarama-qarshi yo'lak bo'sh va manevr xavfsiz bo'lganda bajariladi. Chorrahada, piyodalar o'tish joyida, ko'prik, tunnel va xavfli burilishlarda quvib o'tish taqiqlanadi.",
    },
]

SEED_LINKS = [
    ('asosiy-yol-2-1', 'yol-bering-2-4'),
    ('asosiy-yol-2-1', 'tartibga-solinmagan-chorraha'),
    ('yol-bering-2-4', 'stop-2-5'),
    ('tartibga-solinmagan-chorraha', 'piyodalar-otish-joyi'),
    ('svetofor-signallari', 'tartibga-solinmagan-chorraha'),
    ('tezlik-limitlari', 'piyodalar-otish-joyi'),
    ('toxtash-qoidalari', 'piyodalar-otish-joyi'),
    ('quvib-otish-qoidalari', 'tartibga-solinmagan-chorraha'),
]


def seed_knowledge(apps, schema_editor):
    KnowledgeNote = apps.get_model('ai_assistant', 'KnowledgeNote')
    KnowledgeLink = apps.get_model('ai_assistant', 'KnowledgeLink')
    by_slug = {}
    for item in SEED_NOTES:
        note, _ = KnowledgeNote.objects.get_or_create(
            slug=item['slug'],
            defaults={
                'title': item['title'],
                'content': item['content'],
                'aliases': item['aliases'],
                'tags': item['tags'],
                'source': 'manual',
            },
        )
        by_slug[item['slug']] = note
    for source_slug, target_slug in SEED_LINKS:
        KnowledgeLink.objects.get_or_create(
            source_note=by_slug[source_slug], target_note=by_slug[target_slug]
        )
        KnowledgeLink.objects.get_or_create(
            source_note=by_slug[target_slug], target_note=by_slug[source_slug]
        )


class Migration(migrations.Migration):
    dependencies = [
        ('ai_assistant', '0003_aichat_thinking_settings'),
    ]

    operations = [
        migrations.CreateModel(
            name='KnowledgeNote',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('title', models.CharField(max_length=255)),
                ('slug', models.SlugField(max_length=255, unique=True)),
                ('content', models.TextField(blank=True, default='')),
                ('aliases', models.JSONField(blank=True, default=list)),
                ('tags', models.JSONField(blank=True, default=list)),
                ('source', models.CharField(choices=[('auto', 'AI avtomatik'), ('manual', 'Qo‘lda')], default='auto', max_length=20)),
                ('ask_count', models.PositiveIntegerField(default=0)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={'ordering': ['-ask_count', 'title']},
        ),
        migrations.CreateModel(
            name='KnowledgeLink',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('relation', models.CharField(blank=True, default='bog‘liq', max_length=100)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('source_note', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='outgoing_links', to='ai_assistant.knowledgenote')),
                ('target_note', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='incoming_links', to='ai_assistant.knowledgenote')),
            ],
        ),
        migrations.AddConstraint(
            model_name='knowledgelink',
            constraint=models.UniqueConstraint(fields=('source_note', 'target_note'), name='unique_knowledge_link'),
        ),
        migrations.RunPython(seed_knowledge, migrations.RunPython.noop),
    ]
