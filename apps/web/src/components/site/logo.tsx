import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * Logo system: the W is the keycap (3D render, scripts/render-keycap.mjs) and the rest of the name
 * follows in the same heavy, tight caps as the homepage hero.
 */
export function KeycapMark({ size = 28, className }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/keycap-icon.png" alt="" width={size} height={size} draggable={false} className={cn('inline-block shrink-0', className)} style={{ width: size, height: size }} />;
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="WKeyClub home" className={cn('flex items-center gap-1 text-[22px] font-extrabold uppercase leading-none tracking-[-0.045em]', className)}>
      <KeycapMark size={34} className="-my-1 -ml-1" />
      <span>KeyClub</span>
    </Link>
  );
}
