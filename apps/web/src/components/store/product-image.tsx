'use client';
import Image from 'next/image';
import { useCallback, useState } from 'react';
import { cn } from '@/lib/cn';
import { Poster } from './poster';

/**
 * Preview image with a graceful fallback: the typographic poster is always painted underneath,
 * and the real image fades in only once it has actually decoded. A missing/404 preview simply
 * never appears (also when it failed before hydration — checked via the element's state).
 */
export function ProductImage({
  src,
  alt,
  name,
  style,
  label,
  index,
  sizes,
  fit = 'cover',
  preload,
  className,
  imgClassName,
}: {
  src?: string | null;
  alt: string;
  name: string;
  style?: string | null;
  label?: string;
  index?: string;
  sizes: string;
  fit?: 'cover' | 'contain';
  preload?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>(src ? 'loading' : 'failed');
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (!img || !img.complete) return;
    setState(img.naturalWidth > 0 ? 'loaded' : 'failed');
  }, []);
  return (
    <div className={cn('absolute inset-0', className)}>
      {state !== 'loaded' && <Poster name={name} style={style} label={label} index={index} />}
      {state === 'failed' && (
        <span role="img" aria-label={alt} className="sr-only">
          {alt}
        </span>
      )}
      {src && state !== 'failed' && (
        <Image
          ref={ref}
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          preload={preload}
          onLoad={() => setState('loaded')}
          onError={() => setState('failed')}
          className={cn('transition-opacity duration-300', fit === 'cover' ? 'object-cover' : 'object-contain', state === 'loaded' ? 'opacity-100' : 'opacity-0', imgClassName)}
        />
      )}
    </div>
  );
}
