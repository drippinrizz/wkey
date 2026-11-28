'use client';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * The big W keycap. A cream keycap (skirt + dished top face) that presses down when you click it
 * or hit W on your keyboard, as the original W Key Club game did.
 */
export function BigKeycap({ className }: { className?: string }) {
  const [down, setDown] = useState(false);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'w' || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      setDown(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'w') setDown(false);
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, []);

  return (
    <button
      type="button"
      aria-label="Press the W key"
      onPointerDown={() => setDown(true)}
      onPointerUp={() => setDown(false)}
      onPointerLeave={() => setDown(false)}
      className={cn('relative block shrink-0 cursor-pointer select-none outline-none', className)}
    >
      <svg viewBox="0 0 200 200" className="block size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="bk-skirt" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#E4E0D3" />
            <stop offset="0.55" stopColor="#CBC6B6" />
            <stop offset="1" stopColor="#A9A391" />
          </linearGradient>
          <linearGradient id="bk-skirt-side" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#000" stopOpacity="0.10" />
            <stop offset="0.14" stopColor="#000" stopOpacity="0" />
            <stop offset="0.86" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity="0.14" />
          </linearGradient>
          <radialGradient id="bk-dish" cx="0.5" cy="0.38" r="0.75">
            <stop offset="0" stopColor="#FFFEF9" />
            <stop offset="0.7" stopColor="#F2EFE5" />
            <stop offset="1" stopColor="#E2DED0" />
          </radialGradient>
          <filter id="bk-shadow" x="-30%" y="-30%" width="160%" height="170%">
            <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#1a2400" floodOpacity="0.35" />
          </filter>
        </defs>
        <g filter="url(#bk-shadow)">
          {/* skirt */}
          <rect x="6" y={down ? 14 : 8} width="188" height={down ? 178 : 184} rx="34" fill="url(#bk-skirt)" style={{ transition: 'all 90ms ease-out' }} />
          <rect x="6" y={down ? 14 : 8} width="188" height={down ? 178 : 184} rx="34" fill="url(#bk-skirt-side)" style={{ transition: 'all 90ms ease-out' }} />
          {/* top face */}
          <g style={{ transform: `translateY(${down ? 12 : 0}px)`, transition: 'transform 90ms ease-out' }}>
            <rect x="24" y="12" width="152" height="146" rx="26" fill="url(#bk-dish)" />
            <rect x="24" y="12" width="152" height="146" rx="26" fill="none" stroke="#FFFFFF" strokeOpacity="0.8" strokeWidth="2" />
            <path
              d="M53 47 L71 47 L80.5 101 L90.5 62 L109.5 62 L119.5 101 L129 47 L147 47 L129.5 123 L111.5 123 L100 79 L88.5 123 L70.5 123 Z"
              fill="#141412"
            />
          </g>
        </g>
      </svg>
    </button>
  );
}
