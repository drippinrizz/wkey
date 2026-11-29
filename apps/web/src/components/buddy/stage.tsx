'use client';
/**
 * The visual stage around the rig: speech bubble, particle bursts, sleep zzz. Transparent by
 * default so OBS composites it straight over gameplay. Used by /s/<token>, the builder preview
 * and the landing-page demo.
 */
import { modelFor, type BuddyConfig } from '@/lib/buddy/schema';
import { typedJawOpening } from '@/lib/buddy/articulation';
import { useCallback, useRef } from 'react';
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

export function BuddyStage({ config, state, bursts, className }: { config: BuddyConfig; state: BuddyMindState; bursts: Burst[]; className?: string }) {
  const { look } = config;
  const bubble = state.bubble;
  const freeMoving = modelFor(look.body)?.stageArea === 'source';
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const nameplate = useRef<HTMLDivElement>(null);
  const onAnchors = useCallback((points:SpeakerAnchors, canvas:HTMLCanvasElement) => {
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
      {bubble && <div ref={panel} data-buddy-speech="" className={css.bubble} aria-live="polite">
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

      {/* particles */}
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

      <div className={freeMoving ? 'pointer-events-none absolute inset-0 -z-10' : 'mx-auto aspect-square shrink-0'}
        style={freeMoving ? undefined : {width:'min(100%, 560px, max(1px, 100cqh - 34px))'}}>
        <ModelRig look={look} onAnchors={onAnchors} state={{ ...state, ...look, gameplaySide:config.gameplaySide ?? 'right',
          speechOpen: bubble ? typedJawOpening(bubble.text, bubble.shown) : undefined }} />
      </div>

      {/* name tag */}
      <div ref={nameplate} className={`pointer-events-none w-fit rounded-full px-4 py-1 text-[17px] font-bold ${freeMoving ? 'invisible absolute -translate-x-1/2' : 'mx-auto -mt-2 mb-1'}`} style={{ background: look.color, color: look.accent }}>
        {config.buddyName}
      </div>
    </div>
  );
}
