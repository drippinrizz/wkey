'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect } from 'react';
import { DripLines } from '@/components/brand/drip-lines';

/**
 * Flags the document as the "inverse" (near-black, monochrome) surface on every route except the
 * homepage, which keeps its loud acid-green hero. The attribute lives on <html> so the page background
 * and the W keycap logo (see globals.css [data-surface='inverse']) read as a clean inverse of home.
 *
 * First paint on a hard load is handled by the inline script in the site layout (no flash); this keeps
 * the flag in sync across soft client navigations. useLayoutEffect flips it before paint so a soft nav
 * never shows a frame of the wrong surface.
 */
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function SurfaceTheme() {
  const pathname = usePathname();
  useIsoLayoutEffect(() => {
    const el = document.documentElement;
    if (pathname === '/') el.removeAttribute('data-surface');
    else el.setAttribute('data-surface', 'inverse');
    return () => {
      el.removeAttribute('data-surface');
    };
  }, [pathname]);
  // the inverse of the home hero's acid drip: the same W drip animation, toned dark on black
  if (pathname === '/') return null;
  return <DripLines tone="dark" className="fixed inset-0 -z-10" />;
}

/** The homepage prints its footer directly on the receipt. */
export function InnerPageFooter({ children }: { children: React.ReactNode }) {
  return usePathname() === '/' ? null : children;
}
