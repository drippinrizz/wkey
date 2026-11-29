import { describe, expect, it } from 'vitest';
import { createGelFlow } from '@/lib/buddy/gel-flow';
import { kindSpineScale } from '@/lib/buddy/gel-pose';

/** Height and width of the particle section, as a fraction of its rest size. */
function extent(flow: ReturnType<typeof createGelFlow>) {
  const xs = flow.field.map((p) => p.x + p.z), ys = flow.field.map((p) => p.y + p.w);
  return { w: (Math.max(...xs) - Math.min(...xs)) / 2.33, h: (Math.max(...ys) - Math.min(...ys)) / 1.27 };
}

/** Worst flattening and widest spread while a pointer hovers on it and reactions keep kicking it. */
function stress() {
  const flow = createGelFlow();
  const bounds = { halfWidth: 2.4, halfHeight: 2.4, fullSource: false, sleeping: false, pointer: { u: .5, v: .5 } };
  let minH = Infinity, maxW = 0, maxJump = 0, prev = extent(flow);
  for (let frame = 0; frame < 600; frame++) {
    flow.step(1 / 60, .8, frame % 45 === 0, bounds, 6.8);
    const e = extent(flow);
    if (frame > 5) { minH = Math.min(minH, e.h); maxW = Math.max(maxW, e.w); maxJump = Math.max(maxJump, Math.abs(e.h - prev.h)); }
    prev = e;
  }
  return { minH, maxW, maxJump };
}

describe('the slime stays kind to look at', () => {
  it('never pancakes under a hovering cursor and repeated reaction kicks', () => {
    const s = stress();
    console.log('gel stress', JSON.stringify(s));
    expect(s.minH).toBeGreaterThan(.72);
    expect(s.maxW).toBeLessThan(1.3);
    expect(s.maxJump).toBeLessThan(.03);
  });

  it('caps the authored body squash and keeps its volume', () => {
    const out = { x: 0, y: 0, z: 0 };
    kindSpineScale({ x: 1.28, y: .54, z: 1.4 }, out);
    expect(out.y).toBeCloseTo(.82);
    expect(out.x).toBeLessThanOrEqual(1.12 + 1e-9);
    expect(out.z).toBeLessThanOrEqual(1.12 + 1e-9);
    // a pose inside the limits passes through untouched
    kindSpineScale({ x: 1.05, y: .9, z: 1.02 }, out);
    expect(out).toEqual({ x: 1.05, y: .9, z: 1.02 });
    // the volume of a squashed pose is kept when the spread is not capped
    kindSpineScale({ x: 1.0, y: .7, z: 1.0 }, out);
    expect(out.x * out.y * out.z).toBeCloseTo(.7, 2);
  });
});
