/**
 * Rarity tiers — a collectible-loot layer over the catalog.
 *
 * A product's tier is derived from its kind and price:
 *   Common     free (priceCents 0)
 *   Rare       a single paid drop — one template or one widget (~$6–9)
 *   Ultra Rare a loaded multi-piece set — template/asset packs, decks, media kits, documents ($16–32)
 *   Legendary  the full brand-kit bundle (kind 'bundle', typically $39+)
 *
 * A per-slug override map ({@link RARITY_OVERRIDES}) is consulted first, so any single
 * product can be hand-curated up or down regardless of its kind.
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
  rare: { tier: 'rare', label: 'Rare', blurb: 'A single, polished drop.' },
  ultra: { tier: 'ultra', label: 'Ultra Rare', blurb: 'A loaded, multi-piece set.' },
  legendary: { tier: 'legendary', label: 'Legendary', blurb: 'The complete brand arsenal.' },
};

/**
 * Hand-curated per-slug overrides, consulted before the kind/price rules. Keyed by product
 * slug. Leave empty to derive every tier automatically; add an entry to pin a flagship drop.
 * Example: `{ 'tactical-brand-kit': 'legendary' }`.
 */
export const RARITY_OVERRIDES: Record<string, RarityTier> = {
  // flagship drop: the AI chat-questions widget
  'cozy-chat-questions-widget': 'legendary',
};

/** Kinds that read as a loaded, multi-piece set. */
const ULTRA_KINDS: ReadonlySet<string> = new Set(['template_pack', 'asset_pack', 'document']);

export interface RarityInput {
  slug: string;
  kind: string;
  priceCents: number;
}

/** Derive a product's rarity tier from its slug override, then its kind and price. */
export function rarityOf(p: RarityInput): RarityTier {
  const override = RARITY_OVERRIDES[p.slug];
  if (override) return override;
  if (p.priceCents <= 0) return 'common';
  if (p.kind === 'bundle') return 'legendary';
  if (ULTRA_KINDS.has(p.kind)) return 'ultra';
  return 'rare'; // a single paid template or widget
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
