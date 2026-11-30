import { useEffect, useId, useRef } from 'react';
import s from './club-room.module.css';

// Project the two rounded rims of the key into a small vector drawing. The full
// viewport never becomes a 3D render surface, even on software-rendered browsers.
const radius = 11.5;
const rim = Array.from({ length: 20 }, (_, i) => {
  const corner = Math.floor(i / 5);
  const angle = (corner + (i % 5) / 4) * Math.PI / 2;
  return {
    x: [1, -1, -1, 1][corner] * (50 - radius) + radius * Math.cos(angle),
    y: [1, 1, -1, -1][corner] * (50 - radius) + radius * Math.sin(angle),
  };
});
const tilt = 51 * Math.PI / 180;
const startAngle = -17 * Math.PI / 180;
const sinTilt = Math.sin(tilt), cosTilt = Math.cos(tilt);
function pose(angle: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const points = rim.map(({ x, y }) => {
    const u = x * cos - y * sin, v = (x * sin + y * cos) * cosTilt;
    return {
      x: u, y: v,
      bottom: `${u.toFixed(2)} ${(v + 16 * sinTilt).toFixed(2)}`,
      top: `${(.76 * u).toFixed(2)} ${(.76 * v - 16 * sinTilt).toFixed(2)}`,
    };
  });
  const faces = points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dy = (b.y - a.y) / cosTilt;
    const length = Math.hypot(dx, dy);
    const light = Math.round(81 - (dy * 9 + dx * 3) / length);
    return { path: `M${a.bottom}L${b.bottom}L${b.top}L${a.top}Z`, color: `hsl(45 16% ${light}%)`, depth: a.y + b.y };
  });
  faces.sort((a, b) => a.depth - b.depth);
  return { faces, matrix: `matrix(${cos} ${sin * cosTilt} ${-sin} ${cos * cosTilt} 0 ${-16 * sinTilt})` };
}
const first = pose(startAngle);

export function EntranceKey({ spinning }: { spinning: boolean }) {
  const gradient = useId();
  const sides = useRef<SVGGElement>(null);
  const top = useRef<SVGGElement>(null);
  useEffect(() => {
    const group = sides.current, face = top.current;
    if (!group || !face || !spinning) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const paths = Array.from(group.children);
    let frame = 0, last = 0, angle = startAngle;
    const draw = (now: number) => {
      if (now - last >= 1000 / 40) {
        if (last) angle += Math.min(now - last, 100) * Math.PI / 4500;
        last = now;
        const next = pose(angle);
        next.faces.forEach(({ path, color }, i) => {
          paths[i].setAttribute('d', path);
          paths[i].setAttribute('fill', color);
        });
        face.setAttribute('transform', next.matrix);
      }
      frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden && !motion.matches) frame = requestAnimationFrame(draw);
    };
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [spinning]);
  return (
    <svg className={s.keyDrawing} viewBox="-75 -65 150 130" aria-hidden="true" focusable="false">
      <defs><radialGradient id={gradient} cx=".44" cy=".37" r=".76">
        <stop stopColor="#e8e5da" /><stop offset=".78" stopColor="#f2efe6" /><stop offset="1" stopColor="#fffdf7" />
      </radialGradient></defs>
      <g ref={sides} strokeWidth=".18" strokeLinejoin="round" stroke="#d3cfc1">
        {first.faces.map((f,i) => <path key={i} d={f.path} fill={f.color} />)}
      </g>
      <g ref={top} transform={first.matrix}>
        <rect x="-38" y="-38" width="76" height="76" rx="8.74" fill={`url(#${gradient})`} stroke="#fff9ea" strokeWidth=".3" />
        <path fill="#22221d" transform="translate(-23.52 16.488) scale(.048 -.048)" d="M180 0 7 687H195L279 326 297 229H301L318 326 397 687H592L673 326 692 229H696L715 326 796 687H972L799 0H599L511 380 492 480H488L470 380 383 0Z" />
      </g>
    </svg>
  );
}
