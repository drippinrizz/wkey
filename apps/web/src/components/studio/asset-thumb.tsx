'use client';
import { useEffect, useState } from 'react';
import { getImage } from '@/lib/studio/client';

/** <img> for any studio image ref (asset://, local://, static path). */
export function AssetThumb({ src, alt = '', className = 'absolute inset-0 h-full w-full object-cover' }: { src: string; alt?: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    void getImage(src).then((img) => alive && setUrl(img?.src ?? null));
    return () => {
      alive = false;
    };
  }, [src]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt={alt} className={className} draggable={false} /> : null;
}
