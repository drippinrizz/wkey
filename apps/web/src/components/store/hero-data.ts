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
}

export interface HeroData {
  sets: HeroSet[];
  /** full definitions for the first set (others are fetched on demand) */
  initial: Template[];
  /** the AI chat-questions widget, featured first in the hero (null until it is in the catalog) */
  ai: Template | null;
  /** stream screens where the viewer's gamertag IS the design, shown right after the AI product */
  nameFirst: Template[];
}

/** Template featured in the hero's AI product box. */
export const HERO_AI_TEMPLATE_ID = 'widget-cozy-questions';

/** Name-first stream screens (gamertag huge and centered), in hero order. */
export const HERO_NAME_FIRST_IDS = ['screens-minimal-nameplate', 'screens-fps-gamertag', 'screens-editorial-frontpage'];

/** One stream screen, thumbnail and closing card per style, for the homepage stage. */
export async function heroData(): Promise<HeroData> {
  try {
    const rows = await listTemplates();
    const sets: HeroSet[] = [];
    for (const s of STYLES) {
      const of = (kind: string) => rows.find((r) => r.style === s.key && r.kind === kind)?.id;
      const screen = of('stream-screen');
      const thumb = of('thumbnail');
      const card = of('closing-card');
      if (screen && thumb && card) sets.push({ style: s.key, name: s.name, accent: brightest(s.swatch), base: s.swatch[0], screen, thumb, card });
    }
    // open on a set that shows the brand colour well
    const first = sets.findIndex((x) => x.style === 'tactical');
    if (first > 0) sets.unshift(...sets.splice(first, 1));
    const firstIds = sets[0] ? [sets[0].screen, sets[0].thumb, sets[0].card] : [];
    const found = (list: (Template | null)[]) => list.filter((t): t is Template => !!t);
    const [initial, ai, nameFirst] = await Promise.all([
      Promise.all(firstIds.map((id) => getTemplate(id))).then(found),
      getTemplate(HERO_AI_TEMPLATE_ID).catch(() => null),
      Promise.all(HERO_NAME_FIRST_IDS.map((id) => getTemplate(id).catch(() => null))).then(found),
    ]);
    return { sets, initial, ai, nameFirst };
  } catch (err) {
    console.error('[home] hero data failed', err);
    return { sets: [], initial: [], ai: null, nameFirst: [] };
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
