/**
 * Authoring kit for the built-in catalog.
 *
 * Small, typed-enough builders that output plain Template JSON (TemplateInput). Nothing here is
 * needed at runtime by the renderer: the catalog is data, these helpers just keep it DRY.
 * Every template produced here is validated with `parseTemplate` in catalog/index.ts and in tests.
 */
import type { BrandBinding, StyleKey, TemplateInput, TemplateKind } from '../schema';
import { STREAM_SCREEN_TYPES } from '../styles';

export type Obj = Record<string, unknown>;
export type Ref = { ref: string };
export type Dyn<T> = T | Ref;
/** [x, y, width, height] in artboard px */
export type Box = [number, number, number, number];

export const ref = (key: string): Ref => ({ ref: key });

/* ------------------------------------------------------------------ colors */

/** '#RRGGBB' + alpha 0..1 → '#RRGGBBAA' */
export function alpha(hex: string, a: number): string {
  const h = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex.slice(0, 7);
  return `${h}${Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0')}`;
}

export const linear = (angle: number, ...stops: [number, Dyn<string>][]) => ({
  type: 'linear' as const,
  angle,
  stops: stops.map(([offset, color]) => ({ offset, color })),
});
export const radial = (cx: number, cy: number, r: number, ...stops: [number, Dyn<string>][]) => ({
  type: 'radial' as const,
  cx,
  cy,
  r,
  stops: stops.map(([offset, color]) => ({ offset, color })),
});

/* ------------------------------------------------------------------ layers */

export interface Common {
  id?: string;
  name?: string;
  rotation?: number;
  opacity?: number;
  blend?: string;
  visible?: boolean;
  visibleWhen?: string;
  locked?: boolean;
  editable?: ('transform' | 'content' | 'style' | 'visibility' | 'delete')[];
  animation?: Obj;
  shadow?: Obj;
  innerShadow?: Obj;
  glow?: Obj;
  bevel?: Obj;
  texture?: Obj;
}

const boxProps = (b: Box) => ({ x: b[0], y: b[1], width: b[2], height: b[3] });

/** Decorative layers (shapes, vectors, patterns) are locked unless an id + locked:false is given. */
function deco<T extends Common>(o: T): T {
  return { locked: true, ...o };
}

export interface TextOpts extends Common {
  font: Dyn<string>;
  size: number;
  fill: unknown;
  weight?: number;
  italic?: boolean;
  lineHeight?: number;
  letterSpacing?: number;
  stroke?: Obj;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  transform?: 'none' | 'uppercase' | 'lowercase';
  autoFit?: boolean;
  maxLines?: number;
  skewX?: number;
  background?: Obj;
}

export function text(b: Box, content: string, o: TextOpts): Obj {
  const { font, size, weight, valign, ...rest } = o;
  return {
    type: 'text',
    ...boxProps(b),
    text: content,
    fontFamily: font,
    fontSize: size,
    ...(weight !== undefined ? { fontWeight: weight } : {}),
    ...(valign ? { verticalAlign: valign } : {}),
    ...rest,
  };
}

export interface ShapeOpts extends Common {
  fill?: unknown;
  stroke?: Obj;
  radius?: number;
  chamfer?: number;
}
export const rect = (b: Box, o: ShapeOpts = {}): Obj => deco({ type: 'shape', shape: 'rect', ...boxProps(b), ...o });
export const ellipse = (b: Box, o: ShapeOpts = {}): Obj => deco({ type: 'shape', shape: 'ellipse', ...boxProps(b), ...o });
export const poly = (b: Box, points: [number, number][], o: ShapeOpts = {}): Obj =>
  deco({ type: 'shape', shape: 'polygon', points, ...boxProps(b), ...o });
export const line = (b: Box, o: ShapeOpts & { points?: [number, number][] }): Obj => deco({ type: 'shape', shape: 'line', ...boxProps(b), ...o });

export interface VecOpts extends ShapeOpts {
  fillRule?: 'nonzero' | 'evenodd';
}
export const vec = (b: Box, path: string, viewBox: [number, number, number, number], o: VecOpts = {}): Obj =>
  deco({ type: 'vector', path, viewBox, ...boxProps(b), ...o });

export interface PatternOpts extends Common {
  color: Dyn<string>;
  spacing?: number;
  size?: number;
  seed?: number;
}
export const pattern = (
  b: Box,
  kind: 'grid' | 'dots' | 'scanlines' | 'diagonal' | 'noise' | 'checker' | 'halftone' | 'perspective-grid',
  o: PatternOpts,
): Obj => deco({ type: 'pattern', pattern: kind, ...boxProps(b), ...o });

