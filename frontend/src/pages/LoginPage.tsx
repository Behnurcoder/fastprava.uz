import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import apiClient, { API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Car, Lock, User, AlertCircle, ArrowRight, ArrowLeft,
  ListChecks, PlayCircle, BarChart3, Sparkles, Send,
} from 'lucide-react';
import { PasswordInput } from '../components/PasswordInput';
import highwayImage from '../assets/login-highway.jpg';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const tx = (uz: string, ru: string, en: string) => language === 'ru' ? ru : language === 'en' ? en : uz;

  const [loginInput, setLoginInput] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const registrationPending = Boolean((location.state as { registrationPending?: boolean } | null)?.registrationPending);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await apiClient.post('/auth/login/', {
        login: loginInput.trim(),
        password: password,
      });

      login(res.data.user, res.data.tokens);

      if (res.data.user.role === 'SUPERADMIN') {
        navigate('/superadmin');
      } else if (res.data.user.role === 'ADMIN') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      if (!err.response) {
        setError(`Serverga ulanib bo'lmadi (${API_BASE_URL}). Telefon va kompyuter bitta Wi-Fi da ekanini tekshiring.`);
      } else {
        const data = err.response.data;
        const msg =
          data?.error ||
          data?.detail ||
          (Array.isArray(data?.non_field_errors) ? data.non_field_errors[0] : null) ||
          "Kirishda xatolik yuz berdi.";
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const opportunities = [
    {
      icon: <ListChecks className="h-5 w-5" />,
      title: tx('Onlayn testlar', 'Онлайн тесты', 'Online tests'),
      description: tx(
        'Real imtihon formatida savollar, darhol natija va xatolarning tahlili.',
        'Вопросы в формате реального экзамена, мгновенный результат и разбор ошибок.',
        'Real-exam questions, instant results and mistake analysis.',
      ),
    },
    {
      icon: <PlayCircle className="h-5 w-5" />,
      title: tx('Video darslar', 'Видео уроки', 'Video lessons'),
      description: tx(
        'Professional darslar: istalgan joyda, istalgan vaqtda tomosha qiling.',
        'Профессиональные уроки: смотрите где и когда удобно.',
        'Professional lessons: watch anytime, anywhere.',
      ),
    },
    {
      icon: <BarChart3 className="h-5 w-5" />,
      title: tx('Elektron hisobotlar', 'Электронные отчёты', 'Reports'),
      description: tx(
        "Natijangizni kuzating, zaif tomonlaringizni aniqlang va rivojlaning.",
        'Следите за результатами, находите слабые стороны и развивайтесь.',
        'Track progress, spot weak areas and improve.',
      ),
    },
  ];

  return (
    <section className="fp-login fp-login-hero relative isolate overflow-hidden bg-[#101D35] text-white">
      {/* Lightweight background layers: transform/opacity only, no heavy filters. */}
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_18%_10%,rgba(37,99,235,0.28),transparent_42%),radial-gradient(circle_at_82%_88%,rgba(245,158,11,0.14),transparent_45%)]" />
      <div className="fp-float pointer-events-none absolute -left-24 top-16 -z-10 h-72 w-72 rounded-full bg-[#2563EB]/20 blur-3xl" />
      <div className="fp-float pointer-events-none absolute -right-24 bottom-4 -z-10 h-80 w-80 rounded-full bg-[#F59E0B]/10 blur-3xl [animation-delay:1.2s]" />

      <div className="relative mx-auto grid max-w-[1600px] grid-cols-1 items-center gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[minmax(0,1fr)_390px_minmax(0,1fr)] lg:gap-10 lg:py-16">
        {/* ---------------------------------------------------------- LEFT --- */}
        <div className="fp-fade-up max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white/90 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#F59E0B]" />
            {tx('Premium tayyorgarlik platformasi', 'Премиум платформа подготовки', 'Premium preparation platform')}
          </div>

          <h1 className="text-4xl font-black leading-[1.06] tracking-tight sm:text-5xl lg:text-[4rem]">
            <span className="block">FASTPRAVA.UZ</span>
            <span className="mt-1 block text-[#F59E0B]">
              {tx('Avto imtihonlarga tayyorgarlik endi yanada oson!', 'Подготовка к автоэкзамену теперь ещё проще!', 'Driving exam preparation is now even easier!')}
            </span>
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-slate-300">
            {tx(
              'FastPrava.uz — haydovchilik guvohnomasi uchun onlayn testlar, video darslar va elektron hisobotlar platformasi.',
              'FastPrava.uz — платформа онлайн-тестов, видеоуроков и электронных отчётов для получения водительских прав.',
              'FastPrava.uz — online tests, video lessons and reports for your driving licence.',
            )}
          </p>

          <div className="group relative overflow-hidden rounded-3xl border border-white/15 bg-white/5 shadow-2xl shadow-black/40">
            <img
              src={highwayImage}
              alt={tx("Toshkent yo'lidagi xavfsiz avtomobil", 'Автомобиль на дороге Ташкента', 'A car on a Tashkent road')}
              className="h-52 w-full object-cover object-center transition duration-500 group-hover:scale-[1.04] sm:h-64 lg:h-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101D35]/85 via-transparent to-transparent" />
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
              {[
                tx('Onlayn testlar', 'Онлайн тесты', 'Online tests'),
                tx('Video darslar', 'Видео уроки', 'Video lessons'),
                tx('Hisobotlar', 'Отчёты', 'Reports'),
              ].map((label) => (
                <span key={label} className="rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-md">
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-slate-400">{tx('Til:', 'Язык:', 'Language:')}</span>
            {([
              ['uz', "O'zbekcha"],
              ['ru', 'Русский'],
              ['en', 'English'],
            ] as const).map(([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                aria-pressed={language === code}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-bold transition focus:outline-none focus:ring-2 focus:ring-[#F59E0B]/60 ${
                  language === code
                    ? 'border-[#F59E0B]/60 bg-[#F59E0B] text-[#101D35] shadow-md shadow-amber-900/30'
                    : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* -------------------------------------------------------- CENTER --- */}
        <div
          className="fp-fade-up w-full rounded-[30px] border border-white/70 bg-white/95 p-7 text-slate-900 shadow-[0_35px_90px_-25px_rgba(0,0,0,0.75)] backdrop-blur-xl dark:text-slate-900"
          style={{ animationDelay: '120ms' }}
        >
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-500 transition hover:text-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {tx('Orqaga', 'Назад', 'Back')}
          </Link>

          <div className="mt-3 flex flex-col items-center text-center">
            <div className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#101D35] shadow-lg shadow-slate-900/20">
              <Car className="h-7 w-7 text-white" />
              <span className="absolute -bottom-1 left-1/2 h-1.5 w-11 -translate-x-1/2 -rotate-6 rounded-full bg-gradient-to-r from-amber-400 to-[#F59E0B]" />
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#101D35] dark:text-[#101D35]">{t.login_title}</h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
              {tx('Hisobingiz orqali davom eting', 'Продолжите со своим аккаунтом', 'Continue with your account')}
            </p>
          </div>

          {error && (
            <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {registrationPending && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-800">
              {tx(
                "Ro'yxatdan o'tish qabul qilindi. Admin tasdig'idan keyin shu login bilan kiring.",
                'Регистрация принята. Войдите с этим логином после подтверждения администратором.',
                'Registration received. Sign in with this login after admin approval.',
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate={false}>
            <div>
              <label htmlFor="login-input" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-700">
                <User className="h-4 w-4 text-slate-400 dark:text-slate-400" />
                {tx('Login / Email / Telefon', 'Логин / Email / Телефон', 'Login / Email / Phone')}
              </label>
              <div className="relative">
                <input
                  id="login-input"
                  name="login"
                  type="text"
                  required
                  autoComplete="username"
                  value={loginInput}
                  onChange={(e) => setLoginInput(e.target.value)}
                  placeholder="+998901234567"
                  className="fp-input w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pl-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/10 dark:border-slate-200 dark:bg-slate-50 dark:text-slate-900"
                />
                <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-400" />
              </div>
            </div>

            <div>
              <label htmlFor="password-input" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-700">
                <Lock className="h-4 w-4 text-slate-400 dark:text-slate-400" />
                {t.password_placeholder}
              </label>
              <PasswordInput
                id="password-input"
                name="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tx('Parolni kiriting', 'Введите пароль', 'Enter your password')}
                className="fp-input w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pl-11 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-4 focus:ring-[#2563EB]/10 dark:border-slate-200 dark:bg-slate-50 dark:text-slate-900"
                leftIcon={<Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-400" />}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="fp-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#2563EB] py-3.5 text-sm font-extrabold text-white shadow-lg shadow-blue-900/20 transition hover:bg-blue-700 hover:shadow-xl focus:outline-none focus:ring-4 focus:ring-[#2563EB]/30 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{loading ? tx('Kirilmoqda...', 'Вход...', 'Signing in...') : t.login_btn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-500">
            {tx("Hisobingiz yo'qmi?", 'Нет аккаунта?', "Don't have an account?")}{' '}
            <Link to="/register" className="font-extrabold text-[#2563EB] hover:underline focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40">
              {t.register_btn}
            </Link>
          </p>
        </div>

        {/* --------------------------------------------------------- RIGHT --- */}
        <div
          className="fp-fade-up grid gap-3 sm:grid-cols-3 lg:grid-cols-1"
          style={{ animationDelay: '240ms' }}
        >
          {opportunities.map((item, index) => (
            <article
              key={item.title}
              className="fp-card group rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-lg shadow-black/20 backdrop-blur-md transition duration-300 hover:-translate-y-1 hover:border-[#F59E0B]/40 hover:bg-white/[0.12]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#F59E0B] ring-1 ring-white/15 transition group-hover:bg-[#F59E0B] group-hover:text-[#101D35]">
                  {item.icon}
                </span>
                <h3 className="text-base font-extrabold text-white">{item.title}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">{item.description}</p>
              <span className="mt-3.5 flex items-center gap-1 text-[11px] font-bold text-[#F59E0B] opacity-0 transition group-hover:opacity-100">
                {tx('Batafsil', 'Подробнее', 'Learn more')}
                <ArrowRight className="h-3 w-3" />
              </span>
              <span className="sr-only">{index + 1}</span>
            </article>
          ))}

          <div className="mt-1 flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5 text-xs text-slate-300 backdrop-blur-md">
            <Send className="h-4 w-4 text-[#F59E0B]" />
            <span>{tx('Yordam kerakmi? Telegram orqali yozing.', 'Нужна помощь? Напишите в Telegram.', 'Need help? Message us on Telegram.')}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
