import React, { Suspense, lazy, useMemo } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { IPhoneShowcase } from './IPhoneShowcase';

// three.js is loaded only with this chunk, after the rest of the page.
const IPhone3D = lazy(() => import('./phone3d/IPhone3D'));

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Hero device: a real 3D phone (WebGL), or the CSS mockup without WebGL. */
export const PhoneHero: React.FC = () => {
  const { language } = useLanguage();
  const webgl = useMemo(() => hasWebGL(), []);
  const tx = (uz: string, ru: string, en: string) => (language === 'ru' ? ru : language === 'en' ? en : uz);

  if (!webgl) return <IPhoneShowcase />;

  const placeholder = (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-[72%] w-[34%] animate-pulse rounded-[2.4rem] bg-slate-200/70 dark:bg-slate-800/70" />
    </div>
  );

  return (
    <div className="relative mx-auto flex w-full max-w-[540px] flex-col items-center select-none">
      {/* soft blue ambient glow */}
      <div className="pointer-events-none absolute left-1/2 top-[45%] h-[26rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/20 blur-3xl dark:bg-brand-500/25" />
      <div
        className="relative h-[470px] w-full sm:h-[580px] lg:h-[640px]"
        role="img"
        aria-label={tx(
          "iPhone Pro Max'da FastPrava ilovasi — 3D model, tortib aylantirish mumkin",
          'Приложение FastPrava на iPhone Pro Max — 3D-модель, можно вращать',
          'FastPrava app on an iPhone Pro Max — 3D model, drag to rotate',
        )}
      >
        <Suspense fallback={placeholder}>
          <IPhone3D language={language === 'ru' || language === 'en' ? language : 'uz'} />
        </Suspense>
      </div>
      <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
        <MoveHorizontal className="h-4 w-4" />
        {tx('Tortib aylantiring', 'Тяните, чтобы вращать', 'Drag to rotate')}
      </span>
    </div>
  );
};
