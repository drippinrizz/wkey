/**
 * Rarity tiers — a collectible-loot layer over the catalog.
 *
 * A product's tier is derived from its PRICE (priceCents, the DB source of truth), so the
 * distribution forms a real pyramid instead of clustering on product kind (almost every paid
 * product is a "pack", which previously made the whole shop read as Ultra Rare):
 *   Common     free (priceCents 0)
 *   Rare       $1–12.99
 *   Ultra Rare $13–38.99
 *   Legendary  $39+  — the premium brand bundles only, kept scarce so the top badge means something
 *
 * A per-slug override map ({@link RARITY_OVERRIDES}) is consulted first, so any single
 * product can be hand-curated up or down regardless of price.
 *
 * Pure and serializable (no server-only imports), so it is safe in both server and
 * client components. Presentation (colours, shimmer) lives in RarityBadge, not here.
 */

export type RarityTier = 'common' | 'rare' | 'ultra' | 'legendary';

export interface RarityMeta {
  tier: RarityTier;
  label: string;
  /** One short line, used in the badge tooltip and on the product page. */
  blurb: string;
}

/** Low → high. Drives filter order and any tier comparisons. */
export const RARITY_ORDER: readonly RarityTier[] = ['common', 'rare', 'ultra', 'legendary'];

export const RARITY: Record<RarityTier, RarityMeta> = {
  common: { tier: 'common', label: 'Common', blurb: 'Free to grab and keep, no watermark.' },
  rare: { tier: 'rare', label: 'Rare', blurb: 'An everyday drop.' },
  ultra: { tier: 'ultra', label: 'Ultra Rare', blurb: 'A premium pick.' },
  legendary: { tier: 'legendary', label: 'Legendary', blurb: 'Top-shelf — the rarest loot.' },
};

/**
 * Hand-curated per-slug overrides, consulted before the price rules. Keyed by product slug.
 * Leave empty to derive every tier automatically; add an entry to pin a flagship drop.
 * Example: `{ 'tactical-brand-kit': 'legendary' }`.
 */
export const RARITY_OVERRIDES: Record<string, RarityTier> = {
  // flagship drop: the AI chat-questions widget
  'cozy-chat-questions-widget': 'legendary',
};

/** Price bands (cents) between the paid tiers. Legendary is kept scarce so the top badge carries weight. */
const ULTRA_MIN_CENTS = 1300; // $13.00
const LEGENDARY_MIN_CENTS = 3900; // $39.00 — the premium brand bundles only

export interface RarityInput {
  slug: string;
  kind: string;
  priceCents: number;
}

/** Derive a product's rarity tier from its slug override, then its price. */
export function rarityOf(p: RarityInput): RarityTier {
  const override = RARITY_OVERRIDES[p.slug];
  if (override) return override;
  if (p.priceCents <= 0) return 'common';
  if (p.priceCents >= LEGENDARY_MIN_CENTS) return 'legendary';
  if (p.priceCents >= ULTRA_MIN_CENTS) return 'ultra';
  return 'rare';
}

export function rarityMetaOf(p: RarityInput): RarityMeta {
  return RARITY[rarityOf(p)];
}

/**
 * Narrow a product list to a single tier. Rarity is derived, not stored in the DB, so the
 * shop filters in memory after the catalog query runs.
 */
export function filterByRarity<T extends RarityInput>(items: T[], tier: RarityTier | undefined): T[] {
  if (!tier) return items;
  return items.filter((p) => rarityOf(p) === tier);
}

export function isRarityTier(v: unknown): v is RarityTier {
  return typeof v === 'string' && (RARITY_ORDER as readonly string[]).includes(v);
}
