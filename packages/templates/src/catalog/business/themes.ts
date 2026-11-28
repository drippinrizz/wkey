/**
 * Six business themes. Palettes and type systems match the stream styles of the same name so a
 * creator's deck, rate card and overlay read as one brand.
 */
import { alpha, bevel, ellipse, grain, linear, pattern, radial, rect, ref, softShadow, vec, vignette, type Obj } from '../kit';
import { brackets, ticks } from '../deco';
import { SAMPLE, type DocTheme, type PageRole } from './kit';

/* ------------------------------------------------------------------ clean professional */

export const CLEAN: DocTheme = {
  key: 'clean-professional',
  short: 'clean',
  name: 'Clean professional',
  kit: { key: 'clean-professional', palette: { bg: '#FFFFFF', ink: '#1D2A3A', primary: '#3D7BFF', accent: '#FF6B3D' }, display: 'Inter Tight', body: 'Inter Tight', bindDisplay: true, bindSurface: false },
  dark: false,
  muted: '#5B6B80',
  hair: '#1D2A3A1F',
  panel: '#F2F4F8',
  panelInk: ref('ink'),
  onPrimary: '#FFFFFF',
  primaryText: ref('primary'),
  displayWeight: 800,
  displayCase: 'none',
  displayTrack: -0.03,
  displayItalic: false,
  numeral: ref('displayFont'),
  numeralWeight: 800,
  numeralTrack: -0.04,
  body: 'Inter Tight',
  bodyWeight: 500,
  bodyStrong: 700,
  label: 'Space Grotesk',
  labelWeight: 700,
  labelTrack: 0.12,
  radius: 24,
  photo: SAMPLE.cutout,
  partnerLogo: SAMPLE.partnerDark,
  backdrop: (w, h, role: PageRole) => [
    ...(role === 'cover' ? [rect([0, 0, w, h], { fill: '#F2F4F8' }), pattern([0, 0, w, h], 'dots', { color: '#1D2A3A14', spacing: 32, size: 1.6 })] : []),
    rect([0, 0, w, Math.round(w / 240)], { fill: ref('primary') }),
  ],
  marker: (x, y, s) => [rect([x, y - s * 0.32, s * 0.64, s * 0.64], { fill: ref('accent'), radius: s * 0.32 })],
  cardShadow: { color: '#1D2A3A1A', blur: 40, x: 0, y: 14 },
  cardBevel: bevel({ intensity: 0.12, size: 1, light: '#FFFFFF', shadow: '#1D2A3A' }),
  depth: { vignette: vignette({ color: '#1D2A3A', intensity: 0.09, size: 0.55 }), texture: grain({ type: 'grain', intensity: 0.14, opacity: 0.22 }) },
};

/* ------------------------------------------------------------------ dark editorial */

export const EDITORIAL: DocTheme = {
  key: 'dark-editorial',
  short: 'editorial',
  name: 'Dark editorial',
  kit: { key: 'dark-editorial', palette: { bg: '#0B0B0C', ink: '#EDE7DA', primary: '#C6FF3D', accent: '#D9C9A3' }, display: 'Fraunces', body: 'Inter Tight', bindDisplay: false, bindSurface: true },
  dark: true,
  muted: '#EDE7DA99',
  hair: '#EDE7DA33',
  panel: '#151517',
  panelInk: ref('ink'),
  onPrimary: '#0B0B0C',
  primaryText: ref('primary'),
  displayWeight: 400,
  displayCase: 'none',
  displayTrack: -0.02,
  displayItalic: false,
  numeral: 'DM Serif Display',
  numeralWeight: 400,
  numeralTrack: -0.02,
  body: 'Inter Tight',
  bodyWeight: 400,
  bodyStrong: 500,
  label: 'JetBrains Mono',
  labelWeight: 400,
  labelTrack: 0.14,
  radius: 0,
  cardStroke: { color: '#EDE7DA33', width: 1.5, position: 'center' },
  photoFilters: { grayscale: 1, contrast: 1.15 },
  photo: SAMPLE.cutoutMono,
  partnerLogo: SAMPLE.partnerLight,
  backdrop: (w, h, role) => [
    rect([Math.round(w * 0.0625), Math.round(h * 0.074), w - Math.round(w * 0.125), 1], { fill: '#EDE7DA33' }),
    ...(role === 'cover' ? [rect([0, 0, w, h], { fill: radial(0.85, 0.3, 0.9, [0, '#1C1C1F'], [1, '#0B0B0C00']) })] : []),
  ],
  finish: (w, h) => [pattern([0, 0, w, h], 'noise', { color: '#FFFFFF', size: 1.5, seed: 23, opacity: 0.045 })],
  marker: (x, y, s) => [rect([x, y - 1, s * 0.9, 2], { fill: ref('primary') })],
  cardShadow: softShadow('#00000066', { blur: 30, y: 12 }),
  depth: { vignette: vignette({ color: '#000000', intensity: 0.45, size: 0.4 }), texture: grain({ type: 'grain', intensity: 0.22, opacity: 0.3 }) },
};

