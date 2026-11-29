/**
 * Locomotion: where the buddy goes in its OBS source and how it gets there. Pure (no DOM, no React,
 * time and randomness passed in) so the whole planner is unit-tested.
 *
 * Coordinates are fractions of the source (0..1). A position is the bottom-centre of the buddy's
 * footprint: the visible body plus its nameplate. The mind issues orders (wander, run to chat, run to
 * the game, hurry home); the planner turns an order into a spot that is inside the source and clear of
 * every HUD box the placement planner knows about; the walker moves there with the personality's gait.
 */
import { gelBodyPixels, type HomeCorner, type HudRegion } from './placement';
import type { BuddyPersonality } from './schema';

export type MoveIntent = 'wander' | 'chat' | 'gameplay' | 'home';
export interface MoveOrder {
  intent: MoveIntent;
  /** a new number for every order, so the same intent twice still re-plans */
  seq: number;
  /** 0..1 random draw, picked once per order (keeps re-plans on resize stable) */
  pick: number;
  hurry?: boolean;
}
export interface Point { x: number; y: number }
/** Visible body + nameplate, as fractions of the source. */
export interface Footprint { w: number; h: number; inset: number }

export interface Gait {
  /** top speed, body widths per second */
  speed: number;
  /** body widths per second² */
  accel: number;
  /** steps (hops) per second at top speed */
  stride: number;
  /** hop height at top speed, body heights */
  hop: number;
  /** squash at landing / stretch at the top of a hop */
  squash: number;
  /** forward lean at top speed, radians */
  lean: number;
  /** side-to-side waddle per step, radians */
  wobble: number;
  /** pause between wanders, ms */
  wanderMs: [number, number];
  /** longest wander, as a share of the free floor */
  reach: number;
  /** chance a wander is a stroll back home */
  homeBias: number;
  /** chance a chat reaction makes it run over to the chat side */
  runToChat: number;
  /** speed multiplier when it has to get out of the HUD's way */
  hurry: number;
}

/** A hype buddy zooms, a gremlin scuttles, a deadpan one shuffles. */
export const GAITS: Record<BuddyPersonality, Gait> = {
  hype:      { speed: 2.6, accel: 10, stride: 4.8, hop: .14,  squash: .18, lean: .17, wobble: .03, wanderMs: [3500, 8000],   reach: 1,   homeBias: .1,  runToChat: .75, hurry: 1.5 },
  gremlin:   { speed: 2.1, accel: 13, stride: 8,   hop: .045, squash: .12, lean: .2,  wobble: .09, wanderMs: [2600, 6500],   reach: 1,   homeBias: .05, runToChat: .6,  hurry: 1.7 },
  wholesome: { speed: 1.25,accel: 5,  stride: 3.2, hop: .1,   squash: .13, lean: .08, wobble: .04, wanderMs: [7000, 15000],  reach: .7,  homeBias: .25, runToChat: .5,  hurry: 1.8 },
  chill:     { speed: .8,  accel: 2.8,stride: 2.1, hop: .05,  squash: .07, lean: .05, wobble: .05, wanderMs: [11000, 22000], reach: .5,  homeBias: .4,  runToChat: .3,  hurry: 2 },
  deadpan:   { speed: .42, accel: 1.6,stride: 1.5, hop: .012, squash: .035,lean: .02, wobble: .07, wanderMs: [16000, 32000], reach: .35, homeBias: .5,  runToChat: .15, hurry: 2.6 },
};
export const gaitFor = (personality?: BuddyPersonality) => GAITS[personality ?? 'chill'];

/** Share of the square model frame the visible body covers (each poster's alpha, plus room for a wave). */
export const BODY_SPAN: Record<string, number> = { paperbag: .72, wireclip: .42, toast: .6 };
export const NAMEPLATE_PX = 36;
/** The visible body sits this far above the bottom of its square frame. */
export const FRAME_FOOT = .9;

/** Side of the square frame a framed (non-gel) body is drawn in, in px. Small enough to leave floor to run on. */
export function roamFrame(width: number, height: number) {
  return Math.max(1, Math.min(.74 * width, height - NAMEPLATE_PX - 8, 560));
}

