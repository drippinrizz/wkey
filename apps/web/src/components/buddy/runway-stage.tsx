'use client';
/**
 * The homepage product runway (see lib/buddy/runway.ts for the timeline). The active buddy is a live
 * 3D render flying on its own layer; the two waiting in line are their product posters, small, in the
 * top-right corner. Poking the demo chat holds the buddy on its mark so it can react.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { BUDDY_BODIES, type BuddyConfig } from '@/lib/buddy/schema';
import { typedJawOpening } from '@/lib/buddy/articulation';
import { LANDED_MS, EXIT_START_MS, RUNWAY_MS, firstSlimeKeyframes, runwayAt, runwayKeyframes } from '@/lib/buddy/runway';
import type { BuddyMindState, Burst } from './use-buddy-mind';
import css from './buddy.module.css';
import { DripCutout } from '@/components/brand/drip-lines';

const ModelRig = dynamic(() => import('./model-rig').then(m => m.ModelRig), { ssr: false });

const BURST_GLYPHS: Record<Burst['kind'], string[]> = {
  hearts: ['💛', '💜', '🧡', '💚'],
  stars: ['⭐', '✨', '🌟', '💫'],
  laughs: ['😂', '🤣', 'LOL', '😆'],
  notes: ['🎵', '🎶', '🎵'],
  sparks: ['✨', '⚡', '✨'],
  zzz: ['💤'],
};

/** The mark (landing box), in percent of the stage: left, bottom, width. The stage is 4:3. */
const MARK = { left: 10, bottom: 3, width: 64 };
/** Queue slots (center x, center y) in percent of the stage: the front of the line first. */
const SLOTS = [
  { x: 83, y: 13 },
  { x: 93, y: 13 },
];
/** Queue poster size in percent of stage width. */
const QUEUE_W = 9;

