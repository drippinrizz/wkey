'use client';
import { useEffect, useRef, useState } from 'react';

/** Small preview thumbnail that degrades to a placeholder when the image is missing. */
export function Thumb({ src, className = 'h-9 w-14' }: { src: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // the error can fire before hydration attaches onError — check once mounted
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setBroken(true);
  }, [src]);
  return (
    <div className={`checker grid shrink-0 place-items-center overflow-hidden rounded-xs border border-line ${className}`}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={img} src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <span className="font-mono text-[9px] text-mute-2">no img</span>
      )}
    </div>
  );
}
