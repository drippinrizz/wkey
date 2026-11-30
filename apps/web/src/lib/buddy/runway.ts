import type { BuddyMood } from './schema';

/**
 * The homepage product runway: one buddy at a time comes out of the queue in the top-right corner
 * with a quick pull, drives slowly into its mark while waving and turning into perspective, performs
 * on the mark, then whips off stage left while the next one is pulled out of the queue.
 */
export const RUNWAY = {
  /** quick pull out of the queue */
  pullMs: 450,
  /** slow drive into the mark, waving */
  driveMs: 2750,
  /** on the mark: the actions it cycles through */
  perform: [
    { mood: 'hype', ms: 1600 },
    { mood: 'dance', ms: 1900 },
    { mood: 'laugh', ms: 1500 },
  ] as { mood: BuddyMood; ms: number }[],
  /** quick pull off stage left */
  exitMs: 480,
} as const;

export const LANDED_MS = RUNWAY.pullMs + RUNWAY.driveMs;
export const PERFORM_MS = RUNWAY.perform.reduce((sum, p) => sum + p.ms, 0);
export const EXIT_START_MS = LANDED_MS + PERFORM_MS;
export const RUNWAY_MS = EXIT_START_MS + RUNWAY.exitMs;

export type RunwayPhase = 'pull' | 'drive' | 'perform' | 'exit';

/** Where a run is at `ms` into it, and the mood the buddy should be playing. */
export function runwayAt(ms: number): { phase: RunwayPhase; mood: BuddyMood } {
  if (ms < RUNWAY.pullMs) return { phase: 'pull', mood: 'wave' };
  if (ms < LANDED_MS) return { phase: 'drive', mood: 'wave' };
  let at = LANDED_MS;
  for (const p of RUNWAY.perform) {
    at += p.ms;
    if (ms < at) return { phase: 'perform', mood: p.mood };
  }
  return { phase: 'exit', mood: 'happy' };
}

/** How much of the full fly-in the runway actually plays: 0.1 = a tenth of the travel, scale and turn. */
export const RUNWAY_MOTION = 0.1;

/** The first slime is already on its mark when the camera reaches the product.
 * It gains weight, settles and joins the regular performance and exit cues. */
export function firstSlimeKeyframes(queue: { x: number; y: number }): Keyframe[] {
  return [
    { offset: 0, opacity: 0, transform: 'translateY(-3%) scale(.98,1.025)', easing: 'cubic-bezier(.42,0,.65,1)' },
    { offset: 850 / RUNWAY_MS, opacity: .94, transform: 'translateY(.5%) scale(1.025,.975)', easing: 'ease-in-out' },
    { offset: 1450 / RUNWAY_MS, opacity: 1, transform: 'translateY(0) scale(1)' },
    ...runwayKeyframes(queue).slice(2),
  ];
}

/**
 * Keyframes for the flyer, positioned on its mark (the landing box). Translations are in percent of
 * the flyer's own box, so `queue` is where the first queue slot sits relative to the mark. Every move
 * is scaled by `motion`, so at 0.1 the buddy only nudges in from the queue's direction and settles.
 */
export function runwayKeyframes(queue: { x: number; y: number }, motion: number = RUNWAY_MOTION): Keyframe[] {
  const at = (ms: number) => ms / RUNWAY_MS;
  const r = (v: number) => Math.round(v * 100) / 100;
  const pose = (x: number, y: number, scale: number, turn: number) =>
    `translate(${r(x * motion)}%, ${r(y * motion)}%) scale(${r(1 - (1 - scale) * motion)}) rotateY(${r(turn * motion)}deg)`;
  return [
    { offset: 0, transform: pose(queue.x, queue.y, 0.16, -42), opacity: 0, easing: 'cubic-bezier(0.12, 0.8, 0.22, 1)' },
    // quick pull
    { offset: at(RUNWAY.pullMs), transform: pose(queue.x * 0.42, queue.y * 0.4, 0.62, -30), opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.25, 1)' },
    // slow drive onto the mark
    { offset: at(LANDED_MS), transform: 'translate(0%, 0%) scale(1) rotateY(0deg)', opacity: 1, easing: 'linear' },
    { offset: at(EXIT_START_MS), transform: pose(-3, 0, 1, 4), opacity: 1, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
    // quick pull off stage left
    { offset: 1, transform: pose(-135, 6, 0.82, 38), opacity: 0 },
  ];
}
