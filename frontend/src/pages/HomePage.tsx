import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  Car, Award, CheckCircle2, ShieldCheck, ArrowRight, BookOpen,
  Bot, Sparkles, Clock, Play, HelpCircle, Phone, Mail, MapPin,
  ChevronDown, ChevronUp, Layers, Check, Send, Globe, Zap, FileText,
  Download, Smartphone, WifiOff
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { siteSettings } = useSiteSettings();
  const homeCopy = language === 'ru' ? {
    badge: 'Новые стандарты YHXX Узбекистана 2026', title: 'Avto FastPrava LMS: уверенность на экзамене по вождению!', subtitle: 'Интерактивные тесты, видеоуроки, дорожные знаки и умный AI-помощник на одной платформе.', start: 'Бесплатная регистрация', about: 'О платформе', questions: 'Официальная база вопросов', timer: 'Серверный таймер', ai: 'AI-тренер', aboutBadge: 'О платформе', aboutTitle: 'Что такое FASTPRAVA.UZ и какие возможности она даёт?', examsTitle: 'Симулятор шаблонных и смешанных экзаменов', contactSuccess: 'Ваше сообщение принято! Мы скоро свяжемся с вами.', send: 'Отправить сообщение'
  } : language === 'en' ? {
    badge: 'Uzbekistan YHXX 2026 new standards', title: 'Avto FastPrava LMS: confidence in your driving exam!', subtitle: 'Interactive tests, video lessons, road signs and a smart AI assistant in one platform.', start: 'Free registration', about: 'About the platform', questions: 'Official question bank', timer: 'Server-side timer', ai: 'AI Coach', aboutBadge: 'About the platform', aboutTitle: 'What is FASTPRAVA.UZ and what can it do?', examsTitle: 'Template and mixed exam simulator', contactSuccess: 'Your message has been received! We will contact you soon.', send: 'Send message'
  } : {
    badge: 'O‘zbekiston YHXX 2026 yangi standartlari', title: 'Avto FastPrava LMS: Haydovchilik imtihoniga 100% ishonch bilan!', subtitle: "Interaktiv testlar, video darsliklar, yo'l belgilari va aqlli AI yordamchi bir platformada.", start: "Bepul ro'yxatdan o'tish", about: 'Platforma haqida', questions: 'Rasmiy savollar bazasi', timer: 'Server-side taymer', ai: '24/7 AI Murabbiy', aboutBadge: 'Sayt haqida', aboutTitle: 'FASTPRAVA.UZ nima va u qanday imkoniyatlar beradi?', examsTitle: 'Shablon va aralash imtihon simulyatori', contactSuccess: "Xabaringiz qabul qilindi! Tez orada siz bilan bog'lanamiz.", send: 'Xabarni yuborish'
  };

  const tx = (uz: string, ru: string, en: string) => language === 'ru' ? ru : language === 'en' ? en : uz;

  // FAQ Accordion State
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Contact form state
  const [contactForm, setContactForm] = useState({ name: '', phone: '', message: '' });
  const [contactSuccess, setContactSuccess] = useState(false);

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactSuccess(true);
    setTimeout(() => {
      setContactSuccess(false);
      setContactForm({ name: '', phone: '', message: '' });
    }, 4000);
  };

  const faqItems = [
    {
      q: tx("Avto FastPrava LMS tizimi bu nima?", "Что такое система Avto FastPrava LMS?", "What is the Avto FastPrava LMS platform?"),
      a: tx("Avto FastPrava LMS (Learning Management System) — bu avtomaktablar, o'qituvchilar va haydovchilikka tayyorlanayotgan barcha talabalar uchun maxsus ishlab chiqilgan professional raqamli ta'lim platformasi. Tizim nazariy darslar, YHXX rasmiy standartidagi test sinovlari, amaliy haydash videolari hamda 24/7 ishlovchi sun'iy intellekt murabbiyini bitta xavfsiz muhitga jamlaydi.", "Avto FastPrava LMS — профессиональная цифровая образовательная платформа для автошкол, преподавателей и всех готовящихся к экзамену. Здесь собраны теория, официальные тесты YHXX, видео практического вождения и AI-тренер 24/7.", "Avto FastPrava LMS is a professional digital learning platform for driving schools, instructors and everyone preparing for a driving exam. It combines theory lessons, official YHXX tests, practical driving videos and a 24/7 AI coach."),
      svgColor: "text-blue-600 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-400"
    },
    {
      q: tx("Men qanday qilib tizimdan foydalanaman?", "Как пользоваться системой?", "How do I use the platform?"),
      a: tx("Tizimdan foydalanish juda oddiy: 1) Saytda 'Ro'yxatdan o'tish' tugmasi orqali hisob yarating; 2) O'zingiz o'qiyotgan toifani (A, B, C, D) tanlang; 3) Shablon testlarni yechib, mavzularni o'rganing; 4) Aralash imtihon simulyatorida haqiqiy davlat imtihoniga tayyorlaning. Barcha natijalaringiz va xatolaringiz shaxsiy kabinetingizda saqlanadi.", "Пользоваться системой просто: 1) зарегистрируйтесь; 2) выберите категорию A, B, C или D; 3) изучайте темы с помощью шаблонных тестов; 4) готовьтесь к государственному экзамену в смешанном симуляторе. Все результаты и ошибки сохраняются в личном кабинете.", "It is simple: 1) register; 2) choose category A, B, C or D; 3) study topics with template tests; 4) prepare for the state exam in the mixed simulator. Your results and mistakes are saved in your dashboard."),
      svgColor: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 dark:text-emerald-400"
    },
    {
      q: tx("Tizim kimlar uchun mo'ljallangan?", "Для кого предназначена система?", "Who is the platform for?"),
      a: tx("Platforma: birinchidan — mustaqil yoki avtomaktabda o'qib, imtihonni 1-urinishda topshirmoqchi bo'lgan talabalar; ikkinchidan — o'z o'quvchilarining davomati va o'zlashtirishini nazorat qiluvchi avtomaktab instruktorlari; uchinchidan — butun o'quv jarayonini markazlashtirilgan holda boshqarishni istovchi avtomaktab rahbarlari uchun mo'ljallangan.", "Платформа подходит учащимся, которые хотят сдать экзамен с первой попытки, инструкторам для контроля посещаемости и прогресса, а также руководителям автошкол для централизованного управления обучением.", "The platform is for students who want to pass on the first attempt, instructors who track attendance and progress, and driving-school managers who need centralized learning management."),
      svgColor: "text-purple-600 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-400"
    },
    {
      q: tx("Tizimni o'z muassasamda qanday joriy qilaman?", "Как внедрить систему в своей организации?", "How can I deploy it at my organization?"),
      a: tx("Agar siz avtomaktab rahbari yoki o'quv markazi vakili bo'lsangiz, biz bilan pastdagi bog'lanish formasi yoki telefon orqali aloqaga chiqing. Biz sizning muassasangiz uchun alohida tashkilot kabineti, admin ruxsatlari, o'quvchilar bazasi integratsiyasi va maxsus brendingiz ostida platformani 1 kun ichida ishga tushirib beramiz.", "Если вы представляете автошколу или учебный центр, свяжитесь с нами через форму или по телефону. Мы настроим отдельный кабинет организации, права администраторов, интеграцию базы учеников и ваш брендинг.", "If you represent a driving school or learning center, contact us through the form or by phone. We can set up an organization dashboard, admin permissions, student-data integration and your branding."),
      svgColor: "text-amber-600 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-400"
    }
  ];

  const licenseCategories = [
    {
      code: "A toifasi",
      title: tx("Mototsikllar va motorollerlar", "Мотоциклы и мотороллеры", "Motorcycles and scooters"),
      age: tx("16 yoshdan", "с 16 лет", "from age 16"),
      desc: tx("Dvigatel sig'imi 50 sm³ dan yuqori bo'lgan mototransport vositalari.", "Мототранспорт с объёмом двигателя более 50 см³.", "Motor vehicles with engine capacity over 50 cm³."),
      icon: "🏍️",
      badge: tx("Moped va moto", "Мопеды и мото", "Moped & moto")
    },
    {
      code: "B toifasi",
      title: tx("Yengil avtomobillar", "Легковые автомобили", "Passenger cars"),
      age: tx("18 yoshdan", "с 18 лет", "from age 18"),
      desc: tx("To'liq vazni 3500 kg dan oshmaydigan, 8 tagacha o'rindiqli avtomobillar.", "Автомобили массой до 3500 кг и не более чем с 8 пассажирскими местами.", "Vehicles up to 3500 kg with no more than 8 passenger seats."),
      icon: "🚗",
      badge: tx("Eng ommabop", "Самая популярная", "Most popular")
    },
    {
      code: "C toifasi",
      title: tx("Yuk avtomobillari", "Грузовые автомобили", "Trucks"),
      age: tx("18 yoshdan", "с 18 лет", "from age 18"),
      desc: tx("Ruxsat etilgan to'liq vazni 3500 kg dan ortiq bo'lgan og'ir yuk mashinalari.", "Тяжёлые грузовые автомобили полной массой более 3500 кг.", "Heavy trucks with a permitted gross weight over 3500 kg."),
      icon: "🚚",
      badge: tx("Tijoriy yuk", "Коммерческий транспорт", "Commercial freight")
    },
    {
      code: "D toifasi",
      title: tx("Avtobuslar", "Автобусы", "Buses"),
      age: tx("21 yoshdan", "с 21 года", "from age 21"),
      desc: tx("Haydovchi o'rnidan tashqari o'rindiqlar soni 8 tadan ortiq yo'lovchi transporti.", "Пассажирский транспорт с более чем 8 местами помимо места водителя.", "Passenger vehicles with more than 8 seats besides the driver's seat."),
      icon: "🚌",
      badge: tx("Jamoat transporti", "Общественный транспорт", "Public transport")
    },
    {
      code: "BE / CE toifalari",
      title: tx("Tirkamali transportlar", "Транспорт с прицепом", "Vehicles with trailers"),
      age: tx("19 yoshdan", "с 19 лет", "from age 19"),
      desc: tx("Og'ir tirkamalarga ega yengil va yuk avtomobillarini boshqarish huquqi.", "Право управления легковыми и грузовыми автомобилями с тяжёлыми прицепами.", "The right to drive cars and trucks with heavy trailers."),
      icon: "🚛",
      badge: tx("Tirkamalar", "Прицепы", "Trailers")
    }
  ];

  return (
    <div className="space-y-20 pb-20 text-slate-800 dark:text-slate-100">
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 pt-16 pb-24 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-6">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-blue-100 dark:bg-blue-900/40 text-brand-700 dark:text-blue-300 text-xs font-extrabold tracking-wide">
                <Sparkles className="w-4 h-4 text-brand-600 dark:text-blue-400" />
                <span>{homeCopy.badge}</span>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                {homeCopy.title}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
                {homeCopy.subtitle}
              </p>

              <div className="flex flex-wrap gap-4 pt-2">
                <Link
                  to={user ? "/dashboard" : "/register"}
                  className="px-8 py-4 bg-brand-600 hover:bg-brand-700 text-white font-extrabold rounded-2xl shadow-xl shadow-brand-500/25 flex items-center space-x-2 transition transform hover:-translate-y-0.5 text-sm"
                >
                  <span>{user ? t.nav_dashboard : homeCopy.start}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <a
                  href="#about"
                  className="px-8 py-4 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-extrabold rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center space-x-2 transition text-sm"
                >
                  <BookOpen className="w-4 h-4 text-brand-600 dark:text-blue-400" />
                  <span>{homeCopy.about}</span>
                </a>
              </div>

              {/* Guarantees */}
              <div className="pt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 border-t border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{homeCopy.questions}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{homeCopy.timer}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>{homeCopy.ai}</span>
                </div>
              </div>
            </div>

            {/* Visual Simulator Showcase */}
            <div className="relative">
              <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-slate-800 space-y-6">
                <div className="flex justify-between items-center pb-4 border-b border-slate-800">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center font-bold">
                      <Car className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-white">{tx('FASTPRAVA Davlat Imtihon Simulyatori', 'Государственный симулятор экзамена FASTPRAVA', 'FASTPRAVA State Exam Simulator')}</h4>
                      <p className="text-[11px] text-slate-400">{tx('B toifasi • 20 ta savol • 20 daqiqa', 'Категория B • 20 вопросов • 20 минут', 'Category B • 20 questions • 20 minutes')}</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[10px] font-extrabold rounded-full animate-pulse">
                    {tx('JONLI IMTIHON', 'ЭКЗАМЕН ИДЁТ', 'LIVE EXAM')}
                  </span>
                </div>

                <div className="p-4 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-3">
                  <div className="flex justify-between text-xs text-slate-400">
                    <span>{tx('Savol 14 / 20', 'Вопрос 14 / 20', 'Question 14 / 20')}</span>
                    <span className="font-mono text-amber-400 font-bold flex items-center space-x-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>15:42</span>
                    </span>
                  </div>
                  <p className="text-sm font-bold text-white leading-snug">
                    {tx('Qaysi yo‘l belgisi tartibga solinmagan chorrahalardan birinchi bo‘lib o‘tish huquqini beradi?', 'Какой дорожный знак даёт право проехать первым на нерегулируемом перекрёстке?', 'Which road sign gives the right to pass first at an uncontrolled intersection?')}
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="p-3 bg-emerald-600/30 border border-emerald-500 rounded-xl flex items-center justify-between font-semibold text-emerald-300">
                    <span>{tx('A) 2.1 "Asosiy yo‘l" (Romb shaklidagi sariq belgi)', 'A) 2.1 «Главная дорога» (жёлтый ромб)', 'A) 2.1 "Main road" (yellow diamond sign)')}</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="p-3 bg-slate-800 rounded-xl text-slate-400 border border-slate-700">
                    <span>{tx('B) 2.4 "Yo‘l bering" (Teskari uchburchak)', 'B) 2.4 «Уступите дорогу» (перевёрнутый треугольник)', 'B) 2.4 "Give way" (inverted triangle)')}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
                  <span>{tx('Server-side tekshiruv tizimi', 'Серверная проверка ответов', 'Server-side answer checking')}</span>
                  <span className="text-white font-bold">{tx("98.8% O'quvchilar tavsiyasi", '98,8% рекомендаций учащихся', '98.8% learner recommendation')}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MOBILE APP DOWNLOAD */}
      <section id="download" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-emerald-900/50 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 px-5 py-8 sm:p-10 lg:p-12 shadow-2xl">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />

          <div className="relative grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center">
            <div className="space-y-5 text-white">
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                <Smartphone className="w-3.5 h-3.5" />
                {tx('Mobil ilova', 'Мобильное приложение', 'Mobile app')}
              </span>

              <h2 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                {tx(
                  'FastPrava ilovasini telefoningizga yuklab oling',
                  'Скачайте приложение FastPrava на телефон',
                  'Download the FastPrava app on your phone',
                )}
              </h2>

              <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
                {tx(
                  "Testlar, video darslar va yo'l belgilari endi doim yoningizda. Android uchun rasmiy APK faylni yuklab oling — o'rnatish bepul va bir daqiqadan kam vaqt oladi.",
                  'Тесты, видеоуроки и дорожные знаки теперь всегда под рукой. Скачайте официальный APK для Android — установка бесплатная и занимает меньше минуты.',
                  'Tests, video lessons and road signs are now always with you. Download the official Android APK — free and takes less than a minute to install.',
                )}
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <a
                  href="/downloads/fastprava-android.apk"
                  download="fastprava-android.apk"
                  className="group inline-flex items-center gap-3 rounded-2xl bg-emerald-500 px-5 py-3.5 text-slate-950 shadow-xl shadow-emerald-500/25 transition hover:-translate-y-0.5 hover:bg-emerald-400"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950/10">
                    <Smartphone className="h-6 w-6" />
                  </span>
                  <span className="text-left">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider opacity-70">
                      {tx('Android uchun', 'Для Android', 'For Android')}
                    </span>
                    <span className="block text-sm font-black">
                      {tx('APK yuklab olish', 'Скачать APK', 'Download APK')}
                    </span>
                  </span>
                  <Download className="ml-2 h-5 w-5 transition group-hover:translate-y-0.5" />
                </a>

                <div className="inline-flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-slate-400">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
                    <Smartphone className="h-6 w-6" />
                  </span>
                  <span className="text-left">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider opacity-70">
                      iPhone / iPad
                    </span>
                    <span className="block text-sm font-black">
                      {tx('Tez orada', 'Скоро', 'Coming soon')}
                    </span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] font-semibold text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  {tx('Bepul', 'Бесплатно', 'Free')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Android 7.0+
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  {tx('≈5 MB', '≈5 МБ', '≈5 MB')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <WifiOff className="h-3.5 w-3.5 text-emerald-400" />
                  {tx('Oflayn rejim', 'Офлайн режим', 'Offline mode')}
                </span>
              </div>

              <p className="rounded-xl border border-amber-400/20 bg-amber-400/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-200/90">
                {tx(
                  "O'rnatish: APK faylni telefonda oching → \"O'rnatish\" → agar so'ralsa, \"Noma'lum manbalardan o'rnatish\"ga ruxsat bering.",
                  'Установка: откройте APK на телефоне → «Установить» → при необходимости разрешите «Установку из неизвестных источников».',
                  'Install: open the APK on your phone → "Install" → if asked, allow "Install from unknown sources".',
                )}
              </p>
            </div>

            {/* Phone preview */}
            <div className="relative flex justify-center lg:justify-end">
              <div className="absolute inset-0 m-auto h-56 w-56 rounded-full bg-emerald-500/25 blur-3xl" />

              <div className="relative w-[240px] sm:w-[270px]">
                <div className="rounded-[2.6rem] border-[9px] border-slate-800 bg-slate-950 shadow-2xl shadow-black/60 overflow-hidden">
                  <div className="flex h-7 items-end justify-center bg-slate-950 pb-1.5">
                    <div className="h-1.5 w-20 rounded-full bg-slate-700" />
                  </div>

                  <div className="space-y-3 px-4 pb-6 pt-1">
                    <div className="flex items-center gap-2">
                      <img src="/logo.jpg" alt="FastPrava" className="h-8 w-8 rounded-lg bg-white object-contain p-0.5" />
                      <div>
                        <p className="text-[11px] font-black text-white leading-none">FASTPRAVA.UZ</p>
                        <p className="text-[8px] font-semibold uppercase tracking-wider text-slate-500">Mobil ilova</p>
                      </div>
                    </div>

                    <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-indigo-700 p-4 text-white shadow-lg">
                      <p className="text-[9px] font-semibold uppercase tracking-wider text-white/70">
                        {tx('Bugungi natija', 'Результат за сегодня', "Today's result")}
                      </p>
                      <p className="mt-1 text-3xl font-black leading-none">18<span className="text-base font-bold text-white/60">/20</span></p>
                      <p className="mt-1 text-[9px] font-semibold text-emerald-200">
                        {tx("A'lo daraja · B toifasi", 'Отличный уровень · категория B', 'Excellent · category B')}
                      </p>
                      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
                        <div className="h-full w-[90%] rounded-full bg-emerald-300" />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center">
                      {[
                        { value: '124', label: tx('Test', 'Тест', 'Tests') },
                        { value: '96%', label: tx('Natija', 'Итог', 'Score') },
                        { value: '3', label: tx('Xato', 'Ошибки', 'Mistakes') },
                      ].map((item) => (
                        <div key={item.label} className="rounded-xl border border-slate-800 bg-slate-900 px-1 py-2">
                          <p className="text-sm font-black text-white">{item.value}</p>
                          <p className="text-[8px] font-semibold text-slate-500">{item.label}</p>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {[
                        { icon: FileText, title: tx('Shablon testlar', 'Шаблонные тесты', 'Topic tests') },
                        { icon: Play, title: tx('Video darslar', 'Видеоуроки', 'Video lessons') },
                        { icon: ShieldCheck, title: tx("Yo'l belgilari", 'Дорожные знаки', 'Road signs') },
                      ].map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.title} className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-[9px] font-bold text-slate-200">{item.title}</span>
                            <span className="ml-auto text-[8px] font-bold text-emerald-400">→</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="absolute -left-8 top-24 hidden sm:flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-slate-900/90 px-3 py-2 text-[10px] font-bold text-emerald-300 shadow-xl backdrop-blur">
                  <Download className="h-3.5 w-3.5" />
                  {tx('APK · 5 MB', 'APK · 5 МБ', 'APK · 5 MB')}
                </div>
                <div className="absolute -right-6 bottom-24 hidden sm:flex items-center gap-2 rounded-xl border border-brand-400/30 bg-slate-900/90 px-3 py-2 text-[10px] font-bold text-brand-300 shadow-xl backdrop-blur">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {tx('Bepul', 'Бесплатно', 'Free')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1: SAYT HAQIDA (ABOUT) */}
      <section id="about" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-brand-600 dark:text-blue-400 text-xs font-extrabold uppercase rounded-full">
             {homeCopy.aboutBadge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
             {homeCopy.aboutTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {tx("FASTPRAVA — O'zbekiston bo'yicha haydovchilik ta'limini to'liq raqamlashtirishga qaratilgan ekotizimdir. Platforma nafaqat test yechish, balki butun o'quv jarayonini davomat, amaliyot va tahlil bilan birlashtiradi.", 'FASTPRAVA — экосистема для полной цифровизации обучения вождению в Узбекистане. Платформа объединяет тесты, посещаемость, практику и аналитику.', 'FASTPRAVA is an ecosystem for fully digital driving education in Uzbekistan. It combines tests, attendance, practical training and analytics.')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-100 dark:bg-blue-950/60 text-brand-600 dark:text-blue-400 flex items-center justify-center font-bold text-xl">
              🎯
            </div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{tx("Davlat standarti bo'yicha aniqlik", 'Соответствие государственным стандартам', 'State-standard accuracy')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {tx("Barcha savollar va imtihon qoidalari O'zbekiston Respublikasi Yo'l Harakati Qoidalarining oxirgi tahririga to'liq mos keladi.", 'Все вопросы и правила экзамена соответствуют последней редакции ПДД Республики Узбекистан.', 'All questions and exam rules follow the latest edition of the Traffic Rules of Uzbekistan.')}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-xl">
              ⏱️
            </div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{tx('Haqiqiy Imtihon Psixologiyasi', 'Психология реального экзамена', 'Real exam experience')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {tx("Vaqt hisobi server tomonidan olib boriladi, to'g'ri javoblar test davomida yashiriladi va yakunda to'liq tahlil taqdim etiladi.", 'Время контролируется сервером, правильные ответы скрыты во время теста, а в конце предоставляется полный анализ.', 'Time is controlled by the server, correct answers stay hidden during the test, and a full analysis is provided at the end.')}
            </p>
          </div>

          <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xl">
              🤖
            </div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{tx('24/7 AI Tushuntiruvchi', 'AI-помощник 24/7', '24/7 AI explainer')}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {tx("Murakkab chorraha yoki chalkash savolga duch keldingizmi? Sun'iy intellekt murabbiyimiz qoidani o'quvchi tilida batafsil izohlaydi.", 'Сложный перекрёсток или непонятный вопрос? Наш AI-тренер подробно объяснит правило простым языком.', 'Confused by an intersection or a difficult question? Our AI coach explains the rule in simple language.')}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION 2: IMTIHON VA TEST TURLARI (EXAMS) */}
      <section id="exams" className="bg-slate-100 dark:bg-slate-900/60 py-16 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <span className="px-3 py-1 bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-blue-400 text-xs font-extrabold uppercase rounded-full">
              {tx('Imtihon turlari', 'Виды экзаменов', 'Exam types')}
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
              {homeCopy.examsTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {tx('Bilimingizni bosqichma-bosqich oshirish uchun ikki xil maxsus imtihon rejimi', 'Два специальных режима экзамена для пошагового повышения знаний', 'Two special exam modes to improve your knowledge step by step')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/40 text-brand-600 dark:text-blue-400 rounded-2xl">
                  <Layers className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{tx('1. Shablon (Mavzulashtirilgan) Testlar', '1. Шаблонные тематические тесты', '1. Template topic tests')}</h3>
                  <span className="text-xs text-slate-400">{tx("Har bir mavzuni chuqur o'rganish uchun", 'Для глубокого изучения каждой темы', 'For in-depth study of each topic')}</span>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {tx("Yo'l belgilari, chorrahalar, tezlik me'yorlari yoki birinchi tibbiy yordam kabi aniq bo'limlar bo'yicha saralangan savollar. Xatolaringizni o'sha zahotiyoq ko'rib, mavzuni mustahkamlaysiz.", 'Вопросы распределены по темам: дорожные знаки, перекрёстки, скорость и первая помощь. Сразу просматривайте ошибки и закрепляйте материал.', 'Questions are grouped by road signs, intersections, speed limits and first aid. Review mistakes immediately and reinforce each topic.')}
              </p>
              <ul className="space-y-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-600" /><span>{tx("Mavzular bo'yicha qulay ajratilgan", 'Удобное разделение по темам', 'Convenient topic grouping')}</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-600" /><span>{tx('Har bir javob uchun batafsil YHQ izohi', 'Подробное объяснение ПДД к каждому ответу', 'Detailed traffic-rule explanation for every answer')}</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-600" /><span>{tx('Cheklovlarsiz mashq qilish imkoniyati', 'Возможность практиковаться без ограничений', 'Unlimited practice')}</span></li>
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-2xl">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{tx('2. Aralash (Rasmiy Davlat) Testlari', '2. Смешанные государственные тесты', '2. Mixed state-exam tests')}</h3>
                  <span className="text-xs text-slate-400">{tx('Haqiqiy YHXX imtihoni nusxasi', 'Копия реального экзамена YHXX', 'A copy of the official YHXX exam')}</span>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {tx("Tizimdagi minglab savollar ichidan tasodifiy 20 ta savol tanlanadi. 20 daqiqa vaqt belgilanadi, test yakunida davlat imtihonidagi kabi o'tgan yoki yiqilganlik holati hisoblanadi.", 'Из тысяч вопросов случайно выбираются 20. На выполнение даётся 20 минут, а результат рассчитывается как на государственном экзамене.', 'Twenty questions are selected randomly from thousands. You get 20 minutes, and the result is calculated like the state exam.')}
              </p>
              <ul className="space-y-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-600" /><span>{tx('Tasodifiy savollar generatsiyasi', 'Генерация случайных вопросов', 'Random question generation')}</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-600" /><span>{tx('Server-side timer nazorati', 'Контроль времени сервером', 'Server-side timer control')}</span></li>
                <li className="flex items-center space-x-2"><Check className="w-4 h-4 text-emerald-600" /><span>{tx("70% dan yuqori ball — o'tish ko'rsatkichi", 'Результат выше 70% — проходной балл', 'A score above 70% is passing')}</span></li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: HAYDOVCHILIK TOIFALARI (PRAVA TURLARI) */}
      <section id="categories" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="text-center max-w-3xl mx-auto space-y-4">
          <span className="px-3 py-1 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 text-xs font-extrabold uppercase rounded-full">
            {tx('Guvohnoma turlari', 'Категории водительских прав', 'Licence categories')}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
            {tx('Haydovchilik Toifalari va Talablari', 'Категории вождения и требования', 'Driving categories and requirements')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {tx("Platformamizda barcha toifalar bo'yicha rasmiy o'quv dasturi to'liq qamrab olingan", 'На платформе полностью представлены официальные программы обучения по всем категориям', 'Our platform covers the official curriculum for all categories')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {licenseCategories.map((item, idx) => (
            <div
              key={idx}
              className="bg-white dark:bg-slate-900 p-6 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-3xl">{item.icon}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {item.badge}
                  </span>
                </div>
                <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                  {tx(item.code, item.code.replace('toifasi', 'категория'), item.code.replace('toifasi', 'category'))} — {item.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {item.desc}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center text-xs">
                <span className="text-slate-400">{tx('Yoshi:', 'Возраст:', 'Age:')} <strong className="text-slate-800 dark:text-slate-200">{item.age}</strong></span>
                <span className="text-brand-600 dark:text-blue-400 font-bold">{tx('Dastur mavjud ✓', 'Программа доступна ✓', 'Programme available ✓')}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 4: PLATFORMA IMKONIYATLARI (FEATURES) */}
      <section id="features" className="bg-slate-900 text-white py-16 rounded-3xl max-w-7xl mx-auto px-6 sm:px-12 shadow-2xl">
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
          <span className="px-3 py-1 bg-brand-600/30 text-brand-300 text-xs font-extrabold uppercase rounded-full">
            {tx('Imkoniyatlar', 'Возможности', 'Features')}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black">
            {tx('Nega aynan FASTPRAVA LMS tizimi?', 'Почему именно FASTPRAVA LMS?', 'Why FASTPRAVA LMS?')}
          </h2>
          <p className="text-sm text-slate-400">
            {tx("Avtomaktablar va o'quvchilar uchun eng qulay va zamonaviy raqamli infratuzilma", 'Удобная и современная цифровая инфраструктура для автошкол и учащихся', 'A convenient modern digital infrastructure for driving schools and learners')}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 text-xs">
          <div className="p-5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-2">
            <div className="text-brand-400 font-extrabold text-lg">01. Excel Import</div>
            <h4 className="font-bold text-white text-sm">{tx('Savollarni bir soniyada yuklash', 'Загрузка вопросов за секунду', 'Upload questions in seconds')}</h4>
            <p className="text-slate-400 leading-relaxed">{tx('Adminlar minglab savollarni Excel XLSX shabloni orqali bazaga xatosiz import qilishi mumkin.', 'Администраторы могут без ошибок импортировать тысячи вопросов через шаблон Excel XLSX.', 'Admins can import thousands of questions accurately using an Excel XLSX template.')}</p>
          </div>

          <div className="p-5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-2">
            <div className="text-brand-400 font-extrabold text-lg">02. {tx('Davomat nazorati', 'Контроль посещаемости', 'Attendance control')}</div>
            <h4 className="font-bold text-white text-sm">{tx('Jonli sessiya monitoringi', 'Мониторинг активных сессий', 'Live session monitoring')}</h4>
            <p className="text-slate-400 leading-relaxed">{tx("Har bir o'quvchining tizimda o'tkazgan real vaqti har daqiqada avtomatik qayd etib boriladi.", 'Реальное время каждого ученика в системе автоматически фиксируется каждую минуту.', "Each learner's actual time in the system is recorded automatically every minute.")}</p>
          </div>

          <div className="p-5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-2">
            <div className="text-brand-400 font-extrabold text-lg">03. 24/7 AI {tx('murabbiy', 'тренер', 'coach')}</div>
            <h4 className="font-bold text-white text-sm">{tx("Shaxsiy intellektual o'qituvchi", 'Персональный интеллектуальный преподаватель', 'Personal intelligent tutor')}</h4>
            <p className="text-slate-400 leading-relaxed">{tx("Istagan qoida yoki belgi bo'yicha savol bering, AI aniq qonuniy javob va tushuntirish taqdim etadi.", 'Задайте вопрос о любом правиле или знаке — AI даст точный ответ и объяснение.', 'Ask about any rule or sign and AI will provide an accurate answer and explanation.')}</p>
          </div>

          <div className="p-5 bg-slate-800/80 rounded-2xl border border-slate-700 space-y-2">
            <div className="text-brand-400 font-extrabold text-lg">04. {tx('Uch tilli tizim', 'Трёхъязычная система', 'Three-language system')}</div>
            <h4 className="font-bold text-white text-sm">{tx("O'zbek, Rus, Ingliz", 'Узбекский, русский, английский', 'Uzbek, Russian, English')}</h4>
            <p className="text-slate-400 leading-relaxed">{tx("Butun interfeys, test savollari va darsliklar 3 ta tilda to'liq qo'llab-quvvatlanadi.", 'Весь интерфейс, вопросы тестов и уроки поддерживают 3 языка.', 'The interface, test questions and lessons support all 3 languages.')}</p>
          </div>
        </div>
      </section>

      {/* SECTION 5: FAQ (KO'P SO'RALADIGAN SAVOLLAR) */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-3">
          <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900/30 text-brand-600 dark:text-blue-400 text-xs font-extrabold uppercase rounded-full">
            FAQ
          </span>
          <h2 className="text-3xl font-black text-slate-900 dark:text-white">
            {tx("Ko'p so'raladigan savollar", 'Часто задаваемые вопросы', 'Frequently asked questions')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {tx("Avto FastPrava LMS tizimi bo'yicha eng muhim savollarga rasmiy javoblar", 'Официальные ответы на важные вопросы о системе Avto FastPrava LMS', 'Official answers to the most important Avto FastPrava LMS questions')}
          </p>
        </div>

        <div className="space-y-4">
          {faqItems.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition"
              >
                <button
                  onClick={() => toggleFaq(idx)}
                  className="w-full p-5 text-left flex items-center justify-between space-x-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition"
                >
                  <div className="flex items-center space-x-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${item.svgColor}`}>
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {item.q}
                    </span>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-slate-400 flex-shrink-0" />
                  )}
                </button>

                {isOpen && (
                  <div className="px-6 pb-5 pt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800">
                    <p className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                      {item.a}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 6: BOG'LANISH (CONTACT) */}
      <section id="contact" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 sm:p-12 shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
            <div className="space-y-6">
              <span className="px-3 py-1 bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-blue-400 text-xs font-extrabold uppercase rounded-full">
                {tx("Bog'lanish", 'Контакты', 'Contact us')}
              </span>
              <h2 className="text-3xl font-black text-slate-900 dark:text-white">
                {tx('Savollaringiz bormi yoki hamkorlik qilmoqchimisiz?', 'Есть вопросы или хотите сотрудничать?', 'Have questions or want to partner with us?')}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {tx("Tizimni o'z avtomaktabingizda joriy qilish, tariflar yoki texnik yordam bo'yicha bizga murojaat qiling. Mutaxassislarimiz 15 daqiqa ichida javob berishadi.", 'Сотрудничество, тарифы или техническая помощь — напишите нам. Наши специалисты ответят в течение 15 минут.', 'Contact us about deployment, plans or technical support. Our specialists will reply within 15 minutes.')}
              </p>

              <div className="space-y-4 text-xs">
                <div className="flex items-center space-x-3 text-slate-700 dark:text-slate-300">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-brand-600 dark:text-blue-400 flex items-center justify-center">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold">{siteSettings.phone_1}</p>
                    {siteSettings.phone_2 && (
                      <p className="text-slate-400 text-[11px]">{siteSettings.phone_2}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-3 text-slate-700 dark:text-slate-300">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold">{siteSettings.email_1}</p>
                    {siteSettings.email_2 && (
                      <p className="text-slate-400 text-[11px]">{siteSettings.email_2}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-3 text-slate-700 dark:text-slate-300">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-bold">Toshkent shahri, Amir Temur shox ko'chasi 42</p>
                    <p className="text-slate-400 text-[11px]">Dushanba - Shanba, 09:00 - 19:00</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Contact Form */}
            <div className="bg-slate-50 dark:bg-slate-800/60 p-6 sm:p-8 rounded-2xl border border-slate-200 dark:border-slate-700">
              {contactSuccess && (
                <div className="p-4 bg-emerald-100 text-emerald-800 rounded-xl text-xs font-bold mb-4 flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{homeCopy.contactSuccess}</span>
                </div>
              )}

              <form onSubmit={handleContactSubmit} className="space-y-4 text-xs">
                <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">{tx('Ismingiz', 'Ваше имя', 'Your name')}</label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    placeholder={tx('Masalan: Sardor Rahimov', 'Например: Сардор Рахимов', 'For example: Sardor Rahimov')}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">{tx('Telefon raqamingiz', 'Номер телефона', 'Phone number')}</label>
                  <input
                    type="text"
                    required
                    value={contactForm.phone}
                    onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                    placeholder="+998 90 123 45 67"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">{tx('Xabar yoki savolingiz', 'Сообщение или вопрос', 'Message or question')}</label>
                  <textarea
                    rows={3}
                    required
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    placeholder={tx('Muassasangiz yoki savolingiz haqida qisqacha yozing...', 'Кратко опишите вашу организацию или вопрос...', 'Briefly describe your organization or question...')}
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-xl shadow-md transition flex items-center justify-center space-x-2"
                >
                  <Send className="w-4 h-4" />
                  <span>{homeCopy.send}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
