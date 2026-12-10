import React, { useEffect, useState } from 'react';
import apiClient from '../api/client';

export const SupportImage: React.FC<{ url: string | null; alt: string; className?: string }> = ({ url, alt, className }) => {
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!url) {
      setImageUrl(null);
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;
    apiClient.get(url, { responseType: 'blob' }).then(({ data }) => {
      if (cancelled) return;
      objectUrl = URL.createObjectURL(data);
      setImageUrl(objectUrl);
    }).catch(() => setImageUrl(null));

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url]);

  if (!url || !imageUrl) return null;

  return (
    <a href={imageUrl} target="_blank" rel="noreferrer" className="block pt-1">
      <img loading="lazy" decoding="async" src={imageUrl} alt={alt} className={className || 'max-h-64 max-w-full rounded-xl border border-slate-200 object-contain'} />
    </a>
  );
};
