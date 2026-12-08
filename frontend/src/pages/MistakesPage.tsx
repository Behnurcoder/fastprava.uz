import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { QuestionReviewCard } from '../components/QuestionReviewCard';
import { AlertCircle } from 'lucide-react';

export const MistakesPage: React.FC = () => {
  const { t, language } = useLanguage();
  const [questions, setQuestions] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  const fetchMistakes = (catId: string) => {
    setLoading(true);
    const url = catId === 'ALL' ? '/tests/mistakes/' : `/tests/mistakes/?category=${catId}`;
    apiClient
      .get(url)
      .then((res) => setQuestions(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    apiClient
      .get('/tests/categories/')
      .then((res) => setCategories(res.data.results || res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchMistakes(selectedCategory);
  }, [selectedCategory]);

  const handleToggleFavorite = async (questionId: number) => {
    try {
      const res = await apiClient.post('/tests/favorites/toggle/', { question_id: questionId });
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, is_favorite: res.data.is_favorite } : q))
      );
    } catch {
      // ignore
    }
  };

  const handleDismissMistake = async (questionId: number) => {
    try {
      await apiClient.delete(`/tests/mistakes/${questionId}/`);
      setQuestions((prev) => prev.filter((q) => q.id !== questionId));
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {t.nav_mistakes}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.mistakes_subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Category Filter */}
      {categories.length > 0 && (
        <div className="flex items-center space-x-2 overflow-x-auto pb-2">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition ${
              selectedCategory === 'ALL'
                ? 'bg-brand-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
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
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {language === 'ru' ? cat.name_ru || cat.name_uz : language === 'en' ? cat.name_en || cat.name_uz : cat.name_uz}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.tests_loading}</div>
      ) : questions.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          {t.mistakes_empty}
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <QuestionReviewCard
              key={q.id}
              question={q}
              index={idx}
              showMistakeMeta
              onToggleFavorite={handleToggleFavorite}
              onDismissMistake={handleDismissMistake}
            />
          ))}
        </div>
      )}
    </div>
  );
};