/* ------------------------------------------------------------------ minimalist */

export const MINIMAL: DocTheme = {
  key: 'minimalist',
  short: 'minimal',
  name: 'Minimalist',
  kit: { key: 'minimalist', palette: { bg: '#F4F3EF', ink: '#111111', primary: '#C6FF3D', accent: '#8C8C86' }, display: 'Space Grotesk', body: 'Space Grotesk', bindDisplay: true, bindSurface: false },
  dark: false,
  muted: '#6E6E69',
  hair: '#11111124',
  panel: '#EAE8E2',
  panelInk: ref('ink'),
  onPrimary: '#111111',
  primaryText: ref('ink'),
  displayWeight: 700,
  displayCase: 'none',
  displayTrack: -0.04,
  displayItalic: false,
  numeral: ref('displayFont'),
  numeralWeight: 500,
  numeralTrack: -0.05,
  body: 'Space Grotesk',
  bodyWeight: 400,
  bodyStrong: 500,
  label: 'Space Grotesk',
  labelWeight: 500,
  labelTrack: 0.08,
  radius: 0,
  photoFilters: { grayscale: 0.2, contrast: 1.05 },
  photo: SAMPLE.cutoutMono,
  partnerLogo: SAMPLE.partnerDark,
  backdrop: () => [],
  marker: (x, y, s) => [ellipse([x, y - s * 0.3, s * 0.6, s * 0.6], { fill: ref('primary'), stroke: { color: '#11111140', width: 1, position: 'center' } })],
  // extreme restraint: one soft shadow for lift, a whisper of grain, the faintest vignette
  cardShadow: softShadow('#1111110F', { blur: 30, y: 10 }),
  depth: { vignette: vignette({ color: '#111111', intensity: 0.06, size: 0.6 }), texture: grain({ type: 'grain', intensity: 0.1, opacity: 0.16 }) },
};

/* ------------------------------------------------------------------ tactical */

export const TACTICAL: DocTheme = {
  key: 'tactical',
  short: 'tactical',
  name: 'Tactical',
  kit: { key: 'tactical', palette: { bg: '#1A1D16', ink: '#E8E4D8', primary: '#C6FF3D', accent: '#FF8A1F' }, display: 'Bebas Neue', body: 'JetBrains Mono', bindDisplay: true, bindSurface: true },
  dark: true,
  muted: '#E8E4D899',
  hair: '#E8E4D826',
  panel: '#22261D',
  panelInk: ref('ink'),
  onPrimary: '#1A1D16',
  primaryText: ref('primary'),
  displayWeight: 400,
  displayCase: 'uppercase',
  displayTrack: 0.01,
  displayItalic: false,
  numeral: ref('displayFont'),
  numeralWeight: 400,
  numeralTrack: 0,
  body: 'Archivo',
  bodyWeight: 400,
  bodyStrong: 600,
  label: 'JetBrains Mono',
  labelWeight: 700,
  labelTrack: 0.16,
  radius: 0,
  cardStroke: { color: '#E8E4D833', width: 1.5, position: 'center' },
  photoFilters: { saturate: 0.6, contrast: 1.15 },
  photo: SAMPLE.cutout,
  partnerLogo: SAMPLE.partnerLight,
  backdrop: (w, h, role) => {
    const m = Math.round(w * 0.03);
    return [
      pattern([0, 0, w, h], 'grid', { color: '#E8E4D80D', spacing: Math.round(w / 32), size: 1 }),
      brackets([m, m, w - m * 2, h - m * 2], '#E8E4D859', Math.round(w / 40), 3),
      ticks([m + Math.round(w / 30), m - 2, Math.round(w / 6), 14], '#E8E4D840', 20, { every: 5 }),
      ...(role === 'cover' ? [rect([0, 0, w, h], { fill: linear(0, [0, '#1A1D1600'], [0.6, '#1A1D1600'], [1, '#C6FF3D14']) })] : []),
    ];
  },
  finish: (w, h) => [pattern([0, 0, w, h], 'noise', { color: '#FFFFFF', size: 1.5, seed: 41, opacity: 0.04 })],
  marker: (x, y, s) => [rect([x, y - s * 0.35, s * 0.7, s * 0.7], { fill: ref('primary') })],
  cardShadow: softShadow('#00000080', { blur: 26, y: 10 }),
  depth: { vignette: vignette({ color: '#000000', intensity: 0.4, size: 0.42 }), texture: grain({ type: 'grain', intensity: 0.28, opacity: 0.34 }) },
};

/* ------------------------------------------------------------------ cyberpunk */

