import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const STEP_AMOUNT = 5;
const STEP_INTERVAL_MS = 30;
const COMPLETE_HOLD_MS = 180;

export const PageNavigationLoader: React.FC = () => {
  const location = useLocation();
  const { t } = useLanguage();
  const [progress, setProgress] = useState(0);
  const [isVisible, setIsVisible] = useState(true);

  useEffect(() => {
    setIsVisible(true);
    setProgress(0);

    let current = 0;
    let hideTimer: number | undefined;

    const intervalId = window.setInterval(() => {
      current = Math.min(current + STEP_AMOUNT, 100);
      setProgress(current);

      if (current >= 100) {
        window.clearInterval(intervalId);
        hideTimer = window.setTimeout(() => {
          setIsVisible(false);
        }, COMPLETE_HOLD_MS);
      }
    }, STEP_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      if (hideTimer !== undefined) {
        window.clearTimeout(hideTimer);
      }
    };
  }, [location.pathname, location.search]);

  if (!isVisible) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-white/95 px-6 text-slate-900 backdrop-blur-sm dark:bg-slate-950/95 dark:text-white"
      role="status"
      aria-live="polite"
      aria-label={`${t.site_title}: ${t.loading_screen} ${progress}%`}
    >
      <div className="w-full max-w-xs text-center">
        <div className="mb-5 flex items-center justify-center gap-2 text-2xl font-black tracking-tight sm:text-3xl">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-lg text-white shadow-lg shadow-brand-500/30">F</span>
          Fastprava<span className="text-brand-600">.uz</span>
        </div>
        <p className="mb-3 text-sm font-medium text-slate-500 dark:text-slate-400">{t.loading_screen}</p>
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-500 via-brand-600 to-cyan-400 transition-[width] duration-75 ease-linear"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-xl font-extrabold tabular-nums text-brand-600">{progress}%</span>
      </div>
    </div>
  );
};
