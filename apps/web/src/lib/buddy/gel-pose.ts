/**
 * Runtime limits on the slime's authored body pose. The exported clips squash the Spine to 54% height
 * (the `puddle` pose in art/buddies/gel_performance.py) and reach it in under a second, which reads as
 * a flattened pancake on stream. These keep every pose a soft slump and ease between keyframes, without
 * re-exporting the GLB.
 */
import type { Object3D } from 'three';

/** Lowest body height and widest body spread a pose may reach (fractions of rest). */
export const GEL_MIN_HEIGHT = .86;
export const GEL_MAX_SPREAD = 1.10;
/** The slime's resting posture on top of every clip: a rounder, taller dome instead of a low slug
 *  (~same volume: 0.9 x 1.16 x 0.9). Applied to the Spine before the limits. */
export const GEL_POSTURE = { x: .9, y: 1.16, z: .9 } as const;
/** How quickly the smoothed pose follows the clip, per second (~1/9 s lag). */
const FOLLOW = 9;

interface Xyz { x: number; y: number; z: number }

/** Clamp a Spine scale into the kind range. Raising the height narrows width and depth to keep volume. */
export function kindSpineScale(target: Xyz, out: Xyz): Xyz {
  let { x, y, z } = target;
  if (y < GEL_MIN_HEIGHT) {
    const thin = Math.sqrt(y / GEL_MIN_HEIGHT);
    x *= thin; z *= thin; y = GEL_MIN_HEIGHT;
  }
  out.x = Math.min(x, GEL_MAX_SPREAD);
  out.y = y;
  out.z = Math.min(z, GEL_MAX_SPREAD);
  return out;
}

/**
 * A low-pass follower for the rig's bones: after the mixer writes a frame, each bone's location and
 * scale glide toward it instead of jumping, and the Spine's scale is clamped into the kind range.
 */
export function gelPoseSoftener(bones: Object3D[], spineName = 'Spine') {
  // Bones are captured at load, in the rig's rest pose: `amplitude` scales each clip's change from it.
  const state = bones.map((bone) => ({ bone, p: bone.position.clone(), s: bone.scale.clone(),
    restP: bone.position.clone(), restS: bone.scale.clone(), spine: bone.name === spineName }));
  const kind = { x: 1, y: 1, z: 1 }, shaped = { x: 1, y: 1, z: 1 };
  let primed = false;
  /** `amplitude` 1 plays the clip as authored; lower values play the same motion closer to rest. */
  return function soften(dt: number, amplitude = 1) {
    const k = primed ? 1 - Math.exp(-FOLLOW * Math.max(0, dt)) : 1;
    primed = true;
    for (const b of state) {
      const sc = b.bone.scale, ps = b.bone.position;
      shaped.x = b.restS.x + (sc.x - b.restS.x) * amplitude;
      shaped.y = b.restS.y + (sc.y - b.restS.y) * amplitude;
      shaped.z = b.restS.z + (sc.z - b.restS.z) * amplitude;
      if (b.spine) {
        kindSpineScale(shaped, kind);
        kind.x *= GEL_POSTURE.x; kind.y *= GEL_POSTURE.y; kind.z *= GEL_POSTURE.z;
      }
      else { kind.x = shaped.x; kind.y = shaped.y; kind.z = shaped.z; }
      b.s.x += (kind.x - b.s.x) * k; b.s.y += (kind.y - b.s.y) * k; b.s.z += (kind.z - b.s.z) * k;
      ps.set(b.restP.x + (ps.x - b.restP.x) * amplitude, b.restP.y + (ps.y - b.restP.y) * amplitude,
        b.restP.z + (ps.z - b.restP.z) * amplitude);
      b.p.lerp(ps, k);
      sc.copy(b.s);
      ps.copy(b.p);
    }
  };
}

/** Dance tempo in beats per second (about 114 bpm). */
export const GEL_GROOVE_BPS = 1.9;

/**
 * A steady groove for the slime's dance, applied on top of the softened clip: a bounce that lands on
 * every beat with a small volume-preserving squash, and a side-to-side shuffle. It never rotates the body.
 * `weight` 0..1 fades it in and out with the clip. Pure apart from writing to `spine`.
 */
export function gelGroove(spine: Object3D, t: number, weight: number) {
  if (weight <= 0) return;
  const beat = t * GEL_GROOVE_BPS;
  const hop = Math.abs(Math.sin(Math.PI * beat));              // 0 on the beat (landed), 1 mid-air
  const land = Math.pow(1 - hop, 6);                           // a short squash right on the beat
  const squash = 1 - .07 * land * weight;
  spine.scale.y *= squash;
  const widen = 1 / Math.sqrt(squash);
  spine.scale.x *= widen; spine.scale.z *= widen;
  spine.position.y += .055 * hop * weight;
  // shuffle: a step to one side, then the other, each beat. No rotation of any kind.
  spine.position.x += .05 * Math.sin(Math.PI * beat) * weight;
}
