/**
 * Admin input validation + template checks.
 *
 * PURE module (no `server-only`, no DB): imported by admin route handlers AND by admin client
 * components (the template editor runs the very same checks in the browser for instant feedback;
 * the server re-runs them before anything is written).
 */
import { z } from 'zod';
import { FONT_FAMILIES, StyleKey, TOOL_ROUTES, safeParseTemplate, type Template, type ToolKey } from '@wkey/templates';

/* ------------------------------------------------------------------ shared primitives */

export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const TEMPLATE_ID_RE = /^[a-z0-9][a-z0-9-]{2,80}$/;
export const TOOL_KEYS = Object.keys(TOOL_ROUTES) as [ToolKey, ...ToolKey[]];
export const PRODUCT_KINDS = ['template', 'template_pack', 'asset_pack', 'widget', 'document', 'bundle'] as const;
export const PRODUCT_STATUSES = ['draft', 'published', 'archived'] as const;
export const MAX_PRICE_CENTS = 100_000_00;

export const Slug = z
  .string()
  .trim()
  .min(2, 'at least 2 characters')
  .max(80)
  .regex(SLUG_RE, 'lowercase letters, numbers and single dashes (e.g. "neon-overlay-pack")');

export const Uuid = z.uuid();

/** Optional text: '' → null. */
const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

/** "12.99" | "$12" | "1,299.5" → cents. Returns null for blank, NaN for invalid. */
export function parseDollars(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input * 100) : NaN;
  const s = input.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!s) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return NaN;
  const [whole, frac = ''] = s.split('.');
  return Number(whole) * 100 + Number((frac + '00').slice(0, 2));
}

export function centsToDollarInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2);
}

/** Media/image URL: site-relative path or https. Never javascript:/data: etc. */
export const SafeUrl = z
  .string()
  .trim()
  .min(1, 'required')
  .max(500)
  .refine((u) => (u.startsWith('/') && !u.startsWith('//')) || /^https:\/\/[^\s]+$/i.test(u), 'use a site path (/previews/…) or an https:// URL');

/** Safe download filename used inside the storage key. */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? 'file';
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^\w.\-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+/, '')
    .slice(0, 120);
  return cleaned || 'file';
}

/* ------------------------------------------------------------------ products */

export const ProductMediaInput = z.object({
  url: SafeUrl,
  alt: z.string().trim().max(200).default(''),
  kind: z.enum(['image', 'video']).default('image'),
});

export const ProductInput = z
  .object({
    slug: Slug,
    name: z.string().trim().min(1, 'required').max(120),
    tagline: z.string().trim().max(200).default(''),
    description: z.string().max(20000).default(''),
    categoryId: Uuid.nullish().transform((v) => v ?? null),
    kind: z.enum(PRODUCT_KINDS),
    style: StyleKey.nullish().transform((v) => v ?? null),
    priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS),
    compareAtCents: z.number().int().min(0).max(MAX_PRICE_CENTS).nullish().transform((v) => v ?? null),
    status: z.enum(PRODUCT_STATUSES).default('draft'),
    featured: z.boolean().default(false),
    sort: z.number().int().min(-100000).max(100000).default(0),
    platforms: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    included: z.array(z.string().trim().min(1).max(200)).max(60).default([]),
    media: z.array(ProductMediaInput).max(30).default([]),
    tool: z.enum(TOOL_KEYS).nullish().transform((v) => v ?? null),
    installGuide: z
      .string()
      .trim()
      .max(80)
      .nullish()
      .transform((v) => (v ? v : null))
      .refine((v) => v === null || SLUG_RE.test(v), 'guide slug, e.g. "obs-overlay"'),
    licenseType: z.enum(['standard', 'extended']).default('standard'),
    membershipIncluded: z.boolean().default(true),
    seoTitle: optText(120),
    seoDescription: optText(320),
    templateIds: z.array(z.string().regex(TEMPLATE_ID_RE)).max(200).default([]),
    bundleProductIds: z.array(Uuid).max(60).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.compareAtCents !== null && p.compareAtCents <= p.priceCents) {
      ctx.addIssue({ code: 'custom', path: ['compareAtCents'], message: 'compare-at price must be higher than the price (or blank)' });
    }
    if (p.kind !== 'bundle' && p.bundleProductIds.length) {
      ctx.addIssue({ code: 'custom', path: ['bundleProductIds'], message: 'only bundles can include other products' });
    }
    if (p.kind === 'bundle' && p.status === 'published' && p.bundleProductIds.length < 1) {
      ctx.addIssue({ code: 'custom', path: ['bundleProductIds'], message: 'a published bundle needs at least one included product' });
    }
    if (new Set(p.templateIds).size !== p.templateIds.length) ctx.addIssue({ code: 'custom', path: ['templateIds'], message: 'duplicate template' });
    if (new Set(p.bundleProductIds).size !== p.bundleProductIds.length) ctx.addIssue({ code: 'custom', path: ['bundleProductIds'], message: 'duplicate product' });
  });
