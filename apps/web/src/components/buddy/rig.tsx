'use client';
/**
 * The buddy's body. One SVG character, four body shapes, posed entirely by CSS via [data-mood]
 * (buddy.module.css). JS only runs the involuntary bits: blinking and pupil wander.
 */
import { useEffect, useRef, useState } from 'react';
import type { BuddyConfig, BuddyMood } from '@/lib/buddy/schema';
import css from './buddy.module.css';

type Look = BuddyConfig['look'];

const BODY_PATHS: Record<Look['body'], string> = {
  blob: 'M200 52 C 282 52 330 112 330 192 C 330 290 274 352 200 352 C 126 352 70 290 70 192 C 70 112 118 52 200 52 Z',
  bean: 'M200 48 C 260 48 300 106 302 184 C 304 272 260 354 200 354 C 140 354 96 272 98 184 C 100 106 140 48 200 48 Z',
  ghost:
    'M200 56 C 284 56 324 124 324 202 L 324 332 L 293 308 L 262 338 L 231 310 L 200 340 L 169 310 L 138 338 L 107 308 L 76 332 L 76 202 C 76 124 116 56 200 56 Z',
  boxy: 'M132 64 L 268 64 Q 316 64 316 112 L 316 304 Q 316 352 268 352 L 132 352 Q 84 352 84 304 L 84 112 Q 84 64 132 64 Z',
};

