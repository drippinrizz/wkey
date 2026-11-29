/**
 * Renders storefront previews for every catalog template and writes the admin-facing JSON examples.
 *
 *   npx tsx scripts/render-previews.ts                 # everything (previews, catalog-json, og.png)
 *   npx tsx scripts/render-previews.ts tactical        # only templates whose id contains "tactical"
 *   npx tsx scripts/render-previews.ts --out /tmp/x    # write previews somewhere else (iteration)
 *
 * Outputs
 *   apps/web/public/previews/<id>.webp                 default artboard (max 1280 px wide)
 *   apps/web/public/previews/<id>--<artboardId>.webp   every artboard (multi-artboard templates)
 *   apps/web/public/previews/<id>--<screen>.webp       every screen of a stream-screen set
 *   apps/web/public/previews/<id>--scene.webp          transparent templates composited over a sample scene
 *   business documents + widgets: <id>.webp is a 16:10 showcase (pages on a backdrop / widget over a
 *   scene) and <id>--<artboardId>.webp a 16:10 staged view of each page, sized for the store gallery
 *   packages/templates/catalog-json/<id>.json          pretty template JSON
 *   apps/web/public/og.png                             1200×630 site share image
 *
 * Previews use a fictional creator ("Night Owl", @nightowl). Brand colors and fonts are left unset so
 * each template shows its own style palette; identity (name, handle, avatar, logo, socials) is bound.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { DOCUMENT_KINDS, resolveArtboard, STREAM_SCREEN_TYPES, type BrandProfile, type Template } from '../packages/templates/src/index';
import { CATALOG } from '../packages/templates/src/catalog/index';
import { registerNodeFonts, renderToBuffer } from '../packages/renderer/src/node';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'apps/web/public');
const FONTS = path.join(PUBLIC, 'fonts');

const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const OUT = outIdx >= 0 ? path.resolve(args[outIdx + 1]) : path.join(PUBLIC, 'previews');
const filters = args.filter((a, i) => !a.startsWith('--') && (outIdx < 0 || i !== outIdx + 1));
const JSON_OUT = path.join(ROOT, 'packages/templates/catalog-json');
const full = filters.length === 0 && outIdx < 0;

/** Fixed clock so countdowns render deterministically. */
const NOW = Date.parse('2026-11-28T20:00:00Z');
const SCREEN_PREVIEW_KEYS = STREAM_SCREEN_TYPES.map((s) => s.value);

export const SAMPLE_BRAND = {
  name: 'Night Owl',
  handle: 'nightowl',
  tagline: 'Late-night tactical shooters & chill',
  logoUrl: '/template-assets/samples/logo-nightowl.png',
  avatarUrl: '/template-assets/samples/avatar-nightowl.png',
  // colors + fonts intentionally unset → each template shows its style defaults
  colors: { primary: '', secondary: '', accent: '', background: '', text: '' },
  fonts: { display: '', body: '' },
  socials: { twitch: 'nightowl', youtube: '@nightowl', kick: '', tiktok: '@nightowl.gg', x: '@nightowl', instagram: '', discord: 'discord.gg/nightowl', website: '' },
  schedule: 'MON · WED · FRI — 8PM ET',
} as unknown as BrandProfile;

/** Static image loader: only files under apps/web/public (never network). */
async function loadImageBytes(src: string): Promise<Buffer | null> {
  if (!src.startsWith('/template-assets/') && !src.startsWith('/previews/')) return null;
  const p = path.normalize(path.join(PUBLIC, src));
  if (!p.startsWith(PUBLIC + path.sep) || !fs.existsSync(p)) return null;
  return fs.readFileSync(p);
}

const SCENE_FOR: Record<string, string> = {
  cozy: '/template-assets/samples/scene-cozy-room.webp',
  vaporwave: '/template-assets/samples/scene-vapor-sunset.webp',
  cyberpunk: '/template-assets/samples/scene-neon-city.webp',
  'retro-arcade': '/template-assets/samples/scene-low-poly.webp',
  'clean-professional': '/template-assets/samples/scene-studio.webp',
  minimalist: '/template-assets/samples/scene-studio.webp',
  scrapbook: '/template-assets/samples/scene-cozy-room.webp',
  'hand-drawn': '/template-assets/samples/scene-cozy-room.webp',
  paint: '/template-assets/samples/scene-low-poly.webp',
};
const sceneFor = (t: Template) => SCENE_FOR[t.style] ?? '/template-assets/samples/scene-arena.webp';

