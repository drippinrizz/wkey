'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function DevCheckoutActions({ orderId, totalLabel }: { orderId: string; totalLabel: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<'pay' | 'cancel' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(action: 'pay' | 'cancel') {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch('/api/checkout/dev', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderId, action }) });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message ?? 'Something went wrong');
      router.push(data.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button size="lg" onClick={() => act('pay')} disabled={!!busy} className="w-full">
        {busy === 'pay' ? 'Processing…' : `Pay ${totalLabel} (test)`}
      </Button>
      <Button size="lg" variant="secondary" onClick={() => act('cancel')} disabled={!!busy} className="w-full">
        {busy === 'cancel' ? 'Canceling…' : 'Cancel and go back to cart'}
      </Button>
      {error && (
        <p className="text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
