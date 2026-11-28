/**
 * Business document kit: themes + typographic primitives shared by sponsorship decks, rate cards,
 * media kit one-pagers, résumés, proposals, calendars and analytics reports.
 *
 * A DocTheme carries a style's palette, type system and decoration. Layout builders (deck.ts, pages.ts,
 * calendar.ts, report.ts) only talk to the theme, so one carefully spaced layout reads natively in
 * several styles while each style keeps its own details (hairlines, brackets, neon, paper, cards).
 *
 * HONESTY RULE: business templates never ship numbers that read as real claims. Every audience stat,
 * price or result is a field whose default is an obvious placeholder ("00K", "0.0%", "$0,000", "—"),
 * enforced by packages/templates/test/catalog.test.ts.
 */
import { F, SAMPLE, alpha, brandField, image, rect, ref, styleFields, text, vec, type Box, type Dyn, type Obj, type StyleKit } from '../kit';
import type { StyleKey } from '../../schema';

export const LETTER = { w: 1275, h: 1650 } as const;
export const SLIDE = { w: 1920, h: 1080 } as const;

export type PageRole = 'cover' | 'content' | 'closing';

export interface DocTheme {
  key: StyleKey;
  /** id fragment, e.g. 'clean' → deck-clean-… */
  short: string;
  /** style display name */
  name: string;
  kit: StyleKit;
  dark: boolean;
  /** muted text (captions, labels) */
  muted: string;
  /** hairline rules */
  hair: string;
  /** card / panel surface */
  panel: string;
  /** text on panels */
  panelInk: Dyn<string>;
  /** text drawn on a primary-colored plate */
  onPrimary: string;
  /** primary used as text on the page surface (falls back to ink where primary is too light) */
  primaryText: Dyn<string>;
  /** display face */
  displayWeight: number;
  displayCase: 'none' | 'uppercase';
  displayTrack: number;
  displayItalic: boolean;
  /** big numerals */
  numeral: Dyn<string>;
  numeralWeight: number;
  numeralTrack: number;
  body: string;
  bodyWeight: number;
  bodyStrong: number;
  label: string;
  labelWeight: number;
  labelTrack: number;
  radius: number;
  cardStroke?: Obj;
  cardShadow?: Obj;
  /** subtle raised edge light on cards (light/paper themes only — keep dark themes to shadow+stroke) */
  cardBevel?: Obj;
  /** board-level filmic depth (vignette + grain) spread into opaque artboard opts via boardDepth() */
  depth?: { vignette?: Obj; texture?: Obj };
  photoFilters?: Obj;
  /** default creator photo + partner logo for this surface */
  photo: string;
  partnerLogo: string;
  /** page backdrop (locked decoration under content) */
  backdrop: (w: number, h: number, role: PageRole) => Obj[];
  /** finishing layer drawn above everything (grain, scanlines) */
  finish?: (w: number, h: number) => Obj[];
  /** marker drawn before section kickers (x, y = left/middle of the label) */
  marker: (x: number, y: number, size: number) => Obj[];
}

export const D = ref('displayFont');

/* ------------------------------------------------------------------ fields */

/** Brand identity fields every business document binds (the Brand Vault restyles them). */
export function identityFields(th: DocTheme, o: { photo?: boolean; tagline?: string } = {}): Obj[] {
  return [
    brandField.name('Your Name'),
    brandField.handle(),
    brandField.tagline(o.tagline ?? 'Live gameplay, honest reviews and a community that shows up.'),
    brandField.logo(),
    brandField.avatar(),
    brandField.socials(),
    F.text('email', 'Business email', 'partners@yourname.com', { group: 'brand', maxLength: 80, help: 'Where brands should reply.' }),
    F.text('website', 'Website', 'yourname.com', { bind: 'brand.socials.website', group: 'brand', maxLength: 80 }),
    ...(o.photo === false ? [] : [F.image('photo', 'Creator photo', th.photo, { help: 'A portrait or a still from your stream.' })]),
  ];
}

export function colorFields(th: DocTheme): Obj[] {
  return styleFields(th.kit, ['primary', 'accent', 'bg', 'ink', 'displayFont']);
}

