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
 *   packages/templates/catalog-json/<id>.json          pretty template JSON
 *   apps/web/public/og.png                             1200×630 site share image
 *
 * Previews use a fictional creator ("Night Owl", @nightowl). Brand colors and fonts are left unset so
 * each template shows its own style palette; identity (name, handle, avatar, logo, socials) is bound.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { resolveArtboard, STREAM_SCREEN_TYPES, type BrandProfile, type Template } from '../packages/templates/src/index';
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
};
const sceneFor = (t: Template) => SCENE_FOR[t.style] ?? '/template-assets/samples/scene-arena.webp';

let bytes = 0;
async function write(file: string, buf: Buffer) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, buf);
  bytes += buf.length;
}

async function renderPreview(t: Template, artboardId: string, fields: Record<string, unknown> = {}, maxW = 1280) {
  const ab = t.artboards.find((a) => a.id === artboardId)!;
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
    const main = await renderPreview(t, def.id);
    await write(path.join(OUT, `${t.id}.webp`), main.buffer);
    if (t.artboards.length > 1) {
      for (const ab of t.artboards) {
        const r = await renderPreview(t, ab.id, {}, ab.width > ab.height ? 1280 : 720);
        await write(path.join(OUT, `${t.id}--${ab.id}.webp`), r.buffer);
      }
    }
    if (t.kind === 'stream-screen') {
      for (const screen of SCREEN_PREVIEW_KEYS) {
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
