'use client';
/**
 * The visual stage around the rig: speech bubble, particle bursts, sleep zzz. Transparent by
 * default so OBS composites it straight over gameplay. Used by /s/<token>, the builder preview
 * and the motion studio.
 *
 * When the mind sends move orders (state.move) the buddy runs around the source: the roamer in
 * lib/buddy/locomotion plans the spot and the stride, and each frame this stage writes it straight to
 * the DOM — a hop, lean and squash for a framed body, the live x for the gel (which flows there itself).
 */
import { modelFor, type BuddyConfig } from '@/lib/buddy/schema';
import { typedJawOpening } from '@/lib/buddy/articulation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FRAME_FOOT, NAMEPLATE_PX, createRoamer, footprintFor, gaitFor, roamFrame } from '@/lib/buddy/locomotion';
import { homeForGameplay } from '@/lib/buddy/placement';
import { placeSpeech, type SpeakerAnchors } from '@/lib/buddy/speech-placement';
import { ModelRig } from './model-rig';
import type { BuddyMindState, Burst } from './use-buddy-mind';
import css from './buddy.module.css';

const BURST_GLYPHS: Record<Burst['kind'], string[]> = {
  hearts: ['💛', '💜', '🧡', '💚'],
  stars: ['⭐', '✨', '🌟', '💫'],
  laughs: ['😂', '🤣', 'LOL', '😆'],
  notes: ['🎵', '🎶', '🎵'],
  sparks: ['✨', '⚡', '✨'],
  zzz: ['💤'],
};

