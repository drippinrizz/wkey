'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import type { CreditPackId } from '@/lib/credits';

export function BuyCreditsButton({ pack, label, primary }: { pack: CreditPackId; label: string; primary?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const buy = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/credits/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pack }) });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) throw new Error(data?.error?.message ?? 'Checkout could not start. Try again.');
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Checkout could not start. Try again.');
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant={primary ? 'primary' : 'secondary'} onClick={buy} disabled={busy} data-testid={`buy-${pack}`}>
        {busy ? 'Opening checkout…' : label}
      </Button>
      {error && (
        <p className="text-[13px] text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
