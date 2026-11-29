import { describe, expect, it } from 'vitest';
import catalog from '../public/buddies/catalog.json';
import { BUDDY_PERSONALITIES } from '@/lib/buddy/schema';
import type { HudRegion } from '@/lib/buddy/placement';
import {
  GAITS, createRoamer, createWalker, footprintFor, freeSpans, homePoint, isBlocked, laneY, nextWander, planTarget,
  roamFrame, type Footprint, type MoveOrder, type PlanContext,
} from '@/lib/buddy/locomotion';

const fp: Footprint = { w: .3, h: .5, inset: .01 };
const order = (intent: MoveOrder['intent'], pick = .5, seq = 1): MoveOrder => ({ intent, pick, seq });
const ctx = (over: Partial<PlanContext> = {}): PlanContext => ({
  corner: 'bottom-left', gameplaySide: 'right', regions: [], fp, from: homePoint('bottom-left', fp), gait: GAITS.hype, ...over,
});
const inside = (x: number, f: Footprint) => x - f.w / 2 >= f.inset - 1e-9 && x + f.w / 2 <= 1 - f.inset + 1e-9;
const overlaps = (x: number, y: number, f: Footprint, r: HudRegion) =>
  Math.min(x + f.w / 2, r.x + r.w) > Math.max(x - f.w / 2, r.x) + 1e-9 && Math.min(y, r.y + r.h) > Math.max(y - f.h, r.y) + 1e-9;

/** run a walker until it stops; returns seconds taken and every frame */
function walk(from: { x: number; y: number }, to: { x: number; y: number }, gait = GAITS.hype, f = fp, hurry = false) {
  const walker = createWalker(from);
  const frames = [];
  for (let i = 0; i < 6000; i++) {
    const s = walker.step(to, gait, f, 1 / 60, hurry);
    frames.push(s);
    if (i > 0 && !s.moving && s.x === to.x && s.y === to.y) return { seconds: (i + 1) / 60, frames };
  }
  return { seconds: Infinity, frames };
}

describe('footprints', () => {
  it('fits every catalog body in the recommended and a full-screen source, with floor left to run on', () => {
    for (const body of catalog) for (const [w, h] of [[640, 720], [1920, 1080], [360, 400]]) {
      const f = footprintFor(body.value, body.stageArea === 'source', w, h);
      expect(f.w).toBeGreaterThan(0);
      expect(f.h).toBeLessThanOrEqual(1);
      // at least 30% of the source width of travel between the two home corners
      expect((homePoint('bottom-right', f).x - homePoint('bottom-left', f).x)).toBeGreaterThan(.3);
    }
  });
  it('frames bodies small enough to move but never above 560px', () => {
    expect(roamFrame(640, 720)).toBeCloseTo(473.6);
    expect(roamFrame(3840, 2160)).toBe(560);
  });
});

describe('free floor', () => {
  const ammo: HudRegion = { x: .82, y: .82, w: .14, h: .12 };
  it('blocks the stretch of floor a confident HUD box covers, padded by half a body', () => {
    const spans = freeSpans(laneY('bottom-left', fp), [ammo], fp);
    expect(spans).toHaveLength(1);
    expect(spans[0][0]).toBeCloseTo(.16);
    expect(spans[0][1]).toBeCloseTo(.82 - .15);
  });
  it('ignores weak readings and boxes on the other row', () => {
    const y = laneY('bottom-left', fp);
    expect(freeSpans(y, [{ ...ammo, confidence: .3 }], fp)).toEqual([[.16, .84]]);
    expect(freeSpans(y, [{ ...ammo, y: .05 }], fp)).toEqual([[.16, .84]]);
  });
  it('splits the floor around a box in the middle and reports none when it is all HUD', () => {
    const y = laneY('bottom-left', fp);
    expect(freeSpans(y, [{ x: .45, y: .7, w: .1, h: .2 }], fp)).toHaveLength(2);
    expect(freeSpans(y, [{ x: 0, y: .6, w: 1, h: .4 }], fp)).toEqual([]);
  });
});

