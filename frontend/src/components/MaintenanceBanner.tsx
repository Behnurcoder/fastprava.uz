import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useLanguage } from '../context/LanguageContext';

/**
 * Site-wide maintenance / test-mode banner.
 *
 * The superadmin can enable it from the site settings tab. The message scrolls
 * from right to left at the very top of every page.
 */
export const MaintenanceBanner: React.FC = () => {
  const { siteSettings } = useSiteSettings();
  const { language } = useLanguage();

  if (!siteSettings.maintenance_mode) return null;

  const fallback = "Sayt test rejimida ishlamoqda. Agar xato topsangiz, adminga murojaat qiling.";
  const message = (
    language === 'ru'
      ? siteSettings.maintenance_message_ru
      : language === 'en'
        ? siteSettings.maintenance_message_en
        : siteSettings.maintenance_message_uz
  ) || fallback;

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[100] overflow-hidden bg-amber-400 text-slate-950 shadow-md">
        <div className="flex items-center gap-2 py-1.5">
          <span className="ml-2 flex shrink-0 items-center gap-1.5 rounded-full bg-amber-600/25 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Diqqat</span>
          </span>
          <div className="relative flex-1 overflow-hidden">
            <div className="maintenance-marquee flex w-max text-xs font-bold">
              {Array.from({ length: 12 }).map((_, index) => (
                <span
                  key={index}
                  className="maintenance-copy"
                  aria-hidden={index > 0 ? 'true' : undefined}
                >
                  {message}
                  <span className="mx-10 text-amber-700">•</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Reserve the space taken by the fixed banner so page content stays visible. */}
      <div className="h-9" aria-hidden="true" />
    </>
  );
};
