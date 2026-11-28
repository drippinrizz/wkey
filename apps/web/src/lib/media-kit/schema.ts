/**
 * Media kit + rate card data (client-safe). Stored in media_kits.data.
 *
 * NO-FABRICATION RULE: every statistic is self-reported by the creator. Nothing is prefilled,
 * estimated or derived; empty (null) numbers are omitted from every output (page, PDF, outreach).
 * Validation rejects negatives and absurd values so typos can't produce inflated claims.
 */
import { z } from 'zod';

export const MEDIA_KIT_LAYOUTS = ['clean-professional', 'dark-editorial', 'minimalist'] as const;
export const MediaKitLayout = z.enum(MEDIA_KIT_LAYOUTS);
export type MediaKitLayout = z.infer<typeof MediaKitLayout>;
export const LAYOUT_INFO: Record<MediaKitLayout, { name: string; blurb: string }> = {
  'clean-professional': { name: 'Clean professional', blurb: 'White, structured, reads well in a brand manager’s inbox.' },
  'dark-editorial': { name: 'Dark editorial', blurb: 'Magazine serif, huge numerals, your accent color.' },
  minimalist: { name: 'Minimalist', blurb: 'One typeface, generous space, nothing extra.' },
};

export const KIT_PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok', 'instagram', 'x', 'facebook', 'discord', 'podcast', 'website', 'other'] as const;
export const KitPlatform = z.enum(KIT_PLATFORMS);
export type KitPlatform = z.infer<typeof KitPlatform>;
export const PLATFORM_LABEL: Record<KitPlatform, string> = {
  twitch: 'Twitch',
  youtube: 'YouTube',
  kick: 'Kick',
  tiktok: 'TikTok',
  instagram: 'Instagram',
  x: 'X',
  facebook: 'Facebook',
  discord: 'Discord',
  podcast: 'Podcast',
  website: 'Website',
  other: 'Other',
};

export const AGE_BRACKETS = ['13–17', '18–24', '25–34', '35–44', '45–54', '55+'] as const;
export const GENDER_LABELS = ['Women', 'Men', 'Non-binary / other'] as const;

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'JPY', 'KRW', 'BRL', 'MXN', 'INR', 'SEK', 'NOK', 'DKK', 'CHF', 'PLN', 'ZAR', 'SGD'] as const;

/* ------------------------------------------------------------------ primitives */

const text = (max: number) => z.string().trim().max(max).default('');
/** optional non-negative number with a sanity ceiling; null = not provided (omitted everywhere) */
const stat = (max: number, opts: { int?: boolean } = {}) => {
  let n = z.number({ error: 'must be a number' }).min(0, 'cannot be negative').max(max, `must be at most ${max.toLocaleString('en-US')}`);
  if (opts.int) n = n.int('must be a whole number');
  return n.nullable().default(null);
};
const percent = z.number({ error: 'must be a number' }).min(0, 'cannot be negative').max(100, 'must be 0–100');
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'use YYYY-MM-DD')
  .refine((d) => !Number.isNaN(Date.parse(d)), 'invalid date')
  .or(z.literal(''))
  .default('');
const url = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === '' || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(v), 'use a full https:// link')
  .default('');
/** image refs the server knows how to resolve: owner uploads or bundled static assets */
const imageRef = z
  .string()
  .max(300)
  .refine((v) => v === '' || /^asset:\/\/[0-9a-f-]{36}$/i.test(v) || /^\/(template-assets|previews)\/[\w./-]+$/.test(v), 'unsupported image')
  .default('');

const sumAtMost100 = (rows: { percent: number | null }[]) => rows.reduce((a, r) => a + (r.percent ?? 0), 0) <= 100.0001;

/* ------------------------------------------------------------------ sections */

export const Identity = z.object({
  displayName: text(60),
  handle: z
    .string()
    .trim()
    .max(40)
    .regex(/^@?[A-Za-z0-9_.-]*$/, 'letters, numbers, _ . - only')
    .transform((h) => h.replace(/^@/, ''))
    .default(''),
  tagline: text(120),
  bio: text(1200),
  image: imageRef,
  location: text(80),
  languages: z.array(z.string().trim().min(1).max(30)).max(8).default([]),
});

