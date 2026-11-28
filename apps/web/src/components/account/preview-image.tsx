'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Product / template preview. Previews are generated assets and can lag behind new catalog
 * entries, so a missing or broken image falls back to a plain surface with the item's name.
 */
export function PreviewImage({
  src,
  fallbackSrc,
  alt,
  className,
  checker = false,
  fit = 'cover',
}: {
  src: string | null | undefined;
  /** tried when `src` fails to load (e.g. a staged scene render that may not exist) */
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
  checker?: boolean;
  fit?: 'cover' | 'contain';
}) {
  const [attempt, setAttempt] = useState(0);
  const ref = useRef<HTMLImageElement>(null);
  const candidates = [src, fallbackSrc].filter((x): x is string => !!x);
  const current = candidates[attempt];
  const fail = () => setAttempt((a) => a + 1);
  // a server-rendered <img> can fail before hydration attaches onError, so check once mounted
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) fail();
  }, [current]);
  const show = !!current;
  return (
    <div className={cn('relative overflow-hidden rounded-[6px]', checker && show ? 'checker' : 'bg-ink-2', className)}>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- previews may be signed storage URLs
        <img
          key={current}
          ref={ref}
          src={current}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={fail}
          className={cn('absolute inset-0 size-full', fit === 'cover' ? 'object-cover' : 'object-contain')}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-4 text-center" role="img" aria-label={alt}>
          <span className="line-clamp-2 text-[14px] font-medium text-mute">{alt}</span>
        </div>
      )}
    </div>
  );
}
