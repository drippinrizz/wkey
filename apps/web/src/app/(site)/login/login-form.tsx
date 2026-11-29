'use client';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/primitives';
import { supabaseBrowser } from '@/lib/supabase-browser';
import { safeNextPath } from '@/lib/site';

export function LoginForm({ mode, google: googleOn = false, next, error }: { mode: 'supabase' | 'dev'; google?: boolean; next: string; error?: string }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent' | 'error'>(error ? 'error' : 'idle');
  const [message, setMessage] = useState(error ? 'That sign-in link has expired or was already used. Enter your email to get a new one.' : '');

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
      setMessage((await res.json().catch(() => null))?.error?.message ?? 'Couldn’t sign you in. Try again.');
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
    <div className="rounded-[8px] bg-ink-2 p-5 sm:p-8">
      {state === 'sent' ? (
        <div>
          <h2 className="display text-2xl">Check your email</h2>
          <p className="mt-3 text-bone-2">We sent a sign-in link to {email}. Open it to finish signing in. The link works once.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {mode === 'supabase' && googleOn && (
            <>
              <Button variant="secondary" size="lg" onClick={google} disabled={state === 'busy'}>
                Continue with Google
              </Button>
              <div className="flex items-center gap-3 text-[13px] text-mute before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your email</div>
            </>
          )}
          <form onSubmit={submit} className="flex flex-col gap-4">
            <Field label="Email" hint={mode === 'dev' ? 'Development mode: you are signed in straight away and no email is sent.' : 'We’ll email you a sign-in link. There’s no password.'}>
              <Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-12" />
            </Field>
            <Button type="submit" size="lg" disabled={state === 'busy'}>
              {state === 'busy' ? (mode === 'dev' ? 'Signing in…' : 'Sending…') : mode === 'dev' ? 'Sign in' : 'Email me a sign-in link'}
            </Button>
            {state === 'error' && (
              <p className="text-[14px] text-danger" role="alert">
                {message}
              </p>
            )}
          </form>
          <p className="text-[13px] text-mute">
            By signing in you agree to the{' '}
            <a href="/licensing" className="text-bone-2 underline underline-offset-4 hover:text-bone">
              license terms
            </a>
            . We never post to your channels or social accounts.
          </p>
        </div>
      )}
    </div>
  );
}