/** Audience number. Default is a visible placeholder; the creator types their real figure. */
export function statField(n: number, label: string, placeholder = '00K', o: { help?: string } = {}): Obj[] {
  return [
    F.text(`stat${n}Value`, `${label}: your number`, placeholder, { maxLength: 12, help: o.help ?? 'Copy it from your platform dashboard. Shows a placeholder until you do.' }),
    F.text(`stat${n}Label`, `Stat ${n} label`, label, { maxLength: 36 }),
  ];
}

/** Price field (placeholder default). */
export function priceField(key: string, label: string, placeholder = '$0,000'): Obj {
  return F.text(key, label, placeholder, { maxLength: 16, help: 'Shows a placeholder until you enter your price.' });
}

/** Where the numbers come from — printed under every stat block so brands know the source. */
export function sourceFields(): Obj[] {
  return [
    F.text('statsSource', 'Source line', 'Source: platform dashboards', { maxLength: 60 }),
    F.text('statsDate', 'Date of the numbers', 'Updated: month / year', { maxLength: 40 }),
  ];
}

/* ------------------------------------------------------------------ typographic primitives */

export interface TOpts {
  id?: string;
  name?: string;
  size?: number;
  fill?: unknown;
  align?: 'left' | 'center' | 'right';
  valign?: 'top' | 'middle' | 'bottom';
  maxLines?: number;
  lineHeight?: number;
  weight?: number;
  locked?: boolean;
  visibleWhen?: string;
  italic?: boolean;
  letterSpacing?: number;
  font?: unknown;
  transform?: 'none' | 'uppercase' | 'lowercase';
  animation?: Obj;
  shadow?: Obj;
  background?: Obj;
}

const strip = (o: TOpts) => {
  const out: Obj = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
};

/** Small uppercase label (kickers, column heads, captions). Locked unless an id is given. */
export function label(th: DocTheme, b: Box, s: string, o: TOpts = {}): Obj {
  return text(b, s, {
    font: (o.font as string) ?? th.label,
    weight: o.weight ?? th.labelWeight,
    size: o.size ?? 18,
    fill: o.fill ?? th.muted,
    letterSpacing: o.letterSpacing ?? th.labelTrack,
    transform: o.transform ?? 'uppercase',
    maxLines: o.maxLines ?? 1,
    valign: o.valign ?? 'middle',
    align: o.align,
    locked: o.id ? false : true,
    ...strip({ id: o.id, name: o.name, visibleWhen: o.visibleWhen, lineHeight: o.lineHeight, animation: o.animation }),
  });
}

/** Display heading in the theme's face. Editable. */
export function heading(th: DocTheme, b: Box, s: string, o: TOpts & { id: string }): Obj {
  return text(b, s, {
    font: (o.font as string) ?? D,
    weight: o.weight ?? th.displayWeight,
    italic: o.italic ?? th.displayItalic,
    size: o.size ?? 96,
    lineHeight: o.lineHeight ?? 1.0,
    letterSpacing: o.letterSpacing ?? th.displayTrack,
    transform: o.transform ?? th.displayCase,
    fill: o.fill ?? ref('ink'),
    maxLines: o.maxLines ?? 2,
    valign: o.valign ?? 'top',
    align: o.align,
    ...strip({ id: o.id, name: o.name, visibleWhen: o.visibleWhen, shadow: o.shadow, animation: o.animation }),
  });
}

/** Body copy. Editable. */
export function body(th: DocTheme, b: Box, s: string, o: TOpts & { id: string }): Obj {
  return text(b, s, {
    font: (o.font as string) ?? th.body,
    weight: o.weight ?? th.bodyWeight,
    size: o.size ?? 28,
    lineHeight: o.lineHeight ?? 1.4,
    fill: o.fill ?? th.muted,
    maxLines: o.maxLines ?? 8,
    valign: o.valign ?? 'top',
    align: o.align,
    ...strip({ id: o.id, name: o.name, visibleWhen: o.visibleWhen, italic: o.italic, letterSpacing: o.letterSpacing, transform: o.transform }),
  });
}

