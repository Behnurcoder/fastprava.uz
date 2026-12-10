// Draws the FastPrava mobile app onto a canvas that becomes the texture of
// the 3D phone's display. Layout is in points (400 x 896, like a Pro Max
// screen) and scaled to the canvas size.
import { createElement, type ComponentType } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import {
  Award, Bell, BookOpen, ChevronRight, FileText, Home, Play, ShieldCheck, User,
  type LucideProps,
} from 'lucide-react';

export type ScreenLanguage = 'uz' | 'ru' | 'en';

const PT_W = 400;
const PT_H = 896;
const BRAND = '#2563eb';
const INK = '#0f172a';
const MUTED = '#94a3b8';

type Icon = ComponentType<LucideProps>;

/** Render a lucide icon to an image so it can be drawn on a canvas. */
const iconCache = new Map<string, Promise<HTMLImageElement>>();
function iconImage(icon: Icon, color: string, strokeWidth = 2): Promise<HTMLImageElement> {
  const key = `${icon.displayName ?? icon.name}|${color}|${strokeWidth}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const host = document.createElement('div');
    const root = createRoot(host);
    flushSync(() => {
      root.render(createElement(icon, { size: 96, color, strokeWidth }));
    });
    const svg = host.innerHTML.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
    root.unmount();
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
  iconCache.set(key, promise);
  return promise;
}

const copy = {
  uz: {
    role: "O'quvchi · B toifa",
    prep: 'Imtihonga tayyorgarlik',
    tests: 'Testlar',
    correct: "To'g'ri",
    lessons: 'Darslar',
    ready: 'Tayyorlik darajasi',
    start: 'Testni boshlash',
    sections: "Bo'limlar",
    menu: ['Darslar', 'Testlar', 'Video darslar', "Yo'l belgilari", 'Natijalarim'],
    nav: ['Asosiy', 'Darslar', 'Natija', 'Profil'],
  },
  ru: {
    role: 'Ученик · Категория B',
    prep: 'Подготовка к экзамену',
    tests: 'Тесты',
    correct: 'Верно',
    lessons: 'Уроки',
    ready: 'Готовность',
    start: 'Начать тест',
    sections: 'Разделы',
    menu: ['Уроки', 'Тесты', 'Видеоуроки', 'Дорожные знаки', 'Мои результаты'],
    nav: ['Главная', 'Уроки', 'Итоги', 'Профиль'],
  },
  en: {
    role: 'Student · Category B',
    prep: 'Exam preparation',
    tests: 'Tests',
    correct: 'Correct',
    lessons: 'Lessons',
    ready: 'Readiness',
    start: 'Start the test',
    sections: 'Sections',
    menu: ['Lessons', 'Tests', 'Video lessons', 'Road signs', 'My results'],
    nav: ['Home', 'Lessons', 'Results', 'Profile'],
  },
} as const;

const MENU: Array<{ icon: Icon; tile: string; color: string }> = [
  { icon: BookOpen, tile: '#eff6ff', color: '#2563eb' },
  { icon: FileText, tile: '#eef2ff', color: '#4f46e5' },
  { icon: Play, tile: '#fff1f2', color: '#e11d48' },
  { icon: ShieldCheck, tile: '#fffbeb', color: '#d97706' },
  { icon: Award, tile: '#ecfdf5', color: '#059669' },
];
const NAV: Icon[] = [Home, BookOpen, Award, User];

function fontStack(): string {
  return getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
}

/**
 * Paint the app screen. Returns after the icons are drawn; the canvas is
 * usable (text only) right away, so callers can show it immediately and
 * refresh the texture when the promise resolves.
 */
export async function paintScreen(
  canvas: HTMLCanvasElement,
  language: ScreenLanguage,
  onProgress?: () => void,
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const t = copy[language] ?? copy.uz;
  const family = fontStack();
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;

  const drawBase = () => {
    ctx.setTransform(canvas.width / PT_W, 0, 0, canvas.height / PT_H, 0, 0);
    ctx.textBaseline = 'alphabetic';

    // background
    const bg = ctx.createLinearGradient(0, 0, 0, PT_H);
    bg.addColorStop(0, '#f8fafc');
    bg.addColorStop(1, '#ffffff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, PT_W, PT_H);

    // status bar
    ctx.fillStyle = INK;
    ctx.font = font(600, 16);
    ctx.fillText('9:41', 40, 42);
    // signal
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.roundRect(300 + i * 5.5, 40 - (4 + i * 2.6), 3.6, 4 + i * 2.6, 1);
      ctx.fill();
    }
    // wifi
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    for (const r of [3, 7, 11]) {
      ctx.beginPath();
      ctx.arc(334, 41, r, Math.PI * 1.25, Math.PI * 1.75);
      ctx.stroke();
    }
    // battery
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.roundRect(350, 30, 25, 12, 3.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.roundRect(352, 32, 19, 8, 2);
    ctx.fill();
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.roundRect(376, 34, 2, 4.5, 1);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Dynamic Island
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.roundRect(PT_W / 2 - 62, 13, 124, 36, 18);
    ctx.fill();
    const lens = ctx.createRadialGradient(237, 29, 1, 238, 31, 7);
    lens.addColorStop(0, '#3b3f8a');
    lens.addColorStop(0.5, '#0d0e1f');
    lens.addColorStop(1, '#050507');
    ctx.fillStyle = lens;
    ctx.beginPath();
    ctx.arc(238, 31, 6.5, 0, Math.PI * 2);
    ctx.fill();

    // header: avatar, name, bell
    const av = ctx.createLinearGradient(20, 80, 68, 128);
    av.addColorStop(0, '#3b82f6');
    av.addColorStop(1, '#4f46e5');
    ctx.fillStyle = av;
    ctx.beginPath();
    ctx.arc(44, 104, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = font(800, 15);
    ctx.textAlign = 'center';
    ctx.fillText('JK', 44, 109.5);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = font(800, 18);
    ctx.fillText('Jasur Karimov', 80, 101);
    ctx.fillStyle = MUTED;
    ctx.font = font(600, 12.5);
    ctx.fillText(t.role, 80, 121);
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(354, 104, 21, 0, Math.PI * 2);
    ctx.fill();

    // exam preparation card
    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.08)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.roundRect(20, 150, 360, 186, 22);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#eef2f7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(20, 150, 360, 186, 22);
    ctx.stroke();

    ctx.fillStyle = INK;
    ctx.font = font(800, 16);
    ctx.fillText(t.prep, 38, 182);

    const stats: Array<[string, string, string]> = [
      ['128', t.tests, '#2563eb'],
      ['92%', t.correct, '#059669'],
      ['24/30', t.lessons, '#7c3aed'],
    ];
    stats.forEach(([value, label, color], i) => {
      const x = 38 + i * 116;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(x, 198, 104, 62, 14);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.font = font(800, 20);
      ctx.fillText(value, x + 12, 228);
      ctx.fillStyle = MUTED;
      ctx.font = font(700, 11);
      ctx.fillText(label.toUpperCase(), x + 12, 247);
    });

    ctx.fillStyle = '#64748b';
    ctx.font = font(700, 12);
    ctx.fillText(t.ready, 38, 290);
    ctx.fillStyle = '#059669';
    ctx.font = font(800, 12);
    ctx.textAlign = 'right';
    ctx.fillText('86%', 362, 290);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef2f7';
    ctx.beginPath();
    ctx.roundRect(38, 302, 324, 10, 5);
    ctx.fill();
    const bar = ctx.createLinearGradient(38, 0, 362, 0);
    bar.addColorStop(0, '#34d399');
    bar.addColorStop(1, '#059669');
    ctx.fillStyle = bar;
    ctx.beginPath();
    ctx.roundRect(38, 302, 324 * 0.86, 10, 5);
    ctx.fill();

    // start test button
    ctx.save();
    ctx.shadowColor = 'rgba(16,185,129,0.35)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    const btn = ctx.createLinearGradient(20, 0, 380, 0);
    btn.addColorStop(0, '#10b981');
    btn.addColorStop(1, '#059669');
    ctx.fillStyle = btn;
    ctx.beginPath();
    ctx.roundRect(20, 356, 360, 56, 18);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#fff';
    ctx.font = font(800, 17);
    ctx.textAlign = 'center';
    ctx.fillText(t.start, PT_W / 2 + 14, 390);
    ctx.textAlign = 'left';

    // sections
    ctx.fillStyle = INK;
    ctx.font = font(800, 16);
    ctx.fillText(t.sections, 24, 450);
    t.menu.forEach((label, i) => {
      const y = 466 + i * 62;
      ctx.fillStyle = MENU[i].tile;
      ctx.beginPath();
      ctx.roundRect(24, y, 44, 44, 13);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.font = font(700, 16);
      ctx.fillText(label, 84, y + 28);
    });

    // bottom navigation
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 790, PT_W, PT_H - 790);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 790, PT_W, 1);
    t.nav.forEach((label, i) => {
      const cx = 50 + i * 100;
      ctx.fillStyle = i === 0 ? BRAND : MUTED;
      ctx.font = font(i === 0 ? 800 : 700, 11);
      ctx.textAlign = 'center';
      ctx.fillText(label, cx, 848);
      ctx.textAlign = 'left';
    });
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(PT_W / 2 - 67, 874, 134, 5, 2.5);
    ctx.fill();
  };

  await document.fonts?.ready;
  drawBase();
  onProgress?.();

  // icons
  const draws: Array<Promise<void>> = [];
  const put = (icon: Icon, color: string, x: number, y: number, size: number, stroke = 2) => {
    draws.push(iconImage(icon, color, stroke).then((img) => {
      ctx.setTransform(canvas.width / PT_W, 0, 0, canvas.height / PT_H, 0, 0);
      ctx.drawImage(img, x, y, size, size);
    }));
  };
  put(Bell, '#475569', 343, 93, 22);
  MENU.forEach((m, i) => {
    const y = 466 + i * 62;
    put(m.icon, m.color, 34, y + 10, 24);
    put(ChevronRight, '#cbd5e1', 350, y + 12, 20);
  });
  ctx.font = font(800, 17);
  put(Play, '#ffffff', PT_W / 2 + 14 - ctx.measureText(t.start).width / 2 - 28, 374, 20, 2.4);
  NAV.forEach((icon, i) => put(icon, i === 0 ? BRAND : MUTED, 50 + i * 100 - 12, 806, 24));
  await Promise.allSettled(draws);

  // notification dot above the bell icon
  ctx.setTransform(canvas.width / PT_W, 0, 0, canvas.height / PT_H, 0, 0);
  ctx.fillStyle = '#f43f5e';
  ctx.beginPath();
  ctx.arc(362, 96, 4.5, 0, Math.PI * 2);
  ctx.fill();
  onProgress?.();
}
