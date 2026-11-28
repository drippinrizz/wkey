'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Panel } from '@/components/ui/primitives';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { safeNextPath } from '@/lib/site';

export function LoginForm({ mode, next, error }: { mode: 'supabase' | 'dev'; next: string; error?: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>(error ? 'error' : 'idle');
  const [message, setMessage] = useState(error ? 'Sign-in link expired or was already used. Try again.' : '');

  const callback = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function google() {
    const sb = supabaseBrowser();
    if (!sb) return;
    setState('busy');
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback() } });
    if (error) {
      setState('error');
      setMessage(error.message);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState('busy');
    if (mode === 'dev') {
      const res = await fetch('/api/auth/dev', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) });
      if (res.ok) {
        location.href = safeNextPath(next);
        return;
      }
      setState('error');
      setMessage((await res.json().catch(() => null))?.error?.message ?? 'Could not sign in');
      return;
    }
    const sb = supabaseBrowser();
    const { error } = await sb!.auth.signInWithOtp({ email, options: { emailRedirectTo: callback() } });
    if (error) {
      setState('error');
      setMessage(error.message);
    } else setState('sent');
  }

  return (
    <Panel className="p-6 sm:p-10">
      {state === 'sent' ? (
        <div>
          <div className="display text-4xl">Check your inbox.</div>
          <p className="mt-3 text-bone-2">We sent a one-tap sign-in link to {email}.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {mode === 'supabase' && (
            <>
              <Button variant="bone" size="lg" onClick={google} disabled={state === 'busy'}>
                Continue with Google
              </Button>
              <div className="label flex items-center gap-3 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or email</div>
            </>
          )}
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Email" hint={mode === 'dev' ? 'Development mode: signs in instantly, no email sent.' : 'We’ll email you a magic link. No password.'}>
              <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@channel.tv" />
            </Field>
            <Button type="submit" size="lg" disabled={state === 'busy'}>
              {state === 'busy' ? 'Working…' : mode === 'dev' ? 'Sign in (dev)' : 'Email me a link'}
            </Button>
            {state === 'error' && <p className="text-sm text-danger">{message}</p>}
          </form>
          <p className="text-xs text-mute">By continuing you agree to the WKeyClub license terms. We never post on your behalf.</p>
        </div>
      )}
    </Panel>
  );
}
