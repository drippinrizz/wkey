'use client';
/**
 * The visual stage around the rig: speech bubble, particle bursts, sleep zzz. Transparent by
 * default so OBS composites it straight over gameplay. Used by /s/<token>, the builder preview
 * and the landing-page demo.
 */
import { modelFor, type BuddyConfig } from '@/lib/buddy/schema';
import { typedJawOpening } from '@/lib/buddy/articulation';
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
  return (
    <div className={`relative isolate flex h-full w-full flex-col justify-end ${className ?? ''}`} style={{ containerType: 'size' }}>
      {/* speech bubble */}
      <div className={`${css.bubble} ${bubble ? css.bubbleOn : ''}`} style={{ bottom: '72%', width: 'min(92%, 480px)' }} aria-live="polite">
        {bubble && (
          <div className="relative rounded-[18px] border-2 bg-white px-5 py-4 shadow-[0_6px_24px_rgba(0,0,0,0.35)]" style={{ borderColor: look.color }}>
            {bubble.to && (
              <span className="mb-1 block text-[13px] font-bold uppercase tracking-wide" style={{ color: '#6b6b60' }}>
                @{bubble.to}
              </span>
            )}
            <p className="text-[22px] font-semibold leading-snug text-[#14140F]">
              {bubble.text.slice(0, bubble.shown)}
              {bubble.shown < bubble.text.length && <span className="opacity-40">▌</span>}
            </p>
            <span
              className="absolute -bottom-[11px] left-1/2 h-5 w-5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 bg-white"
              style={{ borderColor: look.color }}
            />
          </div>
        )}
      </div>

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
        <ModelRig look={look} state={{ ...state, ...look, gameplaySide:config.gameplaySide ?? 'right',
          speechOpen: bubble ? typedJawOpening(bubble.text, bubble.shown) : undefined }} />
      </div>

      {/* name tag */}
      <div className="pointer-events-none mx-auto -mt-2 mb-1 w-fit rounded-full px-4 py-1 text-[17px] font-bold" style={{ background: look.color, color: look.accent }}>
        {config.buddyName}
      </div>
    </div>
  );
}
