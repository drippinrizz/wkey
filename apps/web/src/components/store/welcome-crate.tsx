'use client';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import styles from './welcome-crate.module.css';

/**
 * First-visit welcome crate: a skippable "open your crate" reveal that grants a 15% welcome code
 * in exchange for an email (the signup for monthly limited-time drops). Shown once per visitor
 * (localStorage gate), never on task pages, after first paint so it doesn't block LCP or SEO.
 * Accessible: focus trap, Esc to close, scroll lock, no layout shift, reduced-motion skips the
 * animation and presents the offer directly.
 */

const GATE_KEY = 'wk_welcome_v1';
const SHOW_DELAY_MS = 1000;
const OPEN_ANIM_MS = 980;

/** Mid-task areas where a welcome popup would be intrusive. */
const SUPPRESS = ['/cart', '/checkout', '/login', '/account', '/admin', '/studio', '/auth'];

type Phase = 'idle' | 'offer' | 'opening' | 'revealed';

type Shard = { dx: number; dy: number; rot: number; color: string };
const SHARDS: Shard[] = Array.from({ length: 12 }, (_, i) => {
  const angle = (i / 12) * Math.PI * 2;
  const dist = 64 + (i % 3) * 24;
  return {
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist - 12),
    rot: (i * 67) % 360,
    color: ['var(--color-acid)', 'var(--color-cobalt)', 'var(--color-bubble)', 'var(--color-bone)'][i % 4],
  };
});

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The crate. `enter` plays the entrance lid-lift + crack of light; `burst` plays the
 * post-submit shake + confetti. With neither, the lid rests open (reduced motion / revealed).
 */
function CrateArt({ enter, burst }: { enter: boolean; burst: boolean }) {
  const lidClass = cn(styles.lid, enter ? styles.lidEnter : burst ? styles.lidOpen : styles.lidRest);
  return (
    <div className="relative mx-auto h-28 w-28">
      {enter && <span className={styles.crackLight} aria-hidden />}
      {burst && <span className={cn('absolute inset-0 rounded-full bg-acid/40 blur-xl', styles.glow)} aria-hidden />}
      {burst &&
        SHARDS.map((s, i) => (
          <span
            key={i}
            className={styles.shard}
            aria-hidden
            style={{ background: s.color, '--dx': `${s.dx}px`, '--dy': `${s.dy}px`, '--rot': `${s.rot}deg` } as CSSProperties}
          />
        ))}
      <svg viewBox="0 0 96 96" className={cn('relative h-full w-full', burst && styles.crateShake)} aria-hidden>
        {/* body */}
        <rect x="16" y="40" width="64" height="40" rx="6" fill="var(--color-ink-3)" stroke="var(--color-line-2)" strokeWidth="2" />
        <path d="M16 54 h64" stroke="var(--color-line-2)" strokeWidth="2" />
        <path d="M48 54 v26" stroke="var(--color-line-2)" strokeWidth="2" />
        {/* acid keycap emblem */}
        <rect x="40" y="58" width="16" height="16" rx="3" fill="var(--color-acid)" />
        <path d="M44 62.5 v7 M44 66 l4.5 -3.5 M44 66 l4.5 3.5" stroke="var(--color-acid-ink)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        {/* lid */}
        <g className={lidClass}>
          <rect x="12" y="28" width="72" height="16" rx="5" fill="var(--color-ink-4)" stroke="var(--color-line-2)" strokeWidth="2" />
          <rect x="43" y="24" width="10" height="8" rx="2" fill="var(--color-acid)" />
        </g>
      </svg>
    </div>
  );
}