let bytes = 0;
async function write(file: string, buf: Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  bytes += buf.length;
}

/** Storefront-only field values that show a widget doing its job (template defaults stay at zero). */
const PREVIEW_FIELDS: Record<string, Record<string, unknown>> = {
  'widget-cozy-goal': { goalCurrent: 64 },
  'widget-tactical-goal': { goalCurrent: 31 },
  'widget-fps-goal': { goalCurrent: 17 },
  'widget-minimal-session': { startedAt: new Date(Date.parse('2026-11-28T20:00:00Z') - (2 * 3600 + 14 * 60 + 37) * 1000).toISOString() },
};

async function renderPreview(t: Template, artboardId: string, fields: Record<string, unknown> = {}, maxW = 1280) {
  const ab = t.artboards.find((a) => a.id === artboardId)!;
  fields = { ...(PREVIEW_FIELDS[t.id] ?? {}), ...fields };
  const project = { schemaVersion: 1 as const, templateId: t.id, templateVersion: t.version, artboardId, brandSync: true, fields, artboards: {} };
  const resolved = resolveArtboard(t, project, SAMPLE_BRAND, { artboardId });
  const scale = Math.min(1, maxW / ab.width);
  return renderToBuffer(resolved, { format: 'webp', quality: 82, scale, now: NOW, loadImageBytes });
}

/** Transparent artboards composited over a sample scene (storefront hero shot). */
async function renderComposite(t: Template, artboardId: string, maxW = 1280) {
  const ab = t.artboards.find((a) => a.id === artboardId)!;
  const scale = Math.min(1, maxW / ab.width);
  const overlay = await renderPreview(t, artboardId, {}, maxW);
  const w = Math.round(ab.width * scale);
  const h = Math.round(ab.height * scale);
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');
  const scene = await loadImage((await loadImageBytes(sceneFor(t)))!);
  const r = Math.max(w / scene.width, h / scene.height);
  ctx.drawImage(scene, (w - scene.width * r) / 2, (h - scene.height * r) / 2, scene.width * r, scene.height * r);
  // simulated camera feed inside webcam guides
  const person = await loadImage((await loadImageBytes('/template-assets/samples/creator-cutout.png'))!);
  for (const g of ab.guides.filter((x) => x.kind === 'webcam')) {
    const [gx, gy, gw, gh] = [g.x * scale, g.y * scale, g.width * scale, g.height * scale];
    ctx.save();
    ctx.beginPath();
    ctx.rect(gx, gy, gw, gh);
    ctx.clip();
    const bg = ctx.createLinearGradient(gx, gy, gx + gw, gy + gh);
    bg.addColorStop(0, '#2b2f3a');
    bg.addColorStop(1, '#101218');
    ctx.fillStyle = bg;
    ctx.fillRect(gx, gy, gw, gh);
    const pr = (gh * 0.95) / person.height;
    ctx.drawImage(person, gx + (gw - person.width * pr) / 2, gy + gh - person.height * pr, person.width * pr, person.height * pr);
    ctx.restore();
  }
  ctx.drawImage(await loadImage(overlay.buffer), 0, 0, w, h);
  return c.encode('webp', 82);
}

/* ------------------------------------------------------------------ showcase previews (documents + widgets) */

const SHOW_W = 1280;
const SHOW_H = 800;
type Ctx = ReturnType<ReturnType<typeof createCanvas>['getContext']>;

/** Studio backdrop: dark neutral with a soft light from the top. */
function backdrop(ctx: Ctx, light = false) {
  const g = ctx.createLinearGradient(0, 0, 0, SHOW_H);
  g.addColorStop(0, light ? '#E9E6DF' : '#1C1C20');
  g.addColorStop(1, light ? '#D6D2C8' : '#0E0E10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SHOW_W, SHOW_H);
  const r = ctx.createRadialGradient(SHOW_W * 0.5, -SHOW_H * 0.2, 0, SHOW_W * 0.5, -SHOW_H * 0.2, SHOW_W * 0.9);
  r.addColorStop(0, light ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.10)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, SHOW_W, SHOW_H);
}

