/**
 * Export rendering core — shared by `POST /api/exports` (inline) and `scripts/render-worker.ts`.
 *
 * PLAIN MODULE: must not import `server-only`, `next/*` or `@/` aliases, because the worker runs
 * under tsx outside Next. Dependencies (db, storage, public dir) are injected.
 *
 * Image policy (SSRF): `asset://<uuid>` → a `user_assets` row owned by the job's user (ready);
 * `/template-assets/…` and `/previews/…` → read from `public/` with traversal protection;
 * anything else (http(s), data:, file:, protocol-relative…) is refused and never fetched.
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type postgres from 'postgres';
import { PDFDocument } from 'pdf-lib';
import {
  BrandProfileSchema,
  ProjectDocument,
  collectImageSources,
  parseTemplate,
  resolveArtboard,
  type BrandProfile,
  type Template,
} from '@wkey/templates';
import { DEFAULT_MAX_PIXELS, registerNodeFonts, renderToBuffer, type RasterFormat } from '@wkey/renderer/node';
import { toolKeyForKind } from '../../lib/studio/tools';

export interface ExportStorage {
  get(key: string): Promise<Buffer | null>;
  put(key: string, body: Buffer | Uint8Array, contentType: string): Promise<void>;
}

export interface ExportDeps {
  sql: postgres.Sql;
  storage: ExportStorage;
  /** absolute path of apps/web/public */
  publicDir: string;
}

/** Snapshot stored in export_jobs.input so the worker is deterministic. */
export interface ExportJobInput {
  document: ProjectDocument;
  templateVersion: number;
  brand: BrandProfile | null;
  forceFields?: Record<string, unknown>;
  /** label for the output file, e.g. the stream-screen option ('brb') */
  variant?: string;
  /** exact scale (export_jobs.scale is numeric(4,2); 720/1080 must not become 0.67) */
  scale?: number;
  /** render time (ms) for animated templates; omitted = settled final frame */
  time?: number;
  /** PDF jobs: the artboards (pages) to include, in order */
  artboardIds?: string[];
}

export interface ExportJobRow {
  id: string;
  user_id: string;
  project_id: string | null;
  template_id: string;
  artboard_id: string;
  format: string;
  scale: string | number;
  status: string;
  input: ExportJobInput;
  output_asset_id: string | null;
  error: string | null;
  attempts: number;
}

export const RENDER_TIMEOUT_MS = 25_000;
/** Whole-document budget for multi-page PDF jobs. */
export const PDF_TIMEOUT_MS = 90_000;
/** PDF pages are rendered so their long edge is at least this many pixels (print quality). */
export const PDF_MIN_LONG_EDGE = 2400;
/** Artboards are authored at 150 dpi (Letter 1275×1650 px = 8.5×11 in); PDF points are 1/72 in. */
export const PDF_POINTS_PER_PX = 72 / 150;
const MIME: Record<RasterFormat, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' };

export function resolvePublicDir(cwd = process.cwd()): string {
  const candidates = [path.join(cwd, 'public'), path.join(cwd, 'apps/web/public')];
  return candidates.find((p) => fs.existsSync(path.join(p, 'fonts'))) ?? candidates[0];
}

/** Print scale for one PDF page: long edge ≥ PDF_MIN_LONG_EDGE, never above the global pixel cap. */
export function pdfPageScale(width: number, height: number, maxPixels = DEFAULT_MAX_PIXELS): number {
  const want = Math.max(1, PDF_MIN_LONG_EDGE / Math.max(width, height));
  const cap = Math.sqrt(maxPixels / (width * height));
  return Math.min(want, cap);
}

/* ------------------------------------------------------------------ image source policy */

export const ASSET_SRC = /^asset:\/\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const STATIC_PREFIXES = ['/template-assets/', '/previews/'];
const STATIC_EXT = /\.(png|jpe?g|webp)$/i;

export type ImageSrcClass = { kind: 'asset'; id: string } | { kind: 'static'; rel: string } | { kind: 'refused'; reason: string };

export function classifyImageSrc(src: string): ImageSrcClass {
  const asset = src.match(ASSET_SRC);
  if (asset) return { kind: 'asset', id: asset[1].toLowerCase() };
  if (STATIC_PREFIXES.some((p) => src.startsWith(p))) {
    if (src.includes('..') || src.includes('\\') || src.includes('%') || src.includes('?') || src.includes('#') || src.includes('\0')) return { kind: 'refused', reason: 'invalid path' };
    if (!STATIC_EXT.test(src)) return { kind: 'refused', reason: 'unsupported file type' };
    return { kind: 'static', rel: src };
  }
  return { kind: 'refused', reason: 'external URLs are not allowed' };
}

