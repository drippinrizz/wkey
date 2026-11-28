'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { adminFetch, errorText } from './api';
import { Notice, inputCls } from './fields';
import { money } from './format';

export function GrantProduct({ userId, products, owned }: { userId: string; products: { id: string; name: string; priceCents: number; status: string }[]; owned: string[] }) {
  const router = useRouter();
  const [productId, setProductId] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const ownedSet = new Set(owned);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!productId) return;
        setBusy(true);
        setMsg(null);
        try {
          const r = await adminFetch<{ created: boolean }>(`/api/admin/customers/${userId}/grant`, 'POST', { productId });
          setMsg({ tone: 'ok', text: r.created ? 'Granted' : 'Access restored. The entitlement already existed.' });
          setProductId('');
          router.refresh();
        } catch (err) {
          setMsg({ tone: 'error', text: errorText(err) });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="flex gap-2">
        <select value={productId} onChange={(e) => setProductId(e.target.value)} className={cn(inputCls, 'h-9 min-w-0 flex-1')} aria-label="Product to grant">
          <option value="">Choose a product…</option>
          {products.map((p) => (
            <option key={p.id} value={p.id} disabled={ownedSet.has(p.id)}>
              {p.name}, {p.priceCents ? money(p.priceCents) : 'free'}
              {ownedSet.has(p.id) ? ' (owned)' : ''}
              {p.status !== 'published' ? ` (${p.status})` : ''}
            </option>
          ))}
        </select>
        <button type="submit" disabled={!productId || busy} className={buttonClass('primary', 'sm')}>
          {busy ? 'Granting…' : 'Grant'}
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

const ROLE_CONFIRM: Record<string, string> = {
  admin: 'Give this user full admin access?',
  moderator: 'Make this user a moderator? They can work the creator-market queues (listings, applications, reports) but nothing else in admin.',
  customer: 'Remove their admin/moderator access?',
};

export function RoleToggle({ userId, role, isSelf, envAdmin }: { userId: string; role: string; isSelf: boolean; envAdmin: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (isSelf) return <span className="text-[13px] text-mute">This is your account. You can’t change your own role.</span>;

  const set = async (next: 'admin' | 'moderator' | 'customer') => {
    if (!confirm(ROLE_CONFIRM[next])) return;
    setBusy(true);
    setErr(null);
    try {
      await adminFetch(`/api/admin/customers/${userId}/role`, 'POST', { role: next });
      router.refresh();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {role !== 'admin' && (
          <button type="button" disabled={busy} className={buttonClass('secondary', 'sm')} onClick={() => void set('admin')}>
            Make admin
          </button>
        )}
        {role !== 'moderator' && (
          <button type="button" disabled={busy} className={buttonClass('secondary', 'sm')} onClick={() => void set('moderator')}>
            Make moderator
          </button>
        )}
        {role !== 'customer' && (
          <button type="button" disabled={busy} className={buttonClass('danger', 'sm')} onClick={() => void set('customer')}>
            {role === 'admin' ? 'Remove admin' : 'Remove moderator'}
          </button>
        )}
      </div>
      {envAdmin && role === 'admin' && <span className="text-[13px] text-warn">This email is in <code className="font-mono text-[12px]">ADMIN_EMAILS</code>, so it gets admin again at the next sign-in unless you remove it there.</span>}
      {err && <span className="text-[13px] text-danger">{err}</span>}
    </div>
  );
}
