'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/primitives';

export function ProfileForm({ email, displayName, marketingOptIn }: { email: string | null; displayName: string | null; marketingOptIn: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(displayName ?? '');
  const [optIn, setOptIn] = useState(marketingOptIn);
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [error, setError] = useState('');
  const dirty = name.trim() !== (displayName ?? '') || optIn !== marketingOptIn;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState('saving');
    setError('');
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ displayName: name.trim() || null, marketingOptIn: optIn }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const fieldErr = data?.error?.details?.fieldErrors?.displayName?.[0];
        throw new Error(fieldErr ?? data?.error?.message ?? 'Could not save');
      }
      setState('saved');
      router.refresh();
    } catch (err) {
      setState('error');
      setError(err instanceof Error ? err.message : 'Could not save');
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Field label="Email" hint="Sign-in email. Contact support to change it.">
        <Input value={email ?? ''} readOnly disabled />
      </Field>
      <Field label="Display name" hint="Shown on your media kit and receipts." error={state === 'error' ? error : undefined}>
        <Input
          value={name}
          maxLength={60}
          onChange={(e) => {
            setName(e.target.value);
            if (state !== 'saving') setState('idle');
          }}
          placeholder="Your channel name"
          autoComplete="nickname"
        />
      </Field>
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={optIn}
          onChange={(e) => {
            setOptIn(e.target.checked);
            if (state !== 'saving') setState('idle');
          }}
          className="mt-1 size-4 shrink-0 accent-[#f3f1ea]"
        />
        <span className="text-[14px] text-bone-2">
          Email me when new templates and free downloads come out. <span className="text-mute">At most twice a month. Every email has an unsubscribe link.</span>
        </span>
      </label>
      <div className="flex items-center gap-4">
        <Button type="submit" disabled={!dirty || state === 'saving'}>
          {state === 'saving' ? 'Saving…' : 'Save changes'}
        </Button>
        {state === 'saved' && !dirty && <span className="text-[14px] text-bone-2">Saved</span>}
      </div>
    </form>
  );
}
