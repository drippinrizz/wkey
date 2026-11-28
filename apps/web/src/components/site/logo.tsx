import Link from 'next/link';

/**
 * The W keycap: the original W Key Club game key, drawn as a cream keycap (skirt + top face) with the W legend.
 * Gradient ids are shared between instances on purpose (identical definitions).
 */
export function KeycapMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className={className}>
      <defs>
        <linearGradient id="wk-side" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9D4C5" />
          <stop offset="1" stopColor="#A8A292" />
        </linearGradient>
        <linearGradient id="wk-top" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBF9F2" />
          <stop offset="1" stopColor="#E9E5D8" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="2" width="29" height="28.5" rx="6.5" fill="url(#wk-side)" />
      <rect x="4.25" y="2.75" width="23.5" height="21.5" rx="4.5" fill="url(#wk-top)" />
      <rect x="4.25" y="2.75" width="23.5" height="21.5" rx="4.5" fill="none" stroke="#FFFFFF" strokeOpacity=".7" strokeWidth=".6" />
      <path d="M9.12 8.04 L11.96 8.04 L13.51 15.09 L15.01 9.24 L16.99 9.24 L18.49 15.09 L20.04 8.04 L22.88 8.04 L19.87 18.36 L17.29 18.36 L16.00 13.11 L14.71 18.36 L12.13 18.36 Z" fill="#141412" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="WKeyClub home">
      <KeycapMark size={30} />
      <span className="text-[19px] font-extrabold leading-none tracking-[-0.02em]">WKeyClub</span>
    </Link>
  );
}