async function pageImage(t: Template, artboardId: string, targetH: number) {
  const ab = t.artboards.find((a) => a.id === artboardId)!;
  const maxW = Math.ceil((ab.width / ab.height) * targetH * 1.6);
  const out = await renderPreview(t, artboardId, {}, Math.min(ab.width, maxW));
  return loadImage(out.buffer);
}

/** Draw a page with a soft drop shadow. */
function placePage(ctx: Ctx, img: Awaited<ReturnType<typeof loadImage>>, x: number, y: number, w: number, h: number, rot = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fillStyle = '#000';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.shadowColor = 'transparent';
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/** 16:10 hero image for a business document: its pages arranged on a studio backdrop. */
async function documentShowcase(t: Template): Promise<Buffer> {
  const c = createCanvas(SHOW_W, SHOW_H);
  const ctx = c.getContext('2d');
  backdrop(ctx, false);
  const abs = t.artboards;
  const wide = (a: (typeof abs)[number]) => a.width > a.height;
  if (abs.every(wide) && abs.length >= 3) {
    // big cover + three slides stacked on the right
    const big = { w: 820, h: (820 * abs[0].height) / abs[0].width };
    placePage(ctx, await pageImage(t, abs[0].id, big.h), 52, (SHOW_H - big.h) / 2, big.w, big.h);
    const sw = 340;
    for (let i = 1; i <= 3 && i < abs.length; i++) {
      const sh = (sw * abs[i].height) / abs[i].width;
      placePage(ctx, await pageImage(t, abs[i].id, sh), 900, 70 + (i - 1) * (sh + 34), sw, sh);
    }
  } else if (abs.length === 1) {
    // one page + a loupe on its upper half
    const a = abs[0];
    const h = 700;
    const w = (a.width / a.height) * h;
    const img = await pageImage(t, a.id, h * 1.6);
    placePage(ctx, img, 120, (SHOW_H - h) / 2, w, h, 0);
    const lw = 560;
    const lh = 600;
    const lx = 120 + w + 70;
    const ly = (SHOW_H - lh) / 2;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 50;
    ctx.shadowOffsetY = 20;
    ctx.beginPath();
    ctx.roundRect(lx, ly, lw, lh, 18);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.clip();
    const sx = 0;
    const sy = img.height * 0.3;
    const sw = img.width * 0.52;
    const sh = (sw * lh) / lw;
    ctx.drawImage(img, sx, sy, sw, sh, lx, ly, lw, lh);
    ctx.restore();
  } else {
    // pages side by side, scaled to a common height, slight fan
    const H = abs.length > 2 ? 560 : 640;
    const sizes = abs.map((a) => ({ a, w: (a.width / a.height) * H }));
    const gap = abs.length > 2 ? -60 : 48;
    let total = sizes.reduce((n, x) => n + x.w, 0) + gap * (sizes.length - 1);
    const k = total > SHOW_W - 120 ? (SHOW_W - 120) / total : 1;
    total *= k;
    let x = (SHOW_W - total) / 2;
    for (const [i, { a, w }] of sizes.entries()) {
      const pw = w * k;
      const ph = H * k;
      const rot = abs.length > 2 ? (i - 1) * 3 : 0;
      placePage(ctx, await pageImage(t, a.id, ph), x, (SHOW_H - ph) / 2 + (abs.length > 2 ? Math.abs(i - 1) * 20 : 0), pw, ph, rot);
      x += pw + gap * k;
    }
  }
  return c.encode('webp', 84);
}

/** 16:10 staged view of one page (product gallery). */
async function stagedPage(t: Template, artboardId: string): Promise<Buffer> {
  const a = t.artboards.find((x) => x.id === artboardId)!;
  const c = createCanvas(SHOW_W, SHOW_H);
  const ctx = c.getContext('2d');
  backdrop(ctx, false);
  const pad = 56;
  const k = Math.min((SHOW_W - pad * 2) / a.width, (SHOW_H - pad * 2) / a.height);
  const w = a.width * k;
  const h = a.height * k;
  placePage(ctx, await pageImage(t, artboardId, h * 1.4), (SHOW_W - w) / 2, (SHOW_H - h) / 2, w, h);
  return c.encode('webp', 84);
}

/** Widget over its style's sample scene, scaled up so it reads on a product card. */
async function widgetShowcase(t: Template, plain = false): Promise<Buffer> {
  const a = t.artboards[0];
  const c = createCanvas(SHOW_W, SHOW_H);
  const ctx = c.getContext('2d');
  if (plain) {
    backdrop(ctx, false);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = 0; y < SHOW_H; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x < SHOW_W; x += 64) ctx.fillRect(x, y, 32, 32);
  } else {
    const src = t.style === 'clean-professional' || t.style === 'minimalist' ? '/template-assets/samples/scene-low-poly.webp' : sceneFor(t);
    const scene = await loadImage((await loadImageBytes(src))!);
    const r = Math.max(SHOW_W / scene.width, SHOW_H / scene.height);
    ctx.drawImage(scene, (SHOW_W - scene.width * r) / 2, (SHOW_H - scene.height * r) / 2, scene.width * r, scene.height * r);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.fillRect(0, 0, SHOW_W, SHOW_H);
  }
  const wide = a.width >= 1600;
  // lower-third tickers run off the right edge at a readable size; everything else is centred
  const k = wide ? 0.8 : Math.min((SHOW_W - 120) / a.width, 1.35, (SHOW_H - 200) / a.height);
  const w = Math.round(a.width * k);
  const h = Math.round(a.height * k);
  const project = { schemaVersion: 1 as const, templateId: t.id, templateVersion: t.version, artboardId: a.id, brandSync: true, fields: PREVIEW_FIELDS[t.id] ?? {}, artboards: {} };
  const resolved = resolveArtboard(t, project, SAMPLE_BRAND, { artboardId: a.id });
  const out = await renderToBuffer(resolved, { format: 'png', scale: k, now: NOW, loadImageBytes });
  const img = await loadImage(out.buffer);
  ctx.drawImage(img, wide ? 0 : (SHOW_W - w) / 2, wide ? SHOW_H - h - 70 : (SHOW_H - h) / 2, w, h);
  return c.encode('webp', 84);
}

