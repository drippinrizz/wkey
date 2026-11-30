import { useLayoutEffect, useId, useRef, type RefObject } from 'react';
import s from './club-room.module.css';
import { buildFlight, ease } from './switch-flight';
import { keyFinishes, type KeyFinish } from './key-finishes';

// Project the two rounded rims of the key into a small vector drawing. The full
// viewport never becomes a 3D render surface, even on software-rendered browsers.
const makeRim = (radius:number) => Array.from({ length: 20 }, (_, i) => {
  const corner = Math.floor(i / 5);
  const angle = (corner + (i % 5) / 4) * Math.PI / 2;
  return {
    x: [1, -1, -1, 1][corner] * (50 - radius) + radius * Math.cos(angle),
    y: [1, 1, -1, -1][corner] * (50 - radius) + radius * Math.sin(angle),
  };
});
const rims=new Map(keyFinishes.map(f=>[f.radius,makeRim(f.radius)]));
const tilt = 51 * Math.PI / 180;
const startAngle = -17 * Math.PI / 180;
function pose(angle: number, pitch = tilt, depth = 16, finish=keyFinishes[0]) {
  const sinTilt = Math.sin(pitch), cosTilt = Math.cos(pitch);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const points = rims.get(finish.radius)!.map(({ x, y }) => {
    const u = x * cos - y * sin, worldY = x * sin + y * cos, v = worldY * cosTilt;
    return {
      x: u, y: worldY,
      bottom: `${u.toFixed(2)} ${(v + depth * sinTilt).toFixed(2)}`,
      top: `${(finish.deck * u).toFixed(2)} ${(finish.deck * v - depth * sinTilt).toFixed(2)}`,
    };
  });
  const faces = points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    const [h,s,l]=finish.side;
    const light = Math.round(l - (dy * 9 + dx * 3) / length);
    return { path: `M${a.bottom}L${b.bottom}L${b.top}L${a.top}Z`, color: `hsl(${h} ${s}% ${light}%)`, depth: a.y + b.y };
  });
  faces.sort((a, b) => a.depth - b.depth);
  const plane = `${cos} ${sin * cosTilt} ${-sin} ${cos * cosTilt}`;
  return { faces, matrix: `matrix(${plane} 0 ${-depth * sinTilt})`, bottom: `matrix(${plane} 0 ${depth * sinTilt})`, inverted: cosTilt < 0 };
}
const first = pose(startAngle);

