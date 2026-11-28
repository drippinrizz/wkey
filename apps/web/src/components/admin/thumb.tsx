'use client';
import { useState } from 'react';

/** Small preview thumbnail that degrades to a placeholder when the image is missing. */
export function Thumb({ src, className = 'h-9 w-14' }: { src: string | null; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className={`checker grid shrink-0 place-items-center overflow-hidden rounded-xs border border-line ${className}`}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" onError={() => setBroken(true)} />
      ) : (
        <span className="font-mono text-[9px] text-mute-2">no img</span>
      )}
    </div>
  );
}
