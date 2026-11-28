import type { Animation } from '@wkey/templates';

export interface AnimState {
  alpha: number;
  dx: number;
  dy: number;
  scale: number;
  rotation: number;
  /** horizontal content offset for marquee (fraction of width, 0..1) */
  marquee: number;
  /** glitch slice jitter (px, already scaled by intensity) */
  glitch: number;
}

const REST: AnimState = { alpha: 1, dx: 0, dy: 0, scale: 1, rotation: 0, marquee: 0, glitch: 0 };

const ease = {
  linear: (t: number) => t,
  'ease-in': (t: number) => t * t * t,
  'ease-out': (t: number) => 1 - Math.pow(1 - t, 3),
  'ease-in-out': (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  spring: (t: number) => {
    if (t === 0 || t === 1) return t;
    const c4 = (2 * Math.PI) / 3;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * c4) + 1;
  },
};

/** deterministic pseudo-random in [0,1) */
function hash(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Animation state for a layer at `time` ms. `time === undefined` → settled state.
 * `size` = layer box size for distance-based presets.
 */
export function animationState(anim: Animation | undefined, time: number | undefined, size: { width: number; height: number }): AnimState {
  if (!anim || anim.preset === 'none') return REST;
  const duration = Math.max(50, anim.duration ?? 800);
  const delay = anim.delay ?? 0;
  const intensity = anim.intensity ?? 0.5;
  const e = ease[anim.easing ?? 'ease-out'] ?? ease['ease-out'];
  const entrance = ['fade-in', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'scale-in'].includes(anim.preset);

  if (time === undefined) return REST;

  const local = time - delay;
  if (entrance) {
    let p = local <= 0 ? 0 : local >= duration ? 1 : local / duration;
    if (anim.loop) p = local <= 0 ? 0 : (local % (duration * 2)) / duration > 1 ? 1 : (local % (duration * 2)) / duration;
    const k = e(p);
    const dist = Math.max(size.width, size.height) * 0.6 * intensity + 20;
    switch (anim.preset) {
      case 'fade-in':
        return { ...REST, alpha: k };
      case 'slide-up':
        return { ...REST, alpha: Math.min(1, p * 2), dy: (1 - k) * dist };
      case 'slide-down':
        return { ...REST, alpha: Math.min(1, p * 2), dy: -(1 - k) * dist };
      case 'slide-left':
        return { ...REST, alpha: Math.min(1, p * 2), dx: (1 - k) * dist };
      case 'slide-right':
        return { ...REST, alpha: Math.min(1, p * 2), dx: -(1 - k) * dist };
      case 'scale-in':
        return { ...REST, alpha: Math.min(1, p * 2), scale: 0.6 + 0.4 * k };
    }
  }

  if (local < 0) return REST;
  const phase = (local % duration) / duration; // 0..1
  const wave = Math.sin(phase * Math.PI * 2);
  switch (anim.preset) {
    case 'pulse':
      return { ...REST, scale: 1 + 0.08 * intensity * (wave * 0.5 + 0.5) };
    case 'float':
      return { ...REST, dy: wave * 12 * intensity * 2 };
    case 'blink':
      return { ...REST, alpha: phase < 0.5 ? 1 : 0.15 };
    case 'spin':
      return { ...REST, rotation: phase * 360 };
    case 'marquee':
      return { ...REST, marquee: phase };
    case 'shimmer':
      return { ...REST, alpha: 0.65 + 0.35 * (wave * 0.5 + 0.5) };
    case 'glitch': {
      const step = Math.floor(local / 90);
      const active = hash(step) > 0.72;
      return { ...REST, glitch: active ? (hash(step + 7) - 0.5) * 40 * intensity : 0, dx: active ? (hash(step + 3) - 0.5) * 10 * intensity : 0 };
    }
    case 'drift': {
      // slow 2D orbit — premium ambient movement for scenery / neon decor
      const a = 5 + 22 * intensity;
      return { ...REST, dx: Math.sin(phase * Math.PI * 2) * a, dy: Math.cos(phase * Math.PI * 2) * a * 0.6 };
    }
    case 'pulse-glow': {
      // breathing scale + alpha together — reads as a glowing accent (pair with a glow shadow)
      const g = wave * 0.5 + 0.5; // 0..1
      return { ...REST, scale: 1 + 0.05 * intensity * g, alpha: 1 - 0.5 * intensity * (1 - g) };
    }
    case 'sweep': {
      // a highlight band that crosses, then dwells — tiled seamlessly via the marquee path.
      // marquee===1 renders identically to marquee===0 (both copies land at rest), so the wrap is invisible.
      const travel = 0.55;
      const p = phase < travel ? e(phase / travel) : 1;
      return { ...REST, marquee: p };
    }
    case 'scanline': {
      // CRT flicker: a stepped brightness jitter with a hair of vertical roll
      const step = Math.floor(local / 110);
      const flick = 0.8 + 0.2 * hash(step);
      return { ...REST, alpha: flick, dy: wave * 2 * (0.4 + 0.6 * intensity) };
    }
    default:
      return REST;
  }
}
