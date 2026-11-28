'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { adminFetch, errorText } from './api';
import { Notice } from './fields';

export function OrderActions({ orderId, status, needsFulfillment, missing }: { orderId: string; status: string; needsFulfillment: boolean; missing: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const paid = status === 'paid' || status === 'fulfilled';

  async function fulfill() {
    setBusy('fulfill');
    setMsg(null);
    try {
      const r = await adminFetch<{ granted: number; reactivated: number; transitioned: boolean }>(`/api/admin/orders/${orderId}/fulfill`, 'POST');
      setMsg({ tone: 'ok', text: `Fulfilment ran: ${r.granted} granted, ${r.reactivated} reactivated${r.transitioned ? ', order marked fulfilled' : ''}.` });
      router.refresh();
    } catch (e) {
      setMsg({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function refund() {
    if (!confirm('Mark this order refunded and remove the access it granted?\n\nThis doesn’t move any money. Issue the refund in the Stripe dashboard first.')) return;
    setBusy('refund');
    setMsg(null);
    try {
      const r = await adminFetch<{ revoked: number }>(`/api/admin/orders/${orderId}/refund`, 'POST');
      setMsg({ tone: 'ok', text: `Marked refunded. ${r.revoked} entitlement${r.revoked === 1 ? '' : 's'} revoked.` });
      router.refresh();
    } catch (e) {
      setMsg({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={fulfill} disabled={!paid || !!busy} className={buttonClass(needsFulfillment ? 'primary' : 'secondary', 'sm')} title={paid ? 'Grant the entitlements for this order. Safe to run more than once.' : 'Only paid orders can be fulfilled'}>
          {busy === 'fulfill' ? 'Running…' : needsFulfillment ? `Run fulfilment${missing ? ` (${missing} missing)` : ''}` : 'Run fulfilment again'}
        </button>
        <button type="button" onClick={refund} disabled={!paid || !!busy} className={buttonClass('danger', 'sm')}>
          {busy === 'refund' ? 'Saving…' : 'Mark refunded'}
        </button>
      </div>
      {msg && (
        <Notice tone={msg.tone} onClose={() => setMsg(null)}>
          {msg.text}
        </Notice>
      )}
    </div>
  );
}

export function EntitlementToggle({ id, revoked }: { id: string; revoked: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        if (!revoked && !confirm('Revoke access to this product?')) return;
        setBusy(true);
        try {
          await adminFetch(`/api/admin/entitlements/${id}`, 'PATCH', { revoked: !revoked });
          router.refresh();
        } catch (e) {
          alert(errorText(e));
        } finally {
          setBusy(false);
        }
      }}
      className={cn('text-[13px] font-medium hover:underline hover:underline-offset-4', revoked ? 'text-bone' : 'text-mute hover:text-danger')}
    >
      {busy ? 'Saving…' : revoked ? 'Restore' : 'Revoke'}
    </button>
  );
}