const isDocument = (t: Template) => DOCUMENT_KINDS.includes(t.kind);

async function main() {
  registerNodeFonts(FONTS);
  const templates = CATALOG.templates.filter((t) => !filters.length || filters.some((f) => t.id.includes(f)));
  fs.mkdirSync(OUT, { recursive: true });
  if (full) {
    for (const f of fs.readdirSync(OUT)) if (f.endsWith('.webp')) fs.rmSync(path.join(OUT, f));
    fs.rmSync(JSON_OUT, { recursive: true, force: true });
  }
  for (const t of templates) {
    const started = Date.now();
    const def = t.artboards[0];
    if (isDocument(t) || t.kind === 'widget') {
      if (t.kind === 'widget') {
        await write(path.join(OUT, `${t.id}.webp`), await widgetShowcase(t));
        await write(path.join(OUT, `${t.id}--${def.id}.webp`), await widgetShowcase(t, true));
      } else {
        await write(path.join(OUT, `${t.id}.webp`), await documentShowcase(t));
        for (const ab of t.artboards) await write(path.join(OUT, `${t.id}--${ab.id}.webp`), await stagedPage(t, ab.id));
      }
      if (full || filters.length) {
        fs.mkdirSync(JSON_OUT, { recursive: true });
        fs.writeFileSync(path.join(JSON_OUT, `${t.id}.json`), JSON.stringify(t, null, 2) + '\n');
      }
      console.log(`${t.id.padEnd(44)} ${t.artboards.length} artboard(s)  ${Date.now() - started} ms`);
      continue;
    }
    const main = await renderPreview(t, def.id);
    await write(path.join(OUT, `${t.id}.webp`), main.buffer);
    if (t.artboards.length > 1) {
      for (const ab of t.artboards) {
        const r = await renderPreview(t, ab.id, {}, ab.width > ab.height ? 1280 : 720);
        await write(path.join(OUT, `${t.id}--${ab.id}.webp`), r.buffer);
      }
    }
    if (t.kind === 'stream-screen') {
      const opts = t.fields.find((f) => f.key === 'screen' && f.type === 'select')?.options?.map((o) => o.value);
      for (const screen of SCREEN_PREVIEW_KEYS.filter((k) => !opts || opts.includes(k))) {
        const r = await renderPreview(t, def.id, { screen }, 960);
        await write(path.join(OUT, `${t.id}--${screen}.webp`), r.buffer);
      }
    }
    if (def.transparent) await write(path.join(OUT, `${t.id}--scene.webp`), await renderComposite(t, def.id));
    if (full || filters.length) {
      fs.mkdirSync(JSON_OUT, { recursive: true });
      fs.writeFileSync(path.join(JSON_OUT, `${t.id}.json`), JSON.stringify(t, null, 2) + '\n');
    }
    console.log(`${t.id.padEnd(44)} ${t.artboards.length} artboard(s)  ${Date.now() - started} ms`);
  }
  if (full || filters.includes('og')) await renderOg();
  console.log(`\n${templates.length} templates, ${(bytes / 1024 / 1024).toFixed(2)} MB written to ${path.relative(ROOT, OUT)}`);
}