export type ProductInput = z.infer<typeof ProductInput>;

export const ProductQuickInput = z
  .object({
    featured: z.boolean().optional(),
    sort: z.number().int().min(-100000).max(100000).optional(),
    status: z.enum(PRODUCT_STATUSES).optional(),
  })
  .refine((v) => v.featured !== undefined || v.sort !== undefined || v.status !== undefined, 'nothing to change');

/** SEO length guidance (Google truncates around these). */
export const SEO_HINTS = { title: { ideal: 60, max: 70 }, description: { ideal: 155, max: 170 } };

/* ------------------------------------------------------------------ categories */

export const CategoryInput = z.object({
  slug: Slug,
  name: z.string().trim().min(1, 'required').max(80),
  tagline: z.string().trim().max(200).default(''),
  description: z.string().max(5000).default(''),
  parentId: Uuid.nullish().transform((v) => v ?? null),
  sort: z.number().int().min(-10000).max(10000).default(0),
  seoTitle: optText(120),
  seoDescription: optText(320),
});
export type CategoryInput = z.infer<typeof CategoryInput>;

/* ------------------------------------------------------------------ promo codes */

export const PROMO_CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,31}$/;

const isoDate = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || !Number.isNaN(Date.parse(v)), 'invalid date');

export const PromoInput = z
  .object({
    code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .pipe(z.string().regex(PROMO_CODE_RE, '3–32 chars: A–Z, 0–9, dash, underscore')),
    description: z.string().trim().max(300).default(''),
    kind: z.enum(['percent', 'fixed']),
    /** percent: 1–100; fixed: cents */
    amount: z.number().int().min(1),
    minSubtotalCents: z.number().int().min(0).max(MAX_PRICE_CENTS).default(0),
    maxRedemptions: z.number().int().min(1).max(1_000_000).nullish().transform((v) => v ?? null),
    perUserLimit: z.number().int().min(1).max(1000).default(1),
    productIds: z
      .array(Uuid)
      .max(200)
      .nullish()
      .transform((v) => (v && v.length ? v : null)),
    startsAt: isoDate,
    endsAt: isoDate,
    active: z.boolean().default(true),
  })
  .superRefine((p, ctx) => {
    if (p.kind === 'percent' && p.amount > 100) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'percent must be 1–100' });
    if (p.kind === 'fixed' && p.amount > MAX_PRICE_CENTS) ctx.addIssue({ code: 'custom', path: ['amount'], message: 'amount too large' });
    if (p.startsAt && p.endsAt && Date.parse(p.endsAt) <= Date.parse(p.startsAt)) {
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'end must be after start' });
    }
  });
export type PromoInput = z.infer<typeof PromoInput>;

/** Is a promo currently redeemable (ignoring per-user + subtotal + product rules)? */
export function promoState(p: { active: boolean; startsAt: Date | string | null; endsAt: Date | string | null; maxRedemptions: number | null; redemptions: number }, now = new Date()) {
  const t = now.getTime();
  if (!p.active) return 'inactive' as const;
  if (p.startsAt && new Date(p.startsAt).getTime() > t) return 'scheduled' as const;
  if (p.endsAt && new Date(p.endsAt).getTime() <= t) return 'expired' as const;
  if (p.maxRedemptions !== null && p.redemptions >= p.maxRedemptions) return 'exhausted' as const;
  return 'live' as const;
}

/* ------------------------------------------------------------------ tools */

/** Map a template kind to the studio tool that opens it (for generator usage stats). */
export function kindToTool(kind: string): ToolKey | 'other' {
  switch (kind) {
    case 'thumbnail':
      return 'thumbnail';
    case 'stream-screen':
      return 'stream-screens';
    case 'closing-card':
      return 'closing-cards';
    case 'overlay':
    case 'webcam-frame':
    case 'alert':
      return 'overlay';
    case 'social-banner':
    case 'social-post':
    case 'panel':
      return 'social';
    case 'widget':
      return 'widgets';
    case 'media-kit':
    case 'rate-card':
    case 'pitch-deck':
    case 'resume':
    case 'content-calendar':
    case 'report':
      return 'business';
    default:
      return 'other';
  }
}

/* ------------------------------------------------------------------ template checks */

export interface TemplateIssue {
  level: 'error' | 'warning';
  /** human path, e.g. artboards[0].layers[3].fontFamily */
  path: string;
  message: string;
}

export function formatPath(path: readonly PropertyKey[]): string {
  let out = '';
  for (const seg of path) {
    if (typeof seg === 'number') out += `[${seg}]`;
    else out += out ? `.${String(seg)}` : String(seg);
  }
  return out || '(root)';
}

