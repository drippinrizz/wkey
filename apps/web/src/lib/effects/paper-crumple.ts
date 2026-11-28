import * as THREE from 'three';
import type { EffectLayer } from '@wkey/templates';
import type { EffectInstance, EffectModule } from './types';

/**
 * paper-crumple — a looping stop-motion crumpled-paper animation.
 *
 * A subdivided plane is displaced by precomputed value-noise keyframes and stepped at a low
 * frame rate (default 10 fps) with no interpolation, so it reads like paper re-crumpled
 * frame by frame under a camera, not like a smooth simulation. Flat shading + a raking
 * directional light give the hard creased facets.
 *
 * config: intensity 0..1 (displacement strength), fps 4..24, tint (paper color), seed (int).
 */

const KEYFRAMES = 8;
const SEGMENTS = 44;
const MAX_TEX = 512;

function cfgNumber(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

/** seeded hash noise → smooth 2D value noise */
function makeNoise(seed: number) {
  const hash = (x: number, y: number) => {
    let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) % 100000) / 100000;
  };
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = smooth(x - xi);
    const yf = smooth(y - yi);
    const a = hash(xi, yi);
    const b = hash(xi + 1, yi);
    const c = hash(xi, yi + 1);
    const d = hash(xi + 1, yi + 1);
    return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
  };
}

class PaperCrumple implements EffectInstance {
  readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private geometry: THREE.PlaneGeometry;
  private material: THREE.MeshStandardMaterial;
  private keyframes: Float32Array[] = [];
  private fps: number;
  private lastFrame = -1;
  private disposed = false;

  constructor(layer: EffectLayer, renderer: THREE.WebGLRenderer, canvas: HTMLCanvasElement) {
    const cfg = layer.config ?? {};
    const intensity = Math.max(0, Math.min(1, cfgNumber(cfg.intensity, 0.6)));
    this.fps = Math.max(4, Math.min(24, cfgNumber(cfg.fps, 10)));
    const tint = typeof cfg.tint === 'string' && cfg.tint ? cfg.tint : '#E8E4D8';
    const seed = Math.round(cfgNumber(cfg.seed, 7));

    this.canvas = canvas;
    this.renderer = renderer;
    this.scene = new THREE.Scene();

    // plane slightly oversized so displaced edges never pull away from the layer box
    const aspect = Math.max(0.05, Math.min(20, layer.width / Math.max(1, layer.height)));
    const pw = 2.3 * Math.max(1, aspect);
    const ph = 2.3 * Math.max(1, 1 / aspect);
    this.camera = new THREE.OrthographicCamera(-pw / 2.3, pw / 2.3, ph / 2.3, -ph / 2.3, 0.1, 10);
    this.camera.position.set(0, 0, 3);

    this.geometry = new THREE.PlaneGeometry(pw, ph, SEGMENTS, SEGMENTS);
    this.material = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tint),
      roughness: 0.92,
      metalness: 0,
      flatShading: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.geometry, this.material);
    this.scene.add(mesh);

    // raking light makes the facets read as creases
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-1.6, 1.8, 1.2);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xfff4e0, 0.5);
    rim.position.set(1.4, -0.8, 0.8);
    this.scene.add(rim);
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.55));

    // precompute the crumple keyframes: per-vertex displacement from 2 octaves of value noise,
    // a different noise phase per keyframe → each stop-motion frame is its own crumple
    const base = this.geometry.attributes.position.array as Float32Array;
    const count = this.geometry.attributes.position.count;
    const amp = 0.14 + 0.5 * intensity;
    for (let k = 0; k < KEYFRAMES; k++) {
      const noise = makeNoise(seed * 31 + k * 101);
      const fine = makeNoise(seed * 31 + k * 101 + 7);
      const out = new Float32Array(base.length);
      for (let i = 0; i < count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const n = (noise(x * 1.6 + 10, y * 1.6 + 10) - 0.5) * 2;
        const f = (fine(x * 4.5 + 20, y * 4.5 + 20) - 0.5) * 2;
        out[i * 3] = x + f * amp * 0.06;
        out[i * 3 + 1] = y + n * amp * 0.06;
        out[i * 3 + 2] = n * amp + f * amp * 0.45;
      }
      this.keyframes.push(out);
    }
    this.applyFrame(0);
  }

  private applyFrame(k: number) {
    const pos = this.geometry.attributes.position;
    (pos.array as Float32Array).set(this.keyframes[k]);
    pos.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }

  render(timeMs: number): void {
    if (this.disposed) return;
    const frame = Math.floor((Math.max(0, timeMs) / 1000) * this.fps) % KEYFRAMES;
    if (frame === this.lastFrame) return;
    this.lastFrame = frame;
    this.applyFrame(frame);
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.geometry.dispose();
    this.material.dispose();
    this.renderer.dispose();
  }
}

export const paperCrumple: EffectModule = {
  create(layer: EffectLayer): EffectInstance | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    const k = Math.min(1, MAX_TEX / Math.max(layer.width, layer.height, 1));
    canvas.width = Math.max(2, Math.round(layer.width * k));
    canvas.height = Math.max(2, Math.round(layer.height * k));
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    } catch {
      return null; // no WebGL → the shared renderer draws the 2D fallback
    }
    renderer.setSize(canvas.width, canvas.height, false);
    renderer.setClearColor(0x000000, 0);
    return new PaperCrumple(layer, renderer, canvas);
  },
};

export default paperCrumple;
