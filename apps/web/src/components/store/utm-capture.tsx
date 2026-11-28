'use client';
import { useEffect } from 'react';

const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const;

/**
 * Remembers utm_* parameters from the landing URL for this browser session so the cart can
 * pass them to POST /api/checkout as order attribution (e.g. ChatClipThat cross-promo links).
 */
export function UtmCapture() {
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const found: Record<string, string> = {};
      for (const k of KEYS) {
        const v = sp.get(k);
        if (v) found[k] = v.slice(0, 100);
      }
      if (Object.keys(found).length) sessionStorage.setItem('wk_attr', JSON.stringify(found));
    } catch {}
  }, []);
  return null;
}
