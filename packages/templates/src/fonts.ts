/**
 * Font registry. Every font is SIL Open Font License 1.1 (licenses in apps/web/public/fonts/licenses),
 * vendored as TTF so that browser previews and server exports render identically.
 *
 * Browser: fonts are served from `/fonts/<file>` and registered with @font-face (see fontFaceCss()).
 * Node:    @wkey/renderer/node registers the same files with @napi-rs/canvas GlobalFonts.
 */
export interface FontFile {
  weight: number;
  style: 'normal' | 'italic';
  file: string;
}

export interface FontFamily {
  family: string;
  category: 'display' | 'sans' | 'serif' | 'mono' | 'pixel';
  files: FontFile[];
  /** supports Japanese glyphs */
  cjk?: boolean;
  license: 'OFL-1.1';
}

const f = (weight: number, file: string, style: 'normal' | 'italic' = 'normal'): FontFile => ({ weight, style, file });

export const FONTS: FontFamily[] = [
  { family: 'Anton', category: 'display', files: [f(400, 'anton-400.ttf')], license: 'OFL-1.1' },
  { family: 'Bebas Neue', category: 'display', files: [f(400, 'bebas-neue-400.ttf')], license: 'OFL-1.1' },
  { family: 'Archivo Black', category: 'display', files: [f(400, 'archivo-black-400.ttf')], license: 'OFL-1.1' },
  { family: 'Archivo', category: 'sans', files: [f(400, 'archivo-400.ttf'), f(500, 'archivo-500.ttf'), f(600, 'archivo-600.ttf'), f(700, 'archivo-700.ttf'), f(800, 'archivo-800.ttf')], license: 'OFL-1.1' },
  {
    family: 'Inter Tight',
    category: 'sans',
    files: [f(400, 'inter-tight-400.ttf'), f(500, 'inter-tight-500.ttf'), f(700, 'inter-tight-700.ttf'), f(800, 'inter-tight-800.ttf')],
    license: 'OFL-1.1',
  },
  { family: 'Space Grotesk', category: 'sans', files: [f(400, 'space-grotesk-400.ttf'), f(500, 'space-grotesk-500.ttf'), f(700, 'space-grotesk-700.ttf')], license: 'OFL-1.1' },
  { family: 'JetBrains Mono', category: 'mono', files: [f(400, 'jetbrains-mono-400.ttf'), f(700, 'jetbrains-mono-700.ttf')], license: 'OFL-1.1' },
  { family: 'Space Mono', category: 'mono', files: [f(400, 'space-mono-400.ttf'), f(700, 'space-mono-700.ttf')], license: 'OFL-1.1' },
  { family: 'Press Start 2P', category: 'pixel', files: [f(400, 'press-start-2p-400.ttf')], license: 'OFL-1.1' },
  { family: 'Orbitron', category: 'display', files: [f(500, 'orbitron-500.ttf'), f(800, 'orbitron-800.ttf')], license: 'OFL-1.1' },
  { family: 'Russo One', category: 'display', files: [f(400, 'russo-one-400.ttf')], license: 'OFL-1.1' },
  { family: 'Chakra Petch', category: 'sans', files: [f(500, 'chakra-petch-500.ttf'), f(700, 'chakra-petch-700.ttf')], license: 'OFL-1.1' },
  { family: 'Dela Gothic One', category: 'display', files: [f(400, 'dela-gothic-one-400.ttf')], cjk: true, license: 'OFL-1.1' },
  {
    family: 'Fraunces',
    category: 'serif',
    files: [f(400, 'fraunces-400.ttf'), f(400, 'fraunces-400-italic.ttf', 'italic'), f(700, 'fraunces-700.ttf'), f(900, 'fraunces-900.ttf'), f(900, 'fraunces-900-italic.ttf', 'italic')],
    license: 'OFL-1.1',
  },
  { family: 'DM Serif Display', category: 'serif', files: [f(400, 'dm-serif-display-400.ttf')], license: 'OFL-1.1' },
  { family: 'Nunito', category: 'sans', files: [f(600, 'nunito-600.ttf'), f(800, 'nunito-800.ttf')], license: 'OFL-1.1' },
  { family: 'Fredoka', category: 'display', files: [f(500, 'fredoka-500.ttf'), f(700, 'fredoka-700.ttf')], license: 'OFL-1.1' },
  { family: 'Bungee', category: 'display', files: [f(400, 'bungee-400.ttf')], license: 'OFL-1.1' },
  { family: 'Monoton', category: 'display', files: [f(400, 'monoton-400.ttf')], license: 'OFL-1.1' },
  { family: 'Syne', category: 'display', files: [f(700, 'syne-700.ttf'), f(800, 'syne-800.ttf')], license: 'OFL-1.1' },
  { family: 'Caveat', category: 'display', files: [f(400, 'caveat-400.ttf'), f(700, 'caveat-700.ttf')], license: 'OFL-1.1' },
  { family: 'Patrick Hand', category: 'sans', files: [f(400, 'patrick-hand-400.ttf')], license: 'OFL-1.1' },
  { family: 'Gochi Hand', category: 'display', files: [f(400, 'gochi-hand-400.ttf')], license: 'OFL-1.1' },
  { family: 'Bangers', category: 'display', files: [f(400, 'bangers-400.ttf')], license: 'OFL-1.1' },
  { family: 'Comic Neue', category: 'sans', files: [f(400, 'comic-neue-400.ttf'), f(700, 'comic-neue-700.ttf')], license: 'OFL-1.1' },
  { family: 'VT323', category: 'pixel', files: [f(400, 'vt323-400.ttf')], license: 'OFL-1.1' },
];

export const FONT_FAMILIES = FONTS.map((x) => x.family);
export const DEFAULT_DISPLAY_FONT = 'Anton';
export const DEFAULT_BODY_FONT = 'Inter Tight';

export function getFont(family: string): FontFamily | undefined {
  return FONTS.find((x) => x.family.toLowerCase() === family.toLowerCase());
}

export function isKnownFont(family: string): boolean {
  return !!getFont(family);
}

/** Closest available weight for a family (CSS font matching, simplified). */
export function nearestWeight(family: string, weight: number): number {
  const font = getFont(family);
  if (!font) return weight;
  let best = font.files[0].weight;
  for (const file of font.files) if (Math.abs(file.weight - weight) < Math.abs(best - weight)) best = file.weight;
  return best;
}

/** CSS font stack used by the renderer: requested family, then a safe fallback. */
export function fontStack(family: string): string {
  const fam = getFont(family)?.family ?? DEFAULT_BODY_FONT;
  return `"${fam}", "${DEFAULT_BODY_FONT}", sans-serif`;
}

/** @font-face rules for the browser. baseUrl defaults to '/fonts'. */
export function fontFaceCss(baseUrl = '/fonts'): string {
  return FONTS.flatMap((font) =>
    font.files.map(
      (file) =>
        `@font-face{font-family:"${font.family}";src:url("${baseUrl}/${file.file}") format("truetype");font-weight:${file.weight};font-style:${file.style};font-display:swap;}`,
    ),
  ).join('\n');
}
