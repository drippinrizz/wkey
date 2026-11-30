'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { DripLines } from '@/components/brand/drip-lines';
import { EntranceKey } from './entrance-key';
import { IdleRoom } from './idle-room';
import { ModeTabs } from './mode-tabs';
import type { prepareCast } from './club-cast';
import { loadClubArt, type Portrait } from './load-club';
import s from './club-room.module.css';
import { InkBloom, prepareInk } from './ink-bloom';

const crew = [
  { id: 'toast', name: 'Burnt toast', first: 'Burnt', last: 'toast', role: 'At the speaker', line: '“I heard the whole thing. Unfortunately.”' },
  { id: 'paperbag', name: 'Paper bag', first: 'Paper', last: 'bag', role: 'In the archives', line: '“Yeah, I kept the receipt.”' },
  { id: 'wireclip', name: 'Paperclip', first: 'Paper', last: 'clip', role: 'On patch duty', line: '“I plugged it back in. Try yelling now.”' },
  { id: 'gelatinous-slime', name: 'Gelatinous slime', first: 'Gelatinous', last: 'slime', role: 'Watching chat', line: '“Oh! That one was for me.”' },
];
type Mode = 'loading' | 'closed' | 'opening' | 'tour' | 'complete';
const SHOT_MS = 3240;
const DISSOLVE_LEAD_MS = 800;
// Meet each next shot at its monochrome luminance. The final shot meets the green product page.
const transitionInk = ['d9d9d9', '111111', 'cdcdcd', 'c6ff3d'];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function KeyReveal() {
  const [mode, setMode] = useState<Mode>('loading');
  const [who, setWho] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [handoff, setHandoff] = useState(false);
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stalled, setStalled] = useState(false);
  const [live, setLive] = useState(false);
  const [mediaVersion,setMediaVersion]=useState(0);
  const [paused, setPaused] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Awaited<ReturnType<typeof prepareCast>> | null>(null);
  const lost = useRef(false);
  const key = useRef<HTMLButtonElement>(null);
  const club = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const arrive = useCallback(() => setMode(current => current === 'opening' ? 'tour' : current), []);
  const decoded = useRef<Portrait[]>([]);
  const pending = useRef<ReturnType<typeof loadClubArt> | null>(null);
  const loading = mode === 'loading';
  useEffect(() => {
    if (mode !== 'closed' || reduced()) return;
    const timer = window.setTimeout(prepareInk, 0);
    return () => window.clearTimeout(timer);
  }, [mode]);

  useEffect(() => {
    let active = true;
    let reveal = 0;
    setStalled(false);
    setProgress(0);
    const watchdog = window.setTimeout(() => setStalled(true), 12000);
    const abort = new AbortController();
    canvas.current?.addEventListener('webglcontextlost',event=>{
      if (!active || !engine.current) return;
      event.preventDefault();lost.current=true;setLive(false);setAttempt(a=>a+1);
    },{signal:abort.signal});
    let job:ReturnType<typeof loadClubArt> | undefined;
    const prepare = async () => {
      if (!reduced() && !lost.current && canvas.current) {
        try {
          const {prepareCast} = await import('./club-cast');
          const stage = await prepareCast(canvas.current, setProgress, abort.signal);
          if (!active) { stage.dispose(); return; }
          engine.current = stage;
          setLive(true);
          return;
        } catch (error) { if (!active) return; console.warn('Clubhouse using fallback artwork',error); }
      }
      job = loadClubArt(crew.map(actor => actor.id), !reduced(), setProgress);
      pending.current = job;
      const images = await job.ready;
      if(active){decoded.current=images;setMediaVersion(v=>v+1);}
    };
    prepare().then(() => {
      if (!active) return;
      window.clearTimeout(watchdog);
      pending.current = null;
      // Let the final stroke reach its endpoint before the palette changes.
      reveal = window.setTimeout(() => setMode(current => current === 'loading' ? 'closed' : current), reduced() ? 0 : 190);
    }).catch(() => { if (active) setStalled(true); });
    return () => {
      active = false;
      window.clearTimeout(watchdog);
      window.clearTimeout(reveal);
      abort.abort();
      job?.dispose();
      engine.current=null;
      pending.current = null;
      decoded.current = [];
    };
  }, [attempt]);

  useLayoutEffect(() => {
    engine.current?.setShot(mode==='complete'?'room':mode==='tour'?'tour':'waiting',who,mode==='complete' && paused);
  }, [live,mode,who,paused]);

  // Begin the color dissolve while the outgoing actor is still on screen.
  useEffect(() => {
    if (mode !== 'tour') return;
    let elapsed = 0, started = 0, fadeTimer = 0, cutTimer = 0;
    const pause = () => {
      if (started) elapsed += performance.now() - started;
      started = 0;
      window.clearTimeout(fadeTimer);
      window.clearTimeout(cutTimer);
    };
    const resume = () => {
      if (document.hidden) return;
      started = performance.now();
      if (!reduced()) fadeTimer = window.setTimeout(() => setLeaving(true), Math.max(0, SHOT_MS - DISSOLVE_LEAD_MS - elapsed));
      cutTimer = window.setTimeout(() => {
        setLeaving(false);
        if (who < crew.length - 1) setWho(who + 1);
        else { setHandoff(!reduced()); setMode('complete'); }
      }, Math.max(0, SHOT_MS - elapsed));
    };
    const visibility = () => { if (document.hidden) pause(); else resume(); };
    resume();
    document.addEventListener('visibilitychange', visibility);
    return () => { pause(); document.removeEventListener('visibilitychange', visibility); };
  }, [mode, who]);

  useLayoutEffect(() => {
    const holder = screen.current, portrait = decoded.current[who];
    if (!holder || !portrait) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let url: string | undefined;
    const show = () => {
      if (url) { URL.revokeObjectURL(url); url = undefined; }
      if (mode !== 'tour' || motion.matches || !portrait.animation) {
        holder.replaceChildren(portrait.still);
        return;
      }
      holder.replaceChildren();
      const image = new Image();
      image.alt = '';
      const source = URL.createObjectURL(portrait.animation);
      url = source;
      image.onload = () => { if (url === source) holder.replaceChildren(image); };
      image.onerror = () => { if (url === source) holder.replaceChildren(portrait.still); };
      image.src = source;
    };
    show();
    motion.addEventListener('change', show);
    return () => {
      if (url) URL.revokeObjectURL(url);
      url = undefined;
      motion.removeEventListener('change', show);
    };
  }, [mode, who, mediaVersion]);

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

  useLayoutEffect(() => {
    if (mode !== 'complete') return;
    const product = document.getElementById('product');
    product?.focus({ preventScroll: true });
    product?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [mode]);

  function replay() {
    window.scrollTo({ top: 0, behavior: 'instant' });
    setWho(0);
    setLeaving(false);
    setHandoff(false);
    setPaused(false);
    if (!engine.current && !decoded.current.length) setAttempt(a => a + 1);
    setMode(engine.current || decoded.current.length ? 'closed' : 'loading');
    requestAnimationFrame(() => key.current?.focus({ preventScroll: true }));
  }

  const actor = crew[who];
  const palette = leaving ? (crew[who + 1]?.id ?? 'product') : actor.id;
  return (
    <section id="inside-the-w" className={s.track} data-mode={mode} data-live={live} data-buddy={actor.id}
      data-palette={palette} data-leaving={leaving || undefined} aria-label={mode === 'complete' ? 'Clubhouse' : 'WKeyClub entrance'}>
      <div className={s.stage}>
        <h1 className={s.sr}>WKeyClub, the AI buddy for your stream</h1>
        {mode==='closed' && <ModeTabs active="website"/>}
        <div className={s.field} style={{ '--drawn': `${progress * 1.6}px`, '--gap': `${(100 - progress) * 1.6}px` } as CSSProperties}><DripLines tone="acid" className={s.drip} /></div>
        <div ref={club} className={mode==='complete'?(live?s.idleRoom:s.inactiveRoom):s.club}
          role={mode==='complete' && live?'img':undefined}
          aria-hidden={mode!=='complete' || !live}
          aria-label={mode==='complete' && live?'Burnt toast, Paper bag, Paperclip and Gelatinous slime idling together in the green clubhouse.':undefined}>
          {(mode==='opening' || mode==='tour') && <>
            <div aria-hidden="true" className={s.introBackdrop}>
              {mode==='tour' && (leaving
                ? <InkBloom key={'paint-' + who} index={who + 1} paint={transitionInk[who]} />
                : <InkBloom key={actor.id} index={who} />)}
            </div>
            <div aria-hidden="true" className={s.introMark}><DripLines tone="intro" /></div>
          </>}
          <div className={mode==='complete'?s.groupFrame:s.portrait}>
            <canvas ref={canvas} className={s.castCanvas} hidden={!live} />
            {!live && mode!=='complete' && <div key={actor.id} ref={screen} className={s.fallbackFrame} />}
          </div>
        </div>
        {(mode === 'closed' || mode === 'opening') && (
          <div className={s.entrance}>
            <button ref={key} className={s.keyButton} onClick={() => setMode('opening')} disabled={mode !== 'closed'}
              aria-label="Enter WKeyClub by pressing the W key"><EntranceKey opening={mode === 'opening'} room={club} onEntered={arrive} /></button>
          </div>
        )}
        {(mode === 'opening' || mode === 'tour') && <button type="button" className={s.skip} onClick={() => setMode('complete')}>Skip intro</button>}
        {mode === 'tour' && <div className={s.titles}><div key={actor.id} className={s.caption} aria-live="polite">
          <p>{actor.role}</p><h2 aria-label={actor.name}><span>{actor.first}</span>{actor.id !== 'wireclip' && ' '}<em>{actor.last}</em></h2><blockquote>{actor.line}</blockquote>
        </div></div>}
        {handoff && createPortal(<div aria-hidden="true" className={s.productDissolve}
          onAnimationEnd={() => setHandoff(false)} />, document.body)}
        {mode === 'complete' && <IdleRoom onReplay={replay} live={live} paused={paused} setPaused={setPaused} />}
        {loading && <div className={s.sr} role="progressbar" aria-label="Loading the club" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} />}
        {loading && stalled && <div className={s.loadActions}><button onClick={() => setAttempt(a => a + 1)}>Retry loading</button><button onClick={() => { pending.current?.dispose(); pending.current = null; setMode('complete'); }}>Skip to product</button></div>}
        <noscript><a href="/buddy" className={s.noScript}>Meet your buddy</a></noscript>
      </div>
    </section>
  );
}
