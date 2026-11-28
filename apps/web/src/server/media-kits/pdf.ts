import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  PDFDocument,
  PDFName,
  PDFString,
  appendBezierCurve,
  clip,
  closePath,
  endPath,
  moveTo,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import { getFont, type BrandProfile } from '@wkey/templates';
import { kitTheme, type KitBrandInput } from '@/lib/media-kit/theme';
import type { KitView } from '@/lib/media-kit/present';
import type { MediaKitLayout } from '@/lib/media-kit/schema';

/**
 * Server-side media kit PDFs with pdf-lib: embedded OFL fonts (real, selectable text), vector shapes,
 * embedded profile image, US Letter, 1–3 pages; plus a single-page rate card.
 */

const W = 612;
const H = 792;
const M = 48;
const MAX_PAGES = 3;

export const FONTS_DIR = path.resolve(process.cwd().endsWith(path.join('apps', 'web')) ? '.' : 'apps/web', 'public', 'fonts');

/* ------------------------------------------------------------------ theme */

interface Theme {
  bg: RGB;
  fg: RGB;
  muted: RGB;
  line: RGB;
  panel: RGB;
  accent: RGB;
  /** readable text on accent fills */
  onAccent: RGB;
  /** accent used for text on this background (falls back to fg when too low-contrast) */
  accentText: RGB;
  headerBand: RGB | null;
  onHeader: RGB;
  headerMuted: RGB;
  displayFile: string;
  displaySize: number;
  displayUpper: boolean;
  bodyFile: string;
  boldFile: string;
  monoFile: string;
}

