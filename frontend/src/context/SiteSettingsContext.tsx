import React, { createContext, useContext, useEffect, useState } from 'react';
import apiClient from '../api/client';

export interface SiteSettingsData {
  site_name: string;
  description_uz: string;
  description_ru?: string;
  description_en?: string;
  phone_1: string;
  phone_2?: string;
  email_1: string;
  email_2?: string;
  telegram_link: string;
  instagram_link: string;
  footer_text_uz?: string;
  footer_text_ru?: string;
  footer_text_en?: string;
  maintenance_mode?: boolean;
  maintenance_message_uz?: string;
  maintenance_message_ru?: string;
  maintenance_message_en?: string;
  maintenance_color?: string;
}

const DEFAULT_SITE_SETTINGS: SiteSettingsData = {
  site_name: 'FASTPRAVA.UZ',
  description_uz: "O'zbekistonda professional online haydovchilik imtihonlariga tayyorlovchi zamonaviy LMS platformasi",
  phone_1: '+998 71 200 80 80',
  phone_2: '+998 90 999 11 22',
  email_1: 'info@fastprava.uz',
  email_2: 'support@fastprava.uz',
  telegram_link: 'https://t.me/fastprava_uz',
  instagram_link: 'https://instagram.com/fastprava.uz',
  footer_text_uz: 'FASTPRAVA.UZ — barcha huquqlar himoyalangan.',
  maintenance_mode: false,
  maintenance_message_uz: "Sayt test rejimida ishlamoqda. Agar xato topsangiz, adminga murojaat qiling.",
  maintenance_message_ru: "Сайт работает в тестовом режиме. Если вы обнаружили ошибку, обратитесь к администратору.",
  maintenance_message_en: "The site is running in test mode. If you find an error, contact the administrator.",
  maintenance_color: '#fbbf24',
};

interface SiteSettingsContextValue {
  siteSettings: SiteSettingsData;
  refreshSiteSettings: () => Promise<void>;
  setSiteSettingsData: (data: Partial<SiteSettingsData>) => void;
}

const SiteSettingsContext = createContext<SiteSettingsContextValue | undefined>(undefined);

export const SiteSettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [siteSettings, setSiteSettings] = useState<SiteSettingsData>(DEFAULT_SITE_SETTINGS);

  const refreshSiteSettings = async () => {
    try {
      const res = await apiClient.get('/system/site-settings/');
      if (res.data) {
        setSiteSettings((prev) => ({ ...prev, ...res.data }));
      }
    } catch {
      // keep defaults if unreachable
    }
  };

  const setSiteSettingsData = (data: Partial<SiteSettingsData>) => {
    setSiteSettings((prev) => ({ ...prev, ...data }));
  };

  useEffect(() => {
    refreshSiteSettings();
  }, []);

  useEffect(() => {
    if (siteSettings.site_name) {
      document.title = siteSettings.site_name;
    }
  }, [siteSettings.site_name]);

  return (
    <SiteSettingsContext.Provider value={{ siteSettings, refreshSiteSettings, setSiteSettingsData }}>
      {children}
    </SiteSettingsContext.Provider>
  );
};

export const useSiteSettings = () => {
  const ctx = useContext(SiteSettingsContext);
  if (!ctx) {
    throw new Error('useSiteSettings must be used within SiteSettingsProvider');
  }
  return ctx;
};
