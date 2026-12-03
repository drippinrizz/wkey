/**
 * Buddy config schemas (client-safe). The buddy is the product: a rigged AI character that sits on
 * the stream as an OBS browser source, watches Twitch chat, hears the streamer, and talks with them.
 * Stored in browser_sources.config as { v: 1, buddy: BuddyConfig, live: BuddyLive }.
 */
import { z } from 'zod';
import { QUIP_PACE } from '@/lib/credits';
import { HOME_CORNERS } from './placement';
import catalog from '../../../public/buddies/catalog.json';
import accessoryCatalog from '../../../public/buddies/accessories.json';

/** #rrggbb */
export const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex color like #C6FF3D');

export const BUDDY_BODIES = catalog;
export function modelFor(body: string) {
  return catalog.find((entry) => entry.value === body || entry.aliases.some(alias=>alias===body));
}
export const BuddyBody = z.string().refine((id) => !!modelFor(id), 'Unknown buddy').transform((id) => modelFor(id)!.value);
export type BuddyBody = z.infer<typeof BuddyBody>;

export const BUDDY_ACCESSORIES = accessoryCatalog;
export const BuddyAccessory = z.string().refine((id) => accessoryCatalog.some((slot) => slot.value === id), 'Unknown accessory');
export type BuddyAccessory = z.infer<typeof BuddyAccessory>;

export const BUDDY_PERSONALITIES = [
  { value: 'hype', label: 'Hype beast', blurb: 'Loud, celebratory, everything is poggers.' },
  { value: 'chill', label: 'Chill co-host', blurb: 'Laid back, warm, keeps the vibe cozy.' },
  { value: 'gremlin', label: 'Chaos gremlin', blurb: 'Mischievous little menace. Roots for disaster.' },
  { value: 'wholesome', label: 'Wholesome', blurb: 'Sweet, encouraging, chat’s biggest fan.' },
  { value: 'deadpan', label: 'Deadpan', blurb: 'Dry one-liners. Unimpressed by everything.' },
] as const;
export const BuddyPersonality = z.enum(['hype', 'chill', 'gremlin', 'wholesome', 'deadpan']);
export type BuddyPersonality = z.infer<typeof BuddyPersonality>;

/** Every pose the rig can hold. The brain may only answer with one of these. */
export const BUDDY_MOODS = ['idle', 'happy', 'hype', 'laugh', 'love', 'surprised', 'think', 'sad', 'grumpy', 'wave', 'dance', 'sleep'] as const;
export const BuddyMood = z.enum(BUDDY_MOODS);
export type BuddyMood = z.infer<typeof BuddyMood>;

/** Twitch login: letters, digits, underscore. Empty = chat awareness off. */
export const TwitchChannel = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{0,25}$/, 'A Twitch channel name is letters, numbers and underscores')
  .default('');

export const BuddyConfig = z.object({
  /** the buddy's name — shown in its bubble, and chat can address it ("<name> what do you think?") */
  buddyName: z.string().trim().min(1).max(24).default('Buddy'),
  look: z
    .object({
      body: BuddyBody.default(catalog[0].value),
      color: HexColor.default(catalog[0].color),
      accent: HexColor.default(catalog[0].accent),
      accessory: BuddyAccessory.default('none'),
      puppeteerHand: z.boolean().optional(),
    })
    .default({ body: catalog[0].value, color: catalog[0].color, accent: catalog[0].accent, accessory: 'none' }),
  personality: BuddyPersonality.default('hype'),
  /** creator's own words layered on the personality ("obsessed with speedruns", "afraid of spiders") */
  quirks: z.string().trim().max(200).default(''),
  /** Twitch channel whose chat the buddy watches */
  channel: TwitchChannel,
  /** Which side of the buddy faces the game after the creator places the OBS source. */
  gameplaySide: z.enum(['left','right']).optional(),
  pinnedCorner: z.enum(HOME_CORNERS).optional(),
  keepFacingGame: z.boolean().optional(),
  /** AI quips on/off (off = rig reactions only, zero credits) */
  brain: z.boolean().default(true),
  voiceEnabled: z.boolean().optional(),
  memory: z.boolean().optional(),
  /** how chatty the AI side is; also the per-hour credit ceiling */
  quipsPerHour: z.number().int().min(QUIP_PACE.min).max(QUIP_PACE.max).default(QUIP_PACE.default),
});
export type BuddyConfig = z.infer<typeof BuddyConfig>;
export type BuddyConfigInput = z.input<typeof BuddyConfig>;

/** Live data behind a buddy source. `heard` is pushed by the streamer's mic page. */
export const BuddyLive = z.object({
  /** last few things the streamer said (speech recognition on the builder page) */
  heard: z.array(z.string().max(200)).max(6).optional(),
  heardAt: z.string().optional(),
  /** a line the streamer typed for the buddy to say right now */
  say: z.string().max(200).optional(),
  sayAt: z.string().optional(),
  voiceLine: z.string().uuid().nullable().optional(),
  /** server-side claim + ledger for brain quips (set by the brain endpoint) */
  brainAt: z.string().optional(),
});
export type BuddyLive = z.infer<typeof BuddyLive>;

/** Stored envelope in browser_sources.config for kind='avatar'. */
export const BuddyEnvelope = z.object({
  v: z.literal(1).default(1),
  buddy: BuddyConfig,
  live: BuddyLive.default({}),
  editedAt: z.string().optional(),
});
export type BuddyEnvelope = z.infer<typeof BuddyEnvelope>;

/** Recommended OBS browser-source size: the buddy stands bottom-left or bottom-right of this box. */
export const BUDDY_SIZE = { width: 640, height: 720 } as const;

/** GET /api/s/[token] payload for an avatar source — what the OBS page needs, nothing else. */
export interface PublicBuddyPayload {
  kind: 'avatar';
  buddy: BuddyConfig;
  data: BuddyLive;
  updatedAt: string;
}

/** Owner-facing buddy (GET/POST /api/buddy). */
export interface OwnerBuddy {
  id: string;
  name: string;
  config: BuddyConfig;
  live: BuddyLive;
  token: string;
  url: string;
  enabled: boolean;
  lastSeenAt: string | null;
  createdAt: string;
  editedAt: string;
  size: { width: number; height: number };
}

/** What the brain answers with (also the normalized client shape). */
export interface BuddyQuip {
  say: string;
  mood: BuddyMood;
  voiceLine?: string;
}
