import React from 'react';
import { Send, Phone, Mail, MapPin, Video } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSiteSettings } from '../context/SiteSettingsContext';

export const Footer: React.FC = () => {
  const { t } = useLanguage();
  const { siteSettings, settingsLoaded } = useSiteSettings();

  return (
    <footer className="bg-[#101D35] text-slate-300 pt-12 pb-8 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Logo & Description */}
          <div className="space-y-4">
            <div className="flex items-center space-x-2 text-white">
              <img
                src="/logo.jpg"
                alt="FASTPRAVA.UZ"
                className="h-10 w-auto rounded-xl object-contain bg-white p-0.5"
              />
              <span className="font-extrabold text-xl tracking-tight">{siteSettings.site_name || 'FASTPRAVA.UZ'}</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              {siteSettings.description_uz || t.site_title}
            </p>
            <div className="flex space-x-3 pt-2">
              <a href={siteSettings.telegram_link || 'https://t.me/fastprava_uz'} target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-brand-600 flex items-center justify-center text-slate-300 hover:text-white transition">
                <Send className="w-4 h-4" />
              </a>
              <a href={siteSettings.instagram_link || 'https://instagram.com/fastprava.uz'} target="_blank" rel="noreferrer" className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-pink-600 flex items-center justify-center text-slate-300 hover:text-white transition">
                <span className="text-xs font-bold">IG</span>
              </a>
              <a href="https://youtube.com/@fastpravauz" target="_blank" rel="noreferrer" aria-label="YouTube" className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-red-600 flex items-center justify-center text-slate-300 hover:text-white transition">
                <Video className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{t.nav_features}</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="/tests" className="hover:text-white transition">{t.nav_tests}</a></li>
              <li><a href="/mixed-tests" className="hover:text-white transition">{t.nav_mixed_tests}</a></li>
              <li><a href="/lessons" className="hover:text-white transition">{t.nav_lessons}</a></li>
              <li><a href="/road-signs" className="hover:text-white transition">{t.nav_signs}</a></li>
              <li><a href="/practical-videos" className="hover:text-white transition">{t.nav_practical}</a></li>
              <li><a href="/#faq" className="hover:text-white transition">{t.nav_faq}</a></li>
            </ul>
          </div>

          {/* Tariffs & Services */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{t.nav_tariffs} & {t.nav_features}</h4>
            <ul className="space-y-2 text-xs">
              <li><a href="/tariffs" className="hover:text-white transition">FREE Tarifi</a></li>
              <li><a href="/tariffs" className="hover:text-white transition">COMFORT Tarifi</a></li>
              <li><a href="/tariffs" className="hover:text-white transition">COMFORT+ VIP Tarifi</a></li>
              {settingsLoaded && siteSettings.ai_enabled && <li><a href="/ai-assistant" className="hover:text-white transition">{t.nav_ai_coach}</a></li>}
              <li><a href="/support" className="hover:text-white transition">{t.nav_support}</a></li>
            </ul>
          </div>

          {/* Contacts */}
          <div>
            <h4 className="text-sm font-semibold text-white uppercase tracking-wider mb-4">{t.nav_contact}</h4>
            <ul className="space-y-3 text-xs">
              <li className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-brand-500" />
                <span>{siteSettings.phone_1}</span>
              </li>
              {siteSettings.phone_2 && (
                <li className="flex items-center space-x-2">
                  <Phone className="w-4 h-4 text-brand-500" />
                  <span>{siteSettings.phone_2}</span>
                </li>
              )}
              <li className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-brand-500" />
                <span>{siteSettings.email_1}</span>
              </li>
              <li className="flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-brand-500" />
                <span>Toshkent sh., Amir Temur shox ko'chasi 42</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500">
          <p>© 2026 FASTPRAVA.UZ. Barcha huquqlar himoyalangan.</p>
          <p className="mt-2 sm:mt-0">Professional LMS & Exam Simulator</p>
        </div>
      </div>
    </footer>
  );
};