/** Where the front queue slot sits, as a translate in percent of the flyer's own box. */
function queueOffset() {
  const aspect = 3 / 4; // stage height / width
  const cx = MARK.left + MARK.width / 2;
  const cyFromTop = 100 - MARK.bottom - (MARK.width / 2) / aspect;
  return {
    x: ((SLOTS[0].x - cx) / MARK.width) * 100,
    y: (((SLOTS[0].y - cyFromTop) * aspect) / MARK.width) * 100,
  };
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const RUNWAY_LOOKS = BUDDY_BODIES.map(({ value, color, accent }) => ({ body: value, color, accent, accessory: 'none' }));

export function RunwayStage({
  config,
  state,
  bursts,
  pokedAt,
  onBuddyChange,
}: {
  config: Omit<BuddyConfig, 'look'>;
  state: BuddyMindState;
  bursts: Burst[];
  /** last time the visitor poked the demo chat; holds the buddy on its mark for a few seconds */
  pokedAt: number;
  onBuddyChange?: (index: number) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [run, setRun] = useState(0);
  const [runwayMood, setRunwayMood] = useState<BuddyMindState['mood']>('idle');
  const [holding, setHolding] = useState(false);
  const [inView, setInView] = useState(false);
  const [quiet, setQuiet] = useState(prefersReducedMotion);
  const [selected, setSelected] = useState(false);
  const [readyBody, setReadyBody] = useState<string | null>(null);
  const [posterBody, setPosterBody] = useState<string | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const anim = useRef<Animation | null>(null);
  const holdUntil = useRef(0);
  const n = RUNWAY_LOOKS.length;
  const look = RUNWAY_LOOKS[idx];
  const presented = readyBody === look.body;
  const canPlay = quiet || presented || posterBody === look.body;
  const firstSlime = run === 0 && look.body === 'gelatinous-slime';
  useEffect(() => {
    if (!stage.current) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotion = () => setQuiet(preference.matches);
    preference.addEventListener('change', updateMotion);
    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.isIntersecting && entry.intersectionRatio > 0;
      setInView(visible);
      if (!visible) { setReadyBody(null); setPosterBody(null); }
    }, { rootMargin: '-64px 0px 0px' });
    observer.observe(stage.current);
    return () => { observer.disconnect(); preference.removeEventListener('change',updateMotion); };
  }, []);
  const queue = [1, 2].map((step) => (idx + step) % n);
  useEffect(() => {
    if (!inView || presented || quiet) return;
    const timer = window.setTimeout(() => setPosterBody(look.body), 1100);
    return () => window.clearTimeout(timer);
  }, [inView, presented, quiet, look.body]);

  const idxRef = useRef(0);
  const advance = (to?: number) => {
    const next = to ?? (idxRef.current + 1) % n;
    idxRef.current = next;
    setIdx(next);
    setRun((r) => r + 1);
    onBuddyChange?.(next);
  };

  // one run per buddy: animate the flyer, then hand the stage to the next in line
  useLayoutEffect(() => {
    const el = flyer.current;
    if (!el || !inView || !canPlay) return;
    if (quiet) {
      const started = performance.now();
      const t = setInterval(() => {
        const ms = (performance.now() - started) % RUNWAY_MS;
        setRunwayMood(runwayAt(Math.max(ms, LANDED_MS)).mood);
      }, 200);
      const next = setTimeout(() => advance(), RUNWAY_MS);
      return () => { clearInterval(t); clearTimeout(next); };
    }
    const frames = firstSlime ? firstSlimeKeyframes(queueOffset()) : runwayKeyframes(queueOffset());
    const a = el.animate(frames, { duration: RUNWAY_MS, fill: 'both' });
    anim.current = a;
    a.onfinish = () => advance();
    return () => { a.onfinish = null; a.cancel(); anim.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run, inView, quiet, canPlay, firstSlime]);

  // follow the run's clock for the mood; a poke holds the buddy on its mark
  useEffect(() => {
    if (pokedAt) holdUntil.current = performance.now() + 6000;
  }, [pokedAt]);
  useEffect(() => {
    const t = setInterval(() => {
      const a = anim.current;
      const hold = performance.now() < holdUntil.current;
      setHolding(hold);
      if (!a || typeof a.currentTime !== 'number') return;
      const ms = a.currentTime;
      if (hold) {
        if (ms < LANDED_MS) {
          // hurry onto the mark
          if (a.playbackRate !== 3) a.playbackRate = 3;
          if (a.playState === 'paused') a.play();
        } else if (ms >= EXIT_START_MS) {
          a.currentTime = LANDED_MS + 1; // come back to it
        } else if (a.playState !== 'paused') {
          a.playbackRate = 1;
          a.pause();
        }
      } else if (a.playState === 'paused' || a.playbackRate !== 1) {
        a.playbackRate = 1;
        if (a.playState === 'paused') a.play();
      }
      setRunwayMood(firstSlime && ms < 1450 ? 'idle' : runwayAt(ms).mood);
    }, 100);
    return () => clearInterval(t);
  }, [firstSlime]);

  const mood = holding ? state.mood : runwayMood;
  const bubble = state.bubble;

  return (
    <div
      ref={stage}
      className="relative aspect-[4/3] w-full overflow-hidden"
      // no box: the buddies perform right on the acid field; the exit dissolves off the left edge
      style={{ perspective: '1100px', maskImage: 'linear-gradient(to right, transparent 0, #000 12%)', WebkitMaskImage: 'linear-gradient(to right, transparent 0, #000 12%)' }}
      aria-roledescription="carousel"
      aria-label="The buddies"
    >
      <div aria-hidden="true" className={css.runwayPrint}><DripCutout /></div>

      {/* the line: the next two buddies, waiting small in the corner */}
      {queue.map((q, slot) => {
        const m = BUDDY_BODIES[q];
        const s = SLOTS[slot];
        return (
          <button
            key={m.value}
            type="button"
            onClick={() => { setSelected(true); advance(q); }}
            aria-label={`Bring out the ${m.label}`}
            title={m.label}
            className="absolute z-10 aspect-square transition-[left,opacity] duration-500 ease-out hover:scale-110"
            style={{ left: `${s.x - QUEUE_W / 2}%`, top: `calc(${s.y}% - ${(QUEUE_W / 2) * (4 / 3)}%)`, width: `${QUEUE_W}%`, opacity: slot ? 0.55 : 0.9 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/buddies/${m.poster}`} alt="" className="h-full w-full object-contain drop-shadow-[0_6px_6px_rgba(17,17,16,0.35)]" />
          </button>
        );
      })}

      {/* the mark: where the buddy lands full size */}
      <div className="absolute" style={{ left: `${MARK.left}%`, bottom: `${MARK.bottom}%`, width: `${MARK.width}%`, aspectRatio: '1 / 1' }}>
        <div ref={flyer} className="relative h-full w-full will-change-transform" style={{ transformStyle: 'preserve-3d', transformOrigin: '50% 86%', opacity: quiet ? 1 : 0 }}>
          <div className="absolute bottom-[4%] left-[20%] right-[20%] h-[4%] rounded-[50%] bg-[#455b13]/20 blur-[7px]" aria-hidden />
          <img src={`/buddies/${BUDDY_BODIES[idx].poster}`} alt="" aria-hidden="true"
            className="pointer-events-none absolute inset-0 size-full object-contain motion-safe:transition-opacity motion-safe:duration-300" style={{opacity: presented ? 0 : 1}} />
          {inView && (!quiet || selected || pokedAt>0) && <div className="absolute inset-0 motion-safe:transition-opacity motion-safe:duration-300" style={{opacity: presented ? 1 : 0}}><ModelRig homepage
            onPresented={setReadyBody}
            contained
            look={look}
            state={{
              ...state,
              ...look,
              mood,
              gaze: holding ? state.gaze : 'viewer',
              energy: holding ? state.energy : 0.7,
              homeCorner: undefined,
              gameplaySide: 'right',
              speechOpen: bubble ? typedJawOpening(bubble.text, bubble.shown) : undefined,
            }}
          /></div>}
          <div className="pointer-events-none absolute bottom-0 left-1/2 w-fit -translate-x-1/2 rounded-full bg-acid-2 px-4 py-1 text-[15px] font-bold text-ink sm:text-[17px]">
            {config.buddyName}
          </div>
        </div>

        {/* reactions, around the buddy on its mark */}
        {bursts.map((b) =>
          BURST_GLYPHS[b.kind].map((g, i) => (
            <span
              key={`${b.id}-${i}`}
              className={css.particle}
              style={{ left: `${26 + ((b.id * 37 + i * 23) % 48)}%`, animationDelay: `${i * 140}ms`, fontSize: 28, ['--spin' as string]: `${((b.id + i) % 2 ? 1 : -1) * (10 + i * 8)}deg` }}
              aria-hidden
            >
              {g}
            </span>
          )),
        )}
      </div>

      {bubble && (
        <div className="absolute z-20 max-w-[62%] -translate-x-1/2" style={{ left: `${MARK.left + MARK.width / 2}%`, top: '9%' }} aria-live="polite">
          <div className="relative rounded-[16px] border-2 bg-white px-4 py-2 shadow-[0_4px_14px_rgba(0,0,0,0.3)]" style={{ borderColor: look.color }}>
            {bubble.to && <span className="block text-[12px] font-bold uppercase tracking-wide text-[#6b6b60]">@{bubble.to}</span>}
            <p className="text-[15px] font-semibold leading-snug text-[#14140F] sm:text-[17px]">
              {bubble.text.slice(0, bubble.shown)}
              {bubble.shown < bubble.text.length && <span className="opacity-40">▌</span>}
            </p>
            <span className="absolute -bottom-[9px] left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 border-b-2 border-r-2 bg-white" style={{ borderColor: look.color }} aria-hidden />
          </div>
        </div>
      )}
    </div>
  );
}
