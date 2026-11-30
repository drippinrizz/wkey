'use client';

import { useLayoutEffect, useRef } from 'react';
import s from './club-room.module.css';

const WIDTH = 288, HEIGHT = 192;
let field: Uint8Array | undefined;

// Arrival time, in brush space. Each pool has its own start time. Warping
// the coordinates before measuring distance curls their edges into fingers.
export function prepareInk() {
  if (field) return field;
  const values = new Float32Array(WIDTH * HEIGHT);
  const pools = [[.19,.22,0], [.84,.71,.045], [.58,.11,.13], [.12,.82,.17], [.65,.62,.21], [.97,.26,.32]];
  let low = Infinity, high = -Infinity;
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const u = x / (WIDTH - 1), v = y / (HEIGHT - 1);
      const stream = 7.4 * v + 2.1 * Math.sin(5.3 * u - 2.7 * v);
      const wx = u + .12 * Math.sin(stream) + .035 * Math.sin(2.8 * stream + 6 * u);
      const wy = v + .115 * Math.sin(8.6 * wx - 3.8 * v) + .027 * Math.sin(23 * wx + 6 * v);
      let t = Infinity;
      for (const [cx, cy, delay] of pools) {
        const dx = (wx - cx) * 1.25, dy = wy - cy;
        t = Math.min(t, Math.sqrt(dx * dx + dy * dy) + delay);
      }
      const bristle = Math.sin(64 * wy + 8 * Math.sin(7 * wx));
      t += .016 * bristle + .006 * Math.sin(162 * wy + 13 * wx + 3 * bristle);
      values[y * WIDTH + x] = t;
      low = Math.min(low, t); high = Math.max(high, t);
    }
  }
  field = Uint8Array.from(values, t => Math.round(255 * (t - low) / (high - low)));
  return field;
}

export function InkBloom({ index, paint }: { index: number; paint?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const map = prepareInk(), pixels = ctx.createImageData(WIDTH, HEIGHT);
    const rgb = parseInt(paint ?? '000000', 16);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = rgb >> 16; pixels.data[i + 1] = (rgb >> 8) & 255; pixels.data[i + 2] = rgb & 255;
    }
    const duration = paint ? 720 : 1430;
    let raf = 0, elapsed = 0, last = 0, drawn = -100;
    function draw(ms: number) {
      const progress = Math.min(1, ms / duration);
      const edge = progress * progress * (3 - 2 * progress) * 277 - 11;
      for (let i = 0; i < map.length; i++) {
        const a = Math.max(0, Math.min(1, (edge - map[i] + 11) / 22));
        pixels.data[i * 4 + 3] = 255 * (paint ? a : 1 - a);
      }
      ctx!.putImageData(pixels, 0, 0);
      el!.hidden = !paint && progress === 1;
    }
    function tick(now: number) {
      if (last) elapsed += now - last;
      last = now;
      if (elapsed - drawn >= 1000 / 30 || elapsed >= duration) { draw(elapsed); drawn = elapsed; }
      if (elapsed < duration) raf = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(raf); last = 0;
      if (motion.matches) { elapsed = duration; draw(elapsed); return; }
      if (!document.hidden && elapsed < duration) raf = requestAnimationFrame(tick);
    }
    draw(0); sync();
    motion.addEventListener('change', sync); document.addEventListener('visibilitychange', sync);
    return () => { cancelAnimationFrame(raf); motion.removeEventListener('change', sync); document.removeEventListener('visibilitychange', sync); };
  }, [paint, index]);
  return <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" data-ink={paint ? 'paint' : 'color'}
    className={paint ? s.inkPaint : s.inkColor}
    style={{ transform: `scale(${index % 2 ? -1 : 1},${index % 3 ? 1 : -1})` }} />;
}