export function BuddyStage({ config, state, bursts, className, portrait = false, roomOrbit }: { config: BuddyConfig; state: BuddyMindState; bursts: Burst[]; className?: string; portrait?: boolean; roomOrbit?: number }) {
  const { look } = config;
  const bubble = state.bubble;
  const freeMoving = !portrait && modelFor(look.body)?.stageArea === 'source';
  const gameplaySide = config.gameplaySide ?? (config.pinnedCorner?.endsWith('right') ? 'left' : 'right');
  const watchSide = freeMoving && !config.pinnedCorner && state.homeCorner
    ? (state.homeCorner.endsWith('left') ? 'right' : 'left') : gameplaySide;
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const nameplate = useRef<HTMLDivElement>(null);
  const roaming = !portrait && !!state.move;
  const walker = useRef<HTMLDivElement>(null);
  const legs = useRef<HTMLDivElement>(null);
  const follow = useRef<HTMLDivElement>(null);
  /** mutated every frame; the gel's renderer reads it (PerformanceState.roam) */
  const roam = useRef({ x: .5 });
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const box = stage.current;
    if (!box || !roaming) return;
    const watch = new ResizeObserver(() => setSize({ w: box.clientWidth, h: box.clientHeight }));
    watch.observe(box);
    return () => watch.disconnect();
  }, [roaming]);
  const world = useRef({ state, config, freeMoving, size });
  world.current = { state, config, freeMoving, size };
  useEffect(() => {
    if (!roaming) return;
    const roamer = createRoamer();
    let raf = 0, last = performance.now();
    const frame = (now: number) => {
      const { state: s, config: c, freeMoving: gel, size: { w, h } } = world.current;
      if (s.move && w > 0 && h > 0) {
        const fp = footprintFor(c.look.body, gel, w, h);
        const stride = roamer.step(s.move, { corner: s.homeCorner ?? homeForGameplay(c.gameplaySide),
          gameplaySide: c.gameplaySide, regions: s.hud ?? [], fp, gait: gaitFor(c.personality) }, (now - last) / 1000);
        roam.current.x = stride.x;
        const band = follow.current;
        if (band) {
          const span = Math.min(w, Math.max(fp.w * w * 1.5, 220));
          band.style.width = span + 'px';
          band.style.transform = `translate3d(${stride.x * w - span / 2}px,0,0)`;
        }
        const box = walker.current, body = legs.current;
        if (box && body) {
          const side = roamFrame(w, h);
          box.style.transform = `translate3d(${stride.x * w - side / 2}px,${stride.y * h - side * FRAME_FOOT - NAMEPLATE_PX}px,0)`;
          body.style.transform = `translate3d(0,${-stride.lift * side * FRAME_FOOT}px,0) rotate(${stride.tilt}rad) scale(${stride.scaleX},${stride.scaleY})`;
          box.style.visibility = 'visible';
          box.dataset.moving = stride.moving ? 'true' : 'false';
        }
      }
      last = now;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [roaming]);
  const walks = roaming && !freeMoving;
  const side = roamFrame(size.w, size.h);
  const onAnchors = useCallback((points:SpeakerAnchors, canvas:Element) => {
    const box=stage.current, label=nameplate.current, el=panel.current;
    if (!box || (!el && !freeMoving)) return;
    const rect=box.getBoundingClientRect(), model=canvas.getBoundingClientRect();
    const dx=model.left-rect.left, dy=model.top-rect.top;
    if (freeMoving && label) {
      label.style.left=Math.min(rect.width-label.offsetWidth/2,Math.max(label.offsetWidth/2,dx+points.base.x))+'px';
      label.style.top=Math.min(rect.height-label.offsetHeight-2,Math.max(0,dy+points.base.y+3))+'px';
      label.style.visibility='visible';
    }
    if (!el) return;
    const local=(p:{x:number;y:number})=>({x:p.x+dx,y:p.y+dy});
    const pose=placeSpeech({crown:local(points.crown),mouth:local(points.mouth),base:local(points.base)},
      rect.width,rect.height,el.offsetWidth,el.offsetHeight);
    el.dataset.side=pose.side;
    el.style.transform=`translate3d(${pose.left}px,${pose.top}px,0)`;
    el.style.setProperty('--tail-x',pose.tailX+'px');
    if (freeMoving && label && pose.side==='below') label.style.visibility='hidden';
  },[freeMoving]);
  return (
    <div ref={stage} className={`relative isolate flex h-full w-full flex-col justify-end ${className ?? ''}`} style={{ containerType: 'size' }}>
      {/* speech bubble */}
      {state.activity && !bubble && <div ref={panel} className={`${css.bubble} ${css.activity}`} data-buddy-activity={state.activity} data-portrait={portrait || undefined}
        role="img" aria-label={state.activity === 'thinking' ? 'Thinking' : 'Watching the game'}>
        {state.activity === 'thinking' ? <span className={css.thoughtDots} aria-hidden="true"><i /><i /><i /></span> :
          <span className={css.watchEyes} data-direction={watchSide} aria-hidden="true"><i /><i /></span>}
      </div>}
      {bubble && <div ref={panel} data-buddy-speech="" className={css.bubble} data-portrait={portrait || undefined} aria-live="polite">
          <div className="relative rounded-[18px] border-2 bg-white px-4 py-2 shadow-[0_4px_14px_rgba(0,0,0,0.25)]" style={{ borderColor: look.color }}>
            {bubble.to && (
              <span className="mb-1 block text-[13px] font-bold uppercase tracking-wide" style={{ color: '#6b6b60' }}>
                @{bubble.to}
              </span>
            )}
            <p className={css.speechText}>
              <span aria-hidden="true" className="invisible">{bubble.text}▌</span>
              <span>{bubble.text.slice(0, bubble.shown)}{bubble.shown < bubble.text.length && <span className="opacity-40">▌</span>}</span>
            </p>
            <span
              aria-hidden="true" className={css.speechTail}
              style={{ borderColor: look.color }}
            />
          </div>
      </div>}

      {/* particles and z's ride along with the buddy while it roams */}
      <div ref={follow} className={roaming ? 'pointer-events-none absolute inset-y-0 left-0' : 'contents'}>
      {bursts.map((b) =>
        BURST_GLYPHS[b.kind].map((g, i) => (
          <span
            key={`${b.id}-${i}`}
            className={css.particle}
            style={{
              left: `${26 + ((b.id * 37 + i * 23) % 48)}%`,
              animationDelay: `${i * 140}ms`,
              fontSize: 30,
              ['--spin' as string]: `${((b.id + i) % 2 ? 1 : -1) * (10 + i * 8)}deg`,
            }}
            aria-hidden
          >
            {g}
          </span>
        )),
      )}

      {/* sleeping */}
      {state.asleep && (
        <>
          <span className={css.zzz} style={{ left: '62%', bottom: '66%', fontSize: 34 }} aria-hidden>
            💤
          </span>
          <span className={css.zzz} style={{ left: '70%', bottom: '72%', fontSize: 24, animationDelay: '1.2s' }} aria-hidden>
            💤
          </span>
        </>
      )}
      </div>

      {walks ? (
        // a framed body on its legs: the outer box carries it across the source, the inner one hops
        <div ref={walker} data-buddy-walker="" className="pointer-events-none absolute left-0 top-0 -z-10"
          style={{ width: side, height: side * FRAME_FOOT + NAMEPLATE_PX, visibility: 'hidden', willChange: 'transform' }}>
          <div ref={legs} className="absolute left-0 top-0" style={{ width: side, height: side, transformOrigin: `50% ${FRAME_FOOT * 100}%`, willChange: 'transform' }}>
            <ModelRig contained={portrait} look={look} onAnchors={onAnchors} state={{ ...state, ...look, gameplaySide,
              speechOpen: bubble ? typedJawOpening(bubble.text, bubble.shown) : undefined }} />
          </div>
          <div className="absolute bottom-0.5 left-1/2 w-fit -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-1 text-[17px] font-bold" style={{ background: look.color, color: look.accent }}>
            {config.buddyName}
          </div>
        </div>
      ) : <>
        <div className={roomOrbit !== undefined ? css.worldFrame : freeMoving ? 'pointer-events-none absolute inset-0 -z-10' : 'relative mx-auto aspect-square shrink-0'}
          style={freeMoving || roomOrbit !== undefined ? undefined : {width:'min(100%, 560px, max(1px, 100cqh - 34px))'}}>
          {portrait && roomOrbit === undefined && <div aria-hidden="true" className={css.deskContact} data-body={modelFor(look.body)?.value} />}
          <ModelRig contained={portrait} look={look} onAnchors={onAnchors} state={{ ...state, ...look, roomPortrait:portrait, roomOrbit, gameplaySide,
            pinnedCorner:config.pinnedCorner,
            speechOpen: bubble ? typedJawOpening(bubble.text, bubble.shown) : undefined, roam: roaming ? roam.current : undefined }} />
        </div>

        {/* name tag */}
        {!portrait && <div ref={nameplate} className={`pointer-events-none w-fit rounded-full px-4 py-1 text-[17px] font-bold ${freeMoving ? 'invisible absolute -translate-x-1/2' : 'mx-auto -mt-2 mb-1'}`} style={{ background: look.color, color: look.accent }}>
          {config.buddyName}
        </div>}
      </>}
    </div>
  );
}