/** Read `/template-assets/...` or `/previews/...` from public/ — never escapes those folders. */
export async function readPublicAsset(publicDir: string, src: string): Promise<Buffer | null> {
  const c = classifyImageSrc(src);
  if (c.kind !== 'static') return null;
  const root = path.resolve(publicDir);
  const abs = path.resolve(root, '.' + c.rel);
  // path.join keeps the trailing separator, so '/template-assets-evil' can't match '/template-assets/'
  const allowed = STATIC_PREFIXES.map((p) => path.join(root, p));
  if (!allowed.some((dir) => abs.startsWith(dir))) return null;
  try {
    const real = await fsp.realpath(abs); // symlinks must not lead outside either
    if (!allowed.some((dir) => real.startsWith(dir))) return null;
    return await fsp.readFile(real);
  } catch {
    return null;
  }
}

/** Storage key of an asset the user owns (ready, image kinds only), or null. */
export async function ownedAssetKey(sql: postgres.Sql, userId: string, assetId: string): Promise<string | null> {
  const [row] = await sql<{ storage_key: string }[]>`
    select storage_key from user_assets
    where id = ${assetId} and user_id = ${userId} and status = 'ready' and kind in ('upload', 'brand', 'cutout')`;
  return row?.storage_key ?? null;
}

/** Image loader for renderToBuffer: enforces ownership + the static allowlist. */
export function makeImageLoader(deps: ExportDeps, userId: string) {
  return async (src: string): Promise<Buffer | null> => {
    const c = classifyImageSrc(src);
    if (c.kind === 'asset') {
      const key = await ownedAssetKey(deps.sql, userId, c.id);
      return key ? deps.storage.get(key) : null;
    }
    if (c.kind === 'static') return readPublicAsset(deps.publicDir, src);
    return null;
  };
}

/** Every image source that would be refused for this user (used to reject a job up front). */
export async function refusedImageSources(sql: postgres.Sql, userId: string, srcs: string[]): Promise<{ src: string; reason: string }[]> {
  const out: { src: string; reason: string }[] = [];
  for (const src of srcs) {
    const c = classifyImageSrc(src);
    if (c.kind === 'refused') out.push({ src: src.slice(0, 120), reason: c.reason });
    else if (c.kind === 'asset' && !(await ownedAssetKey(sql, userId, c.id))) out.push({ src, reason: 'asset not found' });
  }
  return out;
}

/* ------------------------------------------------------------------ templates */

export async function loadTemplateVersion(sql: postgres.Sql, id: string, version?: number): Promise<Template | null> {
  let def: unknown;
  if (version) {
    const [row] = await sql<{ definition: unknown }[]>`select definition from template_versions where template_id = ${id} and version = ${version}`;
    def = row?.definition;
  }
  if (!def) {
    const [row] = await sql<{ definition: unknown }[]>`select definition from templates where id = ${id} and status <> 'archived'`;
    def = row?.definition;
  }
  return def ? parseTemplate(def) : null;
}

/* ------------------------------------------------------------------ jobs */

async function recordEvent(sql: postgres.Sql, name: string, props: Record<string, unknown>, userId: string) {
  try {
    await sql`insert into analytics_events (user_id, name, props) values (${userId}, ${name}, ${sql.json(props as never)})`;
  } catch {
    /* analytics never breaks exports */
  }
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`render timed out after ${ms}ms`)), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** Render every requested artboard and assemble one PDF (one page per artboard, page size = artboard aspect). */
export async function renderPdf(
  template: Template,
  doc: ProjectDocument,
  brand: BrandProfile | null,
  artboardIds: string[],
  opts: { forceFields?: Record<string, unknown>; loadImageBytes?: (src: string) => Promise<Buffer | Uint8Array | null>; title?: string } = {},
): Promise<{ buffer: Buffer; pages: number; pixels: number; firstWidth: number; firstHeight: number }> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(opts.title ?? template.name);
  pdf.setCreator('WKeyClub');
  pdf.setProducer('WKeyClub');
  let pixels = 0;
  let first = { w: 0, h: 0 };
  for (const artboardId of artboardIds) {
    const resolved = resolveArtboard(template, doc, brand, { artboardId, forceFields: opts.forceFields });
    if (resolved.artboardId !== artboardId) throw new Error(`unknown artboard ${artboardId}`);
    const scale = pdfPageScale(resolved.width, resolved.height);
    // opaque pages embed as JPEG (small files); transparent ones keep alpha as PNG
    const opaque = !resolved.transparent && resolved.background !== undefined;
    const out = await withTimeout(
      renderToBuffer(resolved, { format: opaque ? 'jpg' : 'png', quality: 90, scale, watermark: false, showPlaceholders: false, loadImageBytes: opts.loadImageBytes }),
      RENDER_TIMEOUT_MS,
    );
    const img = opaque ? await pdf.embedJpg(out.buffer) : await pdf.embedPng(out.buffer);
    const pw = resolved.width * PDF_POINTS_PER_PX;
    const ph = resolved.height * PDF_POINTS_PER_PX;
    const page = pdf.addPage([pw, ph]);
    page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
    pixels += out.width * out.height;
    if (!first.w) first = { w: out.width, h: out.height };
  }
  const bytes = await pdf.save();
  return { buffer: Buffer.from(bytes), pages: artboardIds.length, pixels, firstWidth: first.w, firstHeight: first.h };
}

