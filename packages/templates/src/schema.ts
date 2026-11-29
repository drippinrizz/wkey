/**
 * WKeyClub Template Schema — v1
 *
 * A template is a declarative JSON document rendered by @wkey/renderer.
 * The same document powers every generator (thumbnails, stream screens,
 * closing cards, overlays, widgets, social graphics, media kits).
 *
 *   Template  ── fields[]     configurable properties (optionally bound to the Brand Vault)
 *             ── artboards[]  one per size / aspect ratio, each with ordered layers (bottom → top)
 *
 * Any "dynamic" property can be either a literal or a reference `{ "ref": "<fieldKey>" }`.
 * Text content supports `{{fieldKey}}` interpolation.
 *
 * A Project is a user's customization of a template: field values + per-layer overrides
 * + user-added layers. See `project.ts`. Resolution (`resolve.ts`) turns
 * template + project + brand into a concrete ResolvedArtboard the renderer can draw.
 *
 * SCHEMA EVOLUTION: bump TEMPLATE_SCHEMA_VERSION only for breaking changes and add a
 * migration in `migrate.ts`. Templates carry their own `version` (content revisions).
 */
import { z } from 'zod';

export const TEMPLATE_SCHEMA_VERSION = 1 as const;

/* ------------------------------------------------------------------ primitives */

export const FieldRef = z.object({ ref: z.string().min(1) }).strict();
export type FieldRef = z.infer<typeof FieldRef>;

/** literal or `{ref}` */
const dyn = <T extends z.ZodTypeAny>(t: T) => z.union([t, FieldRef]);

