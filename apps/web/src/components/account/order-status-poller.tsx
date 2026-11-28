'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cart } from '@/lib/cart';

const SETTLED = new Set(['fulfilled', 'failed', 'expired', 'refunded']);
const MAX_WAIT_MS = 3 * 60 * 1000;

/**
 * Clears the client cart once the shopper lands back from checkout and, while the order is still
 * being confirmed (webhook in flight), polls GET /api/orders/<id> and refreshes the server-rendered
 * page as soon as the status changes.
 */
export function OrderStatusPoller({ orderId, status }: { orderId: string; status: string }) {
  const router = useRouter();
  const [timedOut, setTimedOut] = useState(false);
  const started = useRef(Date.now());

  useEffect(() => {
    if (status !== 'failed' && status !== 'expired') cart.clear();
  }, [status]);

  useEffect(() => {
    if (SETTLED.has(status)) return;
    let stop = false;
    let delay = 1200;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (stop) return;
      if (Date.now() - started.current > MAX_WAIT_MS) {
        setTimedOut(true);
        return;
      }
      try {
        const res = await fetch(`/api/orders/${orderId}`, { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { status: string };
          if (data.status !== status) {
            router.refresh();
            return;
          }
        }
      } catch {
        // network blip — keep polling
      }
      delay = Math.min(delay * 1.3, 5000);
      timer = setTimeout(tick, delay);
    };
    timer = setTimeout(tick, delay);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [orderId, status, router]);

  if (SETTLED.has(status)) return null;
  return (
    <div className="flex items-center gap-3 font-mono text-[12px] uppercase tracking-[0.14em] text-bone-2" role="status" aria-live="polite">
      <span className="inline-block size-2 animate-blink bg-acid" aria-hidden />
      {timedOut ? (
        <span>
          Still confirming. Your payment is safe — refresh in a minute or check your{' '}
          <a className="text-acid underline underline-offset-4" href="/account">
            orders
          </a>
          .
        </span>
      ) : (
        <span>Confirming payment with the processor…</span>
      )}
    </div>
  );
}