/** JSON.parse with a line/column for the error. */
export function parseJsonWithLocation(text: string): { ok: true; value: unknown } | { ok: false; message: string; line?: number; column?: number } {
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const lc = /line (\d+) column (\d+)/.exec(msg);
    if (lc) return { ok: false, message: msg, line: Number(lc[1]), column: Number(lc[2]) };
    const pos = /position (\d+)/.exec(msg);
    const at = pos ? Number(pos[1]) : jsonErrorOffset(text);
    if (at !== null) {
      const p = at;
      const before = text.slice(0, p);
      const line = before.split('\n').length;
      const column = p - before.lastIndexOf('\n');
      return { ok: false, message: msg, line, column };
    }
    return { ok: false, message: msg };
  }
}

/**
 * Offset of the first JSON syntax error (engines differ in whether their message has a position).
 * Strict mini-parser; returns null if the text parses.
 */
export function jsonErrorOffset(text: string): number | null {
  let i = 0;
  class Stop extends Error {}
  const fail = (): never => {
    throw new Stop();
  };
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i])) i++;
  };
  const lit = (w: string) => (text.startsWith(w, i) ? (i += w.length) : fail());
  const str = () => {
    i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') {
        i++;
        if (text[i] === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 1, i + 5))) fail();
          i += 4;
        } else if (!'"\\/bfnrt'.includes(text[i] ?? '')) fail();
      } else if (text.charCodeAt(i) < 0x20) fail();
      i++;
    }
    if (text[i] !== '"') fail();
    i++;
  };
  const value = (): void => {
    ws();
    const c = text[i];
    if (c === '{') {
      i++;
      ws();
      if (text[i] === '}') return void i++;
      for (;;) {
        ws();
        if (text[i] !== '"') fail();
        str();
        ws();
        if (text[i] !== ':') fail();
        i++;
        value();
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === '}') return void i++;
        fail();
      }
    }
    if (c === '[') {
      i++;
      ws();
      if (text[i] === ']') return void i++;
      for (;;) {
        value();
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === ']') return void i++;
        fail();
      }
    }
    if (c === '"') return str();
    if (c === 't') return void lit('true');
    if (c === 'f') return void lit('false');
    if (c === 'n') return void lit('null');
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) fail();
    i += m![0].length;
  };
  try {
    value();
    ws();
    return i < text.length ? i : null;
  } catch (e) {
    if (e instanceof Stop) return Math.min(i, text.length);
    throw e;
  }
}

const IMAGE_SRC_OK =(s: string) => s === '' || s.startsWith('/template-assets/') || s.startsWith('/previews/') || s.startsWith('asset://');

function isRefObj(v: unknown): v is { ref: string } {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 1 && typeof (v as { ref?: unknown }).ref === 'string';
}