export interface ImageOpts extends Common {
  fit?: 'cover' | 'contain' | 'fill';
  focusX?: number;
  focusY?: number;
  zoom?: number;
  mask?: 'none' | 'rounded' | 'circle' | 'hexagon' | 'slant';
  radius?: number;
  stroke?: Obj;
  filters?: Obj;
  placeholder?: string;
  hideIfEmpty?: boolean;
}
export const image = (b: Box, src: Dyn<string>, o: ImageOpts = {}): Obj => ({ type: 'image', ...boxProps(b), src, ...o });

export interface WidgetOpts extends Common {
  font: Dyn<string>;
  size: number;
  fill: unknown;
  weight?: number;
  accent?: Dyn<string>;
  track?: Dyn<string>;
  align?: 'left' | 'center' | 'right';
  transform?: 'none' | 'uppercase' | 'lowercase';
  letterSpacing?: number;
  stroke?: Obj;
  config?: Obj;
}
export function widget(b: Box, kind: 'countdown' | 'clock' | 'session-timer' | 'rotator' | 'ticker' | 'goal-bar' | 'label' | 'prompt', o: WidgetOpts): Obj {
  const { font, size, weight, ...rest } = o;
  return { type: 'widget', widget: kind, ...boxProps(b), fontFamily: font, fontSize: size, ...(weight ? { fontWeight: weight } : {}), ...rest };
}

export interface EffectOpts extends Common {
  /** paper-crumple: { intensity, fps, tint, seed } — values may be literals or ref() */
  config?: Obj;
}
/** Curated effect layer (first-party browser runtime + static 2D fallback). Locked by default like other decoration. */
export const effect = (b: Box, kind: 'paper-crumple', o: EffectOpts = {}): Obj => deco({ type: 'effect', effect: kind, ...boxProps(b), ...o });

/** Helpers for common animation objects. */
export const anim = (preset: string, o: { duration?: number; delay?: number; loop?: boolean; easing?: string; intensity?: number } = {}): Obj => ({
  preset,
  ...o,
});

/** Entrance animation shorthand with a stagger index (closing cards). */
export const enter = (preset: string, i: number, o: { duration?: number; base?: number; step?: number; intensity?: number; easing?: string } = {}) =>
  anim(preset, { duration: o.duration ?? 700, delay: (o.base ?? 150) + i * (o.step ?? 140), easing: o.easing ?? 'ease-out', intensity: o.intensity ?? 0.3 });

/* ------------------------------------------------------------------ premium loop motion
 *
 * Ambient loops that give paid templates their "it moves" feel. Attach to accents, frames and
 * decoration — never body copy. Scale `intensity` by the template's value so motion reads like
 * rarity: free/cheap stay quiet (~0.2–0.3), mid tiers ~0.4–0.6, top packs/overlays ~0.7–1.0.
 * All settle to rest under prefers-reduced-motion (the renderer returns the static frame).
 */

/** A light band that crosses a layer then dwells — premium sheen. Pair with `sheen()` or any gradient. */
export const sweepAnim = (o: { duration?: number; delay?: number; intensity?: number; easing?: string } = {}): Obj =>
  anim('sweep', { duration: o.duration ?? 4600, delay: o.delay ?? 0, loop: true, easing: o.easing ?? 'ease-in-out', intensity: o.intensity ?? 0.5 });

/** Slow 2D orbit for scenery / neon decor — the calm, expensive-looking drift. */
export const driftAnim = (o: { duration?: number; delay?: number; intensity?: number } = {}): Obj =>
  anim('drift', { duration: o.duration ?? 9000, delay: o.delay ?? 0, loop: true, easing: 'ease-in-out', intensity: o.intensity ?? 0.5 });

/** Breathing scale + alpha for glowing badges / dots. Give the layer a glow shadow for the full effect. */
export const glowPulse = (o: { duration?: number; delay?: number; intensity?: number } = {}): Obj =>
  anim('pulse-glow', { duration: o.duration ?? 2600, delay: o.delay ?? 0, loop: true, easing: 'ease-in-out', intensity: o.intensity ?? 0.6 });

/** CRT brightness flicker with a hair of roll — for scanline / HUD decor. */
export const scanlineAnim = (o: { duration?: number; delay?: number; intensity?: number } = {}): Obj =>
  anim('scanline', { duration: o.duration ?? 2400, delay: o.delay ?? 0, loop: true, easing: 'linear', intensity: o.intensity ?? 0.5 });

/**
 * A decorative light-sweep band: a transparent → highlight → transparent gradient that sweeps
 * across `b` on a `screen` blend (so it glows over dark surfaces). One-liner premium polish.
 */
