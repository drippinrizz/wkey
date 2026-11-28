'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { PROMO_CODE_RE, centsToDollarInput, parseDollars } from '@/server/admin/validation';
import { AdminApiError, adminFetch, errorText } from './api';
import { CheckList, FormField, Notice, Toggle, inputCls } from './fields';
import { money } from './format';

export interface PromoFormValue {
  id?: string;
  code: string;
  description: string;
  kind: 'percent' | 'fixed';
  amount: number;
  minSubtotalCents: number;
  maxRedemptions: number | null;
  perUserLimit: number;
  productIds: string[] | null;
  startsAt: string | Date | null;
  endsAt: string | Date | null;
  active: boolean;
}

/** ISO → value for <input type="datetime-local"> in the browser's local time. */
function toLocalInput(d: string | Date | null): string {
  if (!d) return '';
  const x = new Date(d);
  const off = x.getTimezoneOffset() * 60000;
  return new Date(x.getTime() - off).toISOString().slice(0, 16);
}

export function PromoForm({ initial, products, onDone }: { initial: PromoFormValue | null; products: { id: string; name: string; priceCents: number; status: string }[]; onDone?: () => void }) {
  const router = useRouter();
  const [v, setV] = useState({
    code: initial?.code ?? '',
    description: initial?.description ?? '',
    kind: initial?.kind ?? ('percent' as 'percent' | 'fixed'),
    amount: initial ? (initial.kind === 'fixed' ? centsToDollarInput(initial.amount) : String(initial.amount)) : '20',
    minSubtotal: initial?.minSubtotalCents ? centsToDollarInput(initial.minSubtotalCents) : '',
    maxRedemptions: initial?.maxRedemptions ? String(initial.maxRedemptions) : '',
    perUserLimit: String(initial?.perUserLimit ?? 1),
    productIds: initial?.productIds ?? [],
    startsAt: toLocalInput(initial?.startsAt ?? null),
    endsAt: toLocalInput(initial?.endsAt ?? null),
    active: initial?.active ?? true,
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));

  async function submit() {
    setMsg(null);
    const amount = v.kind === 'fixed' ? parseDollars(v.amount) : parseInt(v.amount, 10);
    const min = parseDollars(v.minSubtotal);
    const local: Record<string, string[]> = {};
    if (amount === null || Number.isNaN(amount) || amount <= 0) local.amount = [v.kind === 'fixed' ? 'enter an amount like 5 or 5.00' : 'enter a percent 1–100'];
    if (min !== null && Number.isNaN(min)) local.minSubtotalCents = ['enter an amount or leave blank'];
    if (Object.keys(local).length) {
      setErrors(local);
      return;
    }
    const body = {
      code: v.code,
      description: v.description,
      kind: v.kind,
      amount,
      minSubtotalCents: min ?? 0,
      maxRedemptions: v.maxRedemptions ? parseInt(v.maxRedemptions, 10) : null,
      perUserLimit: parseInt(v.perUserLimit || '1', 10),
      productIds: v.productIds.length ? v.productIds : null,
      startsAt: v.startsAt ? new Date(v.startsAt).toISOString() : null,
      endsAt: v.endsAt ? new Date(v.endsAt).toISOString() : null,
      active: v.active,
    };
    setBusy(true);
    try {
      if (initial?.id) await adminFetch(`/api/admin/promos/${initial.id}`, 'PUT', body);
      else await adminFetch('/api/admin/promos', 'POST', body);
      setErrors({});
      setMsg({ tone: 'ok', text: initial?.id ? 'Saved' : `Created ${body.code.toUpperCase()}` });
      if (!initial?.id) setV((s) => ({ ...s, code: '', description: '' }));
      router.refresh();
      onDone?.();
    } catch (e) {
      if (e instanceof AdminApiError) setErrors(e.fieldErrors);
      setMsg({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(false);
    }
  }

  const code = v.code.trim().toUpperCase();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <FormField label="Code" htmlFor="pr-code" error={errors.code ?? (code && !PROMO_CODE_RE.test(code) ? '3–32 chars: A–Z, 0–9, - _' : undefined)}>
          <input id="pr-code" value={v.code} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/\s/g, ''))} className={cn(inputCls, 'h-9 font-mono uppercase tracking-[0.08em]')} placeholder="LAUNCH20" maxLength={32} />
        </FormField>
        <div className="pb-2">
          <Toggle checked={v.active} onChange={(x) => set('active', x)} label="Active" />
        </div>
      </div>
      <FormField label="Internal note" htmlFor="pr-desc" error={errors.description}>
        <input id="pr-desc" value={v.description} onChange={(e) => set('description', e.target.value)} className={cn(inputCls, 'h-9')} placeholder="e.g. creator referral — @nightowl" />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Discount type">
          <div className="grid grid-cols-2 gap-1 rounded-xs border border-line p-1">
            {(['percent', 'fixed'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => set('kind', k)} className={cn('h-7 rounded-xs font-mono text-[11px] uppercase tracking-[0.1em]', v.kind === k ? 'bg-bone text-ink' : 'text-mute hover:text-bone')}>
                {k === 'percent' ? '% off' : '$ off'}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label={v.kind === 'percent' ? 'Percent' : 'Amount (USD)'} htmlFor="pr-amount" error={errors.amount}>
          <input id="pr-amount" inputMode="decimal" value={v.amount} onChange={(e) => set('amount', e.target.value)} className={cn(inputCls, 'h-9 text-right font-mono')} />
        </FormField>
        <FormField label="Min subtotal (USD)" htmlFor="pr-min" error={errors.minSubtotalCents} hint="blank = none">
          <input id="pr-min" inputMode="decimal" value={v.minSubtotal} onChange={(e) => set('minSubtotal', e.target.value)} className={cn(inputCls, 'h-9 text-right font-mono')} placeholder="0.00" />
        </FormField>
        <FormField label="Max redemptions" htmlFor="pr-max" error={errors.maxRedemptions} hint="blank = unlimited">
          <input id="pr-max" inputMode="numeric" value={v.maxRedemptions} onChange={(e) => set('maxRedemptions', e.target.value.replace(/\D/g, ''))} className={cn(inputCls, 'h-9 text-right font-mono')} placeholder="∞" />
        </FormField>
        <FormField label="Per-customer limit" htmlFor="pr-per" error={errors.perUserLimit}>
          <input id="pr-per" inputMode="numeric" value={v.perUserLimit} onChange={(e) => set('perUserLimit', e.target.value.replace(/\D/g, ''))} className={cn(inputCls, 'h-9 text-right font-mono')} />
        </FormField>
        <div />
        <FormField label="Starts (local time)" htmlFor="pr-start" error={errors.startsAt} hint="blank = immediately">
          <input id="pr-start" type="datetime-local" value={v.startsAt} onChange={(e) => set('startsAt', e.target.value)} className={cn(inputCls, 'h-9 font-mono text-[12px]')} />
        </FormField>
        <FormField label="Ends (local time)" htmlFor="pr-end" error={errors.endsAt} hint="blank = never">
          <input id="pr-end" type="datetime-local" value={v.endsAt} onChange={(e) => set('endsAt', e.target.value)} className={cn(inputCls, 'h-9 font-mono text-[12px]')} />
        </FormField>
      </div>
      <FormField label="Restrict to products" error={errors.productIds} hint={v.productIds.length ? 'Discount applies only to these products' : 'None selected = applies to the whole cart'}>
        <CheckList options={products.map((p) => ({ value: p.id, label: p.name, sub: p.priceCents ? money(p.priceCents) : 'free' }))} value={v.productIds} onChange={(x) => set('productIds', x)} height={160} />
      </FormField>
      <div className="flex items-center gap-2">
        <button type="submit" disabled={busy} className={buttonClass('primary', 'sm')}>
          {busy ? 'Saving…' : initial?.id ? 'Save code' : 'Create code'}
        </button>
      </div>
      {msg && (
        <Notice tone={msg.tone} onClose={() => setMsg(null)}>
          {msg.text}
        </Notice>
      )}
    </form>
  );
}

export function PromoActiveToggle({ id, active }: { id: string; active: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(active);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={on}
      title={on ? 'Deactivate' : 'Activate'}
      onClick={async () => {
        setBusy(true);
        try {
          await adminFetch(`/api/admin/promos/${id}`, 'PATCH', { active: !on });
          setOn(!on);
          router.refresh();
        } catch (e) {
          alert(errorText(e));
        } finally {
          setBusy(false);
        }
      }}
      className={cn('h-6 w-[72px] rounded-xs border font-mono text-[10px] uppercase tracking-[0.1em]', on ? 'border-acid/50 text-acid hover:bg-acid/10' : 'border-line-2 text-mute hover:text-bone')}
    >
      {on ? 'Active' : 'Inactive'}
    </button>
  );
}
