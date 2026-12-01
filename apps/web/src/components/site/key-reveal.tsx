'use client';

import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { DripLines } from '@/components/brand/drip-lines';
import { EntranceKey } from './entrance-key';
import { IdleRoom } from './idle-room';
import { ModeTabs } from './mode-tabs';
import type { prepareCast } from './club-cast';
import { loadClubArt, type Portrait } from './load-club';
import { InkBloom, prepareInk } from './ink-bloom';
import { INTRO_SECONDS } from './intro-motion';
import { ease } from './switch-flight';
import s from './club-room.module.css';

const crew = [
  {
    id: 'toast',
    name: 'Burnt toast',
    first: 'Burnt',
    last: 'toast',
    role: 'At the speaker',
    line: '“I heard the whole thing. Unfortunately.”',
  },
  {
    id: 'paperbag',
    name: 'Paper bag',
    first: 'Paper',
    last: 'bag',
    role: 'In the archives',
    line: '“Yeah, I kept the receipt.”',
  },
  {
    id: 'wireclip',
    name: 'Paperclip',
    first: 'Paper',
    last: 'clip',
    role: 'On patch duty',
    line: '“I plugged it back in. Try yelling now.”',
  },
  {
    id: 'gelatinous-slime',
    name: 'Gelatinous slime',
    first: 'Gelatinous',
    last: 'slime',
    role: 'Watching chat',
    line: '“Oh! That one was for me.”',
  },
];
const IntroLines = memo(DripLines);
const tourSpan = crew.length;
const transitionInk = ['d9d9d9', '111111', 'cdcdcd', 'c6ff3d'];
const start = { position: 0, exit: 0, complete: false };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function KeyReveal() {
  const [gate, setGate] = useState<'loading' | 'closed' | 'opening' | 'entered'>('loading');
  const [scroll, setScroll] = useState(start);
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stalled, setStalled] = useState(false);
  const [live, setLive] = useState(false);
  const [portraits, setPortraits] = useState<Portrait[]>([]);
  const [quiet, setQuiet] = useState(false);
  const [paused, setPaused] = useState(false);
  const key = useRef<HTMLButtonElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const club = useRef<HTMLDivElement>(null);
  const portraitSlot = useRef<HTMLDivElement>(null);
  const roomSlot = useRef<HTMLDivElement>(null);
  const fallback = useRef<HTMLCanvasElement>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const engine = useRef<Awaited<ReturnType<typeof prepareCast>> | null>(null);
  const lost = useRef(false);
  const skipPending = useRef(false);
  const returnPlace = useRef<{ id: string; top: number; y: number } | null>(null);
  const entered = gate === 'entered';
  const mode = entered ? (scroll.complete ? 'complete' : 'tour') : gate;
  const showingPortrait = mode === 'opening' || mode === 'tour';
  const shot = mode === 'complete' ? 'room' : showingPortrait ? 'tour' : 'waiting';
  const finishFlight = useCallback(() => setGate(g => g === 'opening' ? 'entered' : g), []);
  const castPosition = scroll.position;
  const who = Math.min(crew.length - 1, Math.floor(castPosition));
  const beat = Math.min(1, castPosition - who);
  const shotTime = quiet ? 1.6 : beat * INTRO_SECONDS;
  const actor = crew[who];
  const fade = quiet ? 0 : who === crew.length - 1 ? scroll.exit : ease(who === 0 ? .84 : .76, 1, beat);
  const arriving = quiet || who === 0 ? 1 : ease(0, 0.125, beat);
  const leaving = fade > 0;
  const palette = leaving ? (crew[who + 1]?.id ?? 'product') : actor.id;

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setQuiet(motion.matches);
    sync();
    motion.addEventListener('change', sync);
    return () => motion.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (gate !== 'closed' || quiet) return;
    const timer = window.setTimeout(prepareInk, 0);
    return () => window.clearTimeout(timer);
  }, [gate, quiet]);

  useEffect(() => {
    let active = true,
      reveal = 0;
    setStalled(false);
    setProgress(0);
    const watchdog = window.setTimeout(() => setStalled(true), 12000);
    const abort = new AbortController();
    // One renderer moves from the portrait to the lineup and back when scrubbing.
    const surface = document.createElement('canvas');
    surface.className = s.castCanvas;
    portraitSlot.current?.append(surface);
    canvas.current = surface;
    surface.addEventListener(
      'webglcontextlost',
      (event) => {
        if (!active || !engine.current) return;
        event.preventDefault();
        lost.current = true;
        setLive(false);
        setAttempt((a) => a + 1);
      },
      { signal: abort.signal },
    );
    let job: ReturnType<typeof loadClubArt> | undefined;
    const prepare = async () => {
      if (!reduced() && !lost.current) {
        try {
          const { prepareCast } = await import('./club-cast');
          const renderer = await prepareCast(surface, setProgress, abort.signal);
          if (!active) {
            renderer.dispose();
            return;
          }
          engine.current = renderer;
          setLive(true);
          return;
        } catch (error) {
          if (!active) return;
          console.warn('Clubhouse using fallback artwork', error);
        }
      }
      job = loadClubArt(
        crew.map((actor) => actor.id),
        !reduced(),
        setProgress,
      );
      const images = await job.ready;
      if (active) setPortraits(images);
    };
    prepare()
      .then(() => {
        if (!active) return;
        window.clearTimeout(watchdog);
        reveal = window.setTimeout(
          () => setGate((g) => (g === 'loading' ? 'closed' : g)),
          reduced() ? 0 : 190,
        );
      })
      .catch(() => {
        if (active) setStalled(true);
      });
    return () => {
      active = false;
      window.clearTimeout(watchdog);
      window.clearTimeout(reveal);
      abort.abort();
      job?.dispose();
      engine.current = null;
      canvas.current = null;
      surface.remove();
    };
  }, [attempt]);

  // Remember the section on this history entry. Coming back from a hoodie
  // should reopen the receipt even if the CRT hasn't sized itself yet.
  useLayoutEffect(() => {
    const place = history.state?.clubReturn ?? returnPlace.current;
    if (place && Number.isFinite(place.y) && Number.isFinite(place.top)) {
      returnPlace.current = place;
      setGate('entered');
      history.replaceState({ ...history.state, clubReturn: null }, '');
      const anchor = document.getElementById(place.id);
      const receipt = anchor?.closest('#club-receipt');
      if (!anchor || !receipt) return;

      // The CRT grows above the receipt when its artwork is ready on Back.
      // Keep the printed line in place until the reader takes over.
      const controls = new AbortController();
      const resize = new ResizeObserver(() => {
        if (!anchor.getClientRects().length || !document.querySelector('#inside-the-w[data-entered]')) return;
        const delta = anchor.getBoundingClientRect().top - place.top;
        if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
      });
      resize.observe(document.body);
      resize.observe(receipt);
      const stop = () => { resize.disconnect(); controls.abort(); };
      for (const event of ['wheel', 'pointerdown', 'touchstart', 'keydown', 'hashchange', 'pagehide']) {
        window.addEventListener(event, stop, { capture: true, passive: true, signal: controls.signal });
      }
      return stop;
    }
  }, []);
  useEffect(() => {
    if (!entered) return;
    function remember(event: MouseEvent) {
      const link = event.target instanceof Element && event.target.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
          link.origin !== location.origin || link.pathname === location.pathname) return;
      const section = link.closest('section[id], #club-receipt');
      history.replaceState({ ...history.state, clubReturn: {
        id: section?.id ?? '', top: section?.getBoundingClientRect().top ?? 0, y: window.scrollY,
      } }, '');
    }
    document.addEventListener('click', remember, true);
    return () => document.removeEventListener('click', remember, true);
  }, [entered]);

  useLayoutEffect(() => {
    if (!entered || !track.current || !stage.current) return;
    const strip = track.current,
      panel = stage.current;
    let raf = 0, last = 0, dirty = false;
    function measure() {
      const rect = strip.getBoundingClientRect(), h = panel.clientHeight;
      const distance = Math.max(0, -rect.top), range = Math.max(1, rect.height - h);
      return {
        position: Math.min(tourSpan, distance / range * tourSpan),
        exit: ease(0, 1, (distance - range) / Math.max(1, h)),
        complete: rect.bottom <= 64,
      };
    }
    let current = start, target = start;
    function update(now: number) {
      raf = 0;
      if (dirty) { target = measure(); dirty = false; }
      if (current.position === target.position && current.exit === target.exit && current.complete === target.complete) return;
      const snap = quiet || target.complete || current.complete;
      const weight = snap ? 1 : -Math.expm1(-Math.max(0, now - last) / 95);
      const approach = (from: number, to: number) =>
        Math.abs(to - from) < .0005 ? to : from + (to - from) * weight;
      current = {
        position: approach(current.position, target.position),
        exit: approach(current.exit, target.exit),
        complete: target.complete,
      };
      setScroll(current);
      last = now;
      if (current.position !== target.position || current.exit !== target.exit) raf = requestAnimationFrame(update);
    }
    function schedule() {
      dirty = true;
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(update);
      }
    }
    if (returnPlace.current) {
      const place = returnPlace.current;
      returnPlace.current = null;
      const anchor = document.getElementById(place.id);
      window.scrollTo({ top: anchor ? window.scrollY + anchor.getBoundingClientRect().top - place.top : place.y, behavior: 'instant' });
    } else if (skipPending.current) {
      skipPending.current = false;
      const product = document.getElementById('product');
      product?.focus({ preventScroll: true });
      product?.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
    current = target = measure();
    setScroll(current);
    const resize = new ResizeObserver(schedule);
    resize.observe(strip);
    resize.observe(panel);
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      window.removeEventListener('scroll', schedule);
    };
  }, [entered, quiet]);

  useLayoutEffect(() => {
    const slot = shot === 'room' ? roomSlot.current : portraitSlot.current;
    if (!live || !slot || !canvas.current) return;
    if (canvas.current.parentElement !== slot) slot.append(canvas.current);
    engine.current?.setShot(shot, who, shot === 'room' && paused);
  }, [shot, who, live, paused]);
  useLayoutEffect(() => {
    if (showingPortrait) engine.current?.seek(shotTime);
  }, [showingPortrait, live, who, shotTime]);
  useLayoutEffect(() => {
    const el = fallback.current,
      portrait = portraits[who];
    if (!el || !portrait || live || !showingPortrait) return;
    const image = (!quiet && portrait.sheet) || portrait.still;
    const atlas = image === portrait.sheet;
    const columns = who === 0 ? 8 : 6, rows = who === 0 ? 6 : 4;
    const w = image.naturalWidth / (atlas ? columns : 1),
      h = image.naturalHeight / (atlas ? rows : 1);
    const duration = who === 0 ? INTRO_SECONDS : 2.88;
    const frame = atlas ? Math.round(Math.min(1, shotTime / duration) * (columns * rows - 1)) : 0;
    if (el.width !== w || el.height !== h) {
      el.width = w;
      el.height = h;
    }
    const ctx = el.getContext('2d');
    ctx?.clearRect(0, 0, w, h);
    ctx?.drawImage(image, (frame % columns) * w, Math.floor(frame / columns) * h, w, h, 0, 0, w, h);
  }, [showingPortrait, portraits, quiet, live, who, shotTime]);

  const skip = useCallback(() => {
    if (!entered) {
      skipPending.current = true;
      setGate('entered');
      return;
    }
    const product = document.getElementById('product');
    product?.focus({ preventScroll: true });
    product?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [entered]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)))
      )
        return;
      if (mode === 'closed' && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        setGate('opening');
      }
      if ((mode === 'opening' || mode === 'tour') && e.key === 'Escape') skip();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, skip]);
  function replay() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setScroll(start);
    setPaused(false);
    setGate('closed');
    requestAnimationFrame(() => key.current?.focus({ preventScroll: true }));
  }

  return (
    <section
      id="inside-the-w"
      className={s.track}
      data-mode={mode}
      data-entered={entered || undefined}
      data-live={live}
      data-buddy={actor.id}
      data-palette={palette}
      aria-label="WKeyClub entrance"
      style={
        {
          '--cast-opacity': arriving * (1 - fade),
          '--name-x': (quiet ? 0 : -18 * (1 - arriving)) + 'px',
          '--quote': quiet ? 1 : ease(0.075, 0.21, beat),
          '--mark-scale': 1 + (quiet ? 0 : (0.14 * scroll.position) / tourSpan),
        } as CSSProperties
      }
    >
      <div ref={track} className={s.scrollTrack}>
        <div ref={stage} className={s.stage}>
          <h1 className={s.sr}>WKeyClub, the AI buddy for your stream</h1>
          {mode === 'closed' && <ModeTabs active="website" />}
          <div
            className={s.field}
            style={
              { '--drawn': `${progress * 1.6}px`, '--gap': `${(100 - progress) * 1.6}px` } as CSSProperties
            }
          >
            <IntroLines tone="acid" className={s.drip} />
          </div>
          <div ref={club} className={s.club} aria-hidden="true">
            {showingPortrait && (
              <>
                <div className={s.introBackdrop}>
                  {mode === 'tour' && !quiet && (
                    <InkBloom
                      index={leaving ? who + 1 : who}
                      paint={leaving ? transitionInk[who] : undefined}
                      progress={leaving ? fade : Math.min(1, beat / 0.44)}
                    />
                  )}
                </div>
                <div className={s.introMark}>
                  <IntroLines tone="intro" />
                </div>
              </>
            )}
            <div className={s.portrait}>
              <div ref={portraitSlot} className={s.groupFrame} />
              {!live && <canvas ref={fallback} className={s.castCanvas} />}
            </div>
          </div>
          {(mode === 'closed' || mode === 'opening') && (
            <div className={s.entrance}>
              <button
                ref={key}
                className={s.keyButton}
                onClick={() => setGate('opening')}
                disabled={mode !== 'closed'}
                aria-label="Enter WKeyClub by pressing the W key"
              >
                <EntranceKey
                  onEntered={mode === 'opening' ? finishFlight : undefined}
                  room={club}
                />
              </button>
            </div>
          )}
          {(mode === 'opening' || mode === 'tour') && (
            <>
              {mode === 'tour' && scroll.position < .06 && <p className={s.scrollHint}>Scroll to meet the club ↓</p>}
              <button className={s.skip} type="button" onClick={skip}>
                Skip intro
              </button>
            </>
          )}
          {showingPortrait && (
            <div className={s.titles}>
              <div className={s.caption} aria-live="polite">
                <p>{actor.role}</p>
                <h2 aria-label={actor.name}>
                  <span>{actor.first}</span>
                  {actor.id !== 'wireclip' && ' '}
                  <em>{actor.last}</em>
                </h2>
                <blockquote>{actor.line}</blockquote>
              </div>
            </div>
          )}
          {mode === 'loading' && (
            <div
              className={s.sr}
              role="progressbar"
              aria-label="Loading the club"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            />
          )}
          {mode === 'loading' && stalled && (
            <div className={s.loadActions}>
              <button onClick={() => setAttempt((a) => a + 1)}>Retry loading</button>
              <button onClick={skip}>Skip to product</button>
            </div>
          )}
          <noscript>
            <a href="/buddy" className={s.noScript}>
              Meet your buddy
            </a>
          </noscript>
        </div>
      </div>
      {entered && (
        <div className={s.lineup}>
          <div
            className={s.idleRoom}
            hidden={!live || mode !== 'complete'}
            role="img"
            aria-label="Burnt toast, Paper bag, Paperclip and Gelatinous slime idling together in the green clubhouse."
          >
            <div ref={roomSlot} className={s.groupFrame} />
          </div>
          <IdleRoom
            onReplay={replay}
            live={live && mode === 'complete'}
            paused={paused}
            setPaused={setPaused}
          />
        </div>
      )}
    </section>
  );
}
