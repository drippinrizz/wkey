import Link from 'next/link';

/** Keycap mark + wordmark. The keycap nods to the original W Key Club game. */
export function KeycapMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="5" fill="#C6FF3D" />
      <rect x="4" y="3" width="24" height="22" rx="3.5" fill="#D6FF6E" />
      <path d="M8.2 8.5h2.7l1.6 8.1 2-8.1h2.9l2 8.1 1.6-8.1h2.7l-2.9 12h-2.8L16 12.9l-2 7.6h-2.8z" fill="#0B0B0C" />
    </svg>
  );
}

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="WKeyClub home">
      <KeycapMark />
      <span className="font-display text-[22px] uppercase leading-none tracking-tight">
        WKey<span className="text-acid group-hover:text-bone transition-colors">Club</span>
      </span>
    </Link>
  );
}
