import React, { useEffect, useRef } from 'react';
import { useLanguage } from '../context/LanguageContext';
import {
  Bell, BookOpen, ChevronRight, FileText, Home, Play, RotateCw,
  ShieldCheck, Signal, User, Wifi, BatteryFull, Award, MoveHorizontal, Apple,
} from 'lucide-react';

// Real iPhone Pro proportions: 71.5 x 149.6 x 8.25 mm, corner radius ~13.7%
// of the width. The body is a true 3D slab: front + back faces plus a titanium
// band built from flat segments that follow the rounded outline.
const PHONE_W = 290;
const PHONE_H = 606;
const PHONE_D = 32;
const PHONE_R = 42;
const CORNER_SEGMENTS = 7;
// Cross-section of the band: rounded edges (dark) into a brushed flat side.
const TITANIUM_BAND =
  'linear-gradient(180deg,#141416 0%,#3d3d43 9%,#77777f 20%,#5d5d64 50%,#6f6f77 80%,#38383d 91%,#121214 100%)';

// Light coming from the top-left, slightly in front of the phone.
const LIGHT = (() => {
  const v = [-0.5, -0.62, 0.6];
  const len = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / len);
})();
const HALF = (() => {
  const v = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
  const len = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / len);
})();

type BandSegment = { x: number; y: number; length: number; angle: number };
const DEG = Math.PI / 180;

const buildBand = (): BandSegment[] => {
  const segments: BandSegment[] = [];
  const W = PHONE_W;
  const H = PHONE_H;
  const R = PHONE_R;
  // straight sides (angle = direction of travel, clockwise)
  segments.push({ x: W / 2, y: 0, length: W - 2 * R + 1, angle: 0 });
  segments.push({ x: W, y: H / 2, length: H - 2 * R + 1, angle: 90 });
  segments.push({ x: W / 2, y: H, length: W - 2 * R + 1, angle: 180 });
  segments.push({ x: 0, y: H / 2, length: H - 2 * R + 1, angle: 270 });
  // rounded corners: [centerX, centerY, start angle]
  const corners: Array<[number, number, number]> = [
    [W - R, R, -90],
    [W - R, H - R, 0],
    [R, H - R, 90],
    [R, R, 180],
  ];
  const step = 90 / CORNER_SEGMENTS;
  const half = (step / 2) * (Math.PI / 180);
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i < CORNER_SEGMENTS; i += 1) {
      const mid = ((start + step * (i + 0.5)) * Math.PI) / 180;
      const r = R * Math.cos(half);
      segments.push({
        x: cx + r * Math.cos(mid),
        y: cy + r * Math.sin(mid),
        length: 2 * R * Math.sin(half) + 1,
        angle: start + step * (i + 0.5) + 90,
      });
    }
  }
  return segments;
};

const BAND_SEGMENTS = buildBand();

// Side controls of an iPhone Pro: Action button and volume keys on the left,
// side button and the flush Camera Control on the right.
const SIDE_BUTTONS: Array<{ side: 'left' | 'right'; top: number; height: number; flush?: boolean }> = [
  { side: 'left', top: 118, height: 30 },
  { side: 'left', top: 172, height: 52 },
  { side: 'left', top: 236, height: 52 },
  { side: 'right', top: 186, height: 82 },
  { side: 'right', top: 372, height: 44, flush: true },
];

/**
 * iPhone 18 Pro showcase with drag-to-rotate 3D animation (real 3D body).
 * - Drag (mouse or touch) spins the phone, with inertia on release.
 * - When idle it gently sways and floats.
 * - The back side has a camera module, like a real Pro model.
 */
