import { useEffect, useId, useRef, type RefObject } from 'react';
import s from './club-room.module.css';
import { buildFlight, ease } from './switch-flight';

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
function pose(angle: number, pitch = tilt, depth = 16) {
  const sinTilt = Math.sin(pitch), cosTilt = Math.cos(pitch);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const points = rim.map(({ x, y }) => {
    const u = x * cos - y * sin, worldY = x * sin + y * cos, v = worldY * cosTilt;
    return {
      x: u, y: worldY,
      bottom: `${u.toFixed(2)} ${(v + depth * sinTilt).toFixed(2)}`,
      top: `${(.76 * u).toFixed(2)} ${(.76 * v - depth * sinTilt).toFixed(2)}`,
    };
  });
  const faces = points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const light = Math.round(81 - (dy * 9 + dx * 3) / length);
    return { path: `M${a.bottom}L${b.bottom}L${b.top}L${a.top}Z`, color: `hsl(45 16% ${light}%)`, depth: a.y + b.y };
  });
  faces.sort((a, b) => a.depth - b.depth);
  const plane = `${cos} ${sin * cosTilt} ${-sin} ${cos * cosTilt}`;
  return { faces, matrix: `matrix(${plane} 0 ${-depth * sinTilt})`, bottom: `matrix(${plane} 0 ${depth * sinTilt})`, inverted: cosTilt < 0 };
}
const first = pose(startAngle);

export function EntranceKey({ opening, room, onEntered }: { opening: boolean; room: RefObject<HTMLDivElement | null>; onEntered: () => void }) {
  const gradient = useId();
  const sides = useRef<SVGGElement>(null);
  const top = useRef<SVGGElement>(null);
  const back = useRef<SVGGElement>(null), cap = useRef<SVGGElement>(null), mechanism = useRef<SVGGElement>(null);
  const yaw = useRef(startAngle);
  useEffect(() => {
    const group = sides.current, face = top.current;
    const base = back.current, shell = cap.current, hardware = mechanism.current;
    if (!group || !face || !base || !shell || !hardware) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const paths = Array.from(group.children);
    const from = yaw.current, club = room.current;
    const flight = opening && club ? buildFlight(hardware, club, from, (shell.ownerSVGElement?.clientWidth || 300) / 150) : null;
    let frame = 0, last = 0, elapsed = 0;
    const draw = (now: number) => {
      if (!last || now - last >= 1000 / (opening ? 60 : 40) - 1) {
        const delta = last ? now - last : 0;
        elapsed += delta;
        last = now;
        let pitch=tilt, depth=16;
        if (opening) {
          const quiet = motion.matches;
          const t = Math.min(1, elapsed / (quiet ? 240 : 1280));
          // Bottom out, hold against the spring, then release into a ballistic arc.
          const press = ease(0,.065,t) * (1-ease(.10,.18,t));
          const kick = Math.max(0, Math.min(1,(t-.10)/.24));
          const lift = 1-(1-kick)**3, toss=ease(.28,.66,t);
          yaw.current = from + (quiet ? .06 : 2.00)*lift + (quiet ? 0 : 2.15)*toss;
          pitch = tilt + (quiet ? .07 : 1.85)*lift + .64*toss;
          depth -= 5.1*press;
          const x = quiet ? 0 : -18*lift - 208*toss;
          const y = 10*press - (quiet ? 1 : 66)*lift - (quiet ? 0 : 111)*toss;
          shell.setAttribute('transform',`translate(${x} ${y}) rotate(${-37*toss-8*lift}) scale(${1+.17*lift+.66*toss})`);
          if (!quiet) flight?.(t);
          if (t >= 1) { onEntered(); return; }
        } else if (!motion.matches) yaw.current += Math.min(delta,100)*Math.PI/4500;
        const next = pose(yaw.current,pitch,depth);
        next.faces.forEach(({ path, color }, i) => {
          paths[i].setAttribute('d', path);
          paths[i].setAttribute('fill', color);
        });
        face.setAttribute('transform', next.matrix);
        face.setAttribute('visibility',next.inverted?'hidden':'visible');
        base.setAttribute('transform',next.bottom);
        base.setAttribute('visibility',next.inverted?'visible':'hidden');
      }
      if (opening || !motion.matches) frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    };
    sync();
    motion.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      hardware.replaceChildren();
      if (club) club.style.removeProperty('clip-path');
    };
  }, [opening, onEntered, room]);
  return (
    <svg className={s.keyDrawing} viewBox="-75 -65 150 130" aria-hidden="true" focusable="false">
      <defs><radialGradient id={gradient} cx=".44" cy=".37" r=".76">
        <stop stopColor="#e8e5da" /><stop offset=".78" stopColor="#f2efe6" /><stop offset="1" stopColor="#fffdf7" />
      </radialGradient></defs>
      <g ref={mechanism} />
      <g ref={cap}>
      <g ref={sides} strokeWidth=".12" strokeLinejoin="round" stroke="#d3cfc1">
        {first.faces.map((f,i) => <path key={i} d={f.path} fill={f.color} />)}
      </g>
      <g ref={back} visibility="hidden">
        <rect x="-50" y="-50" width="100" height="100" rx="11.5" fill="#b7b4a8" />
        <rect x="-44" y="-44" width="88" height="88" rx="9" fill="#8a8a7d" stroke="#dbd6c7" strokeWidth="2" />
        <path d="M-34-34 34 34 M34-34-34 34" stroke="#b6b2a2" strokeWidth="3" />
        <circle r="12" fill="#d3cebd" stroke="#8c887a" strokeWidth="2" />
        <path d="M-3-8H3V-3H8V3H3V8H-3V3H-8V-3H-3Z" fill="#65665a" />
      </g>
      <g ref={top} transform={first.matrix}>
        <rect x="-38" y="-38" width="76" height="76" rx="8.74" fill={`url(#${gradient})`} stroke="#fff9ea" strokeWidth=".3" />
        <path fill="#22221d" transform="translate(-23.52 16.488) scale(.048 -.048)" d="M180 0 7 687H195L279 326 297 229H301L318 326 397 687H592L673 326 692 229H696L715 326 796 687H972L799 0H599L511 380 492 480H488L470 380 383 0Z" />
      </g>
      </g>
    </svg>
  );
}