function hexToRgb(hex: string): RGB {
  const m = /^#?([0-9a-f]{6})/i.exec(hex);
  const n = m ? parseInt(m[1], 16) : 0xc6ff3d;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

/**
 * Font files fontkit cannot embed correctly (Inter Tight's glyf tables and the CJK Dela Gothic One come out
 * with missing glyphs or throw). PDFs fall back to Archivo for these; browsers render them fine.
 */
const PDF_UNSAFE_FONTS = new Set(['Inter Tight', 'Dela Gothic One']);

function fontFile(family: string, weight: number): string | null {
  const f = getFont(family);
  if (!f || PDF_UNSAFE_FONTS.has(f.family)) return null;
  const normal = f.files.filter((x) => x.style === 'normal');
  if (!normal.length) return null;
  return normal.reduce((a, b) => (Math.abs(b.weight - weight) < Math.abs(a.weight - weight) ? b : a)).file;
}

/** The shared web theme (lib/media-kit/theme) converted for pdf-lib, with PDF-safe font files. */
function buildTheme(layout: MediaKitLayout, brand: KitBrandInput): Theme {
  const k = kitTheme(layout, brand);
  return {
    bg: hexToRgb(k.bg),
    fg: hexToRgb(k.fg),
    muted: hexToRgb(k.muted),
    line: hexToRgb(k.line),
    panel: hexToRgb(k.panel),
    accent: hexToRgb(k.accent),
    onAccent: hexToRgb(k.onAccent),
    accentText: hexToRgb(k.accentText),
    headerBand: k.headerBand ? hexToRgb(k.headerBand) : null,
    onHeader: hexToRgb(k.onHeader),
    headerMuted: hexToRgb(k.headerMuted),
    displayFile: fontFile(k.displayFamily, k.displayWeight) ?? 'archivo-800.ttf',
    displaySize: layout === 'dark-editorial' ? 44 : layout === 'minimalist' ? 36 : 34,
    displayUpper: false,
    bodyFile: fontFile(k.bodyFamily, 400) ?? 'archivo-400.ttf',
    boldFile: fontFile(k.bodyFamily, 700) ?? 'archivo-600.ttf',
    monoFile: 'jetbrains-mono-700.ttf',
  };
}

/* ------------------------------------------------------------------ drawing helpers */

interface Fonts {
  display: PDFFont;
  body: PDFFont;
  bold: PDFFont;
  mono: PDFFont;
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, '').split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (let word of words) {
      // break words longer than the line
      while (font.widthOfTextAtSize(word, size) > maxWidth && word.length > 1) {
        let cut = word.length - 1;
        while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > maxWidth) cut--;
        if (line) {
          out.push(line);
          line = '';
        }
        out.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) line = next;
      else {
        if (line) out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

function fit(text: string, font: PDFFont, size: number, maxWidth: number, min = 8): number {
  let s = size;
  while (s > min && font.widthOfTextAtSize(text, s) > maxWidth) s -= 0.5;
  return s;
}

function ellipsize(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let t = text;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}…`, size) > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

function spaced(text: string): string {
  return text.toUpperCase();
}

function addLink(doc: PDFDocument, page: PDFPage, x: number, y: number, w: number, h: number, uri: string) {
  const annot = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: [x, y, x + w, y + h],
    Border: [0, 0, 0],
    A: { Type: 'Action', S: 'URI', URI: PDFString.of(uri) },
  });
  const ref = doc.context.register(annot);
  const annots = page.node.lookup(PDFName.of('Annots'));
  if (annots && 'push' in annots) (annots as unknown as { push(r: unknown): void }).push(ref);
  else page.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
}

function circleImage(page: PDFPage, img: PDFImage, cx: number, cy: number, r: number, ring?: RGB) {
  const k = 0.5522847498 * r;
  page.pushOperators(
    pushGraphicsState(),
    moveTo(cx + r, cy),
    appendBezierCurve(cx + r, cy + k, cx + k, cy + r, cx, cy + r),
    appendBezierCurve(cx - k, cy + r, cx - r, cy + k, cx - r, cy),
    appendBezierCurve(cx - r, cy - k, cx - k, cy - r, cx, cy - r),
    appendBezierCurve(cx + k, cy - r, cx + r, cy - k, cx + r, cy),
    closePath(),
    clip(),
    endPath(),
  );
  const s = Math.max((2 * r) / img.width, (2 * r) / img.height);
  const w = img.width * s;
  const h = img.height * s;
  page.drawImage(img, { x: cx - w / 2, y: cy - h / 2, width: w, height: h });
  page.pushOperators(popGraphicsState());
  if (ring) page.drawEllipse({ x: cx, y: cy, xScale: r, yScale: r, borderColor: ring, borderWidth: 1.5 });
}

/* ------------------------------------------------------------------ document builder */

class Builder {
  pages: PDFPage[] = [];
  page!: PDFPage;
  y = 0;
  truncated = false;
  constructor(
    public doc: PDFDocument,
    public t: Theme,
    public f: Fonts,
    public kit: KitView,
    public maxPages: number,
  ) {}

  newPage(): boolean {
    if (this.pages.length >= this.maxPages) {
      this.truncated = true;
      return false;
    }
    this.page = this.doc.addPage([W, H]);
    this.pages.push(this.page);
    this.page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: this.t.bg });
    this.y = H - M;
    return true;
  }

  /** ensure `h` points remain above the footer; returns false when out of pages */
  ensure(h: number): boolean {
    if (this.truncated) return false;
    if (this.y - h >= M + 30) return true;
    return this.newPage();
  }

  text(str: string, x: number, y: number, size: number, font: PDFFont, color: RGB, opts: { maxWidth?: number } = {}) {
    const s = opts.maxWidth ? ellipsize(str, font, size, opts.maxWidth) : str;
    this.page.drawText(s, { x, y, size, font, color });
  }

  label(str: string, x: number, y: number, color = this.t.muted) {
    this.page.drawText(spaced(str), { x, y, size: 7.5, font: this.f.mono, color });
  }

  /** section rule + label; keeps at least `keep` points of content with the title (no orphaned headings) */
  sectionTitle(title: string, sub?: string, keep = 64) {
    if (!this.ensure(46 + keep)) return false;
    this.y -= 14;
    this.page.drawLine({ start: { x: M, y: this.y }, end: { x: W - M, y: this.y }, thickness: 0.6, color: this.t.line });
    this.y -= 16;
    this.label(title, M, this.y, this.t.accentText);
    if (sub) {
      const w = this.f.mono.widthOfTextAtSize(spaced(sub), 7.5);
      this.label(sub, W - M - w, this.y);
    }
    this.y -= 16;
    return true;
  }

  paragraph(str: string, size: number, color: RGB, font = this.f.body, width = W - M * 2, lh = 1.45) {
    for (const line of wrap(str, font, size, width)) {
      if (!this.ensure(size * lh)) return;
      this.y -= size * lh;
      this.page.drawText(line, { x: M, y: this.y + size * 0.25, size, font, color });
    }
  }

  chips(items: string[]) {
    let x = M;
    const size = 8.5;
    const h = 18;
    if (!this.ensure(h + 4)) return;
    let rowY = this.y - h;
    for (const it of items) {
      const tw = this.f.bold.widthOfTextAtSize(it, size);
      const w = tw + 16;
      if (x + w > W - M) {
        x = M;
        this.y = rowY - 6;
        if (!this.ensure(h + 4)) return;
        rowY = this.y - h;
      }
      this.page.drawRectangle({ x, y: rowY, width: w, height: h, borderColor: this.t.line, borderWidth: 0.8, color: this.t.panel });
      this.page.drawText(it, { x: x + 8, y: rowY + 5.5, size, font: this.f.bold, color: this.t.fg });
      x += w + 6;
    }
    this.y = rowY - 4;
  }
}

/* ------------------------------------------------------------------ sections */

function header(b: Builder, img: PDFImage | null, compact = false) {
  const { t, f, kit } = b;
  const bandH = compact ? 118 : 172;
  const top = H;
  if (t.headerBand) {
    b.page.drawRectangle({ x: 0, y: top - bandH, width: W, height: bandH, color: t.headerBand });
    b.page.drawRectangle({ x: 0, y: top - bandH - 4, width: W, height: 4, color: t.accent });
  } else if (b.kit.layout === 'dark-editorial' && !compact) {
    b.page.drawRectangle({ x: M, y: top - 30, width: 28, height: 4, color: t.accent });
  }
  const r = compact ? 34 : 50;
  const imgX = W - M - r;
  const imgY = top - bandH / 2 - (t.headerBand ? 2 : 0);
  const textRight = img ? imgX - r - 20 : W - M;
  if (img) circleImage(b.page, img, imgX, imgY, r, t.headerBand ? t.accent : t.line);

  const on = t.headerBand ? t.onHeader : t.fg;
  const sub = t.headerMuted;
  let y = top - (compact ? 42 : 56);
  b.label(compact ? 'Rate card' : 'Media kit', M, y + 14, t.headerBand ? t.accent : t.accentText);
  const name = t.displayUpper ? kit.displayName.toUpperCase() : kit.displayName;
  const size = fit(name, f.display, compact ? t.displaySize * 0.8 : t.displaySize, textRight - M, 16);
  y -= size * 0.82;
  b.page.drawText(name, { x: M, y, size, font: f.display, color: on });
  const meta = [kit.handle ? `@${kit.handle}` : '', kit.tagline].filter(Boolean).join('  ·  ');
  if (meta) {
    y -= 18;
    b.text(meta, M, y, 10.5, f.bold, on, { maxWidth: textRight - M });
  }
  const where = [kit.location, kit.languages.length ? kit.languages.join(' / ') : ''].filter(Boolean).join('  ·  ');
  if (where && !compact) {
    y -= 15;
    b.text(where, M, y, 9, f.body, sub, { maxWidth: textRight - M });
  }
  b.y = top - bandH - (t.headerBand ? 22 : 8);
}

function platforms(b: Builder) {
  const { kit, t, f } = b;
  if (!kit.platforms.length) return;
  if (!b.sectionTitle('Platforms')) return;
  const cols = kit.platforms.length >= 3 ? 3 : kit.platforms.length;
  const gap = 10;
  const cw = (W - M * 2 - gap * (cols - 1)) / cols;
  for (let i = 0; i < kit.platforms.length; i += cols) {
    const row = kit.platforms.slice(i, i + cols);
    const maxStats = Math.max(1, ...row.map((p) => p.stats.length));
    const ch = 44 + maxStats * 28 + 12;
    if (!b.ensure(ch + gap)) return;
    const top = b.y;
    row.forEach((p, j) => {
      const x = M + j * (cw + gap);
      b.page.drawRectangle({ x, y: top - ch, width: cw, height: ch, color: t.panel, borderColor: t.line, borderWidth: 0.8 });
      b.page.drawRectangle({ x, y: top - 3, width: cw, height: 3, color: t.accent });
      b.label(p.label, x + 10, top - 18, t.accentText);
      if (p.handle) b.text(p.handle, x + 10, top - 32, 9.5, f.bold, t.fg, { maxWidth: cw - 20 });
      if (p.url) addLink(b.doc, b.page, x, top - ch, cw, ch, p.url);
      let sy = top - 44;
      for (const s of p.stats) {
        sy -= 28;
        b.page.drawText(s.value, { x: x + 10, y: sy + 6, size: 16, font: f.display, color: t.fg });
        b.text(s.label, x + 10, sy - 3, 7.5, f.body, t.muted, { maxWidth: cw - 20 });
      }
      if (p.asOf) {
        const s = `as of ${p.asOf}`;
        b.page.drawText(s, { x: x + cw - 10 - f.body.widthOfTextAtSize(s, 7), y: top - ch + 7, size: 7, font: f.body, color: t.muted });
      }
    });
    b.y = top - ch - gap;
  }
}

function bars(b: Builder, title: string, rows: { label: string; percent: number; display: string }[], x: number, top: number, w: number): number {
  const { t, f } = b;
  b.label(title, x, top - 8);
  let y = top - 22;
  for (const r of rows) {
    b.text(r.label, x, y, 8.5, f.body, t.fg, { maxWidth: w - 40 });
    const pw = f.bold.widthOfTextAtSize(r.display, 8.5);
    b.page.drawText(r.display, { x: x + w - pw, y, size: 8.5, font: f.bold, color: t.fg });
    y -= 7;
    b.page.drawRectangle({ x, y, width: w, height: 3.5, color: t.line });
    b.page.drawRectangle({ x, y, width: Math.max(1.5, (w * Math.min(100, r.percent)) / 100), height: 3.5, color: t.accent });
    y -= 14;
  }
  return top - y;
}

function audience(b: Builder) {
  const a = b.kit.audience;
  if (!a) return;
  if (!b.sectionTitle('Audience', a.asOf ? `as of ${a.asOf}` : undefined)) return;
  const groups = [
    { title: 'Age', rows: a.age },
    { title: 'Gender', rows: a.gender },
    { title: 'Top countries', rows: a.countries },
  ].filter((g) => g.rows.length);
  if (groups.length) {
    const gap = 22;
    const cw = (W - M * 2 - gap * (groups.length - 1)) / groups.length;
    const h = Math.max(...groups.map((g) => 26 + g.rows.length * 21));
    if (!b.ensure(h)) return;
    const top = b.y;
    groups.forEach((g, i) => bars(b, g.title, g.rows, M + i * (cw + gap), top, cw));
    b.y = top - h;
  }
  if (a.interests.length) {
    if (!b.ensure(30)) return;
    b.y -= 6;
    b.label('Interests', M, b.y);
    b.y -= 6;
    b.chips(a.interests);
  }
}

function categories(b: Builder) {
  if (!b.kit.categories.length) return;
  if (!b.sectionTitle('Content & games')) return;
  b.chips(b.kit.categories);
}

function partnerships(b: Builder) {
  const { kit, t, f } = b;
  if (!kit.partnerships.length) return;
  if (!b.sectionTitle('Previous partnerships')) return;
  for (const p of kit.partnerships) {
    const detail = [p.campaign, p.deliverables].filter(Boolean).join(' — ');
    const col = 150;
    const lines = [...(detail ? wrap(detail, f.body, 9, W - M * 2 - col) : []), ...(p.outcome ? wrap(p.outcome, f.body, 9, W - M * 2 - col) : [])];
    const h = Math.max(20, 8 + lines.length * 13);
    if (!b.ensure(h + 8)) return;
    const top = b.y;
    b.text(p.brand, M, top - 10, 11, f.bold, t.fg, { maxWidth: col - 12 });
    if (p.year) b.label(p.year, M, top - 23);
    let y = top - 10;
    const detailCount = detail ? wrap(detail, f.body, 9, W - M * 2 - col).length : 0;
    lines.forEach((line, i) => {
      b.page.drawText(line, { x: M + col, y, size: 9, font: f.body, color: i < detailCount ? t.fg : t.muted });
      y -= 13;
    });
    b.y = top - h - 8;
    b.page.drawLine({ start: { x: M, y: b.y + 4 }, end: { x: W - M, y: b.y + 4 }, thickness: 0.4, color: t.line });
  }
}

function rateTable(b: Builder, opts: { size?: number } = {}) {
  const { kit, t, f } = b;
  const r = kit.rates;
  if (!r) return;
  const size = opts.size ?? 9.5;
  if (!b.sectionTitle('Sponsorship rates', r.currency)) return;
  if (r.opportunities.length) {
    b.label('Open to', M, b.y);
    b.y -= 6;
    b.chips(r.opportunities);
    b.y -= 6;
  }
  const priceW = 110;
  const platW = 90;
  const delivW = W - M * 2 - priceW - platW;
  for (const item of r.items) {
    const lines = wrap(item.deliverable, f.bold, size, delivW - 10);
    const notes = item.notes ? wrap(item.notes, f.body, size - 1.5, delivW - 10) : [];
    const h = lines.length * (size + 3) + notes.length * (size + 1) + 12;
    if (!b.ensure(h)) return;
    const top = b.y;
    let y = top - size - 4;
    for (const l of lines) {
      b.page.drawText(l, { x: M, y, size, font: f.bold, color: t.fg });
      y -= size + 3;
    }
    for (const n of notes) {
      b.page.drawText(n, { x: M, y, size: size - 1.5, font: f.body, color: t.muted });
      y -= size + 1;
    }
    if (item.platform) b.text(item.platform, M + delivW, top - size - 4, size - 1, f.body, t.muted, { maxWidth: platW - 8 });
    const pw = f.display.widthOfTextAtSize(item.price, size + 2);
    b.page.drawText(item.price, { x: W - M - pw, y: top - size - 5, size: size + 2, font: f.display, color: t.fg });
    b.y = top - h;
    b.page.drawLine({ start: { x: M, y: b.y + 4 }, end: { x: W - M, y: b.y + 4 }, thickness: 0.4, color: t.line });
  }
  if (r.packages.length) {
    b.y -= 8;
    const gap = 10;
    const cols = Math.min(3, r.packages.length);
    const cw = (W - M * 2 - gap * (cols - 1)) / cols;
    for (let i = 0; i < r.packages.length; i += cols) {
      const row = r.packages.slice(i, i + cols);
      const body = row.map((p) => wrap([p.includes, p.notes].filter(Boolean).join('\n'), f.body, 8.5, cw - 20));
      const ch = 58 + Math.max(0, ...body.map((x) => x.length)) * 11.5;
      if (!b.ensure(ch + gap)) return;
      const top = b.y;
      row.forEach((p, j) => {
        const x = M + j * (cw + gap);
        b.page.drawRectangle({ x, y: top - ch, width: cw, height: ch, color: t.panel, borderColor: t.line, borderWidth: 0.8 });
        b.label('Package', x + 10, top - 16, t.accentText);
        b.text(p.name, x + 10, top - 31, 11, f.bold, t.fg, { maxWidth: cw - 20 });
        b.text(p.price, x + 10, top - 49, 14, f.display, t.fg, { maxWidth: cw - 20 });
        let y = top - 63;
        for (const l of body[j]) {
          b.page.drawText(l, { x: x + 10, y, size: 8.5, font: f.body, color: t.muted });
          y -= 11.5;
        }
      });
      b.y = top - ch - gap;
    }
  }
  if (r.terms) {
    b.y -= 4;
    b.paragraph(r.terms, 8.5, t.muted);
  }
}

function contact(b: Builder) {
  const { kit, t, f } = b;
  const c = kit.contact;
  if (!c) return;
  if (!b.sectionTitle('Contact')) return;
  if (!b.ensure(30)) return;
  let x = M;
  const y = b.y - 12;
  if (c.email) {
    b.page.drawText(c.email, { x, y, size: 11, font: f.bold, color: t.fg });
    const w = f.bold.widthOfTextAtSize(c.email, 11);
    addLink(b.doc, b.page, x, y - 3, w, 15, `mailto:${c.email}`);
    x += w + 24;
  }
  if (c.inquiriesUrl) {
    const label = c.inquiriesUrl.replace(/^https?:\/\//, '');
    const s = ellipsize(label, f.body, 10, W - M - x);
    b.page.drawText(s, { x, y, size: 10, font: f.body, color: t.accentText });
    addLink(b.doc, b.page, x, y - 3, f.body.widthOfTextAtSize(s, 10), 14, c.inquiriesUrl);
  }
  b.y = y - 14;
}

function footers(b: Builder, kitUrl: string | null) {
  const { t, f, kit } = b;
  b.pages.forEach((p, i) => {
    p.drawLine({ start: { x: M, y: M - 6 }, end: { x: W - M, y: M - 6 }, thickness: 0.5, color: t.line });
    p.drawText(kit.provenance, { x: M, y: M - 20, size: 7.5, font: f.body, color: t.muted });
    const right = `${kitUrl ? `${kitUrl.replace(/^https?:\/\//, '')}  ·  ` : ''}${i + 1} / ${b.pages.length}`;
    const rw = f.mono.widthOfTextAtSize(right, 7);
    p.drawText(right, { x: W - M - rw, y: M - 20, size: 7, font: f.mono, color: t.muted });
  });
  if (b.truncated) {
    const last = b.pages[b.pages.length - 1];
    const note = kitUrl ? `More details at ${kitUrl.replace(/^https?:\/\//, '')}` : 'Full details available on request';
    last.drawText(note, { x: M, y: M + 6, size: 8, font: f.bold, color: t.accentText });
  }
}

/* ------------------------------------------------------------------ public API */

export interface KitPdfInput {
  kit: KitView;
  brand: Pick<BrandProfile, 'colors' | 'fonts'>;
  image: { bytes: Buffer; mime: string } | null;
  /** public URL printed in the footer (only when published) */
  kitUrl: string | null;
  variant: 'kit' | 'rate-card';
}

const fontCache = new Map<string, Buffer>();
async function fontBytes(file: string): Promise<Buffer> {
  const hit = fontCache.get(file);
  if (hit) return hit;
  const bytes = await fs.readFile(path.join(FONTS_DIR, file));
  fontCache.set(file, bytes);
  return bytes;
}

async function embedImage(doc: PDFDocument, image: KitPdfInput['image']): Promise<PDFImage | null> {
  if (!image) return null;
  try {
    if (image.mime === 'image/png') return await doc.embedPng(image.bytes);
    if (image.mime === 'image/jpeg') return await doc.embedJpg(image.bytes);
    // webp / gif / avif → PNG via Skia (no remote fetches; bytes are the owner's own asset)
    const { loadImage, createCanvas } = await import('@napi-rs/canvas');
    const img = await loadImage(image.bytes);
    const side = Math.min(1024, Math.max(img.width, img.height));
    const k = side / Math.max(img.width, img.height);
    const c = createCanvas(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k)));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await doc.embedPng(await c.encode('png'));
  } catch {
    return null;
  }
}

