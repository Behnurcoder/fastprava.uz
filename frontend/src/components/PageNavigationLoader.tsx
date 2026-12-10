import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

const SPLASH_MS = 350;
const BAR_MS = 400;

/**
 * Navigation feedback that never blocks the page.
 *
 * The branded full-screen splash is shown once, on the first load. Later
 * route changes only show a thin progress bar at the top, so the new page is
 * usable immediately instead of waiting behind a fake 0-100% counter.
 */
export const PageNavigationLoader: React.FC = () => {
  const location = useLocation();
  const { t } = useLanguage();
  const [showSplash, setShowSplash] = useState(true);
  const [barKey, setBarKey] = useState(0);
  const [showBar, setShowBar] = useState(false);
  const isFirstRender = useRef(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowSplash(false), SPLASH_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return undefined;
    }
    setBarKey((key) => key + 1);
    setShowBar(true);
    const timer = window.setTimeout(() => setShowBar(false), BAR_MS);
    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  if (showSplash) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-white px-6 text-slate-900 dark:bg-slate-950 dark:text-white"
        role="status"
        aria-live="polite"
        aria-label={`${t.site_title}: ${t.loading_screen}`}
      >
        <div className="flex items-center justify-center gap-2 text-2xl font-black tracking-tight sm:text-3xl">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-lg text-white shadow-lg shadow-brand-500/30">F</span>
          Fastprava<span className="text-brand-600">.uz</span>
        </div>
      </div>
    );
  }

  if (!showBar) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-0.5" aria-hidden="true">
      <div
        key={barKey}
        className="h-full bg-gradient-to-r from-brand-500 via-brand-600 to-cyan-400 animate-[navProgress_0.4s_ease-out_forwards]"
      />
    </div>
  );
};
