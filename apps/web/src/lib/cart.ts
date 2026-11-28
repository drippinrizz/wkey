'use client';
import { useSyncExternalStore } from 'react';

/**
 * Client cart: a list of product slugs in localStorage. Prices are NEVER trusted from the client —
 * the server re-prices everything at checkout (src/server/commerce/*).
 */
export interface CartLine {
  slug: string;
  addedAt: number;
}

const KEY = 'wk_cart_v1';
const listeners = new Set<() => void>();
let snapshot: CartLine[] | null = null;
const EMPTY: CartLine[] = [];

function read(): CartLine[] {
  if (typeof window === 'undefined') return EMPTY;
  if (snapshot) return snapshot;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    snapshot = Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.slug === 'string').slice(0, 50) : [];
  } catch {
    snapshot = [];
  }
  return snapshot!;
}

function write(lines: CartLine[]) {
  snapshot = lines;
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {}
  listeners.forEach((l) => l());
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      snapshot = null;
      listeners.forEach((l) => l());
    }
  });
}

export const cart = {
  get: read,
  add(slug: string) {
    const lines = read();
    if (lines.some((l) => l.slug === slug)) return;
    write([...lines, { slug, addedAt: Date.now() }]);
  },
  remove(slug: string) {
    write(read().filter((l) => l.slug !== slug));
  },
  clear() {
    write([]);
  },
  has(slug: string) {
    return read().some((l) => l.slug === slug);
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export function useCart(): CartLine[] {
  return useSyncExternalStore(cart.subscribe, read, () => EMPTY);
}
