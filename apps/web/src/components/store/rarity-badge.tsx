import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { RARITY, type RarityTier } from '@/lib/rarity';
import styles from './rarity-badge.module.css';

/**
 * Colour-coded rarity badge. On-brand with the design tokens:
 *   Common     muted grey, quiet
 *   Rare       cobalt
 *   Ultra Rare bubble / pink
 *   Legendary  acid, with a sheen that sweeps across it (paused under reduced motion)
 *
 * The tier name is always spelled out and the gem pip differs per tier, so rarity never
 * relies on colour alone. Server-safe (no client JS).
 */

type Size = 'sm' | 'md';

/** `base` drives the gem + ring; `text` is chosen for legible contrast on the dark pill. */
const TONE: Record<Exclude<RarityTier, 'legendary'>, { base: string; text: string }> = {
  common: { base: 'var(--color-mute)', text: 'var(--color-bone-2)' },
  rare: { base: 'var(--color-cobalt)', text: 'color-mix(in srgb, var(--color-cobalt) 58%, white)' },
  ultra: { base: 'var(--color-bubble)', text: 'var(--color-bubble)' },
};

function Gem({ size, fill }: { size: Size; fill: string }) {
  const s = size === 'md' ? 10 : 9;
  return (
    <svg width={s} height={s} viewBox="0 0 10 10" aria-hidden className="shrink-0">
      <path d="M5 0.4 9.6 5 5 9.6 0.4 5Z" fill={fill} />
    </svg>
  );
}

export function RarityBadge({ tier, size = 'sm', className }: { tier: RarityTier; size?: Size; className?: string }) {
  const meta = RARITY[tier];
  const dims = size === 'md' ? 'h-7 gap-1.5 px-2.5 text-[12px]' : 'h-6 gap-1.5 px-2 text-[11px]';
  const shared = cn('inline-flex items-center rounded-full font-semibold leading-none', dims, className);

  if (tier === 'legendary') {
    return (
      <span
        className={cn(shared, styles.legendary, 'text-acid-ink shadow-[0_1px_10px_rgba(198,255,61,0.4)]')}
        aria-label={`${meta.label} rarity`}
        title={`${meta.label} — ${meta.blurb}`}
      >
        <Gem size={size} fill="var(--color-acid-ink)" />
        {meta.label}
      </span>
    );
  }

  const tone = TONE[tier];
  const style: CSSProperties = {
    color: tone.text,
    background: `color-mix(in srgb, ${tone.base} 15%, rgba(17, 17, 16, 0.78))`,
    boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${tone.base} 40%, transparent)`,
  };
  return (
    <span className={cn(shared, 'backdrop-blur-sm')} style={style} aria-label={`${meta.label} rarity`} title={`${meta.label} — ${meta.blurb}`}>
      <Gem size={size} fill={tone.base} />
      {meta.label}
    </span>
  );
}