/** Big numeral (stat values, prices, page numbers). */
export function numeral(th: DocTheme, b: Box, s: string, o: TOpts = {}): Obj {
  return text(b, s, {
    font: (o.font as string) ?? th.numeral,
    weight: o.weight ?? th.numeralWeight,
    size: o.size ?? 120,
    lineHeight: o.lineHeight ?? 1,
    letterSpacing: o.letterSpacing ?? th.numeralTrack,
    fill: o.fill ?? ref('ink'),
    maxLines: 1,
    valign: o.valign ?? 'bottom',
    align: o.align,
    locked: o.id ? false : true,
    ...strip({ id: o.id, name: o.name, visibleWhen: o.visibleWhen, shadow: o.shadow }),
  });
}

/** Section kicker: marker + "01 — About". */
export function kicker(th: DocTheme, x: number, y: number, s: string, o: { size?: number; fill?: unknown; w?: number } = {}): Obj[] {
  const size = o.size ?? 20;
  const m = th.marker(x, y + size * 0.75, size);
  const offset = m.length ? size * 1.5 : 0;
  return [...m, label(th, [x + offset, y, (o.w ?? 900) - offset, size * 1.5], s, { size, fill: o.fill ?? th.primaryText })];
}

/** Rounded / framed card using the theme's panel treatment. */
export function card(th: DocTheme, b: Box, o: { fill?: unknown; radius?: number; stroke?: Obj | null; shadow?: Obj | null; bevel?: Obj | null; visibleWhen?: string } = {}): Obj {
  return rect(b, {
    fill: o.fill ?? th.panel,
    radius: o.radius ?? th.radius,
    ...(o.stroke === null ? {} : th.cardStroke || o.stroke ? { stroke: o.stroke ?? th.cardStroke } : {}),
    ...(o.shadow === null ? {} : th.cardShadow || o.shadow ? { shadow: o.shadow ?? th.cardShadow } : {}),
    ...(o.bevel === null ? {} : th.cardBevel || o.bevel ? { bevel: o.bevel ?? th.cardBevel } : {}),
    ...(o.visibleWhen ? { visibleWhen: o.visibleWhen } : {}),
  });
}

/** Board-level filmic depth (faint vignette + fine grain) for OPAQUE document artboards. Spread into artboard opts. */
export function boardDepth(th: DocTheme): { vignette?: Obj; texture?: Obj } {
  return th.depth ?? {};
}

export const hair = (th: DocTheme, b: Box, o: Obj = {}) => rect(b, { fill: th.hair, ...o });

/** Logo + name lockup used in page headers. */
export function lockup(th: DocTheme, x: number, y: number, h: number, o: { fill?: unknown; w?: number } = {}): Obj[] {
  return [
    image([x, y, h, h], ref('logo'), { id: 'logo', name: 'Logo', fit: 'contain' }),
    text([x + h + h * 0.3, y, (o.w ?? 600) - h * 1.3, h], '{{name}}', { id: 'lockupName', name: 'Name', font: th.label, weight: th.labelWeight, size: h * 0.42, fill: o.fill ?? ref('ink'), letterSpacing: th.labelTrack * 0.5, transform: 'uppercase', maxLines: 1, valign: 'middle' }),
  ];
}