export function sheen(
  b: Box,
  o: { color?: string; angle?: number; strength?: number; band?: number; duration?: number; delay?: number; intensity?: number; blend?: string; opacity?: number } = {},
): Obj {
  const color = o.color ?? '#FFFFFF';
  // Kept deliberately whisper-faint and narrow: a premium glint, never a bright bar.
  const band = Math.min(o.band ?? 0.05, 0.06);
  const s = Math.max(0, Math.min(o.strength ?? 0.08, 0.1));
  return rect(b, {
    fill: linear(
      o.angle ?? 20,
      [0, alpha(color, 0)],
      [Math.max(0, 0.5 - band), alpha(color, 0)],
      [0.5, alpha(color, s)],
      [Math.min(1, 0.5 + band), alpha(color, 0)],
      [1, alpha(color, 0)],
    ),
    blend: o.blend ?? 'screen',
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
    // slow and infrequent by default so it reads as an occasional glint, not a conveyor
    animation: sweepAnim({ duration: o.duration ?? 9000, delay: o.delay, intensity: o.intensity ?? 0.4 }),
  });
}

/* ------------------------------------------------------------------ depth, texture & light
 *
 * Small objects that drop onto a layer's `shadow` / `innerShadow` / `glow` / `bevel` / `texture`
 * props (rendered by packages/renderer/src/effects.ts), plus `blob`/`spotlight` light layers and a
 * `vignette` for the artboard. Everything is Canvas2D-only so preview, OBS and export stay identical.
 * Use with restraint — depth should read as "made with care", never noisy. Keep grain under text.
 */

/** Soft drop (contact) shadow. */
export const softShadow = (color = '#00000066', o: { blur?: number; x?: number; y?: number } = {}): Obj => ({
  color,
  blur: o.blur ?? 24,
  ...(o.x !== undefined ? { x: o.x } : {}),
  y: o.y ?? Math.round((o.blur ?? 24) * 0.4),
});

/** Shadow cast inward — pressed plates, recessed wells, inset frames. */
export const innerShadow = (color = '#00000066', o: { blur?: number; x?: number; y?: number } = {}): Obj => ({
  color,
  blur: o.blur ?? 12,
  ...(o.x !== undefined ? { x: o.x } : {}),
  y: o.y ?? 3,
});

/** Coloured halo. Outer bloom by default; `inset:true` is a rim-light inside the shape. */
export const glow = (color: Dyn<string>, o: { blur?: number; spread?: number; inset?: boolean; opacity?: number } = {}): Obj => ({
  color,
  blur: o.blur ?? 18,
  ...(o.spread !== undefined ? { spread: o.spread } : {}),
  ...(o.inset ? { inset: true } : {}),
  ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
});

/** Edge light + shade. `inset:true` carves the surface in (pressed) instead of out (raised). */
export const bevel = (o: { intensity?: number; size?: number; angle?: number; light?: Dyn<string>; shadow?: Dyn<string>; inset?: boolean } = {}): Obj => ({
  intensity: o.intensity ?? 0.35,
  ...(o.size !== undefined ? { size: o.size } : {}),
  ...(o.angle !== undefined ? { angle: o.angle } : {}),
  ...(o.light !== undefined ? { light: o.light } : {}),
  ...(o.shadow !== undefined ? { shadow: o.shadow } : {}),
  ...(o.inset ? { inset: true } : {}),
});

/** Seeded fine grain for a layer surface or (via `vignette`-style artboard opts) the whole board. */
export const grain = (o: { type?: 'grain' | 'noise' | 'speckle'; intensity?: number; scale?: number; color?: Dyn<string>; blend?: string; opacity?: number; seed?: number } = {}): Obj => ({
  type: o.type ?? 'grain',
  intensity: o.intensity ?? 0.5,
  ...(o.scale !== undefined ? { scale: o.scale } : {}),
  ...(o.color !== undefined ? { color: o.color } : {}),
  ...(o.blend !== undefined ? { blend: o.blend } : {}),
  ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
  ...(o.seed !== undefined ? { seed: o.seed } : {}),
});

/** Artboard edge darkening, for ArtboardOpts.vignette. */
export const vignette = (o: { color?: Dyn<string>; intensity?: number; size?: number } = {}): Obj => ({
  ...(o.color !== undefined ? { color: o.color } : {}),
  intensity: o.intensity ?? 0.35,
  ...(o.size !== undefined ? { size: o.size } : {}),
});

/**
 * A soft radial light blob (locked ellipse, screen-blended by default) for layered, mesh-ish lighting.
 * Stack two or three in brand hues over a flat background to kill the "flat AI gradient" look.
 */
