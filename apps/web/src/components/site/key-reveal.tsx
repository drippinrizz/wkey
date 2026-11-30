'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DripLines } from '@/components/brand/drip-lines';
import type { ClubStage } from '../../../../../art/home/live-stage.mjs';
import s from './club-room.module.css';

const crew = [
  { name: 'Burnt toast', role: 'At the speaker', line: '“I heard the whole thing. Unfortunately.”' },
  { name: 'Paper bag', role: 'In the archives', line: '“Yeah, I kept the receipt.”' },
  { name: 'Paperclip', role: 'On patch duty', line: '“I plugged it back in. Try yelling now.”' },
  { name: 'Gelatinous slime', role: 'Watching chat', line: '“Oh! That one was for me.”' },
];
type Mode = 'closed' | 'opening' | 'tour' | 'complete';
const identityAsset = (path: string) => path;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const travelMs = 900,
  holdMs = 2200;

export function KeyReveal() {
  const [mode, setMode] = useState<Mode>('closed'),
    [who, setWho] = useState(-1),
    [live, setLive] = useState(false);
  const status = useRef<Mode>('closed'),
    elapsed = useRef(0),
    phaseTime = useRef(0),
    position = useRef(0),
    door = useRef(0);
  const clock = useRef(0),
    lastTick = useRef(0),
    key = useRef<HTMLButtonElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ClubStage | null>(null),
    section = useRef<HTMLElement>(null),
    select = useRef<() => void>(() => {});
  const sync = useCallback(() => {
    const phase = status.current;
    engine.current?.show(
      phase === 'closed' ? 'closed' : phase === 'opening' ? 'opening' : 'inside',
      door.current,
      position.current,
    );
  }, []);
  const setPhase = useCallback(
    (v: Mode) => {
      status.current = v;
      setMode(v);
      sync();
    },
    [sync],
  );
  const finish = useCallback(() => {
    cancelAnimationFrame(clock.current);
    door.current = 1;
    position.current = 0;
    setWho(-1);
    setPhase('complete');
  }, [setPhase]);
  const enter = useCallback(() => {
    if (status.current !== 'closed') return;
    elapsed.current = phaseTime.current = door.current = position.current = 0;
    setPhase('opening');
    lastTick.current = performance.now();
    const tick = (now: number) => {
      if (status.current === 'closed' || status.current === 'complete') return;
      const delta = document.hidden ? 0 : Math.max(0, now - lastTick.current);
      lastTick.current = now;
      elapsed.current += delta;
      if (status.current === 'opening') {
        const duration = reduced() ? 0 : 2350;
        door.current = duration ? Math.min(1, elapsed.current / duration) : 1;
        sync();
        const rigs = canvas.current?.dataset.rigs;
        if (door.current === 1 && (rigs === '4' || elapsed.current >= duration + 4000)) {
          phaseTime.current = 0;
          setPhase('tour');
        }
      } else {
        phaseTime.current += delta;
        const start = Math.max(0, phaseTime.current - 450);
        const leg = travelMs + holdMs,
          index = Math.floor(start / leg);
        if (index >= crew.length) {
          finish();
          return;
        }
        const k = Math.min(1, (start - index * leg) / travelMs);
        position.current = index + (reduced() ? (k > 0.5 ? 1 : 0) : k);
        sync();
        setWho(k >= 0.55 ? index : index - 1);
      }
      clock.current = requestAnimationFrame(tick);
    };
    clock.current = requestAnimationFrame(tick);
  }, [finish, setPhase, sync]);
  useEffect(() => {
    select.current = enter;
  }, [enter]);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let gone = false;
    const fail = () => {
      if (!gone) {
        engine.current?.dispose();
        engine.current = null;
        setLive(false);
      }
    };
    void import('../../../../../art/home/live-stage.mjs')
      .then(async ({ mountClub }) => {
        if (gone) return;
        const instance = await mountClub(
          el,
          identityAsset,
          (n) => {
            if (n === -2) select.current();
          },
          fail,
        );
        if (gone) {
          instance.dispose();
          return;
        }
        engine.current = instance;
        sync();
        setLive(true);
      })
      .catch(fail);
    const keyboard = (e: KeyboardEvent) => {
      const t = e.target;
      if (
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        (t instanceof HTMLElement && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)))
      )
        return;
      if (e.key.toLowerCase() === 'w' && status.current === 'closed') {
        e.preventDefault();
        enter();
      }
      if (e.key === 'Escape' && (status.current === 'opening' || status.current === 'tour')) finish();
    };
    const visibility = () => {
      lastTick.current = performance.now();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('keydown', keyboard);
    return () => {
      gone = true;
      cancelAnimationFrame(clock.current);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('keydown', keyboard);
      engine.current?.dispose();
      engine.current = null;
    };
  }, [enter, finish, sync]);
  useEffect(() => {
    if (mode !== 'complete') return;
    const product = document.getElementById('product');
    const id = requestAnimationFrame(() => {
      product?.focus({ preventScroll: true });
      product?.scrollIntoView({ behavior: reduced() ? 'instant' : 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(id);
  }, [mode]);
  function replay() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    door.current = position.current = 0;
    setWho(-1);
    setPhase('closed');
    requestAnimationFrame(() => key.current?.focus({ preventScroll: true }));
  }
  const actor = crew[who];
  return (
    <section
      id="inside-the-w"
      ref={section}
      className={s.track}
      data-mode={mode}
      data-live={live}
      aria-label="WKeyClub entrance"
    >
      <div className={s.stage}>
        <div className={s.field}>
          <DripLines tone="acid" className={s.drip} />
        </div>
        <h1 className={s.sr}>WKeyClub, the AI buddy for your stream</h1>
        <canvas className={s.canvas} aria-hidden ref={canvas} />
        {mode === 'closed' && (
          <button
            ref={key}
            className={live ? s.keyAction : s.cssKey}
            onClick={enter}
            onFocus={() => engine.current?.cue(true)}
            onBlur={() => engine.current?.cue(false)}
            aria-label="Enter WKeyClub by pressing the W key"
          >
            {!live && <span aria-hidden>W</span>}
          </button>
        )}
        {(mode === 'opening' || mode === 'tour') && (
          <button className={s.skip} onClick={finish}>
            Skip intro <span aria-hidden>→</span>
          </button>
        )}
        {mode === 'tour' && actor && (
          <div
            className={s.caption}
            data-side={who === 0 || who === 2 ? 'right' : 'left'}
            key={actor.name}
            aria-live="polite"
          >
            <p>{actor.role}</p>
            <h2>{actor.name}</h2>
            <blockquote>{actor.line}</blockquote>
          </div>
        )}
        {mode === 'complete' && (
          <div className={s.after}>
            <button onClick={replay}>Replay the intro</button>
            <a href="#product">Meet your co-host ↓</a>
          </div>
        )}
        <noscript>
          <a href="/buddy" className={s.skip}>
            Meet your buddy
          </a>
        </noscript>
      </div>
    </section>
  );
}
