import Link from 'next/link';
import { cn } from '@/lib/cn';

/**
 * Logo system: the W is a keycap and the rest of the name follows in the same heavy, tight caps,
 * so the header logo and the homepage hero wordmark are the same mark at different sizes.
 * The keycap is pure CSS (cream face, darker skirt as an inset edge) so it stays crisp at any size.
 */
export function KeycapLetter({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid h-[1.12em] w-[1.12em] shrink-0 place-items-center rounded-[0.2em] bg-[#F4F1E8] pb-[0.08em] font-extrabold leading-none tracking-normal text-[#111110]',
        'shadow-[inset_0_-0.11em_0_#C4BEAC,inset_0_0.04em_0_#FFFFFF,0_0.03em_0.06em_rgba(0,0,0,0.25)]',
        className,
      )}
    >
      <span className="text-[0.78em]">W</span>
    </span>
  );
}

/** Square keycap mark on its own (studio bar, loading screens). `size` in px. */
export function KeycapMark({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-flex', className)} style={{ fontSize: size / 1.12 }}>
      <KeycapLetter />
    </span>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="WKeyClub home" className={cn('flex items-center gap-[0.08em] text-[22px] font-extrabold uppercase leading-none tracking-[-0.045em]', className)}>
      <KeycapLetter />
      <span>KeyClub</span>
    </Link>
  );
}
