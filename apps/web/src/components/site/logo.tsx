import Link from 'next/link';
import { cn } from '@/lib/cn';
import { Keycap3D } from '@/components/brand/keycap-3d';

/** Static keycap mark (studio bar, admin, loading screens). `size` in px. */
export function KeycapMark({ size = 28, className }: { size?: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/keycap-icon.png" alt="" width={size} height={size} draggable={false} className={cn('inline-block shrink-0', className)} style={{ width: size, height: size }} />;
}

/**
 * Site logo: a live 3D W keycap (spins slowly; drag it to rotate, click to press) followed by KEYCLUB
 * in the same heavy caps as the homepage hero. The keycap is its own control; the wordmark is the home link.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-1', className)}>
      <Keycap3D fallback="/brand/keycap-icon.png" idleSpeed={0.012} className="keycap-mono -my-2 -ml-2 size-[46px] shrink-0" />
      <Link href="/" aria-label="WKeyClub home" className="text-[22px] font-extrabold uppercase leading-none tracking-[-0.045em]">
        KeyClub
      </Link>
    </span>
  );
}
