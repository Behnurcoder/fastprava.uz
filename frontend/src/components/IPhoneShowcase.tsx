import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  Bell, BookOpen, ChevronRight, FileText, Home, Play, RotateCw,
  ShieldCheck, Signal, User, Wifi, BatteryFull, Award, MoveHorizontal,
} from 'lucide-react';

/**
 * iPhone 18 Pro showcase with drag-to-rotate 3D animation.
 * - Drag (mouse or touch) spins the phone, with inertia on release.
 * - When idle it gently sways and floats.
 * - The back side has a camera module, like a real Pro model.
 */
export const IPhoneShowcase: React.FC = () => {
  const { language } = useLanguage();
  const tx = (uz: string, ru: string, en: string) =>
    language === 'ru' ? ru : language === 'en' ? en : uz;

  const rotatorRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    rotX: 4,
    rotY: -14,
    velX: 0,
    velY: 0,
    resetting: false,
  });

  useEffect(() => {
    let raf = 0;
    const clampX = (v: number) => Math.max(-32, Math.min(32, v));

    const loop = (t: number) => {
      const s = dragRef.current;
      if (!s.dragging) {
        if (s.resetting) {
          const targetY = Math.round(s.rotY / 360) * 360 - 12;
          s.rotY += (targetY - s.rotY) * 0.09;
          s.rotX += (4 - s.rotX) * 0.09;
          if (Math.abs(targetY - s.rotY) < 0.4 && Math.abs(4 - s.rotX) < 0.4) {
            s.resetting = false;
          }
        } else {
          // inertia after a flick
          s.rotY += s.velY;
          s.rotX = clampX(s.rotX + s.velX);
          s.velY *= 0.94;
          s.velX *= 0.9;

          // ease back into the gentle idle sway
          if (Math.abs(s.velY) < 0.05 && Math.abs(s.velX) < 0.05) {
            const baseY = Math.sin(t / 2800) * 16 - 12;
            const targetY = baseY + Math.round((s.rotY - baseY) / 360) * 360;
            const targetX = Math.cos(t / 3400) * 5 + 3;
            s.rotY += (targetY - s.rotY) * 0.035;
            s.rotX += (targetX - s.rotX) * 0.05;
          }
        }
      }
      if (rotatorRef.current) {
        rotatorRef.current.style.transform = `rotateX(${s.rotX.toFixed(2)}deg) rotateY(${s.rotY.toFixed(2)}deg)`;
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragRef.current;
    s.dragging = true;
    s.resetting = false;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.velX = 0;
    s.velY = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = dragRef.current;
    if (!s.dragging) return;
    const dx = e.clientX - s.lastX;
    const dy = e.clientY - s.lastY;
    s.lastX = e.clientX;
    s.lastY = e.clientY;
    s.rotY += dx * 0.45;
    s.rotX = Math.max(-32, Math.min(32, s.rotX - dy * 0.3));
    s.velY = Math.max(-22, Math.min(22, dx * 0.45));
    s.velX = Math.max(-6, Math.min(6, -dy * 0.3));
  };

  const endDrag = () => {
    dragRef.current.dragging = false;
  };

  const resetView = () => {
    const s = dragRef.current;
    s.velX = 0;
    s.velY = 0;
    s.resetting = true;
  };

  const menuItems = [
    { icon: BookOpen, tile: 'bg-blue-50 text-blue-600', label: tx('Darslar', 'Уроки', 'Lessons') },
    { icon: FileText, tile: 'bg-indigo-50 text-indigo-600', label: tx('Testlar', 'Тесты', 'Tests') },
    { icon: Play, tile: 'bg-rose-50 text-rose-600', label: tx('Video darslar', 'Видеоуроки', 'Video lessons') },
    { icon: ShieldCheck, tile: 'bg-amber-50 text-amber-600', label: tx("Yo'l belgilari", 'Дорожные знаки', 'Road signs') },
    { icon: Award, tile: 'bg-emerald-50 text-emerald-600', label: tx('Natijalarim', 'Мои результаты', 'My results') },
  ];

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/20 blur-3xl" />

      {/* model badge */}
      <div className="pointer-events-none absolute -left-2 top-16 z-20 hidden sm:flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-2 text-[10px] font-extrabold text-slate-700 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/90 dark:text-slate-200">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        iPhone 18 Pro · Titanium
      </div>
      <div className="pointer-events-none absolute -right-2 bottom-28 z-20 hidden sm:flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white/90 px-3 py-2 text-[10px] font-extrabold text-brand-700 shadow-xl backdrop-blur dark:border-brand-500/30 dark:bg-slate-900/90 dark:text-brand-300">
        <RotateCw className="h-3.5 w-3.5" />
        {tx("Tortib aylantiring", 'Тяните, чтобы вращать', 'Drag to rotate')}
      </div>

      {/* floating wrapper */}
      <div className="iphone-float relative z-10" style={{ perspective: '1300px' }}>
        <div
          role="img"
          aria-label={tx("iPhone 18 Pro'da FastPrava ilovasi — telefonni tortib aylantirish mumkin", 'Приложение FastPrava на iPhone 18 Pro — телефон можно вращать', 'FastPrava app on iPhone 18 Pro — drag to rotate the phone')}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className="cursor-grab touch-pan-y active:cursor-grabbing"
          style={{ touchAction: 'pan-y' }}
        >
          <div
            ref={rotatorRef}
            className="relative h-[560px] w-[262px] sm:h-[600px] sm:w-[284px]"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {/* side buttons */}
            <div className="absolute -left-[2.5px] top-[104px] h-7 w-[3px] rounded-l-md bg-slate-500" style={{ transform: 'translateZ(-1px)' }} />
            <div className="absolute -left-[2.5px] top-[146px] h-12 w-[3px] rounded-l-md bg-slate-500" style={{ transform: 'translateZ(-1px)' }} />
            <div className="absolute -left-[2.5px] top-[204px] h-12 w-[3px] rounded-l-md bg-slate-500" style={{ transform: 'translateZ(-1px)' }} />
            <div className="absolute -right-[2.5px] top-[160px] h-20 w-[3px] rounded-r-md bg-slate-500" style={{ transform: 'translateZ(-1px)' }} />

            {/* FRONT */}
            <div
              className="absolute inset-0 rounded-[3.1rem] p-[9px] shadow-2xl shadow-slate-900/40"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                background: 'linear-gradient(145deg,#e8e8eb 0%,#9a9aa1 28%,#f2f2f4 52%,#8a8a91 76%,#d9d9de 100%)',
                transform: 'translateZ(1px)',
              }}
            >
              <div className="h-full w-full rounded-[2.55rem] bg-black p-[5px]">
                <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[2.25rem] bg-white text-slate-900">
                  {/* Dynamic Island */}
                  <div className="absolute left-1/2 top-2 z-30 flex h-[22px] w-[86px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-2">
                    <span className="h-2 w-2 rounded-full bg-slate-800 ring-1 ring-slate-700" />
                  </div>

                  {/* status bar */}
                  <div className="z-20 flex items-center justify-between px-5 pt-2.5 text-[10px] font-bold text-slate-900">
                    <span className="w-10">9:41</span>
                    <span className="flex items-center gap-1">
                      <Signal className="h-3 w-3" />
                      <Wifi className="h-3 w-3" />
                      <BatteryFull className="h-3.5 w-3.5" />
                    </span>
                  </div>

                  {/* header */}
                  <div className="flex items-center gap-2.5 px-4 pt-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-indigo-600 text-xs font-black text-white shadow">
                      JK
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-extrabold leading-tight">Jasur Karimov</p>
                      <p className="text-[9px] font-semibold text-slate-400">{tx("O'quvchi · B toifa", 'Ученик · Категория B', 'Student · Category B')}</p>
                    </div>
                    <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                      <Bell className="h-4 w-4" />
                      <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500" />
                    </div>
                  </div>

                  {/* stats */}
                  <div className="px-4 pt-4">
                    <p className="text-[12px] font-extrabold">{tx('Davomat statistikasi', 'Статистика посещаемости', 'Attendance statistics')}</p>
                    <div className="mt-2 flex items-end justify-between">
                      <div>
                        <p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">{tx('Boshlanish', 'Начало', 'Start')}</p>
                        <p className="text-[11px] font-extrabold">01.09.2026</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[8px] font-semibold uppercase tracking-wide text-slate-400">{tx('Hozirgi sana', 'Сегодня', 'Today')}</p>
                        <p className="text-[11px] font-extrabold">08.12.2026</p>
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full w-[92%] rounded-full bg-emerald-500" />
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[8px] font-semibold text-slate-400">
                      <span>2 {tx("ta dars o'tilgan", 'занятий пройдено', 'lessons completed')}</span>
                      <span className="text-emerald-600 font-extrabold">92%</span>
                    </div>
                    <button type="button" className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 py-2.5 text-[11px] font-extrabold text-white shadow-lg shadow-emerald-500/30">
                      <Play className="h-3.5 w-3.5" />
                      {tx('Testni boshlash', 'Начать тест', 'Start the test')}
                    </button>
                  </div>

                  {/* sections */}
                  <p className="px-4 pt-4 text-[12px] font-extrabold">{tx("Bo'limlar", 'Разделы', 'Sections')}</p>
                  <div className="flex-1 space-y-1 px-3 pt-2">
                    {menuItems.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div key={item.label} className="flex items-center gap-2.5 rounded-xl px-1.5 py-[7px] hover:bg-slate-50">
                          <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${item.tile}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                          <span className="flex-1 text-[12px] font-bold text-slate-700">{item.label}</span>
                          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
                        </div>
                      );
                    })}
                  </div>

                  {/* bottom nav */}
                  <div className="relative z-20 flex items-center justify-around border-t border-slate-100 bg-white px-2 pb-4 pt-2">
                    <div className="flex flex-col items-center gap-0.5 text-brand-600">
                      <Home className="h-[18px] w-[18px]" />
                      <span className="text-[8px] font-extrabold">{tx('Asosiy', 'Главная', 'Home')}</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 text-slate-400">
                      <BookOpen className="h-[18px] w-[18px]" />
                      <span className="text-[8px] font-bold">{tx('Darslar', 'Уроки', 'Lessons')}</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 text-slate-400">
                      <Award className="h-[18px] w-[18px]" />
                      <span className="text-[8px] font-bold">{tx('Natija', 'Итоги', 'Results')}</span>
                    </div>
                    <div className="flex flex-col items-center gap-0.5 text-slate-400">
                      <User className="h-[18px] w-[18px]" />
                      <span className="text-[8px] font-bold">{tx('Profil', 'Профиль', 'Profile')}</span>
                    </div>
                    <div className="absolute bottom-1 left-1/2 h-1 w-24 -translate-x-1/2 rounded-full bg-slate-900" />
                  </div>

                  {/* glass glare */}
                  <div className="pointer-events-none absolute inset-0 z-40 bg-gradient-to-br from-white/12 via-transparent to-transparent" />
                </div>
              </div>
            </div>

            {/* BACK — 1:1 like a real iPhone 18 Pro rear panel */}
            <div
              className="absolute inset-0 rounded-[3.1rem] p-[9px] shadow-2xl shadow-slate-900/40"
              style={{
                backfaceVisibility: 'hidden',
                WebkitBackfaceVisibility: 'hidden',
                background: 'linear-gradient(145deg,#e8e8eb 0%,#9a9aa1 28%,#f2f2f4 52%,#8a8a91 76%,#d9d9de 100%)',
                transform: 'rotateY(180deg) translateZ(1px)',
              }}
            >
              <div
                className="relative h-full w-full overflow-hidden rounded-[2.55rem]"
                style={{
                  background: 'linear-gradient(155deg,#eef0f2 0%,#cfd2d6 32%,#e8eaed 58%,#b9bdc3 82%,#dfe2e5 100%)',
                  boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.9), inset 0 -1px 3px rgba(90,95,105,0.35)',
                }}
              >
                {/* diagonal glass sheen */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/35 via-transparent to-slate-900/5" />

                {/* camera plateau */}
                <div
                  className="absolute left-4 top-4 h-[128px] w-[128px] rounded-[2rem]"
                  style={{
                    background: 'linear-gradient(150deg,rgba(255,255,255,0.55) 0%,rgba(200,204,209,0.45) 55%,rgba(165,169,175,0.5) 100%)',
                    boxShadow: '0 10px 22px rgba(70,76,86,0.28), inset 0 1px 1px rgba(255,255,255,0.85), inset 0 -1px 2px rgba(90,95,105,0.30)',
                  }}
                >
                  {[
                    { left: 14, top: 14 },
                    { right: 14, top: 14 },
                    { left: 14, bottom: 14 },
                  ].map((pos, i) => (
                    <div
                      key={i}
                      className="absolute flex h-[46px] w-[46px] items-center justify-center rounded-full"
                      style={{
                        ...pos,
                        background: 'conic-gradient(from 210deg,#f4f5f6,#8f949b,#e8eaec,#7d828a,#f4f5f6)',
                        boxShadow: '0 4px 10px rgba(60,66,76,0.45), inset 0 1px 1px rgba(255,255,255,0.9)',
                      }}
                    >
                      <div className="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-slate-950 shadow-inner ring-1 ring-black/60">
                        <div className="relative h-[19px] w-[19px] rounded-full bg-black ring-2 ring-slate-700">
                          <span className="absolute left-[3px] top-[3px] h-[5px] w-[5px] rounded-full bg-sky-300/70" />
                          <span className="absolute bottom-[2px] right-[3px] h-[3px] w-[3px] rounded-full bg-indigo-300/50" />
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* flash + LiDAR inside plateau */}
                  <div className="absolute bottom-[22px] right-[24px] h-[15px] w-[15px] rounded-full bg-amber-100 shadow-inner ring-1 ring-white/80" />
                  <div className="absolute bottom-[44px] right-[27px] h-[9px] w-[9px] rounded-full bg-slate-800/85 ring-1 ring-white/60" />
                </div>

                {/* mic hole + flash on body, right of plateau */}
                <div className="absolute right-6 top-8 h-[6px] w-[6px] rounded-full bg-slate-500/70" />
                <div className="absolute right-[22px] top-[52px] h-[13px] w-[13px] rounded-full bg-amber-50 shadow ring-1 ring-white/80" />

                {/* logo — centre glass mark */}
                <div className="absolute inset-x-0 top-[38%] flex flex-col items-center">
                  <img
                    src="/logo.jpg"
                    alt="FASTPRAVA.UZ"
                    className="h-14 w-14 rounded-[16px] bg-white/85 object-contain p-1.5 shadow-md ring-1 ring-white/70"
                  />
                  <p className="mt-3 text-[13px] font-black tracking-[0.28em] text-slate-600/90">FASTPRAVA</p>
                  <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.32em] text-slate-500/90">iPhone 18 Pro</p>
                </div>

                {/* regulatory print */}
                <div className="absolute inset-x-0 bottom-5 text-center">
                  <p className="text-[7px] font-semibold tracking-[0.18em] text-slate-500/80">FASTPRAVA.UZ · TITANIUM</p>
                  <p className="mt-1 text-[6px] font-medium tracking-wider text-slate-400/90">
                    Model A3771 · Designed for drivers · Assembled in Uzbekistan
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ground shadow */}
      <div className="mt-6 h-5 w-52 rounded-[50%] bg-slate-900/25 blur-md dark:bg-black/60" />

      {/* hint + reset */}
      <div className="mt-4 flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400">
          <MoveHorizontal className="h-4 w-4" />
          {tx("Tortib aylantiring", 'Тяните, чтобы вращать', 'Drag to rotate')}
        </span>
        <button
          type="button"
          onClick={resetView}
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <RotateCw className="h-3.5 w-3.5" />
          {tx('Orqaga qaytarish', 'Сбросить вид', 'Reset view')}
        </button>
      </div>
    </div>
  );
};
