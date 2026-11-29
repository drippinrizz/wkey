/**
 * Runtime safety net on the slime's authored body pose. The clips (art/buddies/gel_performance.py) are
 * authored kind: a round dome, no pose below 0.87 height. These limits and the follower keep any future
 * clip from pancaking and ease between keyframes.
 */
import type { Object3D } from 'three';

/** Lowest body height and widest body spread a pose may reach (fractions of rest). */
export const GEL_MIN_HEIGHT = .86;
export const GEL_MAX_SPREAD = 1.10;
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
      if (b.spine) kindSpineScale(shaped, kind);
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
