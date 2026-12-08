import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Check, Sparkles, Shield, Award, ArrowRight } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const TariffsPage: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient.get('/subscriptions/plans/')
      .then(res => setPlans(res.data.results || res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubscribe = (plan: any) => {
    if (!user) {
      navigate('/login');
      return;
    }
    const title = language === 'ru' ? plan.title_ru : language === 'en' ? plan.title_en : plan.title_uz;
    navigate('/support', {
      state: {
        newTicket: {
          subject: `${t.tariff_request_subject}: ${title || plan.title_uz}`,
          message: `${t.tariff_request_text}\n\n${title || plan.title_uz}`,
          priority: 'MEDIUM',
        },
      },
    });
  };

  const currentPlanCode = user?.current_tariff?.code || 'FREE';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="text-center max-w-3xl mx-auto space-y-3">
        <span className="px-3 py-1 bg-brand-50 text-brand-700 rounded-full text-xs font-bold uppercase tracking-wider">
          {t.tariff_title_badge}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
          {t.tariff_title}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          {t.tariff_subtitle}
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.tariff_loading}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-stretch">
          {plans.map((plan) => {
            const isCurrent = currentPlanCode === plan.code;
            const isFeatured = plan.code === 'COMFORT';

            return (
              <div
                key={plan.id}
                className={`bg-white dark:bg-slate-900 rounded-3xl p-8 border dark:border-slate-700 flex flex-col justify-between transition relative ${
                  isFeatured
                    ? 'border-brand-600 shadow-xl ring-2 ring-brand-600/20'
                    : 'border-slate-200 shadow-sm hover:shadow-md'
                }`}
              >
                {isFeatured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-1 bg-brand-600 text-white rounded-full text-[10px] font-extrabold uppercase tracking-wider shadow">
                    {t.popular}
                  </span>
                )}

                <div className="space-y-6">
                  <div>
                    <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">{language === 'ru' ? plan.title_ru : language === 'en' ? plan.title_en : plan.title_uz}</h3>
                    <p className="text-xs text-slate-500 mt-1">{plan.duration_days} {t.days_access}</p>
                  </div>

                  <div className="flex items-baseline space-x-1">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                      {Number(plan.price).toLocaleString()}
                    </span>
                    <span className="text-xs font-semibold text-slate-400">UZS</span>
                  </div>

                  {/* Feature Checklist */}
                  <ul className="space-y-3 text-xs text-slate-600 border-t border-slate-100 pt-6">
                    <li className="flex items-center space-x-2.5">
                      <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{t.daily_tests.replace('{count}', String(plan.daily_test_limit))}</span>
                    </li>
                    <li className="flex items-center space-x-2.5">
                      <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>{t.daily_ai.replace('{count}', String(plan.daily_ai_limit))}</span>
                    </li>
                    <li className="flex items-center space-x-2.5">
                      <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>{plan.full_video_access ? t.all_video_lessons : t.limited_lessons}</span>
                    </li>
                    {plan.audio_guides && (
                      <li className="flex items-center space-x-2.5">
                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>{t.audio_guides}</span>
                      </li>
                    )}
                    {plan.detailed_statistics && (
                      <li className="flex items-center space-x-2.5">
                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                        <span>{t.detailed_stats}</span>
                      </li>
                    )}
                  </ul>
                </div>

                <div className="pt-8">
                  <button
                    disabled={isCurrent}
                    onClick={() => handleSubscribe(plan)}
                    className={`w-full py-3 rounded-2xl text-xs font-bold transition flex items-center justify-center space-x-2 ${
                      isCurrent
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                        : isFeatured
                        ? 'bg-brand-600 hover:bg-brand-700 text-white shadow-lg shadow-brand-500/25'
                        : 'bg-slate-900 hover:bg-black text-white'
                    }`}
                  >
                    <span>
                      {isCurrent
                         ? t.current_plan
                        : t.tariff_choose_request}
                    </span>
                    {!isCurrent && <ArrowRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