export function EntranceKey({ onEntered, room, finish=keyFinishes[0] }: { onEntered?: () => void; room?: RefObject<HTMLDivElement | null>; finish?:KeyFinish }) {
  const opening = !!onEntered;
  const gradient = useId();
  const sides = useRef<SVGGElement>(null);
  const top = useRef<SVGGElement>(null);
  const back = useRef<SVGGElement>(null), cap = useRef<SVGGElement>(null), mechanism = useRef<SVGGElement>(null);
  const yaw = useRef(startAngle);
  useLayoutEffect(() => {
    const group=sides.current, face=top.current, base=back.current, shell=cap.current, hardware=mechanism.current;
    if (!group || !face || !base || !shell || !hardware) return;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    const paths=Array.from(group.children), from=yaw.current, club=room?.current;
    let flight: ReturnType<typeof buildFlight> | undefined;
    let frame=0, last=0, position=0;
    function draw(t: number) {
      position=t;
      const quiet=motion.matches;
      let angle=yaw.current, pitch=tilt, depth=finish.depth;
      if (opening) {
        const press=ease(0,.065,t)*(1-ease(.10,.18,t));
        const lift=1-(1-Math.min(1,Math.max(0,(t-.10)/.24)))**3, toss=ease(.28,.66,t);
        angle=from+(quiet?.06:2)*lift+(quiet?0:2.15)*toss;
        pitch+=quiet?0:1.85*lift+.64*toss;
        depth-=5.1*press;
        shell!.setAttribute('transform',quiet?'':`translate(${-18*lift-208*toss} ${10*press-66*lift-111*toss}) rotate(${-37*toss-8*lift}) scale(${1+.17*lift+.66*toss})`);
        if (!quiet) flight?.(t);
        club?.parentElement?.style.setProperty('--door-reveal', String(ease(.76, 1, t)));
      }
      const next=pose(angle,pitch,depth,finish);
      next.faces.forEach(({path,color},i)=>{ paths[i].setAttribute('d',path); paths[i].setAttribute('fill',color); });
      face!.setAttribute('transform',next.matrix);
      face!.setAttribute('visibility',next.inverted?'hidden':'visible');
      base!.setAttribute('transform',next.bottom);
      base!.setAttribute('visibility',next.inverted?'visible':'hidden');
    }
    const idle=(now:number)=>{
      if (!last || now-last>=24) {
        if(last) yaw.current+=Math.min(now-last,100)*Math.PI/4500;
        last=now; draw(0);
      }
      frame=requestAnimationFrame(idle);
    };
    function play(now: number){
      if(last) position = Math.min(1, position + (now - last) / (motion.matches ? 200 : 1280));
      last = now;
      draw(position);
      if(position < 1) frame = requestAnimationFrame(play);
      else onEntered?.();
    }
    function sync(){
      cancelAnimationFrame(frame); last=0;
      hardware!.replaceChildren(); club?.style.removeProperty('clip-path');
      shell!.removeAttribute('transform');
      flight=opening && club && !motion.matches ? buildFlight(hardware!,club,from,(shell!.ownerSVGElement?.clientWidth||300)/150) : undefined;
      draw(position);
      if(!document.hidden && (opening || !motion.matches)) frame=requestAnimationFrame(opening ? play : idle);
    }
    sync();
    motion.addEventListener('change',sync); document.addEventListener('visibilitychange',sync);
    if(opening) window.addEventListener('resize',sync);
    return ()=>{
      club?.parentElement?.style.removeProperty('--door-reveal');
      cancelAnimationFrame(frame); hardware.replaceChildren(); club?.style.removeProperty('clip-path');
      motion.removeEventListener('change',sync); document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('resize',sync);
    };
  }, [opening, onEntered, room, finish]);
  const extent=50*finish.deck;
  return (
    <svg className={s.keyDrawing} viewBox="-75 -65 150 130" aria-hidden="true" focusable="false">
      <defs><radialGradient id={gradient} cx=".44" cy=".37" r=".76">
        <stop stopColor={finish.colors[0]} /><stop offset=".78" stopColor={finish.colors[1]} /><stop offset="1" stopColor={finish.colors[2]} />
      </radialGradient>
      <clipPath id={gradient+'-cut'}><rect x={-extent} y={-extent} width={2*extent} height={2*extent} rx={finish.radius*finish.deck}/></clipPath>
      <pattern id={gradient+'-pattern'} width="7" height="7" patternUnits="userSpaceOnUse">
        {finish.detail==='dots'?<circle cx="2" cy="2" r=".7" fill={finish.ink}/>:<path d="M0 0H7M0 0V7" fill="none" stroke={finish.ink} strokeWidth=".4"/>}
      </pattern></defs>
      <g ref={mechanism} />
      <g ref={cap}>
      <g ref={sides} strokeWidth=".12" strokeLinejoin="round" stroke={finish===keyFinishes[0]?'#d3cfc1':finish.colors[0]}>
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
        <rect x={-extent} y={-extent} width={2*extent} height={2*extent} rx={finish.radius*finish.deck} fill={`url(#${gradient})`} stroke={finish.colors[2]} strokeWidth=".35" />
        <g clipPath={`url(#${gradient}-cut)`} fill="none" stroke={finish.ink}>
          {finish.detail==='rim' && <rect x={4-extent} y={4-extent} width={2*extent-8} height={2*extent-8} rx={finish.radius*.62} strokeWidth="1.1" opacity=".52"/>}
          {finish.detail==='glass' && <g opacity=".37"><rect x="-28" y="-28" width="56" height="56" rx="9" strokeWidth="1.3"/><path d="M-31-30 31 31M-31 31 31-30" strokeWidth="3"/><circle r="14" strokeWidth="2"/></g>}
          {(finish.detail==='grid'||finish.detail==='dots') && <rect x="-48" y="-48" width="96" height="96" stroke="none" opacity=".42" fill={`url(#${gradient}-pattern)`}/>}
          {finish.detail==='contour' && Array.from({length:8},(_,i)=><path key={i} transform={`translate(0 ${i*8-40})`} d="M-49 8Q-31-12 -14 3T15 9T50 1" opacity=".34" strokeWidth=".8"/>)}
          {finish.detail==='stripe' && <path d="M-44 21 22-45M-38 28 28-38" strokeWidth="2.8" opacity=".42"/>}
        </g>
        <path fill={finish.ink} transform="translate(-23.52 16.488) scale(.048 -.048)" d="M180 0 7 687H195L279 326 297 229H301L318 326 397 687H592L673 326 692 229H696L715 326 796 687H972L799 0H599L511 380 492 480H488L470 380 383 0Z" />
      </g>
      </g>
    </svg>
  );
}