export function blob(b: Box, color: Dyn<string>, o: { strength?: number; r?: number; cx?: number; cy?: number; blend?: string; opacity?: number } = {}): Obj {
  const s = Math.max(0, Math.min(1, o.strength ?? 0.5));
  const col = typeof color === 'string' ? color : '#FFFFFF';
  const toAlpha = (a: number) => (typeof color === 'string' ? alpha(col, a) : color);
  return ellipse(b, {
    fill: radial(o.cx ?? 0.5, o.cy ?? 0.5, o.r ?? 0.5, [0, toAlpha(s)], [0.55, toAlpha(s * 0.35)], [1, toAlpha(0)]),
    blend: o.blend ?? 'screen',
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
  });
}

/** A directional spotlight wash (locked rect with an off-centre radial), for hero lighting. */
export function spotlight(b: Box, color: Dyn<string>, o: { strength?: number; r?: number; cx?: number; cy?: number; blend?: string; opacity?: number } = {}): Obj {
  const s = Math.max(0, Math.min(1, o.strength ?? 0.4));
  const col = typeof color === 'string' ? color : '#FFFFFF';
  const toAlpha = (a: number) => (typeof color === 'string' ? alpha(col, a) : color);
  return rect(b, {
    fill: radial(o.cx ?? 0.5, o.cy ?? 0.3, o.r ?? 0.9, [0, toAlpha(s)], [0.6, toAlpha(s * 0.3)], [1, toAlpha(0)]),
    blend: o.blend ?? 'screen',
    ...(o.opacity !== undefined ? { opacity: o.opacity } : {}),
  });
}

/* ------------------------------------------------------------------ fields */

type FieldGroup = 'content' | 'brand' | 'style' | 'media' | 'widget';
interface FieldExtra {
  bind?: BrandBinding;
  group?: FieldGroup;
  help?: string;
  maxLength?: number;
  min?: number;
  max?: number;
}

export const F = {
  text: (key: string, label: string, def: string, o: FieldExtra = {}): Obj => ({ key, label, type: 'text', default: def, group: 'content', ...o }),
  longtext: (key: string, label: string, def: string, o: FieldExtra = {}): Obj => ({ key, label, type: 'longtext', default: def, group: 'content', ...o }),
  color: (key: string, label: string, def: string, o: FieldExtra = {}): Obj => ({ key, label, type: 'color', default: def, group: 'style', ...o }),
  image: (key: string, label: string, def: string, o: FieldExtra = {}): Obj => ({ key, label, type: 'image', default: def, group: 'media', ...o }),
  font: (key: string, label: string, def: string, o: FieldExtra = {}): Obj => ({ key, label, type: 'font', default: def, group: 'style', ...o }),
  number: (key: string, label: string, def: number, o: FieldExtra = {}): Obj => ({ key, label, type: 'number', default: def, group: 'content', ...o }),
  toggle: (key: string, label: string, def: boolean, o: FieldExtra = {}): Obj => ({ key, label, type: 'toggle', default: def, group: 'content', ...o }),
  datetime: (key: string, label: string, def: string, o: FieldExtra = {}): Obj => ({ key, label, type: 'datetime', default: def, group: 'widget', ...o }),
  list: (key: string, label: string, def: string[], o: FieldExtra = {}): Obj => ({ key, label, type: 'list', default: def, group: 'content', ...o }),
  select: (key: string, label: string, options: { value: string; label: string }[], def: string, presets?: Record<string, Obj>, o: FieldExtra = {}): Obj => ({
    key,
    label,
    type: 'select',
    options,
    default: def,
    ...(presets ? { optionPresets: presets } : {}),
    group: 'content',
    ...o,
  }),
};

/** Placeholder defaults shown before a creator connects a Brand Vault. */
export const PLACEHOLDER = {
  handle: 'yourname',
  name: 'YOUR NAME',
  tagline: 'Your tagline goes here',
  schedule: 'MON · WED · FRI — 8PM',
  socials: ['Twitch  yourname', 'YouTube  @yourname', 'TikTok  @yourname', 'Discord  /yourname'],
  avatar: '/template-assets/samples/avatar-placeholder.png',
};

export const SAMPLE = {
  cutout: '/template-assets/samples/creator-cutout.png',
  cutoutWarm: '/template-assets/samples/creator-cutout-warm.png',
  cutoutMono: '/template-assets/samples/creator-cutout-mono.png',
  city: '/template-assets/samples/scene-neon-city.webp',
  lowpoly: '/template-assets/samples/scene-low-poly.webp',
  arena: '/template-assets/samples/scene-arena.webp',
  cozy: '/template-assets/samples/scene-cozy-room.webp',
  studio: '/template-assets/samples/scene-studio.webp',
  vapor: '/template-assets/samples/scene-vapor-sunset.webp',
  partnerLight: '/template-assets/samples/partner-logo-light.png',
  partnerDark: '/template-assets/samples/partner-logo-dark.png',
};

