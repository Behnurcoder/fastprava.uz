import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

type ToastTone = 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const EVENT_NAME = 'fastprava:toast';
const DURATION_MS = 4000;
const ERROR_WORDS = /xato|bo['‘’]lmadi|kerak|kiriting|ошибк|не удалось|должен|введите|error|could not|failed|must|enter /i;

let nextId = 1;

/**
 * Non-blocking replacement for window.alert(). The tone is taken from the
 * message when not given, so existing success/error texts keep their meaning.
 */
export const toast = (message: unknown, tone?: ToastTone) => {
  const text = typeof message === 'string' ? message : String(message ?? '');
  if (!text) return;
  const detail: ToastItem = {
    id: nextId++,
    message: text,
    tone: tone ?? (ERROR_WORDS.test(text) ? 'error' : 'success'),
  };
  window.dispatchEvent(new CustomEvent<ToastItem>(EVENT_NAME, { detail }));
};

export const ToastHost: React.FC = () => {
  const [items, setItems] = useState<ToastItem[]>([]);

  useEffect(() => {
    const onToast = (event: Event) => {
      const item = (event as CustomEvent<ToastItem>).detail;
      setItems((current) => [...current.slice(-3), item]);
      window.setTimeout(() => {
        setItems((current) => current.filter((existing) => existing.id !== item.id));
      }, DURATION_MS);
    };
    window.addEventListener(EVENT_NAME, onToast);
    return () => window.removeEventListener(EVENT_NAME, onToast);
  }, []);

  const dismiss = (id: number) => setItems((current) => current.filter((item) => item.id !== id));

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[120] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-4 sm:items-end">
      {items.map((item) => {
        const isError = item.tone === 'error';
        const Icon = isError ? AlertCircle : CheckCircle2;
        return (
          <div
            key={item.id}
            role={isError ? 'alert' : 'status'}
            className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg animate-[toastIn_0.18s_ease-out] ${
              isError
                ? 'border-red-200 bg-red-50 text-red-900 dark:border-red-900/60 dark:bg-red-950 dark:text-red-100'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950 dark:text-emerald-100'
            }`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${isError ? 'text-red-500' : 'text-emerald-500'}`} />
            <p className="flex-1 whitespace-pre-line">{item.message}</p>
            <button
              type="button"
              onClick={() => dismiss(item.id)}
              aria-label="Yopish"
              className="-mr-1 rounded p-0.5 opacity-60 transition hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
