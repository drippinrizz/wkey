'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { DripLines } from '@/components/brand/drip-lines';
import { EntranceKey } from './entrance-key';
import { loadClubArt } from './load-club';
import s from './club-room.module.css';

const crew = [
  { id: 'toast', x: .14, ratio: 240/342, size: 1, name: 'Burnt toast', role: 'At the speaker', line: '“I heard the whole thing. Unfortunately.”' },
  { id: 'paperbag', x: .39, ratio: 330/319, size: 1.01, name: 'Paper bag', role: 'In the archives', line: '“Yeah, I kept the receipt.”' },
  { id: 'wireclip', x: .63, ratio: 326/342, size: 1.06, name: 'Paperclip', role: 'On patch duty', line: '“I plugged it back in. Try yelling now.”' },
  { id: 'gelatinous-slime', x: .88, ratio: 301/293, size: .81, name: 'Gelatinous slime', role: 'Watching chat', line: '“Oh! That one was for me.”' },
];
const room = '/home/club/room.webp';
const poses = (id: string) => `/home/club/${id}-poses.webp`;
const assets = [room, ...crew.map(actor => poses(actor.id))];
type Mode = 'loading' | 'closed' | 'opening' | 'tour' | 'complete';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function KeyReveal() {
  const [mode, setMode] = useState<Mode>('loading');
  const [who, setWho] = useState(0);
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stalled, setStalled] = useState(false);
  const key = useRef<HTMLButtonElement>(null);
  const decoded = useRef<HTMLImageElement[]>([]);
  const pending = useRef<ReturnType<typeof loadClubArt> | null>(null);
  const loading = mode === 'loading';

  useEffect(() => {
    let active = true;
    let reveal = 0;
    setStalled(false);
    setProgress(0);
    const watchdog = window.setTimeout(() => setStalled(true), 12000);
    const job = loadClubArt(assets, setProgress);
    pending.current = job;
    job.ready.then(images => {
      if (!active) return;
      window.clearTimeout(watchdog);
      decoded.current = images;
      pending.current = null;
      // Let the final stroke reach its endpoint before the palette changes.
      reveal = window.setTimeout(() => setMode(current => current === 'loading' ? 'closed' : current), reduced() ? 0 : 190);
    }).catch(() => { if (active && pending.current === job) setStalled(true); });
    return () => {
      active = false;
      window.clearTimeout(watchdog);
      window.clearTimeout(reveal);
      job.dispose();
      pending.current = null;
      decoded.current = [];
    };
  }, [attempt]);

  // One timer per shot. Switching tabs pauses the tour on the current character.
  useEffect(() => {
    if (mode !== 'opening' && mode !== 'tour') return;
    let remaining = mode === 'opening' ? (reduced() ? 100 : 1500) : 2850;
    let start = 0;
    let timer = 0;
    const next = () => {
      if (mode === 'opening') setMode('tour');
      else if (who < crew.length - 1) setWho(who + 1);
      else setMode('complete');
    };
    const resume = () => {
      if (document.hidden) return;
      start = performance.now();
      timer = window.setTimeout(next, Math.max(0, remaining));
    };
    const visibility = () => {
      if (document.hidden) {
        if (timer) remaining -= performance.now() - start;
        window.clearTimeout(timer);
        timer = 0;
      } else resume();
    };
    resume();
    document.addEventListener('visibilitychange', visibility);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', visibility); };
  }, [mode, who]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)))) return;
      if (mode === 'closed' && e.key.toLowerCase() === 'w') {
        e.preventDefault(); setMode('opening');
      }
      if ((mode === 'opening' || mode === 'tour') && e.key === 'Escape') setMode('complete');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);

  useEffect(() => {
    if (mode !== 'complete') return;
    const product = document.getElementById('product');
    const frame = requestAnimationFrame(() => {
      product?.focus({ preventScroll: true });
      product?.scrollIntoView({ block: 'start', behavior: reduced() ? 'instant' : 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [mode]);

  function replay() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setWho(0);
    if (!decoded.current.length) setAttempt(a => a + 1);
    setMode(decoded.current.length ? 'closed' : 'loading');
    requestAnimationFrame(() => key.current?.focus({ preventScroll: true }));
  }

  const actor = crew[who];
  const inside = mode === 'tour' || mode === 'complete';
  return (
    <section id="inside-the-w" className={s.track} data-mode={mode} data-side={who % 2 ? 'right' : 'left'} aria-label="WKeyClub entrance">
      <div className={s.stage}>
        <h1 className={s.sr}>WKeyClub, the AI buddy for your stream</h1>
        <div className={s.field} style={{ '--drawn': `${progress * 1.6}px`, '--gap': `${(100 - progress) * 1.6}px` } as CSSProperties}><DripLines tone="acid" className={s.drip} /></div>
        {!loading && decoded.current.length > 0 && (
          <div className={s.club} aria-hidden="true" style={{ '--station': inside ? actor.x : .5 } as CSSProperties}>
            <div className={s.roomPan}>
              <div className={s.wall} style={{ backgroundImage: `url(${decoded.current[0].src})` }} />
              {crew.map((buddy, i) => (
                <div className={s.puppet} key={buddy.id} data-acting={mode === 'tour' && who === i}
                  style={{ left: `${buddy.x * 100}%`, '--size': buddy.size, aspectRatio: buddy.ratio } as CSSProperties}>
                  <span className={s.poses} style={{ backgroundImage: `url(${decoded.current[i + 1].src})` }} />
                </div>
              ))}
            </div>
          </div>
        )}
        {(mode === 'closed' || mode === 'opening') && (
          <div className={s.entrance}>
            <span className={s.switch} aria-hidden="true"><i /><b /></span>
            <button ref={key} className={s.keyButton} onClick={() => setMode('opening')} disabled={mode !== 'closed'}
              aria-label="Enter WKeyClub by pressing the W key"><EntranceKey spinning={mode === 'closed'} /></button>
          </div>
        )}
        {(mode === 'opening' || mode === 'tour') && <button className={s.skip} onClick={() => setMode('complete')}>Skip intro <span aria-hidden>→</span></button>}
        {mode === 'tour' && <div key={actor.id} className={s.caption} data-side={who % 2 ? 'left' : 'right'} aria-live="polite">
          <p>{actor.role}</p><h2>{actor.name}</h2><blockquote>{actor.line}</blockquote>
        </div>}
        {mode === 'complete' && <div className={s.after}><button onClick={replay}>Replay the intro</button><a href="#product">Meet your co-host ↓</a></div>}
        {loading && <div className={s.sr} role="progressbar" aria-label="Loading the club" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} />}
        {loading && stalled && <div className={s.loadActions}><button onClick={() => setAttempt(a => a + 1)}>Retry loading</button><button onClick={() => { pending.current?.dispose(); pending.current = null; setMode('complete'); }}>Skip to product</button></div>}
        <noscript><a href="/buddy" className={s.noScript}>Meet your buddy</a></noscript>
      </div>
    </section>
  );
}