/** Brand-bound identity fields, by key. */
export const brandField = {
  handle: (def = PLACEHOLDER.handle) => F.text('handle', 'Handle', def, { bind: 'brand.handle', group: 'brand', maxLength: 40 }),
  name: (def = PLACEHOLDER.name) => F.text('name', 'Display name', def, { bind: 'brand.name', group: 'brand', maxLength: 60 }),
  tagline: (def = PLACEHOLDER.tagline) => F.text('tagline', 'Tagline', def, { bind: 'brand.tagline', group: 'brand', maxLength: 120 }),
  logo: (def = '') => F.image('logo', 'Logo', def, { bind: 'brand.logo', group: 'brand' }),
  avatar: (def = PLACEHOLDER.avatar) => F.image('avatar', 'Avatar', def, { bind: 'brand.avatar', group: 'brand' }),
  socials: (def = PLACEHOLDER.socials) => F.list('socials', 'Socials', def, { bind: 'brand.socials.list', group: 'brand', help: 'One per line, for example “Twitch  yourname”.' }),
  schedule: (def = PLACEHOLDER.schedule) => F.text('schedule', 'Schedule', def, { bind: 'brand.schedule', group: 'brand', maxLength: 200 }),
};

/* ------------------------------------------------------------------ style palettes */

export interface Palette {
  /** background */
  bg: string;
  /** main text color */
  ink: string;
  /** brand-able primary (bound to brand.colors.primary) */
  primary: string;
  /** brand-able accent (bound to brand.colors.accent) */
  accent: string;
}

export interface StyleKit {
  key: StyleKey;
  palette: Palette;
  display: string;
  body: string;
  /** display font follows the Brand Vault (false = the style's font is part of the look) */
  bindDisplay: boolean;
  /** bg/ink follow the Brand Vault (true for dark-neutral styles only) */
  bindSurface: boolean;
}

/** Standard color + font fields for a style kit. Templates reference them as ref('primary') etc. */
export function styleFields(kit: StyleKit, which: ('primary' | 'accent' | 'bg' | 'ink' | 'displayFont' | 'bodyFont')[] = ['primary', 'accent', 'bg', 'ink', 'displayFont']): Obj[] {
  const out: Obj[] = [];
  for (const k of which) {
    switch (k) {
      case 'primary':
        out.push(F.color('primary', 'Primary color', kit.palette.primary, { bind: 'brand.colors.primary' }));
        break;
      case 'accent':
        out.push(F.color('accent', 'Accent color', kit.palette.accent, { bind: 'brand.colors.accent' }));
        break;
      case 'bg':
        out.push(F.color('bg', 'Background color', kit.palette.bg, kit.bindSurface ? { bind: 'brand.colors.background' } : {}));
        break;
      case 'ink':
        out.push(F.color('ink', 'Text color', kit.palette.ink, kit.bindSurface ? { bind: 'brand.colors.text' } : {}));
        break;
      case 'displayFont':
        out.push(F.font('displayFont', 'Display font', kit.display, kit.bindDisplay ? { bind: 'brand.fonts.display' } : {}));
        break;
      case 'bodyFont':
        out.push(F.font('bodyFont', 'Body font', kit.body, {}));
        break;
    }
  }
  return out;
}

/* ------------------------------------------------------------------ stream screens */

export type ScreenKey = (typeof STREAM_SCREEN_TYPES)[number]['value'];
export const SCREEN_KEYS = STREAM_SCREEN_TYPES.map((s) => s.value) as ScreenKey[];

export interface ScreenCopy {
  headline: string;
  subline: string;
  /** any extra per-screen field values (style specific, e.g. a Japanese line or a status code) */
  extra?: Obj;
}

/**
 * The `screen` select + preset-driven copy fields shared by every stream-screen template.
 * Presets set headline/subline and the showCountdown / showSchedule toggles per screen.
 *
 * A set may cover only some screens (a painted scene is one screen): pass only those keys.
 * `text: false` is for plates whose words are part of the art, so there is no headline to edit.
 */