async function processPdfJob(deps: ExportDeps, job: ExportJobRow, template: Template, doc: ProjectDocument, brand: BrandProfile | null): Promise<{ assetId: string; pixels: number; pages: number }> {
  const { sql } = deps;
  const input = job.input;
  const ids = input.artboardIds?.length ? input.artboardIds : template.artboards.map((a) => a.id);
  const out = await withTimeout(renderPdf(template, doc, brand, ids, { forceFields: input.forceFields, loadImageBytes: makeImageLoader(deps, job.user_id) }), PDF_TIMEOUT_MS);
  const key = `users/${job.user_id}/exports/${job.id}.pdf`;
  await deps.storage.put(key, out.buffer, 'application/pdf');
  const filename = `${template.id}-${out.pages}-page${out.pages > 1 ? 's' : ''}.pdf`.replace(/[^\w.-]+/g, '-');
  const [asset] = await sql<{ id: string }[]>`
    insert into user_assets (user_id, kind, status, storage_key, filename, mime, bytes, width, height, meta)
    values (${job.user_id}, 'export', 'ready', ${key}, ${filename}, 'application/pdf', ${out.buffer.length}, ${out.firstWidth}, ${out.firstHeight},
      ${sql.json({ jobId: job.id, templateId: template.id, pages: out.pages, artboardIds: ids } as never)})
    on conflict (storage_key) do update set bytes = excluded.bytes, width = excluded.width, height = excluded.height, status = 'ready'
    returning id`;
  return { assetId: asset.id, pixels: out.pixels, pages: out.pages };
}