export const IPhoneShowcase: React.FC = () => {
  const { language } = useLanguage();
  const tx = (uz: string, ru: string, en: string) =>
    language === 'ru' ? ru : language === 'en' ? en : uz;

  const rotatorRef = useRef<HTMLDivElement>(null);
  const shadeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const glareRef = useRef<HTMLDivElement>(null);
  const backGlareRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({
    dragging: false,
    lastX: 0,
    lastY: 0,
    rotX: 4,
    rotY: -18,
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
          const targetY = Math.round(s.rotY / 360) * 360 - 16;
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
            const baseY = Math.sin(t / 2800) * 15 - 16;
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

      // Lighting: shade every band segment by its outward normal, so the
      // titanium edge catches the light as the phone turns.
      const ca = Math.cos(s.rotX * DEG);
      const sa = Math.sin(s.rotX * DEG);
      const cb = Math.cos(s.rotY * DEG);
      const sb = Math.sin(s.rotY * DEG);
      const shade = (nx: number, ny: number, nz: number) => {
        // CSS rotateX(a) rotateY(b): rotate by Y first, then by X
        const x1 = nx * cb + nz * sb;
        const z1 = -nx * sb + nz * cb;
        const y2 = ny * ca - z1 * sa;
        const z2 = ny * sa + z1 * ca;
        const diffuse = Math.max(0, x1 * LIGHT[0] + y2 * LIGHT[1] + z2 * LIGHT[2]);
        const spec = Math.max(0, x1 * HALF[0] + y2 * HALF[1] + z2 * HALF[2]) ** 24;
        return 0.28 + 0.72 * diffuse + 0.9 * spec;
      };
      BAND_SEGMENTS.forEach((seg, i) => {
        const el = shadeRefs.current[i];
        if (!el) return;
        const n = (seg.angle - 90) * DEG;
        const light = shade(Math.cos(n), Math.sin(n), 0);
        el.style.backgroundColor = light < 1
          ? `rgba(0,0,0,${((1 - light) * 0.78).toFixed(3)})`
          : `rgba(255,255,255,${Math.min(0.55, (light - 1) * 0.9).toFixed(3)})`;
      });

      // Glass reflections slide across the screen and the back as it turns.
      const yaw = ((((s.rotY + 180) % 360) + 360) % 360) - 180;
      if (glareRef.current) {
        glareRef.current.style.transform = `translate3d(${(-yaw * 3.2 - 40).toFixed(1)}px, ${(s.rotX * 4).toFixed(1)}px, 0)`;
        glareRef.current.style.opacity = (0.35 + 0.65 * Math.max(0, shade(0, 0, 1) - 0.28)).toFixed(3);
      }
      if (backGlareRef.current) {
        const backYaw = yaw > 0 ? yaw - 180 : yaw + 180;
        backGlareRef.current.style.transform = `translate3d(${(backYaw * 3.2 - 40).toFixed(1)}px, ${(s.rotX * 4).toFixed(1)}px, 0)`;
      }
      // Ground shadow narrows when the phone is seen edge-on.
      if (shadowRef.current) {
        shadowRef.current.style.transform = `scaleX(${(0.42 + 0.58 * Math.abs(cb)).toFixed(3)})`;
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
        iPhone 18 Pro · Space Black
      </div>
      <div className="pointer-events-none absolute -right-2 bottom-28 z-20 hidden sm:flex items-center gap-1.5 rounded-xl border border-brand-200 bg-white/90 px-3 py-2 text-[10px] font-extrabold text-brand-700 shadow-xl backdrop-blur dark:border-brand-500/30 dark:bg-slate-900/90 dark:text-brand-300">
        <RotateCw className="h-3.5 w-3.5" />
        {tx("Tortib aylantiring", 'Тяните, чтобы вращать', 'Drag to rotate')}
      </div>

      {/* floating wrapper */}
      <div className="iphone-float relative z-10">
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
          {/* scale the fixed-size 3D model down on narrow screens */}
          <div
            className="origin-top scale-[0.86] -mb-[85px] sm:scale-100 sm:mb-0"
            style={{ width: PHONE_W, height: PHONE_H, perspective: '1400px' }}
          >
            <div
              ref={rotatorRef}
              className="relative"
              style={{ width: PHONE_W, height: PHONE_H, transformStyle: 'preserve-3d' }}
            >
              {/* titanium band (the phone's thickness) */}
              {BAND_SEGMENTS.map((seg, i) => (
                <div
                  key={`band-${i}`}
                  className="absolute"
                  style={{
                    left: seg.x - seg.length / 2,
                    top: seg.y - PHONE_D / 2,
                    width: seg.length,
                    height: PHONE_D,
                    background: TITANIUM_BAND,
                    transform: `rotateZ(${seg.angle}deg) rotateX(90deg)`,
                  }}
                >
                  <div
                    ref={(el) => { shadeRefs.current[i] = el; }}
                    className="absolute inset-0"
                  />
                  {/* antenna line, like the real band */}
                  {(i === 0 || i === 2) && (
                    <div className="absolute inset-y-0 left-[22%] w-[3px] bg-[#2a2a2e]/80" />
                  )}
                </div>
              ))}

              {/* side buttons, raised slightly above the band */}
              {SIDE_BUTTONS.map((btn, i) => (
                <div
                  key={`btn-${i}`}
                  className="absolute rounded-[3px]"
                  style={{
                    left: btn.side === 'left' ? -PHONE_D * 0.21 - (btn.flush ? 0.5 : 2.5) : PHONE_W - PHONE_D * 0.21 + (btn.flush ? 0.5 : 2.5),
                    top: btn.top,
                    width: PHONE_D * 0.42,
                    height: btn.height,
                    background: btn.flush
                      ? 'linear-gradient(90deg,#3a3a40,#6c6c74,#3a3a40)'
                      : 'linear-gradient(90deg,#2a2a2e,#9a9aa2 50%,#2a2a2e)',
                    boxShadow: btn.flush ? 'inset 0 0 0 1px rgba(0,0,0,0.5)' : '0 0 1px rgba(0,0,0,0.6)',
                    transform: 'rotateY(90deg)',
                  }}
                />
              ))}

              {/* FRONT: thin titanium rim -> black bezel -> display */}
              <div
                className="absolute inset-0 p-[2.5px]"
                style={{
                  borderRadius: PHONE_R,
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  background: 'linear-gradient(145deg,#8e8e96 0%,#3b3b40 30%,#7a7a82 55%,#2c2c31 80%,#6d6d75 100%)',
                  transform: `translateZ(${PHONE_D / 2}px)`,
                }}
              >
                <div className="h-full w-full bg-black p-[6px]" style={{ borderRadius: PHONE_R - 2.5 }}>
                <div className="relative flex h-full w-full flex-col overflow-hidden rounded-[34px] bg-white text-slate-900">
                  {/* Dynamic Island */}
                  <div className="absolute left-1/2 top-[10px] z-30 flex h-[27px] w-[92px] -translate-x-1/2 items-center justify-end rounded-full bg-black pr-[9px]">
                    <span className="h-[9px] w-[9px] rounded-full bg-[#0b0d1a] ring-1 ring-[#1d2238]" />
                  </div>

                  {/* status bar */}
                  <div className="z-20 flex items-center justify-between pl-[30px] pr-6 pt-[15px] text-[11px] font-semibold tracking-tight text-slate-900">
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
                  <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
                    <div
                      ref={glareRef}
                      className="absolute -inset-y-10 -left-[60%] w-[220%]"
                      style={{
                        background: 'linear-gradient(115deg, rgba(255,255,255,0) 36%, rgba(255,255,255,0.16) 44%, rgba(255,255,255,0.05) 50%, rgba(255,255,255,0) 58%)',
                        willChange: 'transform, opacity',
                      }}
                    />
                  </div>
                </div>
                </div>
              </div>

              {/* BACK: frosted glass inside the titanium rim, camera plateau */}
              <div
                className="absolute inset-0 p-[2.5px]"
                style={{
                  borderRadius: PHONE_R,
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  background: 'linear-gradient(145deg,#8e8e96 0%,#3b3b40 30%,#7a7a82 55%,#2c2c31 80%,#6d6d75 100%)',
                  transform: `rotateY(180deg) translateZ(${PHONE_D / 2}px)`,
                }}
              >
              <div
                className="relative h-full w-full overflow-hidden rounded-[39px]"
                style={{
                  background: 'linear-gradient(160deg,#27272b 0%,#141416 42%,#1e1e21 72%,#101012 100%)',
                  boxShadow: 'inset 0 1px 2px rgba(255,255,255,0.14), inset 0 -2px 6px rgba(0,0,0,0.65)',
                }}
              >
                {/* soft diagonal sheen */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/30" />
                <div
                  ref={backGlareRef}
                  className="pointer-events-none absolute -inset-y-10 -left-[60%] w-[220%]"
                  style={{
                    background: 'linear-gradient(115deg, rgba(255,255,255,0) 38%, rgba(255,255,255,0.09) 46%, rgba(255,255,255,0) 56%)',
                    willChange: 'transform',
                  }}
                />

                {/* full-width camera plateau */}
                <div
                  className="absolute inset-x-3 top-3 h-[150px] rounded-[1.9rem] sm:h-[158px]"
                  style={{
                    background: 'linear-gradient(155deg,#2e2e33 0%,#1b1b1e 55%,#232327 100%)',
                    boxShadow: '0 14px 26px rgba(0,0,0,0.55), inset 0 1px 1px rgba(255,255,255,0.14), inset 0 -2px 5px rgba(0,0,0,0.55)',
                  }}
                >
                  {[
                    { left: 18, top: 18 },
                    { left: 18, bottom: 18 },
                    { left: 84, top: '50%', transform: 'translateY(-50%)' },
                  ].map((pos, i) => (
                    <div
                      key={i}
                      className="absolute flex h-[54px] w-[54px] items-center justify-center rounded-full sm:h-[58px] sm:w-[58px]"
                      style={{
                        ...pos,
                        background: 'conic-gradient(from 210deg,#5a5a61,#17171a,#43434a,#0a0a0b,#5a5a61)',
                        boxShadow: '0 6px 14px rgba(0,0,0,0.65), inset 0 1px 1px rgba(255,255,255,0.22)',
                      }}
                    >
                      <div className="flex h-[41px] w-[41px] items-center justify-center rounded-full bg-black shadow-inner ring-1 ring-white/10 sm:h-[44px] sm:w-[44px]">
                        <div className="relative h-[24px] w-[24px] rounded-full bg-neutral-950 ring-2 ring-neutral-700/80">
                          <span className="absolute left-[4px] top-[4px] h-[6px] w-[6px] rounded-full bg-sky-200/60" />
                          <span className="absolute bottom-[3px] right-[4px] h-[3px] w-[3px] rounded-full bg-indigo-300/50" />
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* flash (top-right) */}
                  <div className="absolute right-[18px] top-[18px] flex h-[22px] w-[22px] items-center justify-center rounded-full shadow-inner ring-1 ring-white/25" style={{ background: 'radial-gradient(circle at 38% 35%,#fdfbf3 0%,#e9e2cd 45%,#b8ad8d 100%)' }}>
                    <span className="h-[7px] w-[7px] rounded-full bg-amber-100/90" />
                  </div>
                  {/* microphone hole */}
                  <div className="absolute right-[26px] top-[56px] h-[6px] w-[6px] rounded-full bg-black ring-1 ring-white/10" />
                  {/* LiDAR (bottom-right) */}
                  <div className="absolute bottom-[18px] right-[18px] h-[22px] w-[22px] rounded-full bg-black shadow-inner ring-1 ring-white/15" />
                </div>

                {/* centre logo — subtle dark mark, like the real thing */}
                <div className="absolute inset-x-0 top-[42%] flex justify-center">
                  <Apple
                    className="h-[74px] w-[74px] text-black/60"
                    fill="currentColor"
                    strokeWidth={0.5}
                    style={{ filter: 'drop-shadow(0 1px 1px rgba(255,255,255,0.10))' }}
                  />
                </div>

                {/* tiny regulatory print */}
                <p className="absolute inset-x-0 bottom-5 text-center text-[7px] font-semibold tracking-[0.22em] text-white/25">
                  FASTPRAVA.UZ · IPHONE 18 PRO
                </p>
              </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ground shadow */}
      <div ref={shadowRef} className="mt-6 h-5 w-52 rounded-[50%] bg-slate-900/25 blur-md dark:bg-black/60" />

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
