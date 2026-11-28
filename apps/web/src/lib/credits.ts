/** AI credit prices and packs (client + server safe). One place to change pricing. */

/** Credits each AI action costs. */
export const CREDIT_COSTS = {
  /** AI thumbnail generator: 3 complete designs for the template */
  thumbnail_fill: 10,
  /** AI title concepts */
  thumbnail_concepts: 5,
  /** AI chat questions in OBS: one batch of 12 fresh questions */
  chat_prompts: 1,
} as const;
export type CreditFeature = keyof typeof CREDIT_COSTS;

export const CREDIT_PACKS = [
  { id: 'starter', label: 'Starter', credits: 500, priceCents: 500 },
  { id: 'creator', label: 'Creator', credits: 1200, priceCents: 1000, note: '20% bonus' },
  { id: 'pro', label: 'Pro', credits: 3000, priceCents: 2000, note: '50% bonus' },
] as const;
export type CreditPackId = (typeof CREDIT_PACKS)[number]['id'];

export const FEATURE_LABEL: Record<string, string> = {
  thumbnail_fill: 'AI thumbnail generator',
  thumbnail_concepts: 'AI title concepts',
  chat_prompts: 'AI chat questions',
  starter: 'Starter pack',
  creator: 'Creator pack',
  pro: 'Pro pack',
};