/** Render + store an already-claimed (status=running) job. Marks it succeeded or failed. */
export async function processClaimedJob(deps: ExportDeps, job: ExportJobRow): Promise<ExportJobRow> {
  const { sql } = deps;
  const started = Date.now();
  try {
    registerNodeFonts(path.join(deps.publicDir, 'fonts'));
    const input = job.input;
    const doc = ProjectDocument.parse(input.document);
    const template = await loadTemplateVersion(sql, job.template_id, input.templateVersion);
    if (!template) throw new Error('template not found');
    const brand = input.brand ? BrandProfileSchema.parse(input.brand) : null;
    if (job.format === 'pdf') {
      const pdf = await processPdfJob(deps, job, template, doc, brand);
      const renderMs = Date.now() - started;
      const [row] = await sql<ExportJobRow[]>`
        update export_jobs set status = 'succeeded', output_asset_id = ${pdf.assetId}, error = null, render_ms = ${renderMs},
          output_pixels = ${pdf.pixels}, finished_at = now()
        where id = ${job.id} returning *`;
      await recordEvent(sql, 'export_succeeded', { format: 'pdf', templateId: template.id, renderMs, pixels: pdf.pixels, pages: pdf.pages }, job.user_id);
      return row;
    }
    const resolved = resolveArtboard(template, doc, brand, { artboardId: job.artboard_id, forceFields: input.forceFields });
    const format = (['png', 'jpg', 'webp'].includes(job.format) ? job.format : 'png') as RasterFormat;
    const scale = Math.max(0.1, Math.min(Number(input.scale ?? job.scale) || 1, template.maxExportScale));
    const out = await withTimeout(
      renderToBuffer(resolved, { format, scale, time: input.time, watermark: false, showPlaceholders: false, loadImageBytes: makeImageLoader(deps, job.user_id) }),
      RENDER_TIMEOUT_MS,
    );
    const ext = format;
    const key = `users/${job.user_id}/exports/${job.id}.${ext}`;
    await deps.storage.put(key, out.buffer, MIME[format]);
    const filename = `${template.id}-${resolved.artboardId}${input.variant ? `-${input.variant}` : ''}-${Math.round(resolved.width * scale)}x${Math.round(resolved.height * scale)}.${ext}`.replace(/[^\w.-]+/g, '-');
    const [asset] = await sql<{ id: string }[]>`
      insert into user_assets (user_id, kind, status, storage_key, filename, mime, bytes, width, height, meta)
      values (${job.user_id}, 'export', 'ready', ${key}, ${filename}, ${MIME[format]}, ${out.buffer.length}, ${out.width}, ${out.height}, ${sql.json({ jobId: job.id, templateId: template.id } as never)})
      on conflict (storage_key) do update set bytes = excluded.bytes, width = excluded.width, height = excluded.height, status = 'ready'
      returning id`;
    const renderMs = Date.now() - started;
    const [row] = await sql<ExportJobRow[]>`
      update export_jobs set status = 'succeeded', output_asset_id = ${asset.id}, error = null, render_ms = ${renderMs},
        output_pixels = ${out.width * out.height}, finished_at = now()
      where id = ${job.id} returning *`;
    await recordEvent(sql, 'export_succeeded', { format, tool: toolKeyForKind(template.kind), templateId: template.id, renderMs, pixels: out.width * out.height }, job.user_id);
    return row;
  } catch (err) {
    const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
    const [row] = await sql<ExportJobRow[]>`
      update export_jobs set status = 'failed', error = ${message}, render_ms = ${Date.now() - started}, finished_at = now()
      where id = ${job.id} returning *`;
    const [t] = await sql<{ kind: string }[]>`select kind from templates where id = ${job.template_id}`.catch(() => []);
    await recordEvent(sql, 'export_failed', { format: job.format, tool: t ? toolKeyForKind(t.kind) : 'unknown', templateId: job.template_id, error: message }, job.user_id);
    return row;
  }
}

/** Claim a specific queued job (inline path). Returns null if someone else already took it. */
export async function claimJob(sql: postgres.Sql, jobId: string): Promise<ExportJobRow | null> {
  const [row] = await sql<ExportJobRow[]>`
    update export_jobs set status = 'running', started_at = now(), attempts = attempts + 1
    where id = ${jobId} and status = 'queued' returning *`;
  return row ?? null;
}

/** Claim the oldest queued job (worker path) with `for update skip locked` so workers never collide. */
export async function claimNextJob(sql: postgres.Sql): Promise<ExportJobRow | null> {
  const rows = await sql.begin(async (tx) => {
    const [next] = await tx<{ id: string }[]>`
      select id from export_jobs where status = 'queued' order by created_at asc limit 1 for update skip locked`;
    if (!next) return [];
    return tx<ExportJobRow[]>`
      update export_jobs set status = 'running', started_at = now(), attempts = attempts + 1
      where id = ${next.id} returning *`;
  });
  return (rows as ExportJobRow[])[0] ?? null;
}

/** Re-queue jobs stuck in `running` (crashed process). Gives up after 3 attempts. */
export async function requeueStale(sql: postgres.Sql, olderThanMinutes = 10): Promise<number> {
  const failed = await sql`
    update export_jobs set status = 'failed', error = 'gave up after repeated timeouts', finished_at = now()
    where status = 'running' and started_at < now() - make_interval(mins => ${olderThanMinutes}) and attempts >= 3 returning id`;
  const requeued = await sql`
    update export_jobs set status = 'queued'
    where status = 'running' and started_at < now() - make_interval(mins => ${olderThanMinutes}) and attempts < 3 returning id`;
  return requeued.length + failed.length;
}

/** Resolved image sources of a job input (for up-front validation). PDF jobs check every page. */
export function jobImageSources(template: Template, input: ExportJobInput, artboardId: string): string[] {
  const doc = ProjectDocument.parse(input.document);
  const ids = input.artboardIds?.length ? input.artboardIds : [artboardId];
  const out = new Set<string>();
  for (const id of ids) for (const src of collectImageSources(resolveArtboard(template, doc, input.brand, { artboardId: id, forceFields: input.forceFields }))) out.add(src);
  return [...out];
}
