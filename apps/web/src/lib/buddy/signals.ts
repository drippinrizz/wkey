import { z } from 'zod';
import type { BuddyMood } from './schema';
import type { ChatLine, Reflex } from './reactions';

const actionLevel = z.number().int().min(0).max(3);
const eventId = z.string().regex(/^[A-Za-z0-9:_-]{1,96}$/);
export const CamScreen = z.object({
  kind: z.literal('screen'), start: z.number().nonnegative(), end: z.number().nonnegative(),
  action: actionLevel, text: z.string().max(512), game: z.string().max(100).optional(),
}).refine(row => row.end >= row.start, 'end precedes start');
export const CamInput = z.union([
  z.object({ id: eventId, observation: CamScreen }),
  z.object({ id: eventId, action: actionLevel }).strict().transform(({ id, action }) => ({
    id, observation: { kind: 'screen' as const, action },
  })),
]);
export type ChatNotice = 'raid' | 'sub' | 'resub' | 'subgift' | 'submysterygift' | 'bits';
type Receipt = { id: string; receivedAt: number };
export type Signal = Receipt & (
  { source: 'cam'; observation: z.infer<typeof CamInput>['observation'] } |
  { source: 'twitch'; line: ChatLine } |
  { source: 'twitch'; event: ChatNotice }
);

export interface Cue {
  mood: BuddyMood;
  holdMs: number;
  priority: number;
  gaze: 'chat' | 'gameplay' | 'viewer';
  leadMs: number;
  burst?: Reflex['burst'];
}

export function cameraCue(action: number): Cue | null {
  if (action === 0) return null;
  const mood = (['idle','idle','think','surprised'] as const)[action];
  return { mood, gaze: 'gameplay', leadMs: action === 3 ? 75 : 140,
    priority: action === 3 ? 5 : action === 2 ? 3 : 1, holdMs: [0,900,1500,2400][action] };
}

export function noticeCue(event: ChatNotice): Cue {
  const raid = event === 'raid';
  return { mood: raid ? 'wave' : 'love', gaze: 'chat', leadMs: 90,
    priority: 4, holdMs: 2600, burst: raid ? 'stars' : 'hearts' };
}

export function acceptsCue(current: { priority: number; until: number; mood: BuddyMood }, next: Cue, now: number) {
  return now >= current.until || next.priority > current.priority;
}
