/** AI credit prices and packs (client + server safe). One place to change pricing. */

/** Credits each AI action costs. */
export const CREDIT_COSTS = {
  /** one AI quip from the buddy on stream */
  buddy_quip: 1,
} as const;
export type CreditFeature = keyof typeof CREDIT_COSTS;

export const CREDIT_PACKS = [
  { id: 'starter', label: 'Starter', credits: 500, priceCents: 500 },
  { id: 'creator', label: 'Creator', credits: 1200, priceCents: 1000, note: '20% bonus' },
  { id: 'pro', label: 'Pro', credits: 3000, priceCents: 2000, note: '50% bonus' },
] as const;
export type CreditPackId = (typeof CREDIT_PACKS)[number]['id'];

export const FEATURE_LABEL: Record<string, string> = {
  buddy_quip: 'Buddy quips',
  // legacy features (pre-pivot history still shows in the ledger)
  thumbnail_fill: 'AI thumbnail generator',
  thumbnail_concepts: 'AI title concepts',
  chat_prompts: 'AI chat questions',
  starter: 'Starter pack',
  creator: 'Creator pack',
  pro: 'Pro pack',
};