describe('planning', () => {
  it('runs to the chat side and the game side, inside the source', () => {
    const chat = planTarget(order('chat', 0), ctx({ from: { x: .5, y: .99 } }));
    const game = planTarget(order('gameplay', 0), ctx({ from: { x: .5, y: .99 } }));
    expect(chat.x).toBeCloseTo(.16); // game on the right → chat is left
    expect(game.x).toBeCloseTo(.84);
    const flipped = planTarget(order('chat', 0), ctx({ gameplaySide: 'left', from: { x: .5, y: .99 } }));
    expect(flipped.x).toBeCloseTo(.84);
    for (const p of [chat, game, flipped]) expect(inside(p.x, fp)).toBe(true);
  });
  it('never plans across a HUD box on its row', () => {
    const middle: HudRegion = { x: .45, y: .7, w: .1, h: .2 };
    const from = { x: .2, y: laneY('bottom-left', fp) };
    for (const intent of ['wander', 'gameplay', 'chat'] as const) for (const pick of [0, .25, .5, .75, 1]) {
      const p = planTarget(order(intent, pick), ctx({ regions: [middle], from }));
      expect(p.x).toBeLessThanOrEqual(.45 - fp.w / 2 + 1e-9);
      expect(overlaps(p.x, p.y, fp, middle)).toBe(false);
    }
  });
  it('makes a wander a real trip, within the personality reach', () => {
    const from = { x: .5, y: laneY('bottom-left', fp) };
    const near = planTarget(order('wander', .52), ctx({ from }));
    expect(Math.abs(near.x - .5)).toBeGreaterThan(0);
    const deadpan = planTarget(order('wander', 1), ctx({ from: { x: .16, y: from.y }, gait: GAITS.deadpan }));
    expect(deadpan.x - .16).toBeLessThanOrEqual(GAITS.deadpan.reach * (.84 - .16) + 1e-9);
    const hype = planTarget(order('wander', 1), ctx({ from: { x: .16, y: from.y } }));
    expect(hype.x).toBeCloseTo(.84);
  });
  it('goes home to the corner, or the nearest clear floor when the HUD sits there', () => {
    expect(planTarget(order('home'), ctx({ corner: 'top-right' }))).toEqual(homePoint('top-right', fp));
    const map: HudRegion = { x: .02, y: .8, w: .14, h: .15 };
    const p = planTarget(order('home'), ctx({ regions: [map] }));
    expect(p.x).toBeCloseTo(.16 + fp.w / 2);
    expect(overlaps(p.x, p.y, fp, map)).toBe(false);
  });
  it('knows when a new HUD box lands on it', () => {
    const at = homePoint('bottom-left', fp);
    expect(isBlocked(at, 'bottom-left', [], fp)).toBe(false);
    expect(isBlocked(at, 'bottom-left', [{ x: .02, y: .8, w: .14, h: .15 }], fp)).toBe(true);
    expect(isBlocked(at, 'top-left', [], fp)).toBe(true); // home moved to the other row
  });
  it('spaces wanders by personality: a hype buddy roams far more often than a deadpan one', () => {
    let i = 0;
    const rand = () => [.5, .9][i++ % 2];
    const hype = nextWander(GAITS.hype, rand), dead = nextWander(GAITS.deadpan, rand);
    expect(hype).toEqual({ delayMs: 5750, intent: 'wander' });
    expect(dead.delayMs).toBe(24000);
    expect(nextWander(GAITS.deadpan, () => .1).intent).toBe('home');
  });
});