/** CSS-style color: #rgb, #rrggbb, #rrggbbaa, rgb()/rgba(), or 'transparent' */
export const Color = z
  .string()
  .regex(/^(#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\([^)]*\)|transparent)$/, 'invalid color');
export const DynColor = dyn(Color);

export const GradientStop = z.object({ offset: z.number().min(0).max(1), color: DynColor });
export const LinearGradient = z.object({
  type: z.literal('linear'),
  /** degrees, 0 = left→right, 90 = top→bottom */
  angle: z.number().default(90),
  stops: z.array(GradientStop).min(2),
});
export const RadialGradient = z.object({
  type: z.literal('radial'),
  /** center, 0..1 relative to layer box */
  cx: z.number().default(0.5),
  cy: z.number().default(0.5),
  /** radius relative to max(width,height) */
  r: z.number().default(0.75),
  stops: z.array(GradientStop).min(2),
});
export const Fill = z.union([DynColor, LinearGradient, RadialGradient]);
export type Fill = z.infer<typeof Fill>;

export const Stroke = z.object({
  color: DynColor,
  width: z.number().min(0).max(200),
  /** for text: stroke drawn outside the glyph (paint-order: stroke) */
  position: z.enum(['outside', 'center']).default('outside'),
  dash: z.array(z.number()).optional(),
});
export type Stroke = z.infer<typeof Stroke>;

export const Shadow = z.object({
  color: DynColor,
  blur: z.number().min(0).max(200).default(0),
  x: z.number().default(0),
  y: z.number().default(0),
});
export type Shadow = z.infer<typeof Shadow>;

export const BlendMode = z.enum([
  'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color-dodge',
  'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion',
]);

/* ------------------------------------------------------------------ depth / texture / light effects
 *
 * A small, composable set of paint effects that give flat vector art real depth. All optional, all
 * with sensible defaults, so every existing template stays valid. They render in Canvas2D only (no
 * browser-only APIs) so the browser editor, hosted OBS sources and @napi-rs/canvas exports match
 * pixel-for-pixel. See packages/renderer/src/effects.ts.
 */

/** Soft coloured halo. Outer by default; `inset` paints the glow inward (neon rim-light). */
export const Glow = z.object({
  color: DynColor,
  /** halo softness px */
  blur: z.number().min(0).max(200).default(16),
  /** extra halo passes to thicken / intensify the bloom (0..3) */
  spread: z.number().min(0).max(3).default(0),
  /** paint the glow inside the silhouette instead of as an outer halo */
  inset: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
});
export type Glow = z.infer<typeof Glow>;

/** Edge light + shade that fakes a raised (or, with `inset`, recessed) surface. */
export const Bevel = z.object({
  /** overall strength of the light/shade 0..1 */
  intensity: z.number().min(0).max(1).default(0.4),
  /** edge thickness px (0 = auto, derived from the box) */
  size: z.number().min(0).max(400).default(0),
  /** light direction in degrees (0 = from the left, 90 = from the top). Default top-left. */
  angle: z.number().default(135),
  light: DynColor.default('#ffffff'),
  shadow: DynColor.default('#000000'),
  /** carve inward (pressed) instead of raised */
  inset: z.boolean().default(false),
});
export type Bevel = z.infer<typeof Bevel>;

/** Seeded, deterministic fine noise — film grain / speckle. preview == export because the seed is fixed. */
export const Texture = z.object({
  type: z.enum(['grain', 'noise', 'speckle']).default('grain'),
  /** 0..1 strength (alpha of the grain) */
  intensity: z.number().min(0).max(1).default(0.5),
  /** grain detail size px in artboard space (1 = fine film grain, larger = coarser) */
  scale: z.number().min(0.25).max(8).default(1),
  color: DynColor.default('#000000'),
  blend: BlendMode.default('overlay'),
  opacity: z.number().min(0).max(1).default(1),
  /** deterministic seed (same seed → identical grain in preview and export) */
  seed: z.number().int().default(1),
});
export type Texture = z.infer<typeof Texture>;

/** Edge darkening that draws the eye to the centre. Artboard-level; skipped on transparent artboards. */
export const Vignette = z.object({
  color: DynColor.default('#000000'),
  /** 0..1 darkness at the corners */
  intensity: z.number().min(0).max(1).default(0.4),
  /** 0..1 — fraction of the radius that stays clear before the darkening begins */
  size: z.number().min(0).max(1).default(0.5),
});
export type Vignette = z.infer<typeof Vignette>;

/* ------------------------------------------------------------------ animation */

export const AnimationPreset = z.enum([
  'none',
  'fade-in',
  'slide-up',
  'slide-down',
  'slide-left',
  'slide-right',
  'scale-in',
  'pulse',
  'float',
  'blink',
  'spin',
  'marquee',
  'glitch',
  'shimmer',
  'drift',
  'sweep',
  'pulse-glow',
  'scanline',
]);
export type AnimationPreset = z.infer<typeof AnimationPreset>;

export const Animation = z.object({
  preset: AnimationPreset,
  /** ms */
  duration: z.number().min(50).max(60000).default(800),
  /** ms */
  delay: z.number().min(0).max(60000).default(0),
  loop: z.boolean().default(false),
  easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out', 'spring']).default('ease-out'),
  /** preset-specific strength 0..1 (distance, scale amount, etc.) */
  intensity: z.number().min(0).max(1).default(0.5),
});
export type Animation = z.infer<typeof Animation>;

/* ------------------------------------------------------------------ layers */

/** What the end user may change on a layer in the editor. Locked layers ignore all. */
export const Editable = z.enum(['transform', 'content', 'style', 'visibility', 'delete']);
export type Editable = z.infer<typeof Editable>;

/** Largest coordinate / layer size accepted (well above any 8K artboard). */
export const MAX_COORD = 32768;

const LayerBase = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(80).optional(),
  /** px in artboard space, top-left of the layer box (before rotation). Bounded: renders cost grows with size. */
  x: z.number().min(-MAX_COORD).max(MAX_COORD),
  y: z.number().min(-MAX_COORD).max(MAX_COORD),
  width: z.number().min(0).max(MAX_COORD),
  height: z.number().min(0).max(MAX_COORD),
  /** degrees, around layer center */
  rotation: z.number().default(0),
  opacity: z.number().min(0).max(1).default(1),
  blend: BlendMode.default('normal'),
  visible: z.boolean().default(true),
  /**
   * hide unless this toggle field is truthy (or `!key` for falsy).
   * Also `key=value` / `key!=value` to compare a field (e.g. a select) with a literal: `label=DONATE`.
   */
  visibleWhen: z.string().optional(),
  /** locked = part of the design, not user-editable at all */
  locked: z.boolean().default(false),
  /** explicit editability; defaults: unlocked layers → all */
  editable: z.array(Editable).optional(),
  animation: Animation.optional(),
  /** soft drop shadow (contact shadow under cards, text depth) */
  shadow: Shadow.optional(),
  /** shadow cast inward — insets / pressed plates / recessed wells */
  innerShadow: Shadow.optional(),
  /** coloured halo (neon, light bloom). rendered on shapes, images and vectors */
  glow: Glow.optional(),
  /** edge light + shade for a raised or pressed surface. rendered on shapes and images */
  bevel: Bevel.optional(),
  /** fine grain clipped to the layer silhouette. rendered on shapes and images */
  texture: Texture.optional(),
});

