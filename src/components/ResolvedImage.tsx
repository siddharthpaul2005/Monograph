import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { getCachedMediaUrl, isMediaRef, resolveMediaUrl } from '../lib/mediaService';

interface ResolvedImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackText?: string;
}

export const ResolvedImage: React.FC<ResolvedImageProps> = ({
  src,
  alt,
  className = '',
  fallbackText = 'Image unavailable',
}) => {
  const [resolved, setResolved] = useState<string>(() => getCachedMediaUrl(src) ?? '');
  const [loading, setLoading] = useState<boolean>(() => isMediaRef(src) && !getCachedMediaUrl(src));
  const [broken, setBroken] = useState<boolean>(false);

  useEffect(() => {
    setBroken(false);
    if (!src) {
      setResolved('');
      setLoading(false);
      return;
    }
    if (!isMediaRef(src)) {
      setResolved(src);
      setLoading(false);
      return;
    }
    const cached = getCachedMediaUrl(src);
    if (cached) {
      setResolved(cached);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    resolveMediaUrl(src)
      .then((dataUrl) => {
        if (!active) return;
        setResolved(dataUrl);
        if (!dataUrl) setBroken(true);
      })
      .catch(() => {
        if (active) setBroken(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [src]);

  if (loading) {
    return (
      <div
        className={`aspect-[16/9] w-full rounded-xl bg-zinc-200/70 dark:bg-zinc-800/70 animate-pulse ${className}`}
        aria-label="Loading image"
      />
    );
  }

  if (broken || !resolved) {
    return (
      <div className="aspect-[16/9] rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 flex flex-col items-center justify-center text-zinc-500 p-6">
        <ImageOff className="w-6 h-6 mb-2" />
        <span className="text-xs">{fallbackText}</span>
      </div>
    );
  }

  return (
    <img
      src={resolved}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className={className}
    />
  );
};
