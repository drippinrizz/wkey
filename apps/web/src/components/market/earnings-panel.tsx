'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { adminFetch, errorText } from '@/components/admin/api';
import { formatPrice } from '@/lib/site';

export interface EarningsView {
  balanceCents: number;
  availableCents: number;
  pendingCents: number;
  lifetimeGrossCents: number;
  lifetimeNetCents: number;
  holdDays: number;
  minPayoutCents: number;
  payoutEmail: string | null;
  recent: { id: string; kind: string; productName: string | null; grossCents: number; netCents: number; createdAt: string }[];
  payouts: { id: string; amountCents: number; status: string; requestedAt: string; note: string | null }[];
}

const KIND_LABEL: Record<string, string> = { sale: 'Sale', refund: 'Refund', payout: 'Payout' };

/** Money, never the shop's "Free" wording — $0.00 is an amount here. */
const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function EarningsPanel({ earnings }: { earnings: EarningsView }) {
  const router = useRouter();
  const [requesting, setRequesting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState(() => (earnings.availableCents / 100).toFixed(2));
  const [error, setError] = useState('');
  const e = earnings;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 gap-1 rounded-[8px] bg-ink-2 p-1 sm:grid-cols-4">
        {[
          { label: 'Available for payout', value: e.availableCents },
          { label: `On hold (${e.holdDays} days)`, value: e.pendingCents },
          { label: 'Lifetime sales', value: e.lifetimeGrossCents },
          { label: 'Lifetime earnings', value: e.lifetimeNetCents },
        ].map((s) => (
          <div key={s.label} className="rounded-[6px] px-4 py-3">
            <div className="text-[13px] text-mute">{s.label}</div>
            <div className="mt-1 text-[22px] font-semibold tabular-nums text-bone">{usd(s.value)}</div>
          </div>
        ))}
      </div>
      <p className="text-[13px] text-mute">
        Sales are held for {e.holdDays} days (the refund window), then released for payout. WKeyClub keeps 10% of each sale; the figures above are your share.
      </p>

      {!requesting ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="secondary" disabled={e.availableCents < e.minPayoutCents} onClick={() => setRequesting(true)}>
            Request payout
          </Button>
          {e.availableCents < e.minPayoutCents && (
            <span className="text-[13px] text-mute">Payouts start at {formatPrice(e.minPayoutCents, 'usd')} available.</span>
          )}
        </div>
      ) : (
        <form
          className="flex max-w-md flex-col gap-3 rounded-[8px] bg-ink-2 p-4"
          onSubmit={async (ev) => {
            ev.preventDefault();
            setBusy(true);
            setError('');
            try {
              const cents = Math.round(Number(amount) * 100);
              await adminFetch('/api/sell/payouts', 'POST', { amountCents: cents });
              setRequesting(false);
              router.refresh();
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="text-[14px] font-semibold">Request a payout</div>
          {e.payoutEmail ? (
            <p className="text-[13px] text-mute">Sent to {e.payoutEmail} (PayPal, test mode). Processed manually for now.</p>
          ) : (
            <p className="text-[13px] text-warn">Add a payout email in your store settings first.</p>
          )}
          <label className="flex items-center gap-2 text-[14px]">
            <span className="text-mute">$</span>
            <input
              type="number"
              min={e.minPayoutCents / 100}
              max={e.availableCents / 100}
              step="0.01"
              value={amount}
              onChange={(ev) => setAmount(ev.target.value)}
              className="h-9 w-32 rounded-[6px] border border-line bg-ink px-2 text-[14px] tabular-nums text-bone outline-none focus:border-bone-2"
            />
            <span className="text-mute">of {usd(e.availableCents)} available</span>
          </label>
          {error && <p className="text-[13px] text-danger">{error}</p>}
          <div className="flex gap-2">
            <Button size="sm" type="submit" disabled={busy || !e.payoutEmail}>
              {busy ? 'Requesting…' : 'Request'}
            </Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => setRequesting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {e.payouts.length > 0 && (
        <div>
          <h3 className="text-[15px] font-semibold">Payouts</h3>
          <ul className="mt-2 max-w-md text-[14px]">
            {e.payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 border-b border-line py-2">
                <span className="tabular-nums text-bone">{formatPrice(p.amountCents, 'usd')}</span>
                <span className="text-[13px] text-mute">{new Date(p.requestedAt).toLocaleDateString()}</span>
                <span className={p.status === 'failed' ? 'text-[13px] text-danger' : p.status === 'paid' ? 'text-[13px] text-bone-2' : 'text-[13px] text-mute'}>
                  {p.status === 'requested' ? 'processing' : p.status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {e.recent.length > 0 && (
        <div>
          <h3 className="text-[15px] font-semibold">Recent activity</h3>
          <ul className="mt-2 max-w-xl text-[14px]">
            {e.recent.slice(0, 15).map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-4 border-b border-line py-2">
                <span className="min-w-0 truncate text-bone-2">
                  {KIND_LABEL[r.kind] ?? r.kind}
                  {r.productName ? ` · ${r.productName}` : ''}
                </span>
                <span className="text-[13px] text-mute">{new Date(r.createdAt).toLocaleDateString()}</span>
                <span className={`tabular-nums ${r.netCents < 0 ? 'text-danger' : 'text-bone'}`}>
                  {r.netCents < 0 ? '−' : '+'}
                  {formatPrice(Math.abs(r.netCents), 'usd')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