export const TextLayer = LayerBase.extend({
  type: z.literal('text'),
  /** supports {{fieldKey}} interpolation */
  text: z.string().max(2000),
  fontFamily: dyn(z.string()),
  fontWeight: z.number().min(100).max(900).default(400),
  italic: z.boolean().default(false),
  /** px */
  fontSize: z.number().min(4).max(2000),
  lineHeight: z.number().min(0.5).max(3).default(1.1),
  /** em */
  letterSpacing: z.number().min(-0.5).max(2).default(0),
  fill: Fill,
  stroke: Stroke.optional(),
  align: z.enum(['left', 'center', 'right']).default('left'),
  verticalAlign: z.enum(['top', 'middle', 'bottom']).default('top'),
  transform: z.enum(['none', 'uppercase', 'lowercase']).default('none'),
  /** shrink font size so text fits the box (never grows) */
  autoFit: z.boolean().default(true),
  maxLines: z.number().int().min(1).max(50).optional(),
  /** skew in degrees (italic-like slant used by FPS / tactical styles) */
  skewX: z.number().min(-45).max(45).default(0),
  /** background plate behind text (sticker/label look) */
  background: z
    .object({ fill: Fill, paddingX: z.number().default(0), paddingY: z.number().default(0), radius: z.number().default(0) })
    .optional(),
});
export type TextLayer = z.infer<typeof TextLayer>;

export const ImageLayer = LayerBase.extend({
  type: z.literal('image'),
  /** url | asset path | {ref: imageField}. Empty string = placeholder */
  src: dyn(z.string()),
  fit: z.enum(['cover', 'contain', 'fill']).default('cover'),
  /** 0..1 focal point for cover cropping */
  focusX: z.number().min(0).max(1).default(0.5),
  focusY: z.number().min(0).max(1).default(0.5),
  /** extra zoom inside the box (user "scale" of photo within frame) */
  zoom: z.number().min(0.1).max(10).default(1),
  mask: z.enum(['none', 'rounded', 'circle', 'hexagon', 'slant']).default('none'),
  radius: z.number().min(0).default(0),
  stroke: Stroke.optional(),
  filters: z
    .object({
      brightness: z.number().min(0).max(3).default(1),
      contrast: z.number().min(0).max(3).default(1),
      saturate: z.number().min(0).max(3).default(1),
      grayscale: z.number().min(0).max(1).default(0),
      blur: z.number().min(0).max(50).default(0),
    })
    .optional(),
  /** label shown in editor when src empty */
  placeholder: z.string().max(80).optional(),
  /** draw nothing if src empty (instead of placeholder) in final exports */
  hideIfEmpty: z.boolean().default(true),
});
export type ImageLayer = z.infer<typeof ImageLayer>;

export const ShapeLayer = LayerBase.extend({
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse', 'polygon', 'line']),
  fill: Fill.optional(),
  stroke: Stroke.optional(),
  /** rect corner radius px */
  radius: z.number().min(0).default(0),
  /** polygon/line points, normalized 0..1 within layer box */
  points: z.array(z.tuple([z.number(), z.number()])).optional(),
  /** for rects: cut corners (chamfer) px — tactical / FPS look */
  chamfer: z.number().min(0).default(0),
});
export type ShapeLayer = z.infer<typeof ShapeLayer>;

export const VectorLayer = LayerBase.extend({
  type: z.literal('vector'),
  /** SVG path data, in viewBox coordinates; scaled to layer box */
  path: z.string().max(20000),
  viewBox: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  fill: Fill.optional(),
  stroke: Stroke.optional(),
  fillRule: z.enum(['nonzero', 'evenodd']).default('nonzero'),
});
export type VectorLayer = z.infer<typeof VectorLayer>;

export const PatternLayer = LayerBase.extend({
  type: z.literal('pattern'),
  pattern: z.enum(['grid', 'dots', 'scanlines', 'diagonal', 'noise', 'checker', 'halftone', 'perspective-grid']),
  color: DynColor,
  /** px between repeats */
  spacing: z.number().min(1).max(500).default(24),
  /** line width / dot radius px */
  size: z.number().min(0.25).max(100).default(1),
  /** deterministic seed for noise */
  seed: z.number().int().default(1),
});
export type PatternLayer = z.infer<typeof PatternLayer>;

