import { useLanguage } from '../context/LanguageContext';

/** Shared placeholder while a page chunk or the current user is loading. */
export const PageLoader: React.FC = () => {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-24" role="status" aria-live="polite">
      <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-brand-200 border-t-brand-600 dark:border-slate-700 dark:border-t-brand-400" />
      <span className="text-xs font-medium text-slate-400">{t.loading_screen}</span>
    </div>
  );
};
