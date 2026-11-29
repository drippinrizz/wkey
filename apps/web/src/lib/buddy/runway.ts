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

/**
 * Keyframes for the flyer, positioned on its mark (the landing box). Translations are in percent of
 * the flyer's own box, so `queue` is where the first queue slot sits relative to the mark.
 */
export function runwayKeyframes(queue: { x: number; y: number }): Keyframe[] {
  const at = (ms: number) => ms / RUNWAY_MS;
  return [
    { offset: 0, transform: `translate(${queue.x}%, ${queue.y}%) scale(0.16) rotateY(-42deg)`, opacity: 1, easing: 'cubic-bezier(0.12, 0.8, 0.22, 1)' },
    // quick pull: most of the distance, fast
    { offset: at(RUNWAY.pullMs), transform: `translate(${queue.x * 0.42}%, ${queue.y * 0.4}%) scale(0.62) rotateY(-30deg)`, opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.25, 1)' },
    // slow drive into the mark, turning into perspective
    { offset: at(LANDED_MS), transform: 'translate(0%, 0%) scale(1) rotateY(0deg)', opacity: 1, easing: 'linear' },
    { offset: at(EXIT_START_MS), transform: 'translate(-3%, 0%) scale(1) rotateY(4deg)', opacity: 1, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
    // quick pull off stage left
    { offset: 1, transform: 'translate(-135%, 6%) scale(0.82) rotateY(38deg)', opacity: 0 },
  ];
}