export function screenFields(copy: Partial<Record<ScreenKey, ScreenCopy>>, o: { countdownMinutes?: number; text?: boolean } = {}): Obj[] {
  const keys = SCREEN_KEYS.filter((k) => copy[k]);
  if (!keys.length) throw new Error('screenFields needs at least one screen');
  const text = o.text ?? true;
  const first = copy[keys[0]]!;
  const presets: Record<string, Obj> = {};
  for (const key of keys) {
    const c = copy[key]!;
    presets[key] = {
      ...(text ? { headline: c.headline, subline: c.subline } : {}),
      showCountdown: key === 'starting',
      showSchedule: key === 'offline',
      ...(c.extra ?? {}),
    };
  }
  return [
    F.select(
      'screen',
      'Screen',
      STREAM_SCREEN_TYPES.filter((s) => keys.includes(s.value)).map((s) => ({ value: s.value, label: s.label })),
      keys[0],
      presets,
      {
        help: text
          ? 'Picking a screen fills in its headline and second line and shows the countdown or schedule that screen uses. Text you’ve typed yourself is kept.'
          : 'Picking a screen shows the countdown or schedule that screen uses.',
      },
    ),
    ...(text ? [F.text('headline', 'Headline', first.headline, { maxLength: 40 }), F.text('subline', 'Second line', first.subline, { maxLength: 90 })] : []),
    F.toggle('showCountdown', 'Show countdown', keys[0] === 'starting', { group: 'widget' }),
    F.number('countdownMinutes', 'Countdown minutes', o.countdownMinutes ?? 5, { group: 'widget', min: 1, max: 180, help: 'Used when no start time is set.' }),
    F.datetime('countdownTarget', 'Count down to', '', { help: 'Optional. Set the time you go live, or leave it empty to count down the minutes above from when the scene loads.' }),
    F.toggle('showSchedule', 'Show schedule', false, { group: 'widget' }),
  ];
}

/** Countdown widget config wired to the standard screen fields. */
export const countdownConfig = (endText = 'LIVE NOW'): Obj => ({
  target: ref('countdownTarget'),
  minutes: ref('countdownMinutes'),
  format: 'mm:ss',
  endText,
});

/** Socials rotator config wired to the standard `socials` field. */
export const rotatorConfig = (intervalMs = 4000): Obj => ({ items: ref('socials'), intervalMs, transition: 'fade' });

/* ------------------------------------------------------------------ panels */

export const PANEL_LABELS = ['ABOUT', 'SCHEDULE', 'RULES', 'DONATE', 'SETUP', 'DISCORD', 'SPONSORS'] as const;
export type PanelLabel = (typeof PANEL_LABELS)[number];

/** `label` select for Twitch panels; presets set the title text + icon. */
export function panelFields(titles?: Partial<Record<PanelLabel, string>>, extra?: Partial<Record<PanelLabel, Obj>>): Obj[] {
  const presets: Record<string, Obj> = {};
  for (const l of PANEL_LABELS) presets[l] = { title: titles?.[l] ?? l, ...(extra?.[l] ?? {}) };
  return [
    F.select(
      'label',
      'Panel',
      PANEL_LABELS.map((l) => ({ value: l, label: l[0] + l.slice(1).toLowerCase() })),
      'ABOUT',
      presets,
      { help: 'Pick a panel, edit the title and export it. Repeat for each panel on your Twitch About page.' },
    ),
    F.text('title', 'Panel title', titles?.ABOUT ?? 'ABOUT', { maxLength: 18 }),
  ];
}

/**
 * Original 24×24 icon glyphs for panels and UI labels (generic symbols, no third-party marks).
 * Filled shapes; use fillRule 'evenodd'.
 */
export const ICONS: Record<PanelLabel | 'play' | 'bell' | 'heart' | 'chat' | 'star' | 'clock' | 'person', string> = {
  // person in a circle
  ABOUT: 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20Z M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16Z M12 6.5a3 3 0 1 1 0 6a3 3 0 1 1 0-6Z M6.8 17.2c1.2-2 3-3 5.2-3s4 1 5.2 3c-1.4 1.3-3.2 2-5.2 2s-3.8-.7-5.2-2Z',
  // calendar
  SCHEDULE: 'M5 4h2V2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M5 9v10h14V9Z M7 11h3v3H7Z M11 11h3v3h-3Z M15 11h2v3h-2Z M7 15h3v2H7Z M11 15h3v2h-3Z',
  // shield with check
  RULES: 'M12 2l8 3v6c0 5-3.4 9.4-8 11c-4.6-1.6-8-6-8-11V5Z M12 4.2L6 6.4V11c0 3.9 2.5 7.4 6 8.8c3.5-1.4 6-4.9 6-8.8V6.4Z M10.6 15.4l-3.3-3.3l1.4-1.4l1.9 1.9l4.7-4.7l1.4 1.4Z',
  // heart
  DONATE: 'M12 21l-1.4-1.3C5.4 15 2 12 2 8.3C2 5.3 4.3 3 7.3 3c1.7 0 3.4.8 4.7 2.1C13.3 3.8 15 3 16.7 3C19.7 3 22 5.3 22 8.3c0 3.7-3.4 6.7-8.6 11.4Z',
  // monitor + stand
  SETUP: 'M3 4h18a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-7v2h3v2H7v-2h3v-2H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z M4 6v9h16V6Z',
  // two speech bubbles (generic community chat)
  DISCORD: 'M3 3h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H8l-4 3v-3H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M19 8h2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-1v3l-4-3h-6a2 2 0 0 1-2-2v-1h8a3 3 0 0 0 3-3Z',
  // award badge
  SPONSORS: 'M12 1a7 7 0 1 1 0 14a7 7 0 1 1 0-14Z M12 4l1.5 3l3.3.5l-2.4 2.3l.6 3.2L12 11.5L9 13l.6-3.2L7.2 7.5l3.3-.5Z M8 15.5l-2 7l3-1.5l2 2l1-4.4Z M16 15.5l2 7l-3-1.5l-2 2l-1-4.4Z',
  play: 'M8 5v14l11-7Z',
  bell: 'M12 2a2 2 0 0 1 2 2v.3c2.9.9 5 3.5 5 6.7v5l2 2v1H3v-1l2-2v-5c0-3.2 2.1-5.8 5-6.7V4a2 2 0 0 1 2-2Z M9.5 20h5a2.5 2.5 0 0 1-5 0Z',
  heart: 'M12 21l-1.4-1.3C5.4 15 2 12 2 8.3C2 5.3 4.3 3 7.3 3c1.7 0 3.4.8 4.7 2.1C13.3 3.8 15 3 16.7 3C19.7 3 22 5.3 22 8.3c0 3.7-3.4 6.7-8.6 11.4Z',
  chat: 'M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
  star: 'M12 2l3 6.6l7 .7l-5.3 4.8l1.6 7L12 17.4L5.7 21.1l1.6-7L2 9.3l7-.7Z',
  clock: 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20Z M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16Z M11 6h2v5.6l3.7 2.2l-1 1.7L11 12.7Z',
  person: 'M12 3a4 4 0 1 1 0 8a4 4 0 1 1 0-8Z M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8Z',
};

