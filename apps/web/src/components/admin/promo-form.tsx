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
    if (amount === null || Number.isNaN(amount) || amount <= 0) local.amount = [v.kind === 'fixed' ? 'Enter an amount like 5 or 5.00' : 'Enter a percent from 1 to 100'];
    if (min !== null && Number.isNaN(min)) local.minSubtotalCents = ['Enter an amount, or leave it blank'];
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
        <FormField label="Code" htmlFor="pr-code" error={errors.code ?? (code && !PROMO_CODE_RE.test(code) ? 'Use 3 to 32 characters: letters, numbers, - and _' : undefined)}>
          <input id="pr-code" value={v.code} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/\s/g, ''))} className={cn(inputCls, 'h-9 font-mono')} placeholder="LAUNCH20" maxLength={32} />
        </FormField>
        <div className="pb-2">
          <Toggle checked={v.active} onChange={(x) => set('active', x)} label="Active" />
        </div>
      </div>
      <FormField label="Internal note" htmlFor="pr-desc" error={errors.description}>
        <input id="pr-desc" value={v.description} onChange={(e) => set('description', e.target.value)} className={cn(inputCls, 'h-9')} placeholder="For example: referral code for @nightowl" />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField label="Discount type">
          <div className="grid grid-cols-2 gap-1 rounded-[6px] border border-line p-1">
            {(['percent', 'fixed'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={v.kind === k} onClick={() => set('kind', k)} className={cn('h-7 rounded-[4px] text-[13px] font-medium', v.kind === k ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}>
                {k === 'percent' ? 'Percent off' : 'Amount off'}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label={v.kind === 'percent' ? 'Percent' : 'Amount (USD)'} htmlFor="pr-amount" error={errors.amount}>
          <input id="pr-amount" inputMode="decimal" value={v.amount} onChange={(e) => set('amount', e.target.value)} className={cn(inputCls, 'h-9 text-right tabular-nums')} />
        </FormField>
        <FormField label="Minimum subtotal (USD)" htmlFor="pr-min" error={errors.minSubtotalCents} hint="Leave blank for no minimum">
          <input id="pr-min" inputMode="decimal" value={v.minSubtotal} onChange={(e) => set('minSubtotal', e.target.value)} className={cn(inputCls, 'h-9 text-right tabular-nums')} placeholder="0.00" />
        </FormField>
        <FormField label="Max redemptions" htmlFor="pr-max" error={errors.maxRedemptions} hint="Leave blank for no limit">
          <input id="pr-max" inputMode="numeric" value={v.maxRedemptions} onChange={(e) => set('maxRedemptions', e.target.value.replace(/\D/g, ''))} className={cn(inputCls, 'h-9 text-right tabular-nums')} placeholder="No limit" />
        </FormField>
        <FormField label="Per-customer limit" htmlFor="pr-per" error={errors.perUserLimit}>
          <input id="pr-per" inputMode="numeric" value={v.perUserLimit} onChange={(e) => set('perUserLimit', e.target.value.replace(/\D/g, ''))} className={cn(inputCls, 'h-9 text-right tabular-nums')} />
        </FormField>
        <div />
        <FormField label="Starts (local time)" htmlFor="pr-start" error={errors.startsAt} hint="Leave blank to start now">
          <input id="pr-start" type="datetime-local" value={v.startsAt} onChange={(e) => set('startsAt', e.target.value)} className={cn(inputCls, 'h-9 tabular-nums')} />
        </FormField>
        <FormField label="Ends (local time)" htmlFor="pr-end" error={errors.endsAt} hint="Leave blank for no end date">
          <input id="pr-end" type="datetime-local" value={v.endsAt} onChange={(e) => set('endsAt', e.target.value)} className={cn(inputCls, 'h-9 tabular-nums')} />
        </FormField>
      </div>
      <FormField label="Restrict to products" error={errors.productIds} hint={v.productIds.length ? 'The discount applies only to these products.' : 'With nothing selected, the discount applies to the whole cart.'}>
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
      className={cn('h-7 w-[76px] rounded-[6px] text-[13px] font-medium', on ? 'bg-ink-4 text-bone hover:bg-ink-3' : 'text-mute hover:bg-ink-3 hover:text-bone')}
    >
      {on ? 'Active' : 'Inactive'}
    </button>
  );
}