/** Semantic checks zod cannot express: refs → fields, fonts → registry, visibleWhen keys, ids unique, presets. */
export function checkTemplateSemantics(tpl: Template): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  const err = (path: string, message: string) => issues.push({ level: 'error', path, message });
  const warn = (path: string, message: string) => issues.push({ level: 'warning', path, message });
  const fonts = new Set(FONT_FAMILIES.map((f) => f.toLowerCase()));
  const fieldByKey = new Map<string, Template['fields'][number]>();

  tpl.fields.forEach((f, i) => {
    if (fieldByKey.has(f.key)) err(`fields[${i}].key`, `duplicate field key "${f.key}"`);
    fieldByKey.set(f.key, f);
  });

  tpl.fields.forEach((f, i) => {
    const p = `fields[${i}]`;
    if (f.type === 'font' && typeof f.default === 'string' && f.default && !fonts.has(f.default.toLowerCase())) {
      err(`${p}.default`, `font "${f.default}" is not in the font registry`);
    }
    if (f.type === 'select') {
      if (!f.options?.length) err(`${p}.options`, 'select field needs options');
      const values = new Set((f.options ?? []).map((o) => o.value));
      if (f.default !== undefined && f.default !== '' && !values.has(String(f.default))) err(`${p}.default`, `default "${String(f.default)}" is not one of the options`);
      for (const [opt, preset] of Object.entries(f.optionPresets ?? {})) {
        if (!values.has(opt)) err(`${p}.optionPresets.${opt}`, `preset for unknown option "${opt}"`);
        for (const k of Object.keys(preset)) if (!fieldByKey.has(k)) err(`${p}.optionPresets.${opt}.${k}`, `preset sets unknown field "${k}"`);
      }
    } else if (f.optionPresets) warn(`${p}.optionPresets`, 'optionPresets only apply to select fields');
    if (f.type === 'number' && f.min !== undefined && f.max !== undefined && f.min > f.max) err(`${p}.min`, 'min is greater than max');
    if (f.type === 'image' && typeof f.default === 'string' && !IMAGE_SRC_OK(f.default)) {
      warn(`${p}.default`, 'server exports only load /template-assets/…, /previews/… or asset:// images');
    }
  });

  tpl.fonts.forEach((fam, i) => {
    if (!fonts.has(fam.toLowerCase())) err(`fonts[${i}]`, `font "${fam}" is not in the font registry`);
  });
  const declared = new Set(tpl.fonts.map((f) => f.toLowerCase()));
  const usedFonts = new Map<string, string>();

  const walk = (value: unknown, path: string) => {
    if (isRefObj(value)) {
      if (!fieldByKey.has(value.ref)) err(path, `ref "${value.ref}" does not match any field key`);
      return;
    }
    if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`));
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) walk(v, path ? `${path}.${k}` : k);
  };
  const checkInterp = (text: string, path: string) => {
    for (const m of text.matchAll(/\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g)) {
      if (!fieldByKey.has(m[1])) err(path, `{{${m[1]}}} does not match any field key`);
    }
  };

  const artboardIds = new Set<string>();
  tpl.artboards.forEach((ab, ai) => {
    const ap = `artboards[${ai}]`;
    if (artboardIds.has(ab.id)) err(`${ap}.id`, `duplicate artboard id "${ab.id}"`);
    artboardIds.add(ab.id);
    if (ab.background !== undefined) walk(ab.background, `${ap}.background`);
    const layerIds = new Set<string>();
    ab.layers.forEach((layer, li) => {
      const lp = `${ap}.layers[${li}]`;
      if (layerIds.has(layer.id)) err(`${lp}.id`, `duplicate layer id "${layer.id}" in artboard "${ab.id}"`);
      layerIds.add(layer.id);
      if (layer.id.startsWith('u_')) err(`${lp}.id`, 'layer ids starting with "u_" are reserved for user-added layers');
      if (layer.visibleWhen) {
        const key = layer.visibleWhen.replace(/^!/, '');
        const f = fieldByKey.get(key);
        if (!f) err(`${lp}.visibleWhen`, `visibleWhen key "${key}" does not match any field`);
        else if (f.type !== 'toggle' && f.type !== 'list' && f.type !== 'text' && f.type !== 'image') warn(`${lp}.visibleWhen`, `visibleWhen uses ${f.type} field "${key}" (toggle expected)`);
      }
      walk(layer, lp);
      if (layer.type === 'text') checkInterp(layer.text, `${lp}.text`);
      if (layer.type === 'widget') {
        for (const [k, v] of Object.entries(layer.config)) if (typeof v === 'string') checkInterp(v, `${lp}.config.${k}`);
      }
      if ((layer.type === 'text' || layer.type === 'widget') && typeof layer.fontFamily === 'string') {
        usedFonts.set(layer.fontFamily.toLowerCase(), layer.fontFamily);
        if (!fonts.has(layer.fontFamily.toLowerCase())) err(`${lp}.fontFamily`, `font "${layer.fontFamily}" is not in the font registry`);
      }
      if (layer.type === 'image' && typeof layer.src === 'string' && !IMAGE_SRC_OK(layer.src)) {
        warn(`${lp}.src`, 'server exports only load /template-assets/…, /previews/… or asset:// images');
      }
      if (layer.x > ab.width || layer.y > ab.height || layer.x + layer.width < 0 || layer.y + layer.height < 0) {
        warn(lp, `layer "${layer.id}" is entirely outside the artboard`);
      }
    });
    if (tpl.exportFormats.includes('webm') && ab.durationMs === 0) warn(`${ap}.durationMs`, 'webm export listed but the artboard has no animation timeline');
  });

  for (const [lower, name] of usedFonts) if (declared.size && !declared.has(lower) && fonts.has(lower)) warn('fonts', `font "${name}" is used but not listed in "fonts"`);
  return issues;
}

export interface TemplateValidation {
  ok: boolean;
  template: Template | null;
  issues: TemplateIssue[];
}

/** Full validation: JSON value → zod schema → semantic checks. `ok` = no errors (warnings allowed). */
export function validateTemplateDefinition(value: unknown): TemplateValidation {
  const parsed = safeParseTemplate(value);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ level: 'error' as const, path: formatPath(i.path), message: i.message }));
    return { ok: false, template: null, issues: dedupeIssues(issues) };
  }
  const issues = checkTemplateSemantics(parsed.data);
  return { ok: !issues.some((i) => i.level === 'error'), template: parsed.data, issues };
}

function dedupeIssues(list: TemplateIssue[]) {
  const seen = new Set<string>();
  return list.filter((i) => {
    const k = `${i.path}|${i.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Deterministic JSON (sorted keys) to compare template definitions. */
export function stableStringify(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stableStringify((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

export function sameDefinition(a: unknown, b: unknown): boolean {
  return stableStringify(a) === stableStringify(b);
}
