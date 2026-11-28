/**
 * Original decorative vector stickers (authored for WKeyClub). SVG path data in a 100×100 viewBox,
 * added to projects as `vector` user layers. `mode` = fill or stroke rendering.
 */
export interface Sticker {
  id: string;
  label: string;
  path: string;
  mode: 'fill' | 'stroke';
  /** default aspect (w/h) when added */
  aspect?: number;
  fillRule?: 'nonzero' | 'evenodd';
}

export const STICKERS: Sticker[] = [
  { id: 'arrow-curve', label: 'Curved arrow', mode: 'fill', path: 'M8 78 C20 40 48 22 74 24 L72 12 L96 30 L70 46 L72 34 C50 33 28 48 16 82 Z' },
  { id: 'arrow-straight', label: 'Arrow', mode: 'fill', aspect: 2, path: 'M2 40 L66 40 L66 20 L98 50 L66 80 L66 60 L2 60 Z' },
  { id: 'arrow-hand', label: 'Scribble arrow', mode: 'stroke', path: 'M10 88 C18 60 30 40 52 30 C64 25 76 24 88 22 M70 10 L90 22 L74 38' },
  {
    id: 'burst',
    label: 'Burst',
    mode: 'fill',
    path: 'M50 2 L58 30 L84 14 L72 42 L98 50 L72 58 L84 86 L58 70 L50 98 L42 70 L16 86 L28 58 L2 50 L28 42 L16 14 L42 30 Z',
  },
  {
    id: 'star-burst',
    label: 'Starburst',
    mode: 'fill',
    path: 'M50 0 L56 22 L74 6 L68 30 L92 22 L78 42 L100 50 L78 58 L92 78 L68 70 L74 94 L56 78 L50 100 L44 78 L26 94 L32 70 L8 78 L22 58 L0 50 L22 42 L8 22 L32 30 L26 6 L44 22 Z',
  },
  { id: 'brackets', label: 'Brackets', mode: 'stroke', path: 'M4 26 L4 4 L26 4 M74 4 L96 4 L96 26 M96 74 L96 96 L74 96 M26 96 L4 96 L4 74' },
  { id: 'bracket-left', label: 'Bracket', mode: 'stroke', aspect: 0.4, path: 'M80 4 L20 4 L20 96 L80 96' },
  { id: 'badge-shield', label: 'Shield badge', mode: 'fill', path: 'M50 2 L92 16 L92 48 C92 74 72 90 50 98 C28 90 8 74 8 48 L8 16 Z' },
  { id: 'badge-tag', label: 'Tag', mode: 'fill', aspect: 2.4, path: 'M2 20 L80 20 L98 50 L80 80 L2 80 Z' },
  { id: 'ring', label: 'Ring', mode: 'stroke', path: 'M50 6 A44 44 0 1 1 49.9 6 Z' },
  { id: 'scribble-circle', label: 'Scribble circle', mode: 'stroke', aspect: 1.5, path: 'M58 10 C24 6 4 26 6 50 C8 76 40 92 70 88 C92 84 98 62 92 42 C86 22 62 8 38 14 C26 17 18 22 14 28' },
  { id: 'cross', label: 'Cross', mode: 'stroke', path: 'M12 12 L88 88 M88 12 L12 88' },
  { id: 'check', label: 'Check', mode: 'stroke', path: 'M8 54 L36 82 L92 18' },
  { id: 'bolt', label: 'Bolt', mode: 'fill', path: 'M60 2 L14 58 L44 58 L36 98 L86 38 L54 38 Z' },
  { id: 'chevrons', label: 'Chevrons', mode: 'fill', aspect: 2, path: 'M0 10 L20 10 L50 50 L20 90 L0 90 L30 50 Z M40 10 L60 10 L90 50 L60 90 L40 90 L70 50 Z' },
  { id: 'speech', label: 'Speech', mode: 'fill', aspect: 1.3, path: 'M8 8 L92 8 L92 68 L46 68 L24 92 L26 68 L8 68 Z' },
  { id: 'crosshair', label: 'Crosshair', mode: 'stroke', path: 'M50 2 L50 36 M50 64 L50 98 M2 50 L36 50 M64 50 L98 50 M50 18 A32 32 0 1 1 49.9 18 Z' },
  { id: 'hazard', label: 'Hazard stripes', mode: 'fill', aspect: 4, path: 'M0 0 L12 0 L32 100 L20 100 Z M24 0 L36 0 L56 100 L44 100 Z M48 0 L60 0 L80 100 L68 100 Z M72 0 L84 0 L100 80 L100 100 L92 100 Z' },
];

export function getSticker(id: string): Sticker | undefined {
  return STICKERS.find((s) => s.id === id);
}
