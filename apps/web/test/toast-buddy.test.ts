import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUDDY_MOODS, BuddyConfig, modelFor } from '@/lib/buddy/schema';
import { BODY_SPAN } from '@/lib/buddy/locomotion';

const dir = resolve('apps/web/public/buddies');
const manifest = JSON.parse(readFileSync(resolve(dir, 'toast.json'), 'utf8'));
const blob = readFileSync(resolve(dir, manifest.asset));
const jsonLength = blob.readUInt32LE(12);
const gltf = JSON.parse(blob.toString('utf8', 20, 20 + jsonLength));
const bin = 28 + jsonLength;
const node = (name: string) => gltf.nodes.findIndex((n: { name: string }) => n.name === name);

function read(index: number) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const width = { SCALAR: 1, VEC3: 3, VEC4: 4 }[accessor.type as 'SCALAR' | 'VEC3' | 'VEC4'];
  const start = bin + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  return Array.from({ length: accessor.count }, (_, i) =>
    Array.from({ length: width }, (_, k) => blob.readFloatLE(start + 4 * (i * width + k))));
}

function track(mood: string, bone: string, path: 'translation' | 'rotation') {
  const clip = gltf.animations.find((a: { name: string }) => a.name === manifest.clips[mood].name);
  const channel = clip.channels.find((c: { target: { node: number; path: string } }) =>
    c.target.node === node(bone) && c.target.path === path);
  return read(clip.samplers[channel.sampler].output);
}

/** Angle of a unit quaternion away from another, in degrees. */
const apart = (q: number[], r: number[]) =>
  2 * Math.acos(Math.min(1, Math.abs(q.reduce((sum, v, i) => sum + v * r[i], 0)))) * 180 / Math.PI;

describe('burnt toast buddy', () => {
  it('is a catalog body with its own walker footprint', () => {
    expect(modelFor('toast')?.label).toBe('Burnt toast');
    expect(BuddyConfig.parse({ look: { body: 'burnt-toast' } }).look.body).toBe('toast');
    expect(modelFor('toast')).not.toHaveProperty('stageArea');
    expect(BODY_SPAN.toast).toBeGreaterThan(.4);
  });

  it('talks through a hinged jaw and blinks with hinged crust lids', () => {
    const hinges = manifest.face.hinges;
    expect(hinges.lowerRadians).toBeGreaterThan(0);
    expect(hinges.upperRadians).toBeLessThan(0);
    for (const name of [hinges.upperJaw, manifest.face.mouth, ...hinges.lidPoses]) expect(node(name)).toBeGreaterThanOrEqual(0);
    const skinned = gltf.skins.flatMap((s: { joints: number[] }) => s.joints);
    expect(skinned).toContain(node(hinges.upperJaw));
    expect(skinned).toContain(node(manifest.face.mouth));
    expect(manifest.springs.map((s: { node: string }) => s.node)).toEqual(['LobeL', 'LobeR', 'Smoke']);
  });

  it('moves kindly: small lifts and leans, and every loop closes on its first pose', () => {
    for (const mood of BUDDY_MOODS) {
      const base = track('idle', 'Spine', 'translation')[0][1];
      const lift = track(mood, 'Spine', 'translation');
      expect(Math.max(...lift.map(([, y]) => Math.abs(y - base))), mood).toBeLessThan(.1);
      const rest = track('idle', 'Spine', 'rotation')[0];
      for (const bone of ['Spine', 'Head']) {
        const turn = track(mood, bone, 'rotation');
        expect(Math.max(...turn.map((q) => apart(q, bone === 'Spine' ? rest : turn[0]))), `${mood} ${bone}`).toBeLessThan(15);
      }
      if (manifest.clips[mood].loop) {
        for (const bone of ['Spine', 'Head', 'LobeL', 'LobeR', 'MouthPose']) {
          const keys = track(mood, bone, 'rotation');
          expect(apart(keys[0], keys[keys.length - 1]), `${mood} ${bone}`).toBeLessThan(.1);
        }
      }
    }
  });

  it('dances on a steady beat: a bounce every half second', () => {
    const lift = track('dance', 'Spine', 'translation').map(([, y]) => y);
    const peaks = lift.flatMap((y, i) => i > 0 && i < lift.length - 1 && y > lift[i - 1] && y >= lift[i + 1] ? [i] : []);
    expect(peaks.length).toBeGreaterThanOrEqual(3);
    const gaps = peaks.slice(1).map((p, i) => p - peaks[i]);
    for (const gap of gaps) expect(gap).toBe(12);
  });
});
