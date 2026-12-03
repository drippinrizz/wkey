import { z } from 'zod';
import type { BuddyMood } from './schema';
import type { ChatLine, Reflex } from './reactions';

const actionLevel = z.number().int().min(0).max(3);
const eventId = z.string().regex(/^[A-Za-z0-9:_-]{1,96}$/);
const unit = z.number().min(0).max(1);
const Outcome = z.object({result: z.enum(['win','loss']), scope: z.enum(['round','match'])});
const hud = z.array(z.object({x:unit, y:unit, w:unit.positive(), h:unit.positive(),
  confidence:unit.optional(), label:z.string().max(48).optional()})
  .refine(r => r.x+r.w <= 1.000001 && r.y+r.h <= 1.000001,'HUD box outside frame')).max(12).optional();
export const CamScreen = z.object({
  kind: z.literal('screen'), start: z.number().nonnegative(), end: z.number().nonnegative(),
  mediaTime:z.number().nonnegative().optional(), action: actionLevel, text: z.string().max(512), game: z.string().max(100).optional(),
  analysis: z.enum(['cct-screen','cct-highlight']).optional(), outcome: Outcome.optional(),
  hud,
}).refine(row => row.end >= row.start, 'end precedes start');
export const CamInput = z.union([
  z.object({ id: eventId, observation: CamScreen }),
  z.object({ id:eventId, action:actionLevel.optional(), hud }).strict()
    .refine(row => row.action !== undefined || row.hud !== undefined)
    .transform(({ id, action, hud }) => ({
    id, observation: { kind: 'screen' as const, action:action ?? 0, ...(hud && {hud}) },
  })),
]);
export type ChatNotice = 'raid' | 'sub' | 'resub' | 'subgift' | 'submysterygift' | 'bits';
type Receipt = { id: string; receivedAt: number; capturedAt?:number; sessionId?:string };
export type Signal = Receipt & (
  { source:'mic'; kind:'speech'|'spike' } |
  { source:'owner'; say:string; voiceLine?:string } |
  { source:'session'; active:boolean } |
  { source:'game-ended' } |
  { source:'thought'; requestId:string; active:boolean } |
  { source:'commentary'; say:string; mood:BuddyMood; windowStart:number; voiceLine?:string } |
  { source: 'cam'; gameEpoch?: string; observation: z.infer<typeof CamInput>['observation'] } |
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

export function cameraCue(action: number, firstBroadcastObservation = false, outcome?: z.infer<typeof Outcome>): Cue | null {
  if (outcome) return outcome.result === 'win'
    ? { mood:'hype', gaze:'gameplay', burst:'stars', leadMs:0, priority:9, holdMs:outcome.scope === 'match' ? 4000 : 2800 }
    : { mood:'sad', gaze:'gameplay', leadMs:0, priority:7, holdMs:2200 };
  if (action === 0) return firstBroadcastObservation
    ? { mood: 'idle', gaze: 'gameplay', leadMs: 0, priority: 1, holdMs: 2400 }
    : null;
  const mood = (['idle','idle','think','surprised'] as const)[action];
  return { mood, gaze: 'gameplay', leadMs: action === 3 ? 75 : 140,
    priority: action === 3 ? 5 : action === 2 ? 3 : 1, holdMs: [0,900,1500,2400][action] };
}

export function camAnalysis(s: Signal) {
  return s.source === 'cam' && 'analysis' in s.observation ? s.observation.analysis : undefined;
}

export function noticeCue(event: ChatNotice): Cue {
  const raid = event === 'raid';
  return { mood: raid ? 'wave' : 'love', gaze: 'chat', leadMs: 90,
    priority: 4, holdMs: 2600, burst: raid ? 'stars' : 'hearts' };
}

export function acceptsCue(current: { priority: number; until: number; mood: BuddyMood }, next: Cue, now: number) {
  return now >= current.until || next.priority > current.priority;
}