/**
 * Live widget layers: drawn by the renderer using `time` and `data` from RenderOptions.
 * Used by hosted OBS browser sources and stream screens with countdowns.
 */
export const WidgetLayer = LayerBase.extend({
  type: z.literal('widget'),
  widget: z.enum(['countdown', 'clock', 'session-timer', 'rotator', 'ticker', 'goal-bar', 'label', 'prompt']),
  /** text styling shared by all widgets */
  fontFamily: dyn(z.string()),
  fontWeight: z.number().min(100).max(900).default(700),
  fontSize: z.number().min(4).max(1000),
  fill: Fill,
  accent: DynColor.optional(),
  track: DynColor.optional(),
  align: z.enum(['left', 'center', 'right']).default('center'),
  transform: z.enum(['none', 'uppercase', 'lowercase']).default('none'),
  letterSpacing: z.number().default(0),
  stroke: Stroke.optional(),
  /**
   * widget config. Values may be literals or {ref}.
   *  countdown:     { target: ISO datetime | {ref}, format: 'mm:ss'|'hh:mm:ss'|'auto', endText }
   *  clock:         { format: '12h'|'24h', timezone? }
   *  session-timer: { startedAt?: ISO, format }
   *  rotator:       { items: string[] | {ref}, intervalMs, transition: 'fade'|'slide' }
   *  ticker:        { items: string[] | {ref}, speed: px/s, separator }
   *  goal-bar:      { label, current: number|{ref}, target: number|{ref}, showNumbers }
   *  label:         { text } (static text that can be swapped by data at runtime)
   *  prompt:        { items: string[] | {ref}, intervalMs, transition, topic?, customTopic? } — rotates chat
   *                 questions; live AI questions arrive via data.promptItems and replace `items`
   */
  config: z.record(z.string(), z.unknown()).default({}),
});
export type WidgetLayer = z.infer<typeof WidgetLayer>;

/**
 * Curated effect layers: rich browser-only visuals (WebGL / three.js / procedural canvas)
 * drawn by first-party runtime modules in the web app — never arbitrary code in the document.
 * Each registered effect also ships a static 2D fallback that the shared renderer draws for
 * server exports, previews, and browsers without WebGL. `effect` must name a registry entry.
 */
export const EffectName = z.enum(['paper-crumple']);
export type EffectName = z.infer<typeof EffectName>;

export const EffectLayer = LayerBase.extend({
  type: z.literal('effect'),
  effect: EffectName,
  /**
   * effect config. Values may be literals or {ref}.
   *  paper-crumple: { intensity: 0..1 (displacement strength), fps: 4..24 (stop-motion step rate),
   *                   tint: Color (paper color), seed: int }
   */
  config: z.record(z.string(), z.unknown()).default({}),
});
export type EffectLayer = z.infer<typeof EffectLayer>;

export const Layer = z.discriminatedUnion('type', [TextLayer, ImageLayer, ShapeLayer, VectorLayer, PatternLayer, WidgetLayer, EffectLayer]);
export type Layer = z.infer<typeof Layer>;
export type LayerType = Layer['type'];

/* ------------------------------------------------------------------ fields */

/**
 * Brand Vault bindings: when a project has brand sync on and the user has not
 * overridden the field, the value comes from the user's brand profile.
 */
export const BrandBinding = z.enum([
  'brand.name',
  'brand.handle',
  'brand.tagline',
  'brand.logo',
  'brand.avatar',
  'brand.colors.primary',
  'brand.colors.secondary',
  'brand.colors.accent',
  'brand.colors.background',
  'brand.colors.text',
  'brand.fonts.display',
  'brand.fonts.body',
  'brand.socials.twitch',
  'brand.socials.youtube',
  'brand.socials.kick',
  'brand.socials.tiktok',
  'brand.socials.x',
  'brand.socials.instagram',
  'brand.socials.discord',
  'brand.socials.website',
  /** newline-joined list of "platform: handle" for rotators */
  'brand.socials.list',
  'brand.schedule',
]);
export type BrandBinding = z.infer<typeof BrandBinding>;

export const FieldType = z.enum(['text', 'longtext', 'color', 'image', 'font', 'number', 'toggle', 'select', 'datetime', 'list']);
export type FieldType = z.infer<typeof FieldType>;

