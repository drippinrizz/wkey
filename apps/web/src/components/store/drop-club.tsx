'use client';

import { useState } from 'react';
import { Container } from '@/components/ui/primitives';

/**
 * The club pitch: WKeyClub drops a limited run of digital items every month, then retires them.
 * Inline email signup feeds the same `subscribers` list the loot box uses (POST /api/subscribe).
 */
export function DropClub() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) {
      setState('error');
      return;
    }
    setState('loading');
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: value, source: 'drop-club' }),
      });
      setState(res.ok ? 'done' : 'error');
    } catch {
      setState('error');
    }
  }

  return (
    <section className="bg-ink text-bone">
      <Container className="py-16 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-[12px] uppercase tracking-[0.3em] text-acid">Members only · monthly drops</p>
            <h2 className="display mt-4 text-[34px] leading-[0.98] tracking-[-0.02em] sm:text-[48px]">A new drop every month.</h2>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-bone-2">
              WKeyClub is a club, not just a store. Every month we release a limited run of overlays, stream screens, thumbnails and
              widgets — designed for that month, then retired. Limited digital items. When the month ends, they're gone. Join to get
              each drop before it disappears.
            </p>
          </div>

          <div className="lg:col-span-5">
            {state === 'done' ? (
              <div className="rounded-[8px] border border-acid/40 bg-acid/10 p-5">
                <p className="font-semibold text-acid">You're in the club.</p>
                <p className="mt-1 text-[15px] text-bone-2">Watch your inbox — the next drop lands at the start of the month.</p>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="flex flex-col gap-3">
                <label className="text-[13px] font-semibold text-bone-2" htmlFor="drop-club-email">
                  Get every drop
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    id="drop-club-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (state === 'error') setState('idle');
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="h-12 w-full rounded-[8px] border border-line-2 bg-ink-2 px-4 text-[16px] text-bone outline-none placeholder:text-mute focus:border-acid"
                  />
                  <button
                    type="submit"
                    disabled={state === 'loading'}
                    className="h-12 shrink-0 rounded-[8px] bg-acid px-6 text-[15px] font-semibold text-acid-ink transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {state === 'loading' ? 'Joining…' : 'Join the club'}
                  </button>
                </div>
                {state === 'error' && <p className="text-[14px] text-danger">Enter a valid email and try again.</p>}
                <p className="text-[13px] text-mute">One email per drop. No spam, unsubscribe anytime.</p>
              </form>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