describe('walking', () => {
  const a = { x: .16, y: .99 }, b = { x: .84, y: .99 };
  it('arrives exactly, never overshoots, and stays inside the source', () => {
    for (const p of BUDDY_PERSONALITIES) {
      const { seconds, frames } = walk(a, b, GAITS[p.value]);
      expect(seconds).toBeLessThan(30);
      for (const s of frames) {
        expect(s.x).toBeGreaterThanOrEqual(a.x - 1e-9);
        expect(s.x).toBeLessThanOrEqual(b.x + 1e-9);
        expect(inside(s.x, fp)).toBe(true);
      }
    }
  });
  it('moves with personality: the hype buddy zooms, the deadpan one shuffles', () => {
    const hype = walk(a, b, GAITS.hype), dead = walk(a, b, GAITS.deadpan);
    expect(hype.seconds * 3).toBeLessThan(dead.seconds);
    const hop = (f: typeof hype.frames) => Math.max(...f.map((s) => s.lift));
    expect(hop(hype.frames)).toBeGreaterThan(.1);
    expect(hop(dead.frames)).toBeLessThan(.02);
  });
  it('hurries when told to', () => {
    expect(walk(a, b, GAITS.chill, fp, true).seconds).toBeLessThan(walk(a, b, GAITS.chill).seconds * .7);
  });
  it('hops with squash on landing and stretch at the top, and stands still when parked', () => {
    const { frames } = walk(a, b, GAITS.hype);
    const cruising = frames.filter((s) => s.pace > .95);
    expect(cruising.length).toBeGreaterThan(10);
    const landing = cruising.reduce((m, s) => (s.lift < m.lift ? s : m));
    const apex = cruising.reduce((m, s) => (s.lift > m.lift ? s : m));
    expect(landing.scaleY).toBeLessThan(1);
    expect(landing.scaleX).toBeGreaterThan(1);
    expect(apex.scaleY).toBeGreaterThan(1);
    expect(cruising.every((s) => s.tilt > 0 && s.facing === 1)).toBe(true);
    const parked = frames.at(-1)!;
    expect(parked).toMatchObject({ lift: 0, scaleX: 1, scaleY: 1, tilt: 0, moving: false });
    const back = walk(b, a, GAITS.hype).frames.filter((s) => s.pace > .95);
    expect(back.every((s) => s.tilt < 0 && s.facing === -1)).toBe(true);
  });
});

describe('roaming', () => {
  it('starts home, follows orders, and hurries out from under a new HUD box', () => {
    const roam = createRoamer();
    const base = { corner: 'bottom-left' as const, gameplaySide: 'right' as const, regions: [] as HudRegion[], fp, gait: GAITS.chill };
    let s = roam.step(order('home', .5, 0), base, 1 / 60);
    expect(s.x).toBeCloseTo(homePoint('bottom-left', fp).x);
    for (let i = 0; i < 600; i++) s = roam.step(order('gameplay', 0, 1), base, 1 / 60);
    expect(s.x).toBeCloseTo(.84);
    const hud = [{ x: .62, y: .8, w: .3, h: .15 }];
    const t0 = roam.step(order('gameplay', 0, 1), { ...base, regions: hud }, 1 / 60);
    expect(roam.target.x).toBeCloseTo(.16); // home, the only side of the box it can stand on
    let frames = 0;
    for (s = t0; s.moving || s.x !== roam.target.x; frames++) s = roam.step(order('gameplay', 0, 1), { ...base, regions: hud }, 1 / 60);
    const calm = walk({ x: .84, y: s.y }, { x: .16, y: s.y }, GAITS.chill);
    expect(frames / 60).toBeLessThan(calm.seconds * .7);
  });
  it('moves to the new row when the home corner flips to the top', () => {
    const roam = createRoamer();
    const base = { corner: 'bottom-left' as const, regions: [], fp, gait: GAITS.hype };
    roam.step(order('home', .5, 0), base, 1 / 60);
    let s = roam.step(order('home', .5, 1, ), { ...base, corner: 'top-left' }, 1 / 60);
    for (let i = 0; i < 900; i++) s = roam.step(order('home', .5, 1), { ...base, corner: 'top-left' }, 1 / 60);
    expect(s.y).toBeCloseTo(laneY('top-left', fp));
  });
});