/* ------------------------------------------------------------------ og.png */

async function renderOg() {
  const W = 1200;
  const H = 630;
  const c = createCanvas(W, H);
  const ctx = c.getContext('2d');
  void GlobalFonts;
  ctx.fillStyle = '#0B0B0C';
  ctx.fillRect(0, 0, W, H);
  // hairline grid
  ctx.strokeStyle = 'rgba(242,242,238,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 60) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
  }
  for (let y = 0; y <= H; y += 60) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
  }
  ctx.stroke();

  // keycap motif: a W key, isometric-ish, bottom plate + top face
  const kx = 790;
  const ky = 150;
  const ks = 300;
  ctx.save();
  ctx.translate(kx, ky);
  ctx.rotate(-0.06);
  ctx.fillStyle = '#8FC21F';
  ctx.beginPath();
  ctx.roundRect(0, 26, ks, ks, 38);
  ctx.fill();
  ctx.fillStyle = '#C6FF3D';
  ctx.beginPath();
  ctx.roundRect(0, 0, ks, ks - 14, 38);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.roundRect(26, 20, ks - 52, ks - 64, 26);
  ctx.fill();
  ctx.fillStyle = '#C6FF3D';
  ctx.beginPath();
  ctx.roundRect(30, 26, ks - 60, ks - 74, 24);
  ctx.fill();
  ctx.fillStyle = '#0B0B0C';
  ctx.font = '400 190px "Anton"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('W', ks / 2, ks / 2 + 70);
  ctx.restore();
  // glow under key
  const g = ctx.createRadialGradient(kx + 150, ky + 330, 0, kx + 150, ky + 330, 260);
  g.addColorStop(0, 'rgba(198,255,61,0.22)');
  g.addColorStop(1, 'rgba(198,255,61,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#C6FF3D';
  ctx.beginPath();
  ctx.arc(84, 110, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#F2F2EE';
  ctx.font = '800 40px "Inter Tight"';
  ctx.fillText('WKeyClub', 108, 124);
  ctx.fillStyle = '#F2F2EE';
  ctx.font = '400 128px "Anton"';
  ctx.fillText('EVERYTHING', 66, 290);
  ctx.fillText('OUTSIDE', 66, 420);
  ctx.fillStyle = '#C6FF3D';
  ctx.fillText('THE GAME.', 66, 550);
  ctx.fillStyle = '#8C8C86';
  ctx.font = '500 22px "Inter Tight"';
  ctx.fillText('Overlays · stream screens · thumbnails · closing cards · brand kits', 72, 600);
  fs.writeFileSync(path.join(PUBLIC, 'og.png'), await c.encode('png'));
  console.log('og.png');
}

await main();
