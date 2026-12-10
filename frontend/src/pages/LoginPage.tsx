import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import apiClient, { API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  Car, Lock, User, AlertCircle, ArrowRight, ArrowLeft,
  CheckCircle2, Headphones, PlayCircle, BarChart3, Globe,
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

  const features = [
    {
      icon: <CheckCircle2 className="h-4 w-4 text-blue-600" />,
      title: tx('Onlayn testlar', 'Онлайн тесты', 'Online tests'),
      subtitle: tx('Real imtihon formatida', 'В формате реального экзамена', 'Real exam format'),
    },
    {
      icon: <Headphones className="h-4 w-4 text-emerald-600" />,
      title: tx('Audio yo‘riqnomalar', 'Аудио инструкции', 'Audio guides'),
      subtitle: tx('Istalgan joyda tinglang', 'Слушайте где угодно', 'Listen anywhere'),
    },
    {
      icon: <PlayCircle className="h-4 w-4 text-violet-600" />,
      title: tx('Video darslar', 'Видео уроки', 'Video lessons'),
      subtitle: tx('Professional darslar', 'Профессиональные уроки', 'Professional lessons'),
    },
    {
      icon: <BarChart3 className="h-4 w-4 text-orange-500" />,
      title: tx('Elektron hisobotlar', 'Электронные отчёты', 'Reports'),
      subtitle: tx('Natijangizni kuzating', 'Следите за результатами', 'Track your results'),
    },
  ];

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-sky-50 via-white to-blue-50">
      {/* The car photo sits on the right, exactly as in the design. */}
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[54%] lg:block">
        <img
          src={highwayImage}
          alt="Xavfsiz yo'l — baxtli hayot"
          className="h-full w-full scale-105 object-cover object-center animate-car-drive"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-sky-50 via-sky-50/25 to-transparent" />
        <span className="animate-speed-streak absolute left-1/4 top-1/3 h-0.5 w-16 rounded-full bg-white/80" />
        <span className="animate-speed-streak absolute left-1/2 top-2/3 h-0.5 w-24 rounded-full bg-white/70" style={{ animationDelay: '0.4s' }} />
        <span className="animate-road-dash absolute bottom-10 left-1/3 h-12 w-1 rounded-full bg-white/70" />
      </div>

      {/* A faint city silhouette to anchor the left side of the hero. */}
      <svg
        className="pointer-events-none absolute bottom-0 left-0 hidden h-48 w-1/2 text-blue-900/10 lg:block"
        viewBox="0 0 600 160"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="currentColor"
          d="M0 160V96h42V72h26v24h18V54h34v42h22V80h30v16h20V44h38v52h26V66h24v30h32V38h30v58h28V70h26v26h30V52h34v44h24V78h30v18h24V60h36v36h28V84h26v12h30v64z"
        />
      </svg>

      <div className="relative z-10 mx-auto grid min-h-screen max-w-7xl grid-cols-1 items-center gap-10 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_320px_minmax(0,1fr)] lg:gap-8">
        {/* Left: hero */}
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-extrabold text-emerald-700 ring-1 ring-emerald-100">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {tx("Yo'lingizni bilim bilan boshlang!", 'Начните свой путь со знаний!', 'Start your journey with knowledge!')}
          </div>

          <h1 className="mt-5 text-4xl font-black leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem]">
            {tx('Haydovchilik imtihoniga', 'К экзамену на водителя', 'Your driving exam')}
            <br />
            <span className="relative inline-block text-blue-600">
              {tx('tayyorgarlik endi oson!', 'подготовка стала проще!', 'preparation is now easy!')}
              <svg
                className="absolute -bottom-2 left-0 h-2.5 w-full text-orange-500"
                viewBox="0 0 300 12"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M2 9 Q150 -4 298 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
              </svg>
            </span>
          </h1>

          <p className="mt-6 max-w-md text-sm leading-relaxed text-slate-600">
            {tx(
              'FastPrava.uz — haydovchilik guvohnomasi uchun onlayn testlar va video darslar platformasi.',
              'FastPrava.uz — платформа онлайн-тестов и видеоуроков для получения водительских прав.',
              'FastPrava.uz — online tests and video lessons for your driving licence.',
            )}
          </p>

          <div className="mt-7 grid max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
            {features.map((feature) => (
              <div key={feature.title} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white/75 p-3 shadow-sm backdrop-blur">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-slate-100">
                  {feature.icon}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-extrabold text-slate-900">{feature.title}</span>
                  <span className="block truncate text-[10px] text-slate-500">{feature.subtitle}</span>
                </span>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-2">
            <Globe className="h-4 w-4 text-slate-400" />
            {([
              ['uz', "O'zbekcha", '🇺🇿'],
              ['ru', 'Русский', '🇷🇺'],
              ['en', 'English', '🇬🇧'],
            ] as const).map(([code, label, flag]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold transition ${
                  language === code
                    ? 'border-blue-200 bg-blue-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white/80 text-slate-600 hover:bg-white'
                }`}
              >
                <span className="mr-1">{flag}</span>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Centre: login card */}
        <div className="w-full rounded-[24px] bg-white p-5 shadow-[0_25px_60px_-20px_rgba(15,23,42,0.35)] ring-1 ring-slate-100">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 transition hover:text-blue-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {tx('Orqaga', 'Назад', 'Back')}
          </Link>

          <div className="mt-3 flex flex-col items-center text-center">
            <div className="relative mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-white shadow-md ring-1 ring-slate-100">
              <Car className="h-6 w-6 text-slate-900" />
              <span className="absolute -bottom-0.5 left-1/2 h-1.5 w-10 -translate-x-1/2 -rotate-6 rounded-full bg-gradient-to-r from-amber-400 to-orange-500" />
            </div>
            <h2 className="text-lg font-extrabold text-slate-900">{t.login_title}</h2>
            <p className="mt-0.5 text-[10px] leading-snug text-slate-500">{t.login_subtitle}</p>
          </div>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-[11px] text-red-700">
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

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {tx('Login: email yoki telefon', 'Логин: email или телефон', 'Login: email or phone')}
              </label>
              <input
                type="text"
                required
                value={loginInput}
                onChange={(e) => setLoginInput(e.target.value)}
                placeholder="+998901234567"
                autoComplete="username"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                {t.password_placeholder}
              </label>
              <PasswordInput
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={tx('Parolni kiriting', 'Введите пароль', 'Enter your password')}
                autoComplete="current-password"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100"
                leftIcon={<Lock className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700 disabled:opacity-60"
            >
              <span>{loading ? tx('Kirilmoqda...', 'Вход...', 'Signing in...') : t.login_btn}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-4 text-center text-[10px] text-slate-500">
            {tx("Hisobingiz yo'qmi?", 'Нет аккаунта?', "Don't have an account?")}{' '}
            <Link to="/register" className="font-extrabold text-blue-600 hover:underline">
              {t.register_btn}
            </Link>
          </p>
        </div>

        {/* Right spacer: the car photo shows through here. */}
        <div className="hidden lg:block" aria-hidden="true" />
      </div>
    </div>
  );
};
