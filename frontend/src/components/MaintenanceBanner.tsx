import React, { useEffect } from 'react';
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

  // While the fixed banner is on screen, shift the sticky navbar below it
  // (see the `.maintenance-banner-on .app-navbar` rule in index.css) so the
  // banner never covers the navbar pills when the page is scrolled.
  const bannerEnabled = Boolean(siteSettings.maintenance_mode);
  useEffect(() => {
    if (!bannerEnabled) return;
    document.documentElement.classList.add('maintenance-banner-on');
    return () => {
      document.documentElement.classList.remove('maintenance-banner-on');
    };
  }, [bannerEnabled]);

  if (!bannerEnabled) return null;

  const fallback = "Sayt test rejimida ishlamoqda. Yordam kerak bo‘lsa, Murojaatlar bo‘limidan yozing.";
  const message = (
    language === 'ru'
      ? siteSettings.maintenance_message_ru
      : language === 'en'
        ? siteSettings.maintenance_message_en
        : siteSettings.maintenance_message_uz
  ) || fallback;

  const color = /^#[0-9a-fA-F]{6}$/.test(siteSettings.maintenance_color || '')
    ? (siteSettings.maintenance_color as string)
    : '#fbbf24';
  // Pick readable text colour for the superadmin-chosen banner background.
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const textColor = luminance > 0.6 ? '#020617' : '#ffffff';

  return (
    <>
      <div
        className="fixed inset-x-0 top-0 z-[100] overflow-hidden shadow-md"
        style={{ backgroundColor: color, color: textColor }}
      >
        <div className="flex items-center gap-2 py-1.5">
          <span className="ml-2 flex shrink-0 items-center gap-1.5 rounded-full bg-black/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Diqqat</span>
          </span>
          <div className="relative flex-1 overflow-hidden">
            <div className="maintenance-marquee flex text-xs font-bold">
              {[0, 1].map((index) => (
                <span
                  key={index}
                  className="maintenance-copy"
                  aria-hidden={index > 0 ? 'true' : undefined}
                >
                  {message}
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
