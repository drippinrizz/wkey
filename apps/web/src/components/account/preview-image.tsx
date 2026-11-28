'use client';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Product / template preview with a designed fallback (grid + mono label) when the image is missing
 * or fails to load — previews are generated assets and may lag behind new catalog entries.
 */
export function PreviewImage({ src, alt, label, className, checker = false }: { src: string | null | undefined; alt: string; label?: string; className?: string; checker?: boolean }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // a server-rendered <img> can fail before hydration attaches onError — check once mounted
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);
  const show = !!src && !failed;
  return (
    <div className={cn('relative overflow-hidden bg-ink-3', checker && show ? 'checker' : '', className)}>
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- previews may be signed storage URLs
        <img ref={ref} src={src!} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className="absolute inset-0 size-full object-cover" />
      ) : (
        <div className="grid-bg absolute inset-0 flex flex-col justify-between p-3" aria-label={alt} role="img">
          <span className="label text-mute-2">{label ?? 'Preview'}</span>
          <span className="display line-clamp-2 text-2xl text-bone-2/80">{alt}</span>
        </div>
      )}
    </div>
  );
}