/** One vector layer per panel label, each visible only when that label is selected. */
export function panelIcons(b: Box, fill: unknown, o: Common = {}): Obj[] {
  return PANEL_LABELS.map((l) => vec(b, ICONS[l], [0, 0, 24, 24], { fill, fillRule: 'evenodd', visibleWhen: `label=${l}`, name: `Icon ${l}`, ...o }));
}

/* ------------------------------------------------------------------ artboards */

export interface Guide {
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: 'safe-area' | 'obscured' | 'webcam' | 'chat' | 'note';
}

export interface ArtboardOpts {
  label?: string;
  aspect?: string;
  platforms?: string[];
  background?: unknown;
  transparent?: boolean;
  durationMs?: number;
  guides?: Guide[];
  /** artboard-level edge darkening (ignored on transparent artboards) */
  vignette?: Obj;
  /** artboard-level grain, drawn last (ignored on transparent artboards) */
  texture?: Obj;
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

export function aspectOf(w: number, h: number): string {
  const g = gcd(w, h);
  const s = `${w / g}:${h / g}`;
  return s.length <= 10 ? s : `${(w / h).toFixed(2)}:1`;
}

/** Builds an artboard; layers without an id get stable positional ids (d01, d02…). */
export function artboard(artboardId: string, w: number, h: number, layers: (Obj | Obj[] | false | null | undefined)[], o: ArtboardOpts = {}): Obj {
  const flat = layers.flat().filter(Boolean) as Obj[];
  let n = 0;
  const seen = new Set<string>();
  const withIds = flat.map((l) => {
    let id = l.id as string | undefined;
    if (!id) {
      do id = `d${String(++n).padStart(2, '0')}`;
      while (seen.has(id));
    }
    if (seen.has(id)) throw new Error(`duplicate layer id "${id}" in artboard ${artboardId}`);
    seen.add(id);
    return { ...l, id };
  });
  return {
    id: artboardId,
    label: o.label ?? artboardId,
    width: w,
    height: h,
    aspect: o.aspect ?? aspectOf(w, h),
    platforms: o.platforms ?? [],
    ...(o.background !== undefined ? { background: o.background } : {}),
    transparent: o.transparent ?? false,
    ...(o.vignette !== undefined ? { vignette: o.vignette } : {}),
    ...(o.texture !== undefined ? { texture: o.texture } : {}),
    durationMs: o.durationMs ?? 0,
    guides: o.guides ?? [],
    layers: withIds,
  };
}

/* standard guides */
export const GUIDES = {
  ytTimestamp: (w = 1280, h = 720): Guide => ({ label: 'YouTube timestamp', x: w - 150, y: h - 64, width: 138, height: 52, kind: 'obscured' }),
  ytBannerSafe: (): Guide => ({ label: 'Safe area (all devices)', x: 507, y: 508, width: 1546, height: 423, kind: 'safe-area' }),
  ytBannerDesktop: (): Guide => ({ label: 'Desktop max width', x: 0, y: 508, width: 2560, height: 423, kind: 'note' }),
  xAvatar: (): Guide => ({ label: 'Profile photo overlaps here', x: 40, y: 330, width: 300, height: 170, kind: 'obscured' }),
  verticalUi: (w = 1080, h = 1920): Guide[] => [
    { label: 'App buttons', x: w - 150, y: h * 0.42, width: 150, height: h * 0.4, kind: 'obscured' },
    { label: 'Caption + handle', x: 0, y: h - 420, width: w, height: 420, kind: 'obscured' },
    { label: 'Top bar', x: 0, y: 0, width: w, height: 200, kind: 'obscured' },
  ],
};

export const BANNER_SIZES = {
  twitch: { w: 1200, h: 480, label: 'Twitch banner', platforms: ['twitch'] },
  youtube: { w: 2560, h: 1440, label: 'YouTube channel art', platforms: ['youtube'] },
  x: { w: 1500, h: 500, label: 'X header', platforms: ['x'] },
};

export const CLOSING_SIZES = {
  landscape: { w: 1920, h: 1080, label: 'Landscape 16:9', platforms: ['youtube', 'twitch-clips'] },
  vertical: { w: 1080, h: 1920, label: 'Vertical 9:16', platforms: ['tiktok', 'reels', 'shorts'] },
  square: { w: 1080, h: 1080, label: 'Square 1:1', platforms: ['reels', 'x'] },
};

/* ------------------------------------------------------------------ template */

export interface TemplateDef {
  id: string;
  name: string;
  kind: TemplateKind;
  style: StyleKey;
  description: string;
  tags?: string[];
  fields: Obj[];
  artboards: Obj[];
  tier?: 'free' | 'premium';
  exportFormats?: TemplateInput['exportFormats'];
  maxExportScale?: number;
  version?: number;
}

const DEFAULT_EXPORTS: Partial<Record<TemplateKind, TemplateInput['exportFormats']>> = {
  thumbnail: ['png', 'jpg', 'webp'],
  'stream-screen': ['png', 'jpg', 'webm', 'browser-source'],
  'closing-card': ['png', 'jpg', 'webm'],
  overlay: ['png', 'webm', 'browser-source'],
  'webcam-frame': ['png', 'webm', 'browser-source'],
  'social-banner': ['png', 'jpg'],
  panel: ['png'],
  widget: ['png', 'browser-source'],
  'pitch-deck': ['png', 'jpg', 'pdf'],
  'rate-card': ['png', 'jpg', 'pdf'],
  'media-kit': ['png', 'jpg', 'pdf'],
  resume: ['png', 'jpg', 'pdf'],
  'content-calendar': ['png', 'jpg', 'pdf'],
  report: ['png', 'jpg', 'pdf'],
};

const DEFAULT_SCALE: Partial<Record<TemplateKind, number>> = {
  thumbnail: 2,
  'stream-screen': 2,
  'closing-card': 2,
  overlay: 2,
  'webcam-frame': 2,
  'social-banner': 1,
  panel: 4,
  widget: 2,
};

function walk(v: unknown, fn: (o: Obj) => void) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, fn));
  else if (v && typeof v === 'object') {
    fn(v as Obj);
    for (const x of Object.values(v as Obj)) walk(x, fn);
  }
}

