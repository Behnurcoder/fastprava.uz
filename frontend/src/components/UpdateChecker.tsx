import React, { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, RefreshCw, Smartphone, X } from 'lucide-react';
import { API_BASE_URL } from '../api/client';
import { APP_VERSION } from '../version';
import { useLanguage } from '../context/LanguageContext';

/**
 * Polls the server's /version.json. When the deployed version is newer than
 * the version bundled in this (already installed) app, shows an
 * "update available" prompt:
 * - native APK app  -> downloads the new APK from the server
 * - installed PWA / browser -> clears caches and reloads the new build
 */

const DISMISSED_KEY = 'fastprava_update_dismissed';

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function serverOrigin(): string {
  try {
    return new URL(API_BASE_URL, window.location.href).origin;
  } catch {
    return window.location.origin;
  }
}

function isNativeApp(): boolean {
  const capacitor = (window as any).Capacitor;
  if (capacitor?.isNativePlatform?.()) return true;
  return window.location.protocol === 'http:' &&
    window.location.hostname === 'localhost' &&
    window.location.port === '';
}

interface ServerVersion {
  version: string;
  apkUrl: string;
  apk_enabled?: boolean;
}

export const UpdateChecker: React.FC = () => {
  const { language } = useLanguage();
  const location = useLocation();
  const [update, setUpdate] = useState<ServerVersion | null>(null);
  const [swDetected, setSwDetected] = useState(false);

  const tx = (uz: string, ru: string, en: string) =>
    language === 'ru' ? ru : language === 'en' ? en : uz;

  // APK users should keep seeing the prompt on every launch until they
  // update (session-only dismiss); web/PWA users dismiss it for good.
  const dismissedStorage = useCallback((): Storage | null => {
    try {
      return isNativeApp() ? window.sessionStorage : window.localStorage;
    } catch {
      return null;
    }
  }, []);

  const check = useCallback(async () => {
    try {
      const res = await fetch(`${serverOrigin()}/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as ServerVersion;
      if (!data?.version) return;
      if (isNativeApp() && data.apk_enabled === false) {
        setUpdate(null);
        setSwDetected(false);
        return;
      }
      if (compareVersions(data.version, APP_VERSION) <= 0) return;
      if (dismissedStorage()?.getItem(DISMISSED_KEY) === data.version) return;
      setUpdate({
        version: data.version,
        apkUrl: data.apkUrl || '/downloads/fastprava-android.apk',
      });
    } catch {
      // Offline or server unreachable — check again later.
    }
  }, [dismissedStorage]);

  // Also watch for a new service worker (PWA/browser installs): when the
  // server ships a new build, the browser downloads it in the background and
  // fires `updatefound` — show the prompt even if versions look equal.
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let cancelled = false;
    navigator.serviceWorker.ready
      .then((reg) => {
        if (cancelled) return;
        const mark = () => {
          setSwDetected(true);
          check();
        };
        if (reg.waiting) mark();
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              mark();
            }
          });
        });
        reg.update().catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [check]);

  useEffect(() => {
    const initial = window.setTimeout(check, 2500);
    const interval = window.setInterval(check, 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', check);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', check);
    };
  }, [check]);

  if ((!update && !swDetected) || location.pathname.startsWith('/exam/')) return null;

  const native = isNativeApp();
  const apkPath = update?.apkUrl || '/downloads/fastprava-android.apk';
  const apkAbsolute = apkPath.startsWith('http') ? apkPath : `${serverOrigin()}${apkPath}`;

  const dismiss = () => {
    dismissedStorage()?.setItem(DISMISSED_KEY, update?.version || 'sw-update');
    setUpdate(null);
    setSwDetected(false);
  };

  const applyUpdate = async () => {
    if (native) {
      window.location.href = apkAbsolute;
      return;
    }
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // fall through to reload anyway
    }
    window.location.href = `${window.location.pathname}?update=${update?.version || 'sw'}`;
  };

  return (
    <div className="fixed inset-x-4 bottom-4 z-[80] sm:left-auto sm:right-4 sm:w-[360px]">
      <div className="relative overflow-hidden rounded-2xl border border-emerald-500/40 bg-slate-900 text-white shadow-2xl shadow-black/50">
        <div className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-emerald-500/25 blur-2xl" />
        <button
          type="button"
          onClick={dismiss}
          aria-label={tx('Yopish', 'Закрыть', 'Close')}
          className="absolute right-2.5 top-2.5 z-10 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="relative flex gap-3 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
            {native ? <Smartphone className="h-5 w-5" /> : <RefreshCw className="h-5 w-5" />}
          </span>
          <div className="min-w-0 pr-4">
            <p className="text-sm font-extrabold">
              {tx('Yangi versiya mavjud!', 'Доступна новая версия!', 'A new version is available!')}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-slate-400">
              v{APP_VERSION} → v{update?.version || tx('yangi', 'новая', 'new')}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              {native
                ? tx(
                    'Ilova yangilandi. Yangi versiyani o‘rnatish uchun APK faylni yuklab oling.',
                    'Приложение обновлено. Скачайте новый APK для установки.',
                    'The app was updated. Download the new APK to install it.',
                  )
                : tx(
                    'Sayt yangilandi. Yangi versiyani hozir oching.',
                    'Сайт обновлён. Откройте новую версию сейчас.',
                    'The site was updated. Open the new version now.',
                  )}
            </p>
          </div>
        </div>

        <div className="relative flex gap-2 px-4 pb-4">
          <button
            type="button"
            onClick={applyUpdate}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400"
          >
            {native ? <Download className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
            {native
              ? tx('APK yuklab olish', 'Скачать APK', 'Download APK')
              : tx('Hozir yangilash', 'Обновить сейчас', 'Update now')}
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-slate-300 transition hover:bg-white/10"
          >
            {tx('Keyinroq', 'Позже', 'Later')}
          </button>
        </div>
      </div>
    </div>
  );
};
