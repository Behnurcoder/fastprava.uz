import React, { useEffect, useRef, useState } from 'react';

type Props = {
  src: string;
  alt: string;
  fallback: string;
};

/**
 * Premium 3D-style vehicle showcase: soft studio glow, floor pedestal and a
 * subtle reflection. Turns once every 6 seconds and can be dragged to rotate.
 */
export const RotatingVehicle: React.FC<Props> = ({ src, alt, fallback }) => {
  const spinRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const angle = useRef(0);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startAngle = useRef(0);
  const [failed, setFailed] = useState(false);

  const apply = (deg: number) => {
    if (spinRef.current) {
      spinRef.current.style.transform = `rotateX(-6deg) rotateY(${deg}deg)`;
    }
    if (shadowRef.current) {
      const facing = Math.abs(Math.cos((deg * Math.PI) / 180));
      shadowRef.current.style.transform = `translateX(-50%) scaleX(${0.5 + facing * 0.5})`;
      shadowRef.current.style.opacity = String(0.18 + facing * 0.16);
    }
  };

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      // 360 degrees in 6000 ms
      if (!dragging.current) angle.current = (angle.current + dt * 0.06) % 360;
      apply(angle.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const handleDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragging.current = true;
    startX.current = event.clientX;
    startAngle.current = angle.current;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    angle.current = startAngle.current + (event.clientX - startX.current) * 0.7;
    apply(angle.current);
  };

  const handleUp = () => {
    dragging.current = false;
  };

  return (
    <div
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onLostPointerCapture={handleUp}
      className="relative h-28 w-36 shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ perspective: '600px' }}
      title={alt}
    >
      {/* studio glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-32 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400/25 blur-2xl dark:bg-sky-500/20" aria-hidden="true" />
      {/* floor shadow / pedestal */}
      <div
        ref={shadowRef}
        className="pointer-events-none absolute bottom-0.5 left-1/2 h-3 w-28 rounded-full bg-slate-900/30 blur-md"
        aria-hidden="true"
      />
      {failed ? (
        <span className="relative flex h-full w-full items-center justify-center text-4xl" aria-hidden="true">{fallback}</span>
      ) : (
        <div ref={spinRef} className="relative h-full w-full will-change-transform" style={{ transformStyle: 'preserve-3d' }}>
          <img
            src={src}
            alt={alt}
            draggable={false}
            onError={() => setFailed(true)}
            className="relative h-full w-full object-contain drop-shadow-2xl"
            style={{ backfaceVisibility: 'visible' }}
          />
          <img
            src={src}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none absolute inset-0 h-full w-full scale-y-[-1] object-contain opacity-20 blur-[2px] [mask-image:linear-gradient(to_bottom,transparent_45%,black_100%)]"
          />
        </div>
      )}
    </div>
  );
};