/** lighten a #rrggbb for the body gradient top */
export function lighten(hex: string, amt = 0.22): string {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.min(255, Math.round(v + (255 - v) * amt));
  const [r, g, b] = [ch(n >> 16), ch((n >> 8) & 255), ch(n & 255)];
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

function Pupil({ cx, cy, mood, accent }: { cx: number; cy: number; mood: BuddyMood; accent: string }) {
  if (mood === 'hype')
    return <path transform={`translate(${cx} ${cy}) scale(1.25)`} d="M0 -14 L4 -4 L14 -4 L6 3 L9 13 L0 7 L-9 13 L-6 3 L-14 -4 L-4 -4 Z" fill={accent} />;
  if (mood === 'love')
    return <path transform={`translate(${cx} ${cy}) scale(1.15)`} d="M0 12 C -14 2 -14 -10 -6 -10 C -2 -10 0 -7 0 -4 C 0 -7 2 -10 6 -10 C 14 -10 14 2 0 12 Z" fill="#FF5D8F" />;
  const big = mood === 'surprised';
  return (
    <g>
      <circle cx={cx} cy={cy} r={big ? 18 : 13} fill="#14140F" />
      <circle cx={cx + 5} cy={cy - 5} r={big ? 6 : 4.5} fill="#FFFFFF" opacity={0.9} />
    </g>
  );
}

function Mouth({ mood }: { mood: BuddyMood }) {
  const stroke = '#14140F';
  switch (mood) {
    case 'laugh':
      return (
        <g className={css.mouth}>
          <path d="M166 226 Q 200 268 234 226 L 234 230 Q 200 276 166 230 Z" fill={stroke} />
          <path d="M184 248 Q 200 260 216 248 L 216 252 Q 200 262 184 252 Z" fill="#FF7B9C" />
        </g>
      );
    case 'hype':
    case 'happy':
    case 'dance':
    case 'wave':
      return <path className={css.mouth} d="M170 228 Q 200 258 230 228" fill="none" stroke={stroke} strokeWidth={9} strokeLinecap="round" />;
    case 'love':
      return <path className={css.mouth} d="M176 230 Q 200 252 224 230" fill="none" stroke={stroke} strokeWidth={8} strokeLinecap="round" />;
    case 'surprised':
      return <ellipse className={css.mouth} cx={200} cy={238} rx={16} ry={20} fill={stroke} />;
    case 'sad':
      return <path className={css.mouth} d="M174 246 Q 200 224 226 246" fill="none" stroke={stroke} strokeWidth={8} strokeLinecap="round" />;
    case 'grumpy':
      return <path className={css.mouth} d="M174 240 L 226 240" fill="none" stroke={stroke} strokeWidth={8} strokeLinecap="round" />;
    case 'think':
      return <path className={css.mouth} d="M184 240 Q 200 246 218 236" fill="none" stroke={stroke} strokeWidth={7} strokeLinecap="round" />;
    case 'sleep':
      return <ellipse className={css.mouth} cx={200} cy={240} rx={9} ry={11} fill={stroke} opacity={0.85} />;
    default:
      return <path className={css.mouth} d="M178 232 Q 200 246 222 232" fill="none" stroke={stroke} strokeWidth={8} strokeLinecap="round" />;
  }
}

function Accessory({ kind, accent }: { kind: Look['accessory']; accent: string }) {
  switch (kind) {
    case 'headphones':
      return (
        <g>
          <path d="M96 170 C 96 96 144 56 200 56 C 256 56 304 96 304 170" fill="none" stroke={accent} strokeWidth={16} strokeLinecap="round" />
          <rect x={74} y={150} width={38} height={62} rx={16} fill={accent} />
          <rect x={288} y={150} width={38} height={62} rx={16} fill={accent} />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M126 92 C 136 48 264 48 274 92 L 276 102 L 124 102 Z" fill={accent} />
          <path d="M118 98 L 282 98 Q 318 98 322 116 L 78 116 Q 82 98 118 98 Z" fill={accent} opacity={0.85} />
          <circle cx={200} cy={54} r={9} fill={accent} stroke="#FFFFFF33" strokeWidth={2} />
        </g>
      );
    case 'crown':
      return <path d="M142 86 L 156 44 L 182 72 L 200 36 L 218 72 L 244 44 L 258 86 Q 200 102 142 86 Z" fill="#FFCF4A" stroke="#D9A82F" strokeWidth={4} strokeLinejoin="round" />;
    case 'glasses':
      return (
        <g fill="none" stroke={accent} strokeWidth={9}>
          <circle cx={150} cy={172} r={42} />
          <circle cx={250} cy={172} r={42} />
          <path d="M192 172 L 208 172" />
        </g>
      );
    case 'bow':
      return (
        <g transform="translate(268 70) rotate(18)">
          <path d="M0 0 L -34 -20 L -34 20 Z" fill={accent} />
          <path d="M0 0 L 34 -20 L 34 20 Z" fill={accent} />
          <circle cx={0} cy={0} r={9} fill={accent} stroke="#FFFFFF44" strokeWidth={3} />
        </g>
      );
    default:
      return null;
  }
}

export interface BuddyRigProps {
  look: Look;
  mood: BuddyMood;
  /** bubble text is being typed → mouth chatters */
  talking?: boolean;
  /** 0..1 chat velocity → idle liveliness */
  energy?: number;
  watchSide?: 'left' | 'right';
  svgRef?: React.Ref<SVGSVGElement>;
  className?: string;
}

export function BuddyRig({ look, mood, talking = false, energy = 0.3, className, watchSide, svgRef }: BuddyRigProps) {
  const [blink, setBlink] = useState(false);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });
  const alive = mood !== 'sleep';
  const aliveRef = useRef(alive);
  aliveRef.current = alive;

  // involuntary blinking, 2–6 s apart
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    let open: ReturnType<typeof setTimeout>;
    const loop = () => {
      t = setTimeout(() => {
        if (aliveRef.current) {
          setBlink(true);
          open = setTimeout(() => setBlink(false), 130);
        }
        loop();
      }, 2000 + Math.random() * 4000);
    };
    loop();
    return () => {
      clearTimeout(t);
      clearTimeout(open);
    };
  }, []);

  // pupils wander while idle; look at the bubble while talking
  useEffect(() => {
    if (talking) {
      setGaze({ x: 0, y: -8 });
      return;
    }
    const t = setInterval(() => {
      if (aliveRef.current) setGaze({ x: (Math.random() - 0.5) * 16, y: (Math.random() - 0.4) * 10 });
    }, 1800 + Math.random() * 1500);
    return () => clearInterval(t);
  }, [talking]);

  const grad = `buddy-grad-${look.color.slice(1)}`;
  return (
    <svg
      ref={svgRef}
      data-watch-side={watchSide}
      viewBox="0 0 400 400"
      className={`${css.root} ${className ?? ''}`}
      data-mood={mood}
      data-body={look.body}
      data-blink={blink ? '1' : '0'}
      data-talking={talking && alive ? '1' : '0'}
      style={{ ['--energy' as string]: String(Math.max(0, Math.min(1, energy))) }}
      role="img"
      aria-label="Your stream buddy"
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={lighten(look.color)} />
          <stop offset="100%" stopColor={look.color} />
        </linearGradient>
        <clipPath id="buddy-eye-l">
          <circle cx={150} cy={172} r={34} />
        </clipPath>
        <clipPath id="buddy-eye-r">
          <circle cx={250} cy={172} r={34} />
        </clipPath>
      </defs>

      {look.body !== 'ghost' && <ellipse className={css.shadow} cx={200} cy={368} rx={104} ry={16} fill="#000000" opacity={0.3} />}

      <g className={css.inner}>
        {/* nub arms behind the body */}
        <ellipse className={css.armL} cx={64} cy={252} rx={22} ry={34} fill={look.color} />
        <ellipse className={css.armR} cx={336} cy={252} rx={22} ry={34} fill={look.color} />

        <path d={BODY_PATHS[look.body] ?? BODY_PATHS.blob} fill={`url(#${grad})`} />

        {/* face */}
        <g className={css.face}>
          <circle cx={150} cy={172} r={34} fill="#FFFFFF" />
          <circle cx={250} cy={172} r={34} fill="#FFFFFF" />
          <g className={css.pupils} style={{ transform: `translate(${gaze.x}px, ${gaze.y}px)` }}>
            <Pupil cx={150} cy={172} mood={mood} accent={look.accent} />
            <Pupil cx={250} cy={172} mood={mood} accent={look.accent} />
          </g>
          {/* lids close over the eyes (blink / sleep / laugh) */}
          <g clipPath="url(#buddy-eye-l)">
            <rect className={css.lid} x={112} y={136} width={76} height={72} fill={look.color} />
          </g>
          <g clipPath="url(#buddy-eye-r)">
            <rect className={css.lid} x={212} y={136} width={76} height={72} fill={look.color} />
          </g>
          {(mood === 'laugh' || mood === 'sleep') && (
            <g fill="none" stroke="#14140F" strokeWidth={7} strokeLinecap="round">
              <path d={mood === 'laugh' ? 'M126 172 Q 150 152 174 172' : 'M128 176 Q 150 186 172 176'} />
              <path d={mood === 'laugh' ? 'M226 172 Q 250 152 274 172' : 'M228 176 Q 250 186 272 176'} />
            </g>
          )}
          <g className={css.brows} fill="none" stroke="#14140F" strokeWidth={8} strokeLinecap="round">
            <path d={mood === 'grumpy' ? 'M122 136 L 176 148' : mood === 'sad' ? 'M124 148 L 176 136' : 'M124 138 L 176 134'} />
            <path d={mood === 'grumpy' ? 'M278 136 L 224 148' : mood === 'sad' ? 'M276 148 L 224 136' : 'M276 138 L 224 134'} />
          </g>
          <g className={css.blush}>
            <ellipse cx={120} cy={214} rx={17} ry={10} fill="#FF8FAE" opacity={0.65} />
            <ellipse cx={280} cy={214} rx={17} ry={10} fill="#FF8FAE" opacity={0.65} />
          </g>
          <Mouth mood={mood} />
        </g>

        <Accessory kind={look.accessory} accent={look.accent} />
      </g>
    </svg>
  );
}
