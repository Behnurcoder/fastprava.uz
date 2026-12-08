import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import { QuestionReviewCard } from '../components/QuestionReviewCard';
import { Bookmark } from 'lucide-react';

export const FavoritesPage: React.FC = () => {
  const { t } = useLanguage();
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .get('/tests/favorites/')
      .then((res) => setQuestions(res.data || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleToggleFavorite = async (questionId: number) => {
    try {
      const res = await apiClient.post('/tests/favorites/toggle/', { question_id: questionId });
      if (!res.data.is_favorite) {
        setQuestions((prev) => prev.filter((q) => q.id !== questionId));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="flex items-center space-x-2.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-500 flex items-center justify-center">
            <Bookmark className="w-5 h-5 fill-current" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {t.nav_favorites}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t.favorites_subtitle}
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">{t.tests_loading}</div>
      ) : questions.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
          {t.favorites_empty}
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <QuestionReviewCard
              key={q.id}
              question={q}
              index={idx}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};
