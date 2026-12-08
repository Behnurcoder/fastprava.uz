import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Sparkles, Clock, HelpCircle, ArrowRight, ShieldCheck } from 'lucide-react';

export const MixedTestsPage: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [tests, setTests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/tests/tests/?type=MIXED')
      .then(res => setTests(res.data.results || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleStartExam = (testId: number) => {
    if (!user) {
      navigate('/login');
      return;
    }
    navigate(`/exam/${testId}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-indigo-700 via-brand-700 to-brand-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-xl">
        <div className="max-w-2xl space-y-4 relative z-10">
          <span className="px-3 py-1 bg-white/20 text-white rounded-full text-xs font-bold uppercase tracking-wider inline-block">
            {t.mixed_badge}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t.mixed_title}
          </h1>
          <p className="text-sm text-blue-100 leading-relaxed">
            {t.mixed_subtitle}
          </p>
        </div>
      </div>

      {/* Tests Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.loading_screen}</div>
      ) : tests.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          {t.mixed_empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tests.map((test) => (
            <div
              key={test.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between hover:shadow-lg transition space-y-5"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                    {t.mixed_label}
                  </span>
                  <span className="text-xs font-bold text-slate-400">
                    {test.driving_category} {t.category_suffix}
                  </span>
                </div>

                <h3 className="font-bold text-lg text-slate-900 leading-snug">
                    {language === 'ru' ? test.title_ru : language === 'en' ? test.title_en : test.title_uz}
                </h3>

                <div className="p-3 bg-slate-50 rounded-xl space-y-2 text-xs text-slate-600">
                  <div className="flex justify-between items-center">
                    <span className="flex items-center space-x-1.5 text-slate-500">
                      <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.questions_count}</span>
                    </span>
                    <span className="font-bold text-slate-800">{test.question_count}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center space-x-1.5 text-slate-500">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.exam_time}</span>
                    </span>
                    <span className="font-bold text-slate-800">{test.duration_minutes} {t.minutes}</span>
                  </div>

                  <div className="flex justify-between items-center">
                    <span className="flex items-center space-x-1.5 text-slate-500">
                      <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.passing_score}</span>
                    </span>
                    <span className="font-bold text-emerald-600">{test.passing_score_percent}%</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => handleStartExam(test.id)}
                className="w-full py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center space-x-2"
              >
                <span>{t.start_exam}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
