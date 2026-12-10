import React, { useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  Bookmark, CheckCircle2, XCircle, Eye, EyeOff, Check, AlertCircle
} from 'lucide-react';

interface QuestionReviewCardProps {
  question: any;
  index: number;
  onToggleFavorite: (questionId: number) => void;
  onDismissMistake?: (questionId: number) => void;
  showMistakeMeta?: boolean;
}

export const QuestionReviewCard: React.FC<QuestionReviewCardProps> = ({
  question,
  index,
  onToggleFavorite,
  onDismissMistake,
  showMistakeMeta = false,
}) => {
  const { t, language } = useLanguage();
  const [selectedOptionId, setSelectedOptionId] = useState<number | null>(null);
  const [revealAnswer, setRevealAnswer] = useState(false);

  const getLocalized = (uz?: string, ru?: string, en?: string) => {
    if (language === 'ru') return ru || uz || '';
    if (language === 'en') return en || uz || '';
    return uz || '';
  };

  const categoryTitle = getLocalized(
    question.category_name,
    question.category_name_ru,
    question.category_name_en
  );
  const questionText = getLocalized(question.text_uz, question.text_ru, question.text_en);
  const explanationText = getLocalized(
    question.explanation_uz,
    question.explanation_ru,
    question.explanation_en
  );

  const isRevealed = revealAnswer || selectedOptionId !== null;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-extrabold text-slate-700 dark:text-slate-300">
            #{index + 1}
          </span>
          {categoryTitle && (
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300">
              {categoryTitle}
            </span>
          )}
          {showMistakeMeta && question.mistake_count > 0 && (
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
              <AlertCircle className="w-3 h-3" />
              <span>{question.mistake_count} {t.mistakes_count_badge}</span>
            </span>
          )}
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setRevealAnswer((prev) => !prev)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          >
            {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{isRevealed ? t.hide_answer : t.show_answer}</span>
          </button>

          <button
            onClick={() => onToggleFavorite(question.id)}
            title={question.is_favorite ? t.remove_favorite : t.add_favorite}
            className={`p-2 rounded-xl border transition ${
              question.is_favorite
                ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-500'
                : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${question.is_favorite ? 'fill-current' : ''}`} />
          </button>

          {onDismissMistake && (
            <button
              onClick={() => onDismissMistake(question.id)}
              title={t.mark_resolved}
              className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-950/70 transition"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t.mark_resolved}</span>
            </button>
          )}
        </div>
      </div>

      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed">
        {questionText}
      </h3>

      {question.image && (
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 max-w-md">
          <img loading="lazy" decoding="async"
            src={question.image}
            alt="Question"
            className="w-full h-auto max-h-60 object-contain mx-auto"
          />
        </div>
      )}

      <div className="space-y-2">
        {(question.options || []).map((opt: any, optIdx: number) => {
          const optText = getLocalized(opt.text_uz, opt.text_ru, opt.text_en);
          const isSelected = selectedOptionId === opt.id;
          const isLastWrong = showMistakeMeta && !isRevealed && question.last_selected_option_id === opt.id;

          let cardStyle =
            'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200';
          if (isRevealed) {
            if (opt.is_correct) {
              cardStyle =
                'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-semibold';
            } else if (isSelected && !opt.is_correct) {
              cardStyle =
                'border-red-500 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200';
            }
          } else if (isLastWrong) {
            cardStyle =
              'border-red-300 dark:border-red-800 bg-red-50/50 dark:bg-red-950/20 text-slate-700 dark:text-slate-200';
          }

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setSelectedOptionId(opt.id);
                setRevealAnswer(true);
              }}
              className={`w-full text-left px-4 py-3 rounded-xl border text-xs sm:text-sm flex items-center justify-between transition ${cardStyle}`}
            >
              <div className="flex items-center space-x-3">
                <span className="w-6 h-6 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[11px] font-bold flex-shrink-0">
                  {String.fromCharCode(65 + optIdx)}
                </span>
                <span>{optText}</span>
              </div>
              {isRevealed && opt.is_correct && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              )}
              {isRevealed && isSelected && !opt.is_correct && (
                <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {isRevealed && explanationText && (
        <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
          <span className="font-bold">{t.explanation_label} </span>
          {explanationText}
        </div>
      )}
    </div>
  );
};
