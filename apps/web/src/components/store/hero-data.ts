import 'server-only';
import { STYLES, type Template } from '@wkey/templates';
import { getTemplate, listTemplates } from '@/server/templates';

export interface HeroSet {
  style: string;
  name: string;
  /** accent colour used for the stage light */
  accent: string;
  /** the style's background colour (for its swatch) */
  base: string;
  screen: string;
  thumb: string;
  card: string;
  /** the style's stream screen where the viewer's gamertag IS the design (leads the stage) */
  nameFirst?: string;
}

export interface HeroData {
  sets: HeroSet[];
  /** full definitions for the first set (others are fetched on demand) */
  initial: Template[];
  /** the AI chat-questions widget, featured first in the hero (null until it is in the catalog) */
  ai: Template | null;
}

/** Template featured in the hero's AI product box. */
export const HERO_AI_TEMPLATE_ID = 'widget-cozy-questions';

/** One gamertag-first stream screen per style: small top line, the gamertag huge, small bottom line. */
const NAME_FIRST_IDS = new Set([
  'screens-tactical-callsign',
  'screens-fps-gamertag',
  'screens-cyberpunk-hologram',
  'screens-retro-marquee',
  'screens-jp-hanko',
  'screens-vapor-chrome',
  'screens-clean-keynote',
  'screens-cozy-welcome',
  'screens-editorial-frontpage',
  'screens-minimal-nameplate',
  'screens-scrap-nametag',
  'screens-comic-headliner',
  'screens-drawn-fansign',
  'screens-paint-selectall',
]);

/** One stream screen, thumbnail and closing card per style, for the homepage stage. */
export async function heroData(): Promise<HeroData> {
  try {
    const rows = await listTemplates();
    const sets: HeroSet[] = [];
    for (const s of STYLES) {
      const mine = rows.filter((r) => r.style === s.key);
      const nameFirst = mine.find((r) => NAME_FIRST_IDS.has(r.id))?.id;
      // the "full set" screen is the style's regular stream screen, not its gamertag-first one
      const screen = mine.find((r) => r.kind === 'stream-screen' && !NAME_FIRST_IDS.has(r.id))?.id;
      const thumb = mine.find((r) => r.kind === 'thumbnail')?.id;
      const card = mine.find((r) => r.kind === 'closing-card')?.id;
      if (screen && thumb && card) sets.push({ style: s.key, name: s.name, accent: brightest(s.swatch), base: s.swatch[0], screen, thumb, card, nameFirst });
    }
    // open on a set that shows the brand colour well
    const first = sets.findIndex((x) => x.style === 'tactical');
    if (first > 0) sets.unshift(...sets.splice(first, 1));
    // the runway shows one product at a time, so only the first theme's lead screen ships with the page
    const s0 = sets[0];
    const firstIds = s0 ? [s0.nameFirst ?? s0.screen] : [];
    const [initial, ai] = await Promise.all([
      Promise.all(firstIds.map((id) => getTemplate(id).catch(() => null))).then((list) => list.filter((t): t is Template => !!t)),
      getTemplate(HERO_AI_TEMPLATE_ID).catch(() => null),
    ]);
    return { sets, initial, ai };
  } catch (err) {
    console.error('[home] hero data failed', err);
    return { sets: [], initial: [], ai: null };
  }
}

/** The most luminous swatch colour, so the stage light and the dot are visible on the dark page. */
function brightest(swatch: readonly string[]): string {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + sat * 0.6;
  };
  // prefer a saturated colour over plain off-white
  return [...swatch.slice(1), swatch[0]].sort((a, b) => lum(b) - lum(a))[0];
}