export function WelcomeCrate() {
  const pathname = usePathname();
  const [phase, setPhase] = useState<Phase>('idle');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [code, setCode] = useState('WELCOME15');
  const [copied, setCopied] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const reduced = useRef(false);

  const suppressed = SUPPRESS.some((p) => pathname === p || pathname.startsWith(p + '/'));
  const open = phase !== 'idle';

  // Decide whether to show — once, shortly after first paint.
  useEffect(() => {
    if (suppressed) return;
    let seen = false;
    try {
      seen = localStorage.getItem(GATE_KEY) === '1';
    } catch {}
    if (seen) return;
    reduced.current = prefersReducedMotion();
    const t = setTimeout(() => {
      openerRef.current = (document.activeElement as HTMLElement) ?? null;
      try {
        localStorage.setItem(GATE_KEY, '1');
      } catch {}
      setPhase('offer');
    }, SHOW_DELAY_MS);
    return () => clearTimeout(t);
  }, [suppressed]);

  const close = useCallback(() => {
    setPhase('idle');
    requestAnimationFrame(() => openerRef.current?.focus?.());
  }, []);

  // Scroll lock + Esc + focus trap while open.
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab') return;
      const panel = panelRef.current;
      if (!panel) return;
      const f = panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, close]);

  // Move focus into the dialog when a new phase appears.
  useEffect(() => {
    if (phase === 'idle') return;
    const panel = panelRef.current;
    if (!panel) return;
    const target = panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel.querySelector<HTMLElement>('input, button, a[href]');
    requestAnimationFrame(() => target?.focus());
  }, [phase]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError('Enter a valid email so we can send your drops.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: value, source: 'welcome_crate' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error?.code === 'rate_limited' ? 'One moment — try that again in a few seconds.' : 'Something went wrong. Please try again.');
        setSubmitting(false);
        return;
      }
      if (typeof data.code === 'string') setCode(data.code);
      setSubmitting(false);
      if (reduced.current) {
        setPhase('revealed');
      } else {
        setPhase('opening');
        setTimeout(() => setPhase('revealed'), OPEN_ANIM_MS);
      }
    } catch {
      setError('You appear to be offline. Check your connection and try again.');
      setSubmitting(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  }

  if (!open) return null;

  // The entrance (drop → thud → open) plays once on first appearance, skipped under reduced motion.
  const animate = !reduced.current;

  return (
    <div
      className={cn('fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-6', styles.overlay)}
      style={{ background: 'color-mix(in srgb, var(--color-ink) 78%, transparent)', backdropFilter: 'blur(4px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wk-welcome-title"
        className={cn('relative w-full max-w-sm overflow-hidden rounded-[12px] bg-ink-2 p-6 text-center shadow-2xl ring-1 ring-line-2 sm:p-7', animate && styles.panelDrop)}
      >
        <button
          type="button"
          onClick={close}
          aria-label="Close"
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full text-mute transition-colors hover:bg-ink-3 hover:text-bone"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </button>

        <CrateArt enter={animate && phase === 'offer'} burst={phase === 'opening'} />

        {phase === 'opening' ? (
          <div aria-live="polite">
            <h2 id="wk-welcome-title" className="display mt-1 text-[22px]">
              Opening your crate…
            </h2>
            <p className="mt-2 text-[14px] text-bone-2">Hold tight.</p>
          </div>
        ) : phase === 'revealed' ? (
          <div className={styles.reveal}>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-acid">Welcome crate opened</p>
            <h2 id="wk-welcome-title" className="display mt-1 text-[26px]">
              15% off, unlocked
            </h2>
            <p className="mx-auto mt-2 max-w-[18rem] text-[14px] text-bone-2">You're on the list for monthly drops. Here's your welcome code — paste it in the promo box at checkout.</p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <code className="rounded-[6px] border border-dashed border-line-2 bg-ink px-3 py-2 font-mono text-[16px] font-semibold tracking-[0.12em] text-bone">{code}</code>
              <button type="button" onClick={copy} className={buttonClass('secondary', 'md')} aria-live="polite">
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <Link href="/shop" onClick={close} className={cn(buttonClass('primary', 'lg'), 'mt-5 w-full')} data-autofocus>
              Browse the shop
            </Link>
          </div>
        ) : (
          <div className={cn(animate && styles.contentEnter)}>
            <p className="text-[13px] font-semibold uppercase tracking-wide text-acid">A gift for new members</p>
            <h2 id="wk-welcome-title" className="display mt-1 text-[26px]">
              Open your welcome crate
            </h2>
            <p className="mx-auto mt-2 max-w-[19rem] text-[14px] text-bone-2">
              Drop your email for <span className="font-semibold text-bone">15% off your first order</span> and first dibs on our monthly limited-time drops.
            </p>
            <form onSubmit={submit} className="mt-4 text-left" noValidate>
              <label htmlFor="wk-welcome-email" className="sr-only">
                Email address
              </label>
              <input
                id="wk-welcome-email"
                type="email"
                inputMode="email"
                autoComplete="email"
                required
                data-autofocus
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="you@email.com"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'wk-welcome-error' : undefined}
                disabled={submitting}
                className="h-11 w-full rounded-[6px] border border-line bg-ink px-3 text-[15px] text-bone outline-none transition-colors placeholder:text-mute-2 focus:border-bone-2 disabled:opacity-50"
              />
              {error && (
                <p id="wk-welcome-error" className="mt-1.5 text-[13px] text-danger">
                  {error}
                </p>
              )}
              <button type="submit" disabled={submitting} className={cn(buttonClass('primary', 'lg'), 'mt-3 w-full')}>
                {submitting ? 'Unlocking…' : 'Unlock 15% off'}
              </button>
            </form>
            <button type="button" onClick={close} className="mt-3 text-[13px] text-mute underline decoration-line-2 underline-offset-4 hover:text-bone">
              No thanks, maybe later
            </button>
            <p className="mt-3 text-[12px] text-mute-2">One email a month at most. Unsubscribe anytime.</p>
          </div>
        )}
      </div>
    </div>
  );
}