export const CYBER: DocTheme = {
  key: 'cyberpunk',
  short: 'cyber',
  name: 'Cyberpunk',
  kit: { key: 'cyberpunk', palette: { bg: '#0A0614', ink: '#EAF6FF', primary: '#FF2E88', accent: '#2EF2FF' }, display: 'Orbitron', body: 'JetBrains Mono', bindDisplay: false, bindSurface: true },
  dark: true,
  muted: '#EAF6FF99',
  hair: '#2EF2FF33',
  panel: '#140C26',
  panelInk: ref('ink'),
  onPrimary: '#0A0614',
  primaryText: ref('accent'),
  displayWeight: 800,
  displayCase: 'uppercase',
  displayTrack: 0.02,
  displayItalic: false,
  numeral: ref('displayFont'),
  numeralWeight: 800,
  numeralTrack: 0,
  body: 'Chakra Petch',
  bodyWeight: 500,
  bodyStrong: 700,
  label: 'JetBrains Mono',
  labelWeight: 700,
  labelTrack: 0.18,
  radius: 0,
  cardStroke: { color: '#2EF2FF40', width: 2, position: 'center' },
  photo: SAMPLE.city,
  partnerLogo: SAMPLE.partnerLight,
  backdrop: (w, h) => [
    rect([0, 0, w, h], { fill: radial(0.9, 0.05, 0.9, [0, '#FF2E8833'], [1, '#0A061400']) }),
    rect([0, 0, w, h], { fill: radial(0.05, 0.95, 0.8, [0, '#2EF2FF22'], [1, '#0A061400']) }),
    pattern([0, Math.round(h * 0.72), w, Math.round(h * 0.28)], 'perspective-grid', { color: '#FF2E8833', spacing: Math.round(w / 14), size: 1.5 }),
  ],
  finish: (w, h) => [pattern([0, 0, w, h], 'scanlines', { color: '#00000059', spacing: 4, size: 1.5 })],
  marker: (x, y, s) => [vec([x, y - s * 0.4, s * 0.8, s * 0.8], 'M0 0H60L100 50L60 100H0L40 50Z', [0, 0, 100, 100], { fill: ref('primary'), shadow: { color: '#FF2E88', blur: 12 } })],
  cardShadow: softShadow('#00000099', { blur: 24, y: 10 }),
  depth: { vignette: vignette({ color: '#05020C', intensity: 0.5, size: 0.38 }), texture: grain({ type: 'grain', intensity: 0.3, opacity: 0.38 }) },
};

/* ------------------------------------------------------------------ cozy */

const LEAF = 'M50 0C82 18 94 58 52 100C50 70 50 40 50 0Z M48 0C16 18 6 58 48 100C50 70 50 40 48 0Z';
export const cozyLeaf = (x: number, y: number, s: number, rot: number, fill: unknown = '#7E9A6B'): Obj => vec([x, y, s, s], LEAF, [0, 0, 100, 100], { fill, rotation: rot });

export const COZY: DocTheme = {
  key: 'cozy',
  short: 'cozy',
  name: 'Cozy',
  kit: { key: 'cozy', palette: { bg: '#F6EADB', ink: '#5B3A29', primary: '#F29E4C', accent: '#7E9A6B' }, display: 'Fredoka', body: 'Nunito', bindDisplay: false, bindSurface: false },
  dark: false,
  muted: '#8A6A55',
  hair: '#5B3A2926',
  panel: '#FFF8EE',
  panelInk: ref('ink'),
  onPrimary: '#FFFFFF',
  primaryText: '#C8742A',
  displayWeight: 700,
  displayCase: 'none',
  displayTrack: -0.01,
  displayItalic: false,
  numeral: ref('displayFont'),
  numeralWeight: 700,
  numeralTrack: -0.01,
  body: 'Nunito',
  bodyWeight: 600,
  bodyStrong: 800,
  label: 'Nunito',
  labelWeight: 800,
  labelTrack: 0.1,
  radius: 32,
  cardShadow: { color: '#5B3A291F', blur: 30, x: 0, y: 10 },
  cardBevel: bevel({ intensity: 0.14, size: 1, light: '#FFFFFF', shadow: '#5B3A29' }),
  depth: { vignette: vignette({ color: '#5B3A29', intensity: 0.16, size: 0.5 }), texture: grain({ type: 'grain', intensity: 0.2, color: '#8A6A50', opacity: 0.3 }) },
  photo: SAMPLE.cozy,
  partnerLogo: SAMPLE.partnerDark,
  backdrop: (w, h) => [
    rect([0, 0, w, h], { fill: radial(0.3, 0.15, 0.9, [0, '#FFFFFF55'], [1, '#00000000']) }),
    pattern([0, 0, w, h], 'noise', { color: '#8A6A50', size: 1.5, seed: 12, opacity: 0.07 }),
  ],
  marker: (x, y, s) => [cozyLeaf(x, y - s * 0.5, s, 35, ref('accent'))],
};

export const THEMES = { CLEAN, EDITORIAL, MINIMAL, TACTICAL, CYBER, COZY };
void alpha;
