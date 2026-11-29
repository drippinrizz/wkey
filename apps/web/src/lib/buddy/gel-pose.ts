/**
 * Runtime limits on the slime's authored body pose. The exported clips squash the Spine to 54% height
 * (the `puddle` pose in art/buddies/gel_performance.py) and reach it in under a second, which reads as
 * a flattened pancake on stream. These keep every pose a soft slump and ease between keyframes, without
 * re-exporting the GLB.
 */
import type { Object3D } from 'three';

/** Lowest body height and widest body spread a pose may reach (fractions of rest). */
export const GEL_MIN_HEIGHT = .82;
export const GEL_MAX_SPREAD = 1.12;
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
  const state = bones.map((bone) => ({ bone, p: bone.position.clone(), s: bone.scale.clone(), spine: bone.name === spineName }));
  const kind = { x: 1, y: 1, z: 1 };
  let primed = false;
  return function soften(dt: number) {
    const k = primed ? 1 - Math.exp(-FOLLOW * Math.max(0, dt)) : 1;
    primed = true;
    for (const b of state) {
      if (b.spine) kindSpineScale(b.bone.scale, kind);
      else { kind.x = b.bone.scale.x; kind.y = b.bone.scale.y; kind.z = b.bone.scale.z; }
      b.s.x += (kind.x - b.s.x) * k; b.s.y += (kind.y - b.s.y) * k; b.s.z += (kind.z - b.s.z) * k;
      b.p.lerp(b.bone.position, k);
      b.bone.scale.copy(b.s);
      b.bone.position.copy(b.p);
    }
  };
}
