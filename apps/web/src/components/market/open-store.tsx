'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/primitives';
import { adminFetch, errorText } from '@/components/admin/api';

/** One-step seller onboarding (or re-application after a rejection): handle, store name, go. */
export function OpenStoreForm({ initial, reapply }: { initial?: { handle: string; storeName: string; bio: string; payoutEmail: string | null }; reapply?: boolean } = {}) {
  const router = useRouter();
  const [handle, setHandle] = useState(initial?.handle ?? '');
  const [storeName, setStoreName] = useState(initial?.storeName ?? '');
  const [bio, setBio] = useState(initial?.bio ?? '');
  const [payoutEmail, setPayoutEmail] = useState(initial?.payoutEmail ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  return (
    <form
      className="flex max-w-lg flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          await adminFetch('/api/sell/profile', reapply ? 'PATCH' : 'POST', {
            handle: handle.trim().toLowerCase(),
            storeName: storeName.trim(),
            bio: bio.trim(),
            payoutEmail: payoutEmail.trim() || null,
          });
          router.refresh();
        } catch (err) {
          setError(errorText(err));
          setBusy(false);
        }
      }}
    >
      <Field label="Store name" hint="Shown on every listing, e.g. “Nova Overlays”.">
        <Input value={storeName} onChange={(e) => setStoreName(e.target.value)} required minLength={2} maxLength={60} />
      </Field>
      <Field label="Handle" hint="Your store’s address: lowercase letters, numbers and dashes.">
        <Input value={handle} onChange={(e) => setHandle(e.target.value)} required pattern="[a-z0-9\-]{3,30}" placeholder="nova" />
      </Field>
      <Field label="About your store" hint="Optional. Shown at the top of your store page.">
        <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} rows={3} />
      </Field>
      <Field label="Payout email" hint="Where earnings are sent (PayPal, test mode). You can add this later.">
        <Input type="email" value={payoutEmail} onChange={(e) => setPayoutEmail(e.target.value)} maxLength={200} />
      </Field>
      {error && <p className="text-[13px] text-danger">{error}</p>}
      <div>
        <Button type="submit" disabled={busy}>
          {busy ? (reapply ? 'Resubmitting…' : 'Opening…') : reapply ? 'Resubmit application' : 'Open my store'}
        </Button>
      </div>
    </form>
  );
}
