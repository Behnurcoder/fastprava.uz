import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Megaphone, Wrench, CheckCircle2, X } from 'lucide-react';
import apiClient from '../api/client';
import { useLanguage } from '../context/LanguageContext';

type SiteNotification = {
  id: number;
  kind: 'INFO' | 'MAINTENANCE' | 'RESOLVED' | string;
  message_uz: string;
  message_ru: string;
  message_en: string;
  created_at: string;
};

const STORAGE_KEY = 'fastprava_dismissed_notifications';

const readDismissed = (): number[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'number') : [];
  } catch {
    return [];
  }
};

/**
 * Polls the public notification feed and shows site-wide toasts.
 *
 * Maintenance start/finish messages and superadmin broadcasts are stored in the
 * database, so users who were offline still see them on their next visit.
 */
export const SiteNotifications: React.FC = () => {
  const { language } = useLanguage();
  const [notifications, setNotifications] = useState<SiteNotification[]>([]);
  const [dismissed, setDismissed] = useState<number[]>(readDismissed);
  const dismissedRef = useRef(dismissed);
  dismissedRef.current = dismissed;

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await apiClient.get('/telegram/notifications/');
        if (!cancelled) setNotifications(Array.isArray(res.data) ? res.data : []);
      } catch {
        /* silent: the site must keep working if the endpoint fails */
      }
    };

    load();
    const timer = window.setInterval(load, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const visible = useMemo(
    () => notifications.filter((item) => !dismissed.includes(item.id)),
    [notifications, dismissed]
  );

  const dismiss = (id: number) => {
    const next = Array.from(new Set([...dismissedRef.current, id])).slice(-100);
    setDismissed(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore quota errors */
    }
  };

  if (visible.length === 0) return null;

  const message = (item: SiteNotification) =>
    language === 'ru' ? item.message_ru : language === 'en' ? item.message_en : item.message_uz;

  return (
    <div className="fixed bottom-4 right-3 left-3 sm:left-auto sm:right-5 z-[130] flex flex-col gap-2 sm:max-w-sm">
      {visible.slice(0, 3).map((item) => {
        const isMaintenance = item.kind === 'MAINTENANCE';
        const isResolved = item.kind === 'RESOLVED';
        const Icon = isMaintenance ? Wrench : isResolved ? CheckCircle2 : Megaphone;
        const accent = isMaintenance
          ? 'border-amber-300 bg-amber-50 text-amber-900'
          : isResolved
            ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
            : 'border-sky-300 bg-sky-50 text-sky-900';
        const iconColor = isMaintenance
          ? 'text-amber-600'
          : isResolved
            ? 'text-emerald-600'
            : 'text-sky-600';

        return (
          <div
            key={item.id}
            className={`relative rounded-2xl border p-4 pr-9 shadow-xl backdrop-blur ${accent}`}
            role="status"
          >
            <button
              onClick={() => dismiss(item.id)}
              className="absolute right-2 top-2 rounded-lg p-1 text-slate-500 hover:bg-black/5"
              aria-label="Yopish"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-start gap-2.5">
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
              <p className="text-sm font-semibold leading-snug whitespace-pre-line">{message(item)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default SiteNotifications;
