import React, { useEffect, useRef, useState } from 'react';

type Props = {
  src: string;
  alt: string;
  fallback: string;
};

/**
 * Small showcase for a vehicle cut-out: it turns one full circle every 6
 * seconds and can also be grabbed and turned with mouse or touch.
 */
export const RotatingVehicle: React.FC<Props> = ({ src, alt, fallback }) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const angle = useRef(0);
  const dragging = useRef(false);
  const startX = useRef(0);
  const startAngle = useRef(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100);
      last = now;
      // 360 degrees in 6000 ms
      if (!dragging.current) angle.current = (angle.current + dt * 0.06) % 360;
      if (imgRef.current) imgRef.current.style.transform = `rotateY(${angle.current}deg)`;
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
    if (imgRef.current) imgRef.current.style.transform = `rotateY(${angle.current}deg)`;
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
      className="relative h-24 w-32 shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
      style={{ perspective: '700px' }}
      title={alt}
    >
      {failed ? (
        <span className="flex h-full w-full items-center justify-center text-4xl" aria-hidden="true">{fallback}</span>
      ) : (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-contain drop-shadow-lg will-change-transform"
        />
      )}
    </div>
  );
};
