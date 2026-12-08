import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Award, Clock, HelpCircle, ArrowRight, Sparkles, Filter, Lock } from 'lucide-react';

export const TestsListPage: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [tests, setTests] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/tests/tests/?type=TEMPLATE'),
      apiClient.get('/tests/categories/'),
    ]).then(([testsRes, catsRes]) => {
      setTests(testsRes.data.results || testsRes.data || []);
      setCategories(catsRes.data.results || catsRes.data || []);
    }).catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredTests = tests.filter(test => {
    if (selectedCategory === 'ALL') return true;
    return String(test.category) === String(selectedCategory);
  });

  const handleStartExam = (testId: number) => {
    if (!user) {
      navigate('/login');
      return;
    }
    navigate(`/exam/${testId}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{t.nav_tests}</h1>
          <p className="text-xs text-slate-500 mt-1">
            {t.mixed_subtitle}
          </p>
        </div>
      </div>

      {/* Category Pills */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2">
        <button
          onClick={() => setSelectedCategory('ALL')}
          className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition ${
            selectedCategory === 'ALL'
              ? 'bg-brand-600 text-white shadow-sm'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          {t.filter_all}
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(String(cat.id))}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition ${
              selectedCategory === String(cat.id)
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {language === 'ru' ? cat.name_ru : language === 'en' ? cat.name_en : cat.name_uz}
          </button>
        ))}
      </div>

      {/* Tests Grid */}
      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.tests_loading}</div>
      ) : filteredTests.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
          {t.tests_empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTests.map((test) => {
            const isComfortRequired = test.tariff_restriction !== 'ALL';
            const userTariff = user?.current_tariff?.code || 'FREE';
            const isLocked = isComfortRequired && userTariff === 'FREE';

            return (
              <div
                key={test.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between hover:shadow-md transition space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-brand-700">
                      {language === 'ru' ? (test.category_name_ru || test.category_name) : language === 'en' ? (test.category_name_en || test.category_name) : (test.category_name || 'Umumiy YHQ')}
                    </span>
                    {isComfortRequired ? (
                      <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>{test.tariff_restriction}</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                        FREE
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-base text-slate-900 leading-snug">
            {language === 'ru' ? test.title_ru : language === 'en' ? test.title_en : test.title_uz}
                  </h3>

                  <div className="grid grid-cols-2 gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
                    <div className="flex items-center space-x-1.5">
                      <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                      <span>{test.actual_question_count || test.question_count} {t.questions_count.toLowerCase()}</span>
                    </div>
                    <div className="flex items-center space-x-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{test.duration_minutes} {t.minutes}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleStartExam(test.id)}
                  disabled={isLocked}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs flex items-center justify-center space-x-2 transition ${
                    isLocked
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                      : 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm'
                  }`}
                >
                  {isLocked ? (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>{t.tariff_choose_request}</span>
                    </>
                  ) : (
                    <>
                      <span>{t.start_test}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