export async function renderKitPdf(input: KitPdfInput): Promise<Uint8Array> {
  const { kit } = input;
  const theme = buildTheme(kit.layout, input.brand);
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const embed = async (file: string) => doc.embedFont(await fontBytes(file), { subset: true });
  const [display, body, bold, mono] = await Promise.all([embed(theme.displayFile), embed(theme.bodyFile), embed(theme.boldFile), embed(theme.monoFile)]);
  const fonts: Fonts = { display, body, bold, mono };
  const img = await embedImage(doc, input.image);

  const title = input.variant === 'rate-card' ? `${kit.displayName} — Rate card` : `${kit.displayName} — Media kit`;
  doc.setTitle(title);
  doc.setAuthor(kit.displayName);
  doc.setSubject(kit.provenance);
  doc.setKeywords(['media kit', 'rate card', kit.handle ? `@${kit.handle}` : kit.displayName]);
  doc.setCreator('WKeyClub');
  doc.setProducer('WKeyClub media kit (pdf-lib)');
  doc.setCreationDate(new Date());
  doc.setModificationDate(kit.updatedAt);

  const b = new Builder(doc, theme, fonts, kit, input.variant === 'rate-card' ? 1 : MAX_PAGES);
  b.newPage();
  if (input.variant === 'rate-card') {
    header(b, img, true);
    if (kit.rates) rateTable(b, { size: kit.rates.items.length > 10 ? 8.5 : 9.5 });
    else {
      b.y -= 20;
      b.paragraph('Rates available on request.', 11, theme.fg, fonts.bold);
    }
    contact(b);
  } else {
    header(b, img);
    if (kit.bio) {
      b.y -= 4;
      b.paragraph(kit.bio, 10, theme.fg);
      b.y -= 4;
    }
    platforms(b);
    audience(b);
    categories(b);
    partnerships(b);
    rateTable(b);
    contact(b);
  }
  footers(b, input.kitUrl);
  return doc.save();
}
