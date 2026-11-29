import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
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
    expect(out.y).toBeCloseTo(.86);
    expect(out.x).toBeLessThanOrEqual(1.10 + 1e-9);
    expect(out.z).toBeLessThanOrEqual(1.10 + 1e-9);
    // a pose inside the limits passes through untouched
    kindSpineScale({ x: 1.05, y: .9, z: 1.02 }, out);
    expect(out).toEqual({ x: 1.05, y: .9, z: 1.02 });
    // the volume of a squashed pose is kept when the spread is not capped
    kindSpineScale({ x: 1.0, y: .7, z: 1.0 }, out);
    expect(out.x * out.y * out.z).toBeCloseTo(.7, 2);
  });
});

describe('the slime clips are kind at the source', () => {
  const dir = resolve('apps/web/public/buddies');
  const manifest = JSON.parse(readFileSync(resolve(dir, 'gelatinous-slime.json'), 'utf8'));
  const blob = readFileSync(resolve(dir, manifest.asset));
  const size = blob.readUInt32LE(12);
  const gltf = JSON.parse(blob.toString('utf8', 20, 20 + size));
  const read = (index: number) => {
    const accessor = gltf.accessors[index], view = gltf.bufferViews[accessor.bufferView];
    const width = ({ SCALAR: 1, VEC3: 3, VEC4: 4 } as Record<string, number>)[accessor.type];
    const start = 28 + size + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    return Array.from({ length: accessor.count }, (_, i) =>
      Array.from({ length: width }, (_, k) => blob.readFloatLE(start + 4 * (i * width + k))));
  };
  const spine = gltf.nodes.findIndex((n: { name: string }) => n.name === 'Spine');
  const clip = (name: string) => gltf.animations.find((a: { name: string }) => a.name === name);
  const track = (anim: { channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { output: number }[] }, path: string) =>
    read(anim.samplers[anim.channels.find((c) => c.target.node === spine && c.target.path === path)!.sampler].output);

  it('never squashes below 0.85 height or jumps between frames (Cam 2026-11-29: less jarring keyframes)', () => {
    for (const anim of gltf.animations) {
      const heights = track(anim, 'scale').map(([, y]) => y);
      expect(Math.min(...heights), anim.name).toBeGreaterThan(.85);
      expect(Math.max(...heights), anim.name).toBeLessThan(1.1);
      const jump = Math.max(...heights.slice(1).map((h: number, i: number) => Math.abs(h - heights[i])));
      expect(jump, anim.name).toBeLessThan(.03);
    }
  });

  it('dances without turning: no bone rotates, the body bounces every 12 frames', () => {
    const dance = clip(manifest.clips.dance.name);
    for (const channel of dance.channels.filter((c: { target: { path: string } }) => c.target.path === 'rotation')) {
      const keys = read(dance.samplers[channel.sampler].output);
      for (const q of keys) q.forEach((v, k) => expect(v).toBeCloseTo(keys[0][k], 5));
    }
    const lift = track(dance, 'translation').map(([, y]) => y);
    expect(Math.max(...lift) - Math.min(...lift)).toBeGreaterThan(.04);
    const peaks = lift.flatMap((y, i) => i > 0 && i < lift.length - 1 && y > lift[i - 1] && y >= lift[i + 1] ? [i] : []);
    expect(peaks.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < peaks.length; i++) expect(peaks[i] - peaks[i - 1]).toBe(12);
  });
});

describe('the slime is a proper size on screen', () => {
  it('fills 60-80% of its framed view, like the other bodies', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const dir = resolve(__dirname, '../public/buddies');
    const meshHeight = (id: string) => {
      const b = readFileSync(resolve(dir, id + '.glb'));
      const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
      let lo = Infinity, hi = -Infinity;
      for (const m of g.meshes) {
        if (/socket|hand|smoke|puppeteer|cap|crown|bow|glasses|headphone/i.test(m.name ?? '')) continue;
        for (const p of m.primitives) { const a = g.accessors[p.attributes.POSITION]; lo = Math.min(lo, a.min[1]); hi = Math.max(hi, a.max[1]); }
      }
      return hi - lo;
    };
    const fill = (id: string) => meshHeight(id) / JSON.parse(readFileSync(resolve(dir, id + '.json'), 'utf8')).height;
    expect(fill('gelatinous-slime')).toBeGreaterThan(.6);
    expect(fill('gelatinous-slime')).toBeLessThan(.8); // room left for its bounce and wobble
  });
});

describe('the slime is big on stream', () => {
  it('stands over 30% of a 1080p source and keeps its footprint inside the frame', async () => {
    const { gelBodyPixels } = await import('@/lib/buddy/placement');
    const body = gelBodyPixels(1920, 1080);
    // the dome is ~0.82 of the body footprint tall at the player's roam zoom
    expect(body * .82 / 1080).toBeGreaterThan(.3);
    expect(body).toBeLessThan(.6 * 1080);
    for (const [w, h] of [[1280, 720], [640, 720], [309, 300]]) expect(gelBodyPixels(w, h)).toBeLessThan(.8 * Math.min(w, h));
  });
});