/** Assemble a template; computes `fonts` and `assets` from the content. */
export function template(def: TemplateDef): TemplateInput {
  const fonts = new Set<string>();
  const assets = new Set<string>();
  for (const f of def.fields) {
    if (f.type === 'font' && typeof f.default === 'string') fonts.add(f.default);
    if (f.type === 'image' && typeof f.default === 'string' && f.default.startsWith('/template-assets/')) assets.add(f.default.slice('/template-assets/'.length));
  }
  walk(def.artboards, (o) => {
    if (typeof o.fontFamily === 'string') fonts.add(o.fontFamily);
    if (o.type === 'image' && typeof o.src === 'string' && o.src.startsWith('/template-assets/')) assets.add(o.src.slice('/template-assets/'.length));
  });
  return {
    schemaVersion: 1,
    id: def.id,
    version: def.version ?? 1,
    kind: def.kind,
    name: def.name,
    description: def.description,
    style: def.style,
    tags: def.tags ?? [],
    fields: def.fields as TemplateInput['fields'],
    artboards: def.artboards as TemplateInput['artboards'],
    fonts: [...fonts].sort(),
    assets: [...assets].sort(),
    license: { tier: def.tier ?? 'premium', type: 'standard', commercialUse: true, attributionRequired: false },
    exportFormats: def.exportFormats ?? DEFAULT_EXPORTS[def.kind] ?? ['png', 'jpg'],
    maxExportScale: def.maxExportScale ?? DEFAULT_SCALE[def.kind] ?? 2,
    brandAware: true,
  };
}
