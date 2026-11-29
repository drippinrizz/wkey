import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  parseTemplate,
  resolveArtboard,
  visibleWhenKey,
  isKnownFont,
  STREAM_SCREEN_TYPES,
  CATEGORIES,
  DOCUMENT_KINDS,
  KIND_LABELS,
  STYLES,
  STYLE_MAP,
  TemplateKind,
  type BrandProfile,
  type Template,
} from '@wkey/templates';
import { CATALOG, TEMPLATE_SOURCES } from '@wkey/templates/catalog';
import { registerNodeFonts, renderToBuffer } from '@wkey/renderer/node';

const ROOT = path.resolve(__dirname, '../../..');
const PUBLIC = path.join(ROOT, 'apps/web/public');
const { templates, products } = CATALOG;

/**
 * Copy rules from docs/DESIGN.md that a test can check: no em dashes, no hype words, no "X, not Y",
 * no gaming puns in shop copy. Applies to names, descriptions, labels and SEO text, never to design text.
 */
const HYPE = /\b(premium|pro|epic|elevate[sd]?|unleash(es|ed)?|seamless(ly)?|effortless(ly)?|next-level|stunning|ultimate|level up|game-?changing|vibes?|insane|amazing|awesome|boost|supercharge)\b/i;
const PUNS = /\b(earn the click|paid-for|insert-coin energy|respawn|out of bounds|control room|the drop)\b/i;
const NOT_Y = /,\s*not\s|\bnot just\b|\bnot only\b|\bit['’]s not\b/i;
function expectPlainCopy(copy: string, where: string) {
  expect(copy, `${where}: em dash`).not.toContain('—');
  expect(copy, `${where}: hype word`).not.toMatch(HYPE);
  expect(copy, `${where}: pun`).not.toMatch(PUNS);
  expect(copy, `${where}: "X, not Y"`).not.toMatch(NOT_Y);
  expect(copy, `${where}: "(Free)"`).not.toMatch(/\(free\)/i);
}
/** Words that keep a capital letter inside a sentence-case name. */
const PROPER_NOUNS = ['FPS', 'Twitch', 'YouTube', 'OBS', 'BRB', 'X', 'Kick', 'TikTok'];

/** walk any JSON value, calling fn on every object */
function walk(v: unknown, fn: (o: Record<string, unknown>) => void) {
  if (Array.isArray(v)) v.forEach((x) => walk(x, fn));
  else if (v && typeof v === 'object') {
    fn(v as Record<string, unknown>);
    Object.values(v as object).forEach((x) => walk(x, fn));
  }
}

const SAMPLE_BRAND = {
  name: 'Night Owl',
  handle: 'nightowl',
  tagline: 'Late-night tactical shooters & chill',
  logoUrl: '/template-assets/samples/logo-nightowl.png',
  avatarUrl: '/template-assets/samples/avatar-nightowl.png',
  colors: { primary: '#FF00AA', secondary: '#FFFFFF', accent: '#00AAFF', background: '#101010', text: '#FAFAFA' },
  fonts: { display: 'Anton', body: 'Inter Tight' },
  socials: { twitch: 'nightowl', youtube: '@nightowl', kick: '', tiktok: '', x: '@nightowl', instagram: '', discord: '', website: '' },
  schedule: 'MON · WED · FRI — 8PM ET',
} as BrandProfile;

describe('catalog templates', () => {
  it('has a healthy catalog', () => {
    // strategy range: wide enough to browse, small enough to curate (14 styles × ~6 + business + widgets)
    expect(templates.length).toBeGreaterThanOrEqual(80);
    expect(templates.length).toBeLessThanOrEqual(140);
  });

  it('every template parses and nothing is silently stripped', () => {
    for (const raw of TEMPLATE_SOURCES) {
      const t = parseTemplate(raw);
      for (const [ai, ab] of (raw.artboards as { layers: Record<string, unknown>[] }[]).entries()) {
        ab.layers.forEach((layer, li) => {
          const parsed = t.artboards[ai].layers[li] as Record<string, unknown>;
          for (const k of Object.keys(layer)) if (layer[k] !== undefined) expect(parsed, `${t.id} layer ${String(layer.id)} prop "${k}"`).toHaveProperty(k);
        });
      }
    }
  });

  it('ids are unique and layer ids are unique per artboard', () => {
    const ids = templates.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const t of templates)
      for (const ab of t.artboards) {
        const lids = ab.layers.map((l) => l.id);
        expect(new Set(lids).size, `${t.id}/${ab.id}`).toBe(lids.length);
        expect(ab.layers.length, `${t.id}/${ab.id} layer count`).toBeLessThan(60);
      }
  });

  it('every {ref}, {{key}} and visibleWhen key is a field', () => {
    for (const t of templates) {
      const keys = new Set(t.fields.map((f) => f.key));
      walk(t.artboards, (o) => {
        if (typeof o.ref === 'string' && Object.keys(o).length === 1) expect(keys.has(o.ref), `${t.id}: ref ${o.ref}`).toBe(true);
        for (const v of Object.values(o)) {
          if (typeof v !== 'string') continue;
          for (const m of v.matchAll(/\{\{\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g)) expect(keys.has(m[1]), `${t.id}: {{${m[1]}}}`).toBe(true);
        }
        if (typeof o.visibleWhen === 'string') expect(keys.has(visibleWhenKey(o.visibleWhen)), `${t.id}: visibleWhen ${o.visibleWhen}`).toBe(true);
      });
      // optionPresets only set existing fields, for existing options
      for (const f of t.fields) {
        if (!f.optionPresets) continue;
        const values = new Set((f.options ?? []).map((o) => o.value));
        for (const [opt, preset] of Object.entries(f.optionPresets)) {
          expect(values.has(opt), `${t.id}: preset for unknown option ${opt}`).toBe(true);
          for (const k of Object.keys(preset)) expect(keys.has(k), `${t.id}: preset sets unknown field ${k}`).toBe(true);
        }
      }
    }
  });

  it('only uses registry fonts', () => {
    for (const t of templates) {
      for (const f of t.fonts) expect(isKnownFont(f), `${t.id}: font ${f}`).toBe(true);
      for (const f of t.fields) if (f.type === 'font') expect(isKnownFont(String(f.default)), `${t.id}: font field ${f.key}`).toBe(true);
      walk(t.artboards, (o) => {
        if (typeof o.fontFamily === 'string') expect(isKnownFont(o.fontFamily), `${t.id}: ${o.fontFamily}`).toBe(true);
      });
    }
  });

  it('select defaults are valid options', () => {
    for (const t of templates)
      for (const f of t.fields.filter((x) => x.type === 'select')) {
        const values = (f.options ?? []).map((o) => o.value);
        expect(values, `${t.id}: ${f.key}`).toContain(f.default);
      }
  });

  it('only references bundled static assets', () => {
    for (const t of templates) {
      const srcs = new Set<string>();
      for (const f of t.fields) if (f.type === 'image' && typeof f.default === 'string' && f.default) srcs.add(f.default);
      walk(t.artboards, (o) => {
        if (o.type === 'image' && typeof o.src === 'string' && o.src) srcs.add(o.src);
      });
      for (const s of srcs) {
        expect(s.startsWith('/template-assets/'), `${t.id}: ${s}`).toBe(true);
        expect(fs.existsSync(path.join(PUBLIC, s)), `${t.id}: missing ${s}`).toBe(true);
      }
      for (const a of t.assets) expect(fs.existsSync(path.join(PUBLIC, 'template-assets', a)), `${t.id}: asset ${a}`).toBe(true);
    }
  });

  it('follows the per-kind contracts', () => {
    const screenValues = STREAM_SCREEN_TYPES.map((s) => s.value).sort();
    for (const t of templates) {
      const ab = t.artboards;
      switch (t.kind) {
        case 'thumbnail':
          expect([ab[0].width, ab[0].height]).toEqual([1280, 720]);
          expect(ab[0].guides.some((g) => g.kind === 'obscured'), t.id).toBe(true);
          break;
        case 'stream-screen': {
          expect([ab[0].width, ab[0].height]).toEqual([1920, 1080]);
          // a full set covers all six screens; a painted scene may be one or a few of them
          const screen = t.fields.find((f) => f.key === 'screen')!;
          expect(screen.type).toBe('select');
          const opts = (screen.options ?? []).map((o) => o.value);
          expect(opts.length, t.id).toBeGreaterThan(0);
          for (const v of opts) expect(screenValues, `${t.id}: screen ${v}`).toContain(v);
          expect(Object.keys(screen.optionPresets ?? {}).sort()).toEqual([...opts].sort());
          const cd = ab[0].layers.find((l) => l.type === 'widget' && l.widget === 'countdown');
          expect(cd?.visibleWhen, t.id).toBe('showCountdown');
          expect(ab[0].layers.some((l) => l.type === 'widget' && l.widget === 'rotator' && JSON.stringify(l.config).includes('"socials"')), t.id).toBe(true);
          expect(t.fields.find((f) => f.key === 'socials')?.bind).toBe('brand.socials.list');
          break;
        }
        case 'closing-card':
          expect(ab.map((a) => a.id)).toEqual(['landscape', 'vertical', 'square']);
          expect(ab.map((a) => [a.width, a.height])).toEqual([
            [1920, 1080],
            [1080, 1920],
            [1080, 1080],
          ]);
          for (const a of ab) {
            expect(a.durationMs, `${t.id}/${a.id}`).toBeGreaterThanOrEqual(5000);
            expect(a.durationMs, `${t.id}/${a.id}`).toBeLessThanOrEqual(8000);
            expect(a.layers.some((l) => l.animation), `${t.id}/${a.id} animates`).toBe(true);
          }
          break;
        case 'overlay':
        case 'webcam-frame':
          expect([ab[0].width, ab[0].height]).toEqual([1920, 1080]);
          expect(ab[0].transparent).toBe(true);
          expect(ab[0].guides.some((g) => g.kind === 'webcam'), t.id).toBe(true);
          break;
        case 'social-banner': {
          expect(ab.map((a) => [a.id, a.width, a.height])).toEqual([
            ['twitch', 1200, 480],
            ['youtube', 2560, 1440],
            ['x', 1500, 500],
          ]);
          const safe = ab[1].guides.find((g) => g.kind === 'safe-area')!;
          expect([safe.width, safe.height, safe.x + safe.width / 2, Math.round(safe.y + safe.height / 2)]).toEqual([1546, 423, 1280, 720]);
          break;
        }
        case 'panel': {
          expect([ab[0].width, ab[0].height]).toEqual([320, 100]);
          const label = t.fields.find((f) => f.key === 'label')!;
          expect((label.options ?? []).map((o) => o.value)).toEqual(['ABOUT', 'SCHEDULE', 'RULES', 'DONATE', 'SETUP', 'DISCORD', 'SPONSORS']);
          break;
        }
        case 'pitch-deck': {
          // slide decks are 1920×1080; proposals are US Letter pages
          const slides = ab.every((a) => a.width === 1920 && a.height === 1080);
          const letter = ab.every((a) => a.width === 1275 && a.height === 1650);
          expect(slides || letter, `${t.id} sizes`).toBe(true);
          if (slides) expect(ab.length, `${t.id} slide count`).toBeGreaterThanOrEqual(6);
          else expect(ab.length, `${t.id} page count`).toBeGreaterThanOrEqual(2);
          expect(ab.length).toBeLessThanOrEqual(8);
          break;
        }
        case 'rate-card':
          expect(ab.map((a) => [a.id, a.width, a.height])).toEqual([
            ['social', 1080, 1350],
            ['letter', 1275, 1650],
          ]);
          break;
        case 'media-kit':
        case 'resume':
          expect(ab.map((a) => [a.width, a.height])).toEqual([[1275, 1650]]);
          break;
        case 'content-calendar':
          expect(ab.map((a) => [a.id, a.width, a.height])).toEqual([
            ['month', 1920, 1080],
            ['week', 1080, 1920],
          ]);
          break;
        case 'report':
          expect(ab.every((a) => a.width === 1920 && a.height === 1080), t.id).toBe(true);
          expect(ab.length).toBeGreaterThanOrEqual(3);
          expect(ab.length).toBeLessThanOrEqual(4);
          break;
        case 'widget': {
          expect(ab.length, t.id).toBe(1);
          expect(ab[0].transparent, t.id).toBe(true);
          expect(ab[0].width * ab[0].height, `${t.id} source size`).toBeLessThanOrEqual(1920 * 200);
          expect(ab[0].layers.some((l) => l.type === 'widget'), `${t.id} has a live widget`).toBe(true);
          expect(t.exportFormats).toContain('browser-source');
          break;
        }
      }
      if (DOCUMENT_KINDS.includes(t.kind)) expect(t.exportFormats, `${t.id} pdf`).toContain('pdf');
    }
  });

  it('keeps decoration locked and content editable', () => {
    for (const t of templates)
      for (const ab of t.artboards)
        for (const l of ab.layers) {
          if (l.type === 'shape' || l.type === 'pattern' || l.type === 'vector') expect(l.locked, `${t.id}/${l.id}`).toBe(true);
          if (l.type === 'image') expect(l.locked, `${t.id}/${l.id}`).toBe(false);
        }
  });

  it('binds brand identity', () => {
    for (const t of templates) {
      const binds = new Set(t.fields.map((f) => f.bind).filter(Boolean));
      expect(binds.has('brand.colors.primary'), `${t.id} primary`).toBe(true);
      if (t.kind !== 'thumbnail' && t.kind !== 'panel') {
        const identity = ['brand.handle', 'brand.name'].some((b) => binds.has(b as never));
        expect(identity, `${t.id} handle/name`).toBe(true);
      }
    }
  });

  it('never ships invented numbers in business documents', () => {
    // stats, prices and KPI values are fields whose defaults are obvious placeholders (no digit 1–9),
    // number fields (bar charts, audience shares) start at zero, and no literal copy reads as a figure
    const claim = /(\$\s?[1-9])|([1-9][\d.,]*\s?(K|M|%)(?![a-z]))/;
    for (const t of templates.filter((x) => DOCUMENT_KINDS.includes(x.kind))) {
      for (const f of t.fields) {
        const numeric = /^stat\d+Value$/.test(f.key) || /price/i.test(f.key);
        if (numeric) expect(String(f.default), `${t.id}: ${f.key} default`).not.toMatch(/[1-9]/);
        if (f.type === 'number') expect(f.default, `${t.id}: ${f.key} default`).toBe(0);
        if (typeof f.default === 'string') expect(f.default, `${t.id}: ${f.key}`).not.toMatch(claim);
      }
      walk(t.artboards, (o) => {
        if (o.type === 'text' && typeof o.text === 'string') expect(o.text, `${t.id}: ${String(o.id)}`).not.toMatch(claim);
      });
      // every stat block carries a source line
      if (t.fields.some((f) => /^stat\d+Value$/.test(f.key))) {
        const text = JSON.stringify(t.artboards);
        expect(text.includes('{{statsSource}}') || text.includes('statsSource'), `${t.id} source line`).toBe(true);
      }
    }
  });

  it('keeps template names, descriptions and field copy plain', () => {
    // design text (layer text, field defaults) is product content and may use any style; this checks the UI copy around it
    for (const t of templates) {
      const copy = [t.name, t.description, ...t.tags, ...t.fields.flatMap((f) => [f.label, f.help ?? '', ...(f.options ?? []).map((o) => o.label)])].join(' \n ');
      expectPlainCopy(copy, t.id);
      expect(t.name, t.id).not.toMatch(/\bfree\b|[·:]/i);
    }
  });

  it('keeps styles, kinds and categories plain and in sentence case', () => {
    for (const s of STYLES) {
      expectPlainCopy(`${s.name} ${s.blurb}`, s.key);
      for (const w of s.name.split(/\s+/).slice(1)) if (/^[A-Z]/.test(w)) expect(PROPER_NOUNS, s.name).toContain(w);
    }
    for (const [k, label] of Object.entries(KIND_LABELS)) {
      expectPlainCopy(label, k);
      for (const w of label.split(/\s+/).slice(1)) if (/^[A-Z]/.test(w)) expect(PROPER_NOUNS, label).toContain(w);
    }
    for (const c of CATEGORIES) expectPlainCopy(`${c.name} ${c.tagline} ${c.seoTitle} ${c.seoDescription}`, c.slug);
  });

  it('has at least one free template per kind', () => {
    const kinds = new Set(templates.map((t) => t.kind));
    // business documents share two free entry points (see below) instead of one per kind
    for (const k of kinds) if (!DOCUMENT_KINDS.includes(k)) expect(templates.some((t) => t.kind === k && t.license.tier === 'free'), k).toBe(true);
    const free = templates.filter((t) => t.license.tier === 'free');
    expect(free.length).toBeGreaterThanOrEqual(8);
    expect(free.length).toBeLessThanOrEqual(16);
    // business + widgets: a couple of free entry points each, the rest premium
    const biz = templates.filter((t) => DOCUMENT_KINDS.includes(t.kind));
    expect(biz.filter((t) => t.license.tier === 'free').length).toBe(2);
    expect(biz.length).toBeGreaterThanOrEqual(12);
    const widgets = templates.filter((t) => t.kind === 'widget');
    expect(widgets.filter((t) => t.license.tier === 'free').length).toBe(2);
    expect(widgets.length).toBeGreaterThanOrEqual(10);
    expect(TemplateKind.options.filter((k) => kinds.has(k)).length).toBeGreaterThanOrEqual(13);
  });
});

describe('catalog products', () => {
  const ids = new Set(templates.map((t) => t.id));
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const categorySlugs = new Set(CATEGORIES.map((c) => c.slug));

  it('slugs are unique', () => {
    expect(bySlug.size).toBe(products.length);
  });

  it('reference existing templates, products and categories', () => {
    for (const p of products) {
      expect(p.templateIds.length, p.slug).toBeGreaterThan(0);
      for (const id of p.templateIds) expect(ids.has(id), `${p.slug}: ${id}`).toBe(true);
      for (const s of p.bundleOf ?? []) expect(bySlug.has(s), `${p.slug}: bundleOf ${s}`).toBe(true);
      expect(categorySlugs.has(p.category), p.slug).toBe(true);
      expect(p.included.length, p.slug).toBeGreaterThan(0);
      expect(p.seoTitle && p.seoDescription, p.slug).toBeTruthy();
      for (const m of p.media ?? []) expect(m.url.startsWith('/previews/'), `${p.slug}: ${m.url}`).toBe(true);
    }
  });

  it('every template is sold somewhere and free templates have free products', () => {
    for (const t of templates) {
      expect(products.some((p) => p.kind !== 'bundle' && p.templateIds.includes(t.id)), t.id).toBe(true);
      if (t.license.tier === 'free') expect(products.some((p) => p.priceCents === 0 && p.templateIds.includes(t.id)), t.id).toBe(true);
    }
  });

  it('prices bundles as a discount on the sum of their parts', () => {
    for (const p of products.filter((x) => x.kind === 'bundle')) {
      const parts = p.bundleOf!.map((s) => bySlug.get(s)!);
      const sum = parts.reduce((n, x) => n + x.priceCents, 0);
      expect(p.compareAtCents, p.slug).toBe(sum);
      expect(p.priceCents, p.slug).toBeLessThan(sum);
      expect(p.priceCents, p.slug).toBeGreaterThanOrEqual(p.category === 'widgets' ? 1900 : 3900);
      expect(p.priceCents, p.slug).toBeLessThanOrEqual(7900);
      expect(['creator-branding', 'business', 'widgets'], p.slug).toContain(p.category);
      for (const part of parts) expect(part.category, `${p.slug}: ${part.slug}`).toBe(p.category === 'creator-branding' ? part.category : p.category);
      // a bundle unlocks exactly what its parts unlock
      expect(new Set(p.templateIds)).toEqual(new Set(parts.flatMap((x) => x.templateIds)));
    }
  });

  it('keeps copy free of hype words and emoji', () => {
    for (const p of products) {
      const copy = `${p.name} ${p.tagline} ${p.description} ${p.included.join(' ')} ${p.seoTitle} ${p.seoDescription}`;
      expectPlainCopy(copy, p.slug);
      expect(copy, p.slug).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });

  it('names products "<style> <what it is>" in sentence case, without a price in the name', () => {
    for (const p of products) {
      expect(p.name, p.slug).not.toMatch(/\bfree\b/i);
      // after the first word, only proper nouns and acronyms are capitalized
      for (const w of p.name.split(/\s+/).slice(1)) if (/^[A-Z]/.test(w)) expect(PROPER_NOUNS, `${p.slug}: "${w}" in "${p.name}"`).toContain(w);
      if (p.style) expect(p.name.startsWith(STYLE_MAP[p.style].name), `${p.slug}: ${p.name}`).toBe(true);
    }
  });

  it('gives every product its own name, tagline and SEO title', () => {
    for (const key of ['name', 'tagline', 'seoTitle', 'seoDescription'] as const) {
      const values = products.map((p) => p[key]);
      const dupes = values.filter((v, i) => values.indexOf(v) !== i);
      expect(dupes, key).toEqual([]);
    }
  });

  it('keeps SEO titles and descriptions inside search result lengths', () => {
    for (const p of products) {
      expect(p.seoTitle!.length, `${p.slug}: ${p.seoTitle}`).toBeLessThanOrEqual(60);
      expect(p.seoDescription!.length, `${p.slug}: ${p.seoDescription}`).toBeLessThanOrEqual(155);
      expect(p.seoTitle, p.slug).not.toMatch(/\|/);
    }
    for (const c of CATEGORIES) {
      expect(c.seoTitle.length, c.slug).toBeLessThanOrEqual(60);
      expect(c.seoDescription.length, c.slug).toBeLessThanOrEqual(155);
    }
  });

  it('fills the business and widget departments', () => {
    const biz = products.filter((p) => p.category === 'business');
    const wid = products.filter((p) => p.category === 'widgets');
    expect(biz.length).toBeGreaterThanOrEqual(10);
    expect(wid.length).toBeGreaterThanOrEqual(8);
    expect(biz.filter((p) => p.priceCents === 0).length).toBeGreaterThanOrEqual(2);
    expect(wid.filter((p) => p.priceCents === 0).length).toBeGreaterThanOrEqual(2);
    for (const p of biz) {
      expect(p.tool, p.slug).toBe('business');
      for (const id of p.templateIds) expect(DOCUMENT_KINDS, `${p.slug}: ${id}`).toContain(templates.find((t) => t.id === id)!.kind);
    }
    for (const p of wid) {
      expect(p.tool, p.slug).toBe('overlay');
      expect(['obs-widgets', 'obs-browser-source'], p.slug).toContain(p.installGuide);
      for (const id of p.templateIds) expect(templates.find((t) => t.id === id)!.kind, `${p.slug}: ${id}`).toBe('widget');
    }
    const decks = biz.filter((p) => p.templateIds.some((id) => templates.find((t) => t.id === id)!.kind === 'pitch-deck') && p.kind !== 'bundle');
    for (const d of decks) expect(d.priceCents, d.slug).toBeGreaterThanOrEqual(0);
    expect(biz.some((p) => p.slug === 'sponsorship-starter-bundle' && p.kind === 'bundle')).toBe(true);
    expect(wid.some((p) => p.slug === 'all-widgets-bundle' && p.kind === 'bundle')).toBe(true);
  });

  it('features a handful of products', () => {
    const n = products.filter((p) => p.featured).length;
    expect(n).toBeGreaterThanOrEqual(6);
    expect(n).toBeLessThanOrEqual(10);
  });
});

describe('catalog rendering', () => {
  registerNodeFonts(path.join(PUBLIC, 'fonts'));
  const loadImageBytes = async (src: string) => {
    const p = path.normalize(path.join(PUBLIC, src));
    return p.startsWith(PUBLIC) && fs.existsSync(p) ? fs.readFileSync(p) : null;
  };

  const cases: [Template, string, Record<string, unknown>][] = [];
  for (const t of templates)
    for (const ab of t.artboards) {
      const screen = t.fields.find((f) => f.key === 'screen' && f.type === 'select');
      const label = t.fields.find((f) => f.key === 'label' && f.type === 'select');
      const sel = screen ?? label;
      if (sel) for (const o of sel.options ?? []) cases.push([t, ab.id, { [sel.key]: o.value }]);
      else cases.push([t, ab.id, {}]);
    }

  it('renders every artboard and option server-side without errors', async () => {
    const warn = vi.spyOn(console, 'warn');
    for (const [t, artboardId, fields] of cases) {
      for (const brand of [null, SAMPLE_BRAND]) {
        const doc = { schemaVersion: 1 as const, templateId: t.id, templateVersion: t.version, artboardId, brandSync: true, fields, artboards: {} };
        const r = resolveArtboard(t, doc, brand, { artboardId });
        const out = await renderToBuffer(r, { scale: 0.25, format: 'png', now: Date.parse('2026-11-28T20:00:00Z'), time: 2500, loadImageBytes });
        expect(out.buffer.length, `${t.id}/${artboardId}`).toBeGreaterThan(100);
      }
    }
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  }, 240_000);

  it('renders widget templates live at several clock and animation times without warnings', async () => {
    const warn = vi.spyOn(console, 'warn');
    const base = Date.parse('2026-11-28T20:00:00Z');
    for (const t of templates.filter((x) => x.kind === 'widget')) {
      const doc = { schemaVersion: 1 as const, templateId: t.id, templateVersion: t.version, artboardId: t.artboards[0].id, brandSync: true, fields: {}, artboards: {} };
      const r = resolveArtboard(t, doc, SAMPLE_BRAND);
      for (const [time, now] of [
        [0, base],
        [1234, base + 61_000],
        [5000, base + 3_600_000],
        [17_500, base + 86_400_000],
      ]) {
        const out = await renderToBuffer(r, { scale: 0.5, format: 'png', now, time, data: { loadedAt: base, sessionStart: base, goalCurrent: 7 }, loadImageBytes });
        expect(out.buffer.length, `${t.id} @${time}`).toBeGreaterThan(100);
      }
    }
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  }, 120_000);

  it('report bars draw from their number fields', async () => {
    const t = templates.find((x) => x.id === 'report-clean-recap')!;
    const at = async (fields: Record<string, unknown>) => {
      const doc = { schemaVersion: 1 as const, templateId: t.id, templateVersion: t.version, artboardId: 'results', brandSync: true, fields, artboards: {} };
      return (await renderToBuffer(resolveArtboard(t, doc, null, { artboardId: 'results' }), { scale: 0.25, format: 'png', loadImageBytes })).buffer;
    };
    const empty = await at({});
    const full = await at({ bar1: 80, bar2: 40 });
    expect(Buffer.compare(empty, full)).not.toBe(0);
  });
});
