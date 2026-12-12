import React, { useState } from 'react';

type Props = {
  src: string;
  alt: string;
  fallback: string;
};

/**
 * Real vehicle photo on a soft studio backdrop with a floor shadow.
 * Zooms in slightly when its card is hovered (the card needs `group`).
 */
export const VehiclePhoto: React.FC<Props> = ({ src, alt, fallback }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="relative flex h-44 w-full items-end justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-100 to-white dark:from-slate-800 dark:to-slate-900">
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-32 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300/25 blur-3xl dark:bg-sky-500/15" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-3 left-1/2 h-4 w-3/4 -translate-x-1/2 rounded-full bg-slate-900/25 blur-md" aria-hidden="true" />
      {failed ? (
        <span className="relative mb-8 text-6xl" aria-hidden="true">{fallback}</span>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
          className="relative mb-2 h-40 w-full select-none object-contain drop-shadow-xl transition-transform duration-500 ease-out group-hover:scale-105"
        />
      )}
    </div>
  );
};