export const Field = z.object({
  key: z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/),
  label: z.string().max(60),
  type: FieldType,
  default: z.unknown().optional(),
  bind: BrandBinding.optional(),
  group: z.enum(['content', 'brand', 'style', 'media', 'widget']).default('content'),
  help: z.string().max(200).optional(),
  maxLength: z.number().int().optional(),
  min: z.number().optional(),
  max: z.number().optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  /** for 'select': per-option overrides of other field defaults, e.g. stream screen type → headline */
  optionPresets: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
});
export type Field = z.infer<typeof Field>;

/* ------------------------------------------------------------------ template */

export const TemplateKind = z.enum([
  'thumbnail',
  'stream-screen',
  'closing-card',
  'overlay',
  'webcam-frame',
  'alert',
  'panel',
  'social-banner',
  'social-post',
  'widget',
  'media-kit',
  'rate-card',
  'pitch-deck',
  'resume',
  'content-calendar',
  'report',
]);
export type TemplateKind = z.infer<typeof TemplateKind>;

export const StyleKey = z.enum([
  'tactical',
  'minimalist',
  'cyberpunk',
  'retro-arcade',
  'competitive-fps',
  'japanese-streetwear',
  'vaporwave',
  'clean-professional',
  'cozy',
  'dark-editorial',
  'scrapbook',
  'comic-book',
  'hand-drawn',
  'paint',
  'fireplace-ghost',
  'technical-difficulties',
  'the-aquarium',
  'motel-after-midnight',
]);
export type StyleKey = z.infer<typeof StyleKey>;

export const ExportFormat = z.enum(['png', 'jpg', 'webp', 'pdf', 'webm', 'browser-source']);
export type ExportFormat = z.infer<typeof ExportFormat>;

export const Artboard = z.object({
  id: z.string().min(1).max(40),
  label: z.string().max(60),
  width: z.number().int().min(16).max(8192),
  height: z.number().int().min(16).max(8192),
  /** e.g. '16:9' */
  aspect: z.string().max(10),
  /** platform hints for UI, e.g. ['youtube'] */
  platforms: z.array(z.string()).default([]),
  background: Fill.optional(),
  /** transparent artboards export with alpha (overlays, webcam frames, alerts) */
  transparent: z.boolean().default(false),
  /** edge darkening drawn over everything (ignored on transparent artboards) */
  vignette: Vignette.optional(),
  /** film grain drawn over everything, last (ignored on transparent artboards) */
  texture: Texture.optional(),
  layers: z.array(Layer).max(300),
  /** total animation timeline length in ms (for animated exports) */
  durationMs: z.number().int().min(0).max(60000).default(0),
  /** regions the UI shows as guides, e.g. YouTube timestamp badge, OBS webcam hole */
  guides: z
    .array(z.object({ label: z.string(), x: z.number(), y: z.number(), width: z.number(), height: z.number(), kind: z.enum(['safe-area', 'obscured', 'webcam', 'chat', 'note']) }))
    .default([]),
});
export type Artboard = z.infer<typeof Artboard>;

export const License = z.object({
  tier: z.enum(['free', 'premium']),
  /** standard: personal & monetized creator use; extended: client work / resale of designs made with it */
  type: z.enum(['standard', 'extended']).default('standard'),
  commercialUse: z.boolean().default(true),
  attributionRequired: z.boolean().default(false),
  notes: z.string().max(500).optional(),
});

export const Template = z.object({
  schemaVersion: z.literal(TEMPLATE_SCHEMA_VERSION),
  /** stable slug id, e.g. 'thumb-tactical-breach' */
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,80}$/),
  version: z.number().int().min(1),
  kind: TemplateKind,
  name: z.string().max(80),
  description: z.string().max(600).default(''),
  style: StyleKey,
  tags: z.array(z.string()).default([]),
  fields: z.array(Field).default([]),
  artboards: z.array(Artboard).min(1).max(12),
  /** fonts used (families) — validated against the font registry */
  fonts: z.array(z.string()).default([]),
  /** additional static asset paths the template depends on (relative to /template-assets) */
  assets: z.array(z.string()).default([]),
  license: License,
  exportFormats: z.array(ExportFormat).default(['png', 'jpg']),
  /** largest export multiplier allowed (cost control) */
  maxExportScale: z.number().min(1).max(4).default(2),
  /** may be inherited from brand vault automatically */
  brandAware: z.boolean().default(true),
});
export type Template = z.infer<typeof Template>;
export type TemplateInput = z.input<typeof Template>;

export function parseTemplate(json: unknown): Template {
  return Template.parse(json);
}

export function safeParseTemplate(json: unknown) {
  return Template.safeParse(json);
}