export const PlatformStats = z.object({
  platform: KitPlatform,
  /** handle or channel name as shown */
  handle: text(80),
  url,
  followers: stat(2_000_000_000, { int: true }),
  avgLiveViewers: stat(5_000_000, { int: true }),
  avgViewsPerVideo: stat(2_000_000_000, { int: true }),
  engagementRate: stat(100),
  hoursPerMonth: stat(744),
  asOf: isoDate,
});
export type PlatformStats = z.infer<typeof PlatformStats>;

const PercentRow = (labelSchema: z.ZodType<string>) => z.object({ label: labelSchema, percent: percent.nullable().default(null) });

export const Audience = z.object({
  age: z
    .array(PercentRow(z.enum(AGE_BRACKETS)))
    .max(AGE_BRACKETS.length)
    .default([])
    .refine(sumAtMost100, 'age brackets add up to more than 100%')
    .refine((rows) => new Set(rows.map((r) => r.label)).size === rows.length, 'duplicate age bracket'),
  gender: z
    .array(PercentRow(z.enum(GENDER_LABELS)))
    .max(GENDER_LABELS.length)
    .default([])
    .refine(sumAtMost100, 'gender split adds up to more than 100%')
    .refine((rows) => new Set(rows.map((r) => r.label)).size === rows.length, 'duplicate gender row'),
  countries: z
    .array(PercentRow(z.string().trim().min(1).max(60)))
    .max(10)
    .default([])
    .refine(sumAtMost100, 'countries add up to more than 100%'),
  interests: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  asOf: isoDate,
});
export type Audience = z.infer<typeof Audience>;

export const Partnership = z.object({
  /** brand name as text only — no third-party logos */
  brand: z.string().trim().min(1, 'brand name required').max(60),
  campaign: text(100),
  deliverables: text(200),
  outcome: text(240),
  year: z.number().int().min(2005).max(2100).nullable().default(null),
});

export const RateItem = z.object({
  deliverable: z.string().trim().min(1, 'describe the deliverable').max(100),
  platform: KitPlatform.or(z.literal('')).default(''),
  /** major units (e.g. 450 = $450) */
  price: stat(10_000_000),
  /** "from" pricing (starting at) */
  from: z.boolean().default(false),
  notes: text(160),
});

export const RatePackage = z.object({
  name: z.string().trim().min(1, 'name the package').max(60),
  includes: text(300),
  price: stat(10_000_000),
  notes: text(160),
});

export const MediaKitData = z.object({
  /** internal title shown in your list */
  title: text(80),
  layout: MediaKitLayout.default('dark-editorial'),
  identity: Identity.default(Identity.parse({})),
  platforms: z.array(PlatformStats).max(10).default([]),
  audience: Audience.default(Audience.parse({})),
  categories: z.array(z.string().trim().min(1).max(40)).max(16).default([]),
  partnerships: z.array(Partnership).max(12).default([]),
  rates: z
    .object({
      currency: z.enum(CURRENCIES).default('USD'),
      items: z.array(RateItem).max(20).default([]),
      packages: z.array(RatePackage).max(6).default([]),
      terms: text(500),
      /** opportunities you're open to, e.g. "Sponsored streams", "Product integrations" */
      opportunities: z.array(z.string().trim().min(1).max(60)).max(12).default([]),
    })
    .default({ currency: 'USD', items: [], packages: [], terms: '', opportunities: [] }),
  contact: z
    .object({
      email: z.union([z.literal(''), z.email('invalid email').max(200)]).default(''),
      inquiriesUrl: url,
    })
    .default({ email: '', inquiriesUrl: '' }),
  /** allow search engines to index the public page (off by default) */
  indexable: z.boolean().default(false),
});
export type MediaKitData = z.infer<typeof MediaKitData>;
export type MediaKitDataInput = z.input<typeof MediaKitData>;

export const EMPTY_KIT: MediaKitData = MediaKitData.parse({});

/** Slug rules: matches the DB check (^[a-z0-9-]{3,40}$) plus no edge/double hyphens and no reserved words. */
export const RESERVED_SLUGS = new Set(['new', 'edit', 'admin', 'api', 'kit', 'kits', 'studio', 'login', 'wkeyclub', 'wkey', 'support', 'help', 'settings', 'null', 'undefined']);
export const KitSlug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$/, '3–40 characters: lowercase letters, numbers and single hyphens')
  .refine((s) => !RESERVED_SLUGS.has(s), 'that address is reserved');

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '');
}
