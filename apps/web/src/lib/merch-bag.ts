'use client';
import { useSyncExternalStore } from 'react';

/** Merch bag: Fourthwall variants in localStorage. Prices are re-read by Fourthwall at checkout. */
export interface BagLine {
  variantId: string;
  quantity: number;
  name: string;
  detail: string;
  price: number;
  image?: string;
}

const KEY = 'wk_merch_bag_v1';
const listeners = new Set<() => void>();
let snapshot: BagLine[] | null = null;
const EMPTY: BagLine[] = [];

function read(): BagLine[] {
  if (typeof window === 'undefined') return EMPTY;
  if (snapshot) return snapshot;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
    snapshot = Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.variantId === 'string').slice(0, 20) : [];
  } catch {
    snapshot = [];
  }
  return snapshot!;
}

function write(lines: BagLine[]) {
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

export const bag = {
  add(line: BagLine) {
    const lines = read();
    const i = lines.findIndex((l) => l.variantId === line.variantId);
    if (i >= 0) {
      const next = [...lines];
      next[i] = { ...next[i], quantity: Math.min(10, next[i].quantity + line.quantity) };
      write(next);
    } else write([...lines, line]);
  },
  remove(variantId: string) {
    write(read().filter((l) => l.variantId !== variantId));
  },
  clear() {
    write([]);
  },
};

export function useBag(): BagLine[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => EMPTY,
  );
}

/** Ask the server for a Fourthwall checkout URL for these lines and go there. */
export async function checkout(lines: { variantId: string; quantity: number }[]): Promise<string | null> {
  const res = await fetch('/api/merch/checkout', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: lines.map(({ variantId, quantity }) => ({ variantId, quantity })) }),
  });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: { message?: string } };
  if (!res.ok || !body.url) return body.error?.message || 'Could not start checkout. Try again in a moment';
  window.location.href = body.url;
  return null;
}
