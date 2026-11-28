'use client';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * The W keycap, rendered in 3D (scripts/render-keycap.mjs) as two frames: up and pressed.
 * It presses when you click it or hit W on your keyboard, as the original W Key Club game did.
 */
export function BigKeycap({ className }: { className?: string }) {
  const [down, setDown] = useState(false);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'w' || e.repeat || e.metaKey || e.ctrlKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      setDown(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'w') setDown(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  return (
    <button
      type="button"
      aria-label="Press the W key"
      onPointerDown={() => setDown(true)}
      onPointerUp={() => setDown(false)}
      onPointerLeave={() => setDown(false)}
      className={cn('relative block shrink-0 cursor-pointer select-none outline-none', className)}
    >
      {/* both frames stay in the DOM so the swap never flashes */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/keycap.webp" alt="" width={1000} height={653} draggable={false} className={cn('block h-full w-auto', down && 'invisible')} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/keycap-pressed.webp" alt="" width={1000} height={653} draggable={false} className={cn('absolute inset-0 block h-full w-auto', !down && 'invisible')} />
    </button>
  );
}
