import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  Car, Award, CheckCircle2, XCircle, Clock, BookOpen, ShieldCheck,
  Play, MessageSquare, Bot, User, Sparkles, TrendingUp, ArrowRight
} from 'lucide-react';

export const UserDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { siteSettings, settingsLoaded } = useSiteSettings();
  const { t, language } = useLanguage();
  const tx = (uz: string, ru: string, en: string) => language === 'ru' ? ru : language === 'en' ? en : uz;
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/auth/dashboard/user-stats/')
      .then(res => setStats(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Profile Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-brand-600 to-indigo-600 text-white font-extrabold text-2xl flex items-center justify-center shadow-md">
            {user?.first_name ? user.first_name[0] : (user?.username[0] || 'U').toUpperCase()}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                {user?.first_name} {user?.last_name}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-brand-100 text-brand-700 uppercase">
                {user?.profile?.driving_category || 'B'} {tx('Toifasi', 'категория', 'category')}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              @{user?.username} • {user?.phone_number || user?.email}
            </p>
            {user?.profile?.study_center && (
              <p className="text-xs text-slate-400 mt-1">
                {tx('Avtomaktab:', 'Автошкола:', 'Driving school:')} <span className="font-semibold text-slate-600">{user.profile.study_center}</span>
              </p>
            )}
          </div>
        </div>

        {/* Current Tariff Badge & Upgrade CTA */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left">
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">{t.dashboard_current_plan}</span>
            <div className="flex items-center space-x-1.5 mt-0.5">
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span className="font-extrabold text-sm text-slate-800">{user?.current_tariff?.code || 'FREE'}</span>
            </div>
          </div>
          <Link
            to="/tariffs"
            className="px-4 py-3 bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold rounded-xl shadow-sm transition flex items-center space-x-1"
          >
            <span>{t.upgrade_plan}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t.total_tests}</span>
            <Award className="w-4 h-4 text-blue-500" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">{stats?.total_tests || 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">
            {tx('Topshirilgan urinishlar', 'Пройденные попытки', 'Attempts completed')}
          </p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t.learning_progress}</span>
            <TrendingUp className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-600">
            {stats?.mastery_percentage || 0}%
          </p>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2">
            <div
              className="bg-emerald-500 h-1.5 rounded-full"
              style={{ width: `${Math.min(stats?.mastery_percentage || 0, 100)}%` }}
            />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t.lessons_progress}</span>
            <BookOpen className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">
            {stats?.completed_lessons || 0} / {stats?.total_lessons || 0}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{t.video_lessons}</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-semibold">{t.study_time}</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-extrabold text-slate-900">
            {stats?.study_minutes || 0} <span className="text-xs font-normal text-slate-500">{t.minutes}</span>
          </p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">{t.live_session_active}</p>
        </div>
      </div>

      {/* Main Grid: 9 Navigation Modules */}
      <div>
        <h2 className="text-lg font-bold text-slate-900 mb-4">{t.learning_sections}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            to="/tests"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-brand-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">1. {t.module_template_tests}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_template_desc}</p>
          </Link>

          <Link
            to="/mixed-tests"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">2. {t.module_mixed_tests}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_mixed_desc}</p>
          </Link>

          <Link
            to="/lessons"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">3. {t.module_lessons}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_lessons_desc}</p>
          </Link>

          <Link
            to="/road-signs"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">4. {t.module_signs}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_signs_desc}</p>
          </Link>

          <Link
            to="/practical-videos"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <Play className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">5. {t.module_practical}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_practical_desc}</p>
          </Link>

          <Link
            to="/attendance"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <Clock className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">6. {t.module_attendance}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_attendance_desc}</p>
          </Link>

          {user?.role === 'USER' && <Link
            to="/support"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">7. {t.module_support}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_support_desc}</p>
          </Link>}

          {settingsLoaded && siteSettings.ai_enabled && <Link
            to="/ai-assistant"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">8. {t.module_ai}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_ai_desc}</p>
          </Link>}

          <Link
            to="/profile"
            className="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-500 hover:shadow-md transition group"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <User className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 group-hover:text-brand-600 transition">9. {t.module_profile}</h3>
            <p className="text-xs text-slate-500 mt-1">{t.module_profile_desc}</p>
          </Link>
        </div>
      </div>
    </div>
  );
};