/** `source` = the gel, which renders on the whole source and moves itself (see gel-flow). */
export function footprintFor(body: string, source: boolean, width: number, height: number): Footprint {
  if (source) {
    // the same box the corner planner scores (placement.ts)
    const px = gelBodyPixels(width, height);
    return { w: px / width + .025, h: px * .65 / height + .035, inset: .023 };
  }
  const frame = roamFrame(width, height);
  return { w: (BODY_SPAN[body] ?? .62) * frame / width, h: (frame * FRAME_FOOT + NAMEPLATE_PX) / height, inset: .012 };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const onTop = (corner: HomeCorner) => corner.startsWith('top');

/** The centre-x range that keeps the whole visible body inside the source. */
function limits(fp: Footprint): [number, number] {
  const lo = Math.min(.5, fp.inset + fp.w / 2);
  return [lo, 1 - lo];
}

/** The floor line of the home corner's row. */
export function laneY(corner: HomeCorner, fp: Footprint) {
  return onTop(corner) ? Math.min(1, fp.inset + fp.h) : 1 - fp.inset;
}

export function homePoint(corner: HomeCorner, fp: Footprint): Point {
  const [lo, hi] = limits(fp);
  return { x: corner.endsWith('left') ? lo : hi, y: laneY(corner, fp) };
}

/** Centre-x spans along floor `y` where the body overlaps no confident HUD box. */
export function freeSpans(y: number, regions: HudRegion[], fp: Footprint): [number, number][] {
  const [lo, hi] = limits(fp);
  const top = y - fp.h;
  const blocked = regions
    .filter((r) => (r.confidence ?? 1) >= .4
      && Math.min(y, r.y + r.h) - Math.max(top, r.y) > .15 * Math.min(fp.h, r.h))
    .map((r) => [r.x - fp.w / 2, r.x + r.w + fp.w / 2] as [number, number])
    .sort((a, b) => a[0] - b[0]);
  const spans: [number, number][] = [];
  let at = lo;
  for (const [a, b] of blocked) {
    if (a > at) spans.push([at, Math.min(a, hi)]);
    at = Math.max(at, b);
    if (at > hi) return spans.filter(([s, e]) => e >= s);
  }
  spans.push([at, hi]);
  return spans.filter(([s, e]) => e >= s);
}

function nearest(spans: [number, number][], x: number) {
  let best = { x: clamp(x, spans[0][0], spans[0][1]), span: spans[0] };
  for (const span of spans) {
    const at = clamp(x, span[0], span[1]);
    if (Math.abs(at - x) < Math.abs(best.x - x)) best = { x: at, span };
  }
  return best;
}

/** True when the body at `at` now overlaps a HUD box (or sits off its home row). */
export function isBlocked(at: Point, corner: HomeCorner, regions: HudRegion[], fp: Footprint) {
  const y = laneY(corner, fp);
  if (Math.abs(at.y - y) > 1e-3) return true;
  return !freeSpans(y, regions, fp).some(([a, b]) => at.x >= a - 1e-4 && at.x <= b + 1e-4);
}

export interface PlanContext {
  corner: HomeCorner;
  /** the side of the buddy that faces the game; chat is the other way */
  gameplaySide?: 'left' | 'right';
  regions: HudRegion[];
  fp: Footprint;
  from: Point;
  gait: Gait;
}

/**
 * Where an order sends the buddy. It never crosses a HUD box on its row: it runs within the stretch of
 * free floor it is on, and only a trip home (or a new home row) takes it past one.
 */
export function planTarget(order: MoveOrder, ctx: PlanContext): Point {
  const home = homePoint(ctx.corner, ctx.fp);
  const y = home.y;
  const spans = freeSpans(y, ctx.regions, ctx.fp);
  if (!spans.length) return home;
  if (order.intent === 'home') return { x: nearest(spans, home.x).x, y };
  const sameRow = Math.abs(ctx.from.y - y) < 1e-3;
  const { x: start, span: [a, b] } = nearest(spans, sameRow ? ctx.from.x : home.x);
  const len = b - a;
  if (order.intent === 'chat' || order.intent === 'gameplay') {
    const gameOnRight = ctx.gameplaySide !== 'left';
    const toRight = (order.intent === 'gameplay') === gameOnRight;
    return { x: toRight ? b - order.pick * .18 * len : a + order.pick * .18 * len, y };
  }
  if (len <= 1e-6) return { x: start, y };
  let x = a + order.pick * len;
  // a wander is a real trip, not a twitch: too close to here → go to the mirror spot instead
  if (Math.abs(x - start) < Math.min(ctx.fp.w * .6, len / 3)) x = a + b - x;
  const reach = ctx.gait.reach * len;
  return { x: clamp(start + clamp(x - start, -reach, reach), a, b), y };
}

/** How long until the next idle wander, and whether it is a stroll home. */
export function nextWander(gait: Gait, rand: () => number): { delayMs: number; intent: MoveIntent } {
  const [lo, hi] = gait.wanderMs;
  return { delayMs: lo + (hi - lo) * rand(), intent: rand() < gait.homeBias ? 'home' : 'wander' };
}

export interface Stride extends Point {
  facing: 1 | -1;
  /** current speed as a share of the gait's top speed (above 1 when hurrying) */
  pace: number;
  moving: boolean;
  /** hop height, body heights */
  lift: number;
  scaleX: number;
  scaleY: number;
  /** lean + waddle, radians, positive = clockwise (towards +x at the top) */
  tilt: number;
}

/** Moves a point toward its target with the gait's speed and braking; hops and squashes as it goes. */
export function createWalker(start: Point) {
  const pos = { ...start }, vel = { x: 0, y: 0 };
  let phase = 0, facing: 1 | -1 = 1;
  function step(target: Point, gait: Gait, fp: Footprint, seconds: number, hurry = false): Stride {
    const dt = clamp(seconds, 0, .1);
    const unit = Math.max(1e-4, fp.w);
    const boost = hurry ? gait.hurry : 1;
    const top = gait.speed * unit * boost, accel = gait.accel * unit * boost;
    const dx = target.x - pos.x, dy = target.y - pos.y, dist = Math.hypot(dx, dy);
    // the fastest speed that can still brake to a stop exactly on the target
    const want = dist < 1e-6 ? 0 : Math.min(top, Math.sqrt(2 * accel * dist));
    let ax = (dist ? dx / dist * want : 0) - vel.x, ay = (dist ? dy / dist * want : 0) - vel.y;
    const change = Math.hypot(ax, ay), limit = accel * dt;
    if (change > limit) { ax *= limit / change; ay *= limit / change; }
    vel.x += ax; vel.y += ay;
    const travel = Math.hypot(vel.x, vel.y) * dt;
    if (travel >= dist || (dist < unit * .003 && Math.hypot(vel.x, vel.y) < unit * .08)) {
      pos.x = target.x; pos.y = target.y;
      vel.x = vel.y = 0;
    } else {
      pos.x += vel.x * dt; pos.y += vel.y * dt;
    }
    pos.x = clamp(pos.x, 0, 1); pos.y = clamp(pos.y, 0, 1);
    const speed = Math.hypot(vel.x, vel.y);
    if (Math.abs(vel.x) > unit * .05) facing = vel.x > 0 ? 1 : -1;
    const pace = speed / (gait.speed * unit);
    const amp = Math.min(1, pace);
    if (speed > 0) phase += dt * gait.stride * Math.max(.4, pace);
    else phase = Math.round(phase); // land: the next trip starts from the floor
    const arc = Math.abs(Math.sin(Math.PI * phase));
    const contact = Math.cos(2 * Math.PI * phase); // 1 on landing, -1 at the top of the hop
    const k = gait.squash * amp;
    const scaleY = 1 - k * (contact > 0 ? contact : .6 * contact);
    return {
      x: pos.x, y: pos.y, facing, pace, moving: speed > unit * .02,
      lift: gait.hop * amp * arc,
      scaleY, scaleX: 1 + (1 - scaleY) * .8,
      tilt: Math.sign(vel.x) * gait.lean * amp + gait.wobble * amp * Math.sin(Math.PI * phase),
    };
  }
  return { get position(): Point { return { ...pos }; }, step };
}

export interface RoamContext {
  corner: HomeCorner;
  gameplaySide?: 'left' | 'right';
  regions: HudRegion[];
  fp: Footprint;
  gait: Gait;
}

/**
 * Orders in, one stride per frame out. Re-plans when a new order arrives and when the world changes
 * (HUD, home row, source size); if the HUD now covers the buddy it hurries out of the way.
 */
export function createRoamer() {
  let walker: ReturnType<typeof createWalker> | undefined;
  let seq = -1, key = '', hurry = false, target: Point = { x: .5, y: 1 };
  return {
    get target() { return target; },
    step(order: MoveOrder, ctx: RoamContext, seconds: number): Stride {
      const world = [ctx.corner, ctx.fp.w.toFixed(4), ctx.fp.h.toFixed(4),
        ...ctx.regions.map((r) => [r.x, r.y, r.w, r.h, r.confidence ?? 1].map((v) => v.toFixed(3)).join(','))].join('|');
      if (!walker) walker = createWalker(homePoint(ctx.corner, ctx.fp));
      const from = walker.position;
      if (order.seq !== seq) {
        seq = order.seq;
        hurry = !!order.hurry;
        target = planTarget(order, { ...ctx, from });
      } else if (world !== key) {
        const blocked = isBlocked(from, ctx.corner, ctx.regions, ctx.fp);
        target = planTarget(blocked ? { ...order, intent: 'home' } : order, { ...ctx, from });
        if (blocked) hurry = true;
      }
      key = world;
      const stride = walker.step(target, ctx.gait, ctx.fp, seconds, hurry);
      if (!stride.moving && stride.x === target.x && stride.y === target.y) hurry = false;
      return stride;
    },
  };
}
