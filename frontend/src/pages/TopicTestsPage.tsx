import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { Layers, HelpCircle, ArrowRight, BookOpen } from 'lucide-react';

export const TopicTestsPage: React.FC = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .get('/tests/categories/')
      .then((res) => {
        const list = res.data.results || res.data || [];
        setCategories(list.filter((c: any) => c.is_active !== false));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleStartTopic = async (categoryId: number) => {
    setStartingId(categoryId);
    setError(null);
    try {
      const res = await apiClient.post(`/tests/topics/${categoryId}/start/`);
      navigate(`/exam/${res.data.test_id}`);
    } catch (err: any) {
      setError(err.response?.data?.error || t.answer_check_error);
    } finally {
      setStartingId(null);
    }
  };

  const getCategoryTitle = (cat: any) => {
    if (language === 'ru') return cat.name_ru || cat.name_uz;
    if (language === 'en') return cat.name_en || cat.name_uz;
    return cat.name_uz;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {t.nav_topic_tests}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.topic_tests_subtitle}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.tests_loading}</div>
      ) : categories.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          {t.topic_empty}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat) => {
            const count = cat.questions_count || 0;
            const disabled = count === 0 || startingId === cat.id;
            return (
              <div
                key={cat.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between hover:shadow-md transition space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      <BookOpen className="w-5 h-5" />
                    </div>
                    <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      <HelpCircle className="w-3.5 h-3.5 text-brand-500" />
                      <span>{count} {t.question.toLowerCase()}</span>
                    </span>
                  </div>

                  <h3 className="font-bold text-base text-slate-900 dark:text-white leading-snug">
                    {getCategoryTitle(cat)}
                  </h3>

                  {cat.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                      {cat.description}
                    </p>
                  )}
                </div>

                <button
                  onClick={() => handleStartTopic(cat.id)}
                  disabled={disabled}
                  className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center space-x-2 transition ${
                    count === 0
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                      : 'bg-brand-600 hover:bg-brand-700 text-white shadow-sm'
                  }`}
                >
                  <span>{startingId === cat.id ? t.loading : t.start_test}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
