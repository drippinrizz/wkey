/**
 * Brand Vault contract. A creator defines their brand once; every generator inherits it
 * through Field.bind (see schema.ts). This type is shared by WKeyClub and (later) ChatClipThat.
 */
import { z } from 'zod';
import type { BrandBinding } from './schema';

export const SOCIAL_PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok', 'x', 'instagram', 'discord', 'website'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const SOCIAL_LABELS: Record<SocialPlatform, string> = {
  twitch: 'Twitch',
  youtube: 'YouTube',
  kick: 'Kick',
  tiktok: 'TikTok',
  x: 'X',
  instagram: 'Instagram',
  discord: 'Discord',
  website: 'Web',
};

/** '' = not set by the creator → templates keep their own designed palette. */
const hex = z.string().regex(/^(#[0-9a-fA-F]{6})?$/, 'use #rrggbb');

export const BrandProfileSchema = z.object({
  name: z.string().trim().max(60).default(''),
  /** primary handle without @, e.g. "nightowl" */
  handle: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9_.-]*$/, 'letters, numbers, _ . - only')
    .default(''),
  tagline: z.string().trim().max(120).default(''),
  /** resolvable image refs: asset://<uuid> or /template-assets/... */
  logoUrl: z.string().max(500).default(''),
  avatarUrl: z.string().max(500).default(''),
  colors: z
    .object({
      primary: hex.default(''),
      secondary: hex.default(''),
      accent: hex.default(''),
      background: hex.default(''),
      text: hex.default(''),
    })
    .default({ primary: '', secondary: '', accent: '', background: '', text: '' }),
  fonts: z
    .object({ display: z.string().max(60).default(''), body: z.string().max(60).default('') })
    .default({ display: '', body: '' }),
  socials: z
    .object(Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p, z.string().trim().max(120).default('')])) as Record<SocialPlatform, z.ZodDefault<z.ZodString>>)
    .default(Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p, ''])) as Record<SocialPlatform, string>),
  /** free text, e.g. "MON / WED / FRI — 7PM ET" */
  schedule: z.string().trim().max(200).default(''),
});
export type BrandProfile = z.infer<typeof BrandProfileSchema>;

export const EMPTY_BRAND: BrandProfile = BrandProfileSchema.parse({});

/** Returns the brand value for a binding, or undefined if the creator hasn't set it. */
export function brandValue(brand: BrandProfile | null | undefined, binding: BrandBinding): unknown {
  if (!brand) return undefined;
  const nonEmpty = (v: string | undefined) => (v && v.trim() ? v : undefined);
  switch (binding) {
    case 'brand.name':
      return nonEmpty(brand.name);
    case 'brand.handle':
      return nonEmpty(brand.handle);
    case 'brand.tagline':
      return nonEmpty(brand.tagline);
    case 'brand.logo':
      return nonEmpty(brand.logoUrl);
    case 'brand.avatar':
      return nonEmpty(brand.avatarUrl);
    case 'brand.schedule':
      return nonEmpty(brand.schedule);
    case 'brand.fonts.display':
      return nonEmpty(brand.fonts?.display);
    case 'brand.fonts.body':
      return nonEmpty(brand.fonts?.body);
    case 'brand.socials.list': {
      const items = SOCIAL_PLATFORMS.filter((p) => brand.socials?.[p]).map((p) => `${SOCIAL_LABELS[p]}  ${brand.socials[p]}`);
      return items.length ? items : undefined;
    }
    default: {
      if (binding.startsWith('brand.colors.')) {
        const key = binding.slice('brand.colors.'.length) as keyof BrandProfile['colors'];
        return nonEmpty(brand.colors?.[key]);
      }
      if (binding.startsWith('brand.socials.')) {
        const key = binding.slice('brand.socials.'.length) as SocialPlatform;
        return nonEmpty(brand.socials?.[key]);
      }
      return undefined;
    }
  }
}
