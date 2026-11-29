/** AI credit prices and packs (client + server safe). One place to change pricing. */

/** Credits each AI action costs. */
export const CREDIT_COSTS = {
  /** one AI quip from the buddy on stream */
  buddy_quip: 1,
} as const;
export type CreditFeature = keyof typeof CREDIT_COSTS;

/** The buddy's "Chattiness" setting: the most AI quips it may say per hour (also its hourly credit ceiling). */
export const QUIP_PACE = { min: 6, max: 60, default: 20 } as const;
/** Hard cap on AI quips per owner per rolling day, whatever the pace. */
export const OWNER_DAILY_QUIP_LIMIT = 600;

export const CREDIT_PACKS = [
  // 3¢ a line on Starter; the bigger packs keep their bonus against that rate
  { id: 'starter', label: 'Starter', credits: 500, priceCents: 1500 },
  { id: 'creator', label: 'Creator', credits: 1200, priceCents: 3000, note: '20% bonus' },
  { id: 'pro', label: 'Pro', credits: 3000, priceCents: 6000, note: '50% bonus' },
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

export type BurnInput = {
  /** the Chattiness setting, quips per hour (clamped to QUIP_PACE) */
  quipsPerHour: number;
  /** hours per stream */
  hoursPerStream: number;
  /** streams per week (at most one a day, so the daily cap applies per stream) */
  streamsPerWeek: number;
};

export type PackRunway = { id: CreditPackId; label: string; credits: number; priceCents: number; streams: number; weeks: number; centsPerHour: number };

export type BurnEstimate = {
  quipsPerHour: number;
  /** most credits one stream can use: pace × hours, capped by the daily limit */
  creditsPerStream: number;
  creditsPerWeek: number;
  /** a month = 52/12 weeks */
  creditsPerMonth: number;
  /** what the month costs at the Starter price and at the cheapest pack's price */
  monthCentsHigh: number;
  monthCentsLow: number;
  packs: PackRunway[];
};

const WEEKS_PER_MONTH = 52 / 12;

function clamp(n: number, lo: number, hi: number) {
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}

/**
 * The most a buddy can burn: every hour at its full Chattiness. Real streams burn less, because it only
 * speaks when chat or the streamer gives it something to answer.
 */
export function estimateBurn(input: BurnInput): BurnEstimate {
  const quipsPerHour = Math.round(clamp(input.quipsPerHour, QUIP_PACE.min, QUIP_PACE.max));
  const hours = clamp(input.hoursPerStream, 0, 24);
  const streams = Math.round(clamp(input.streamsPerWeek, 0, 7));
  const cost = CREDIT_COSTS.buddy_quip;
  const creditsPerStream = Math.min(Math.round(quipsPerHour * hours), OWNER_DAILY_QUIP_LIMIT) * cost;
  const creditsPerWeek = creditsPerStream * streams;
  const creditsPerMonth = Math.round(creditsPerWeek * WEEKS_PER_MONTH);
  const centsPer = CREDIT_PACKS.map((p) => p.priceCents / p.credits);
  const packs = CREDIT_PACKS.map((p, i) => ({
    id: p.id,
    label: p.label,
    credits: p.credits,
    priceCents: p.priceCents,
    streams: creditsPerStream ? p.credits / creditsPerStream : Infinity,
    weeks: creditsPerWeek ? p.credits / creditsPerWeek : Infinity,
    centsPerHour: quipsPerHour * cost * centsPer[i],
  }));
  return {
    quipsPerHour,
    creditsPerStream,
    creditsPerWeek,
    creditsPerMonth,
    monthCentsHigh: creditsPerMonth * Math.max(...centsPer),
    monthCentsLow: creditsPerMonth * Math.min(...centsPer),
    packs,
  };
}