/** Folio: handle on the left, page number on the right. */
export function folio(th: DocTheme, w: number, h: number, page: number, total: number, o: { margin?: number; y?: number; fill?: string; left?: string } = {}): Obj[] {
  const m = o.margin ?? 120;
  const y = o.y ?? h - 70;
  return [
    label(th, [m, y, w / 2 - m, 28], o.left ?? '@{{handle}} · {{website}}', { size: 16, fill: o.fill ?? th.muted }),
    label(th, [w / 2, y, w / 2 - m, 28], `${String(page).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, { size: 16, fill: o.fill ?? th.muted, align: 'right' }),
  ];
}

/** Partner logo tile (placeholder PARTNER logo by default). */
export function partnerTile(th: DocTheme, b: Box, n: number, o: { fill?: unknown; stroke?: Obj | null } = {}): Obj[] {
  const [x, y, w, h] = b;
  const padX = w * 0.16;
  const padY = h * 0.28;
  return [
    card(th, b, { fill: o.fill ?? th.panel, shadow: null, stroke: o.stroke }),
    image([x + padX, y + padY, w - padX * 2, h - padY * 2], ref(`partner${n}`), { id: `partner${n}`, name: `Partner logo ${n}`, fit: 'contain', placeholder: 'Partner logo' }),
  ];
}

export function partnerFields(th: DocTheme, count: number): Obj[] {
  return Array.from({ length: count }, (_, i) => F.image(`partner${i + 1}`, `Partner logo ${i + 1}`, th.partnerLogo, { help: 'Only list brands you have actually worked with. Transparent PNG works best.' }));
}

/** Simple vector glyphs for contact rows (original, generic). */
export const GLYPH = {
  mail: 'M2 5h20v14H2Z M4 7v.4l8 5.6l8-5.6V7Z M4 9.8V17h16V9.8l-8 5.6Z',
  globe: 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20Z M4.1 11h3.9c.1-2.6.7-5 1.7-6.6A8 8 0 0 0 4.1 11Z M10 11h4c-.2-3.1-1-5.5-2-6.8c-1 1.3-1.8 3.7-2 6.8Z M16 11h3.9a8 8 0 0 0-5.6-6.6c1 1.6 1.6 4 1.7 6.6Z M4.1 13a8 8 0 0 0 5.6 6.6c-1-1.6-1.6-4-1.7-6.6Z M10 13c.2 3.1 1 5.5 2 6.8c1-1.3 1.8-3.7 2-6.8Z M16 13c-.1 2.6-.7 5-1.7 6.6a8 8 0 0 0 5.6-6.6Z',
  play: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z M10 8.5v7l6-3.5Z',
  check: 'M9.5 16.6L4.9 12l1.4-1.4l3.2 3.2l8.2-8.2l1.4 1.4Z',
  arrow: 'M4 11h12.2l-5.6-5.6L12 4l8 8l-8 8l-1.4-1.4l5.6-5.6H4Z',
  dot: 'M12 6a6 6 0 1 1 0 12a6 6 0 1 1 0-12Z',
};

export const glyph = (b: Box, d: string, fill: unknown, o: Obj = {}) => vec(b, d, [0, 0, 24, 24], { fill, fillRule: 'evenodd', ...o });

/** Contact block: mail / web / socials rows. */
export function contactRows(th: DocTheme, x: number, y: number, w: number, o: { size?: number; fill?: unknown; iconFill?: unknown; gap?: number } = {}): Obj[] {
  const size = o.size ?? 30;
  const gap = o.gap ?? size * 2;
  const rows: [string, string, string][] = [
    [GLYPH.mail, '{{email}}', 'contactEmail'],
    [GLYPH.globe, '{{website}}', 'contactWeb'],
    [GLYPH.play, '{{socials}}', 'contactSocials'],
  ];
  return rows.flatMap(([g, s, id], i) => [
    glyph([x, y + i * gap + (size * 1.4 - size) / 2, size, size], g, o.iconFill ?? th.primaryText),
    text([x + size * 1.7, y + i * gap, w - size * 1.7, size * 1.4], s, { id, name: id.replace('contact', 'Contact '), font: th.body, weight: th.bodyStrong, size, fill: o.fill ?? ref('ink'), maxLines: 1, valign: 'middle' }),
  ]);
}

/** Avatar disc / frame with optional ring. */
export function avatar(b: Box, o: Obj = {}): Obj {
  return image(b, ref('avatar'), { id: 'avatar', name: 'Avatar', mask: 'circle', ...o });
}

export function photo(th: DocTheme, b: Box, o: Obj = {}): Obj {
  return image(b, ref('photo'), { id: (o.id as string) ?? 'photo', name: (o.name as string) ?? 'Creator photo', ...(th.photoFilters ? { filters: th.photoFilters } : {}), ...o });
}

export { alpha, SAMPLE };
