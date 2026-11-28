import 'server-only';
import { z } from 'zod';
import { getArtboard, type Template } from '@wkey/templates';
import { DEFAULT_MAX_PIXELS } from '@wkey/renderer/node';
import { sql } from '@/server/db';
import { storage } from '@/server/storage';
import { getBrand } from '@/server/brand';
import { canUseTemplate } from '@/server/entitlements';
import { rateLimit, dailyCount } from '@/server/rate-limit';
import { track } from '@/server/analytics';
import { signToken } from '@/server/crypto';
import { toolKeyForKind } from '@/lib/studio/tools';
import { HttpError, badRequest, notFound } from '@/server/http';
import type { SessionUser } from '@/server/auth';
import { assertUuid, loadStudioTemplate, publicDir, unlockProductsFor } from './common';
import { getProject } from './projects';
import { hasSavedBrand } from './pages';
import { claimJob, jobImageSources, pdfPageScale, processClaimedJob, refusedImageSources, type ExportDeps, type ExportJobInput, type ExportJobRow } from './export-core';

/** Exports per rolling 24h for an account (cost control). Tune here. */
export const EXPORT_DAILY_LIMIT = 40;
/** Jobs above this many output pixels are left for the worker instead of rendering inline. */
export const INLINE_MAX_PIXELS = 3840 * 2160;
/** How long the request waits for an inline render before answering "running". */
export const INLINE_WAIT_MS = 20_000;

export const ExportBody = z.object({
  projectId: z.string(),
  artboardId: z.string().max(40).optional(),
  /** pdf = one multi-page document of every artboard (or `artboardIds`, in that order) */
  format: z.enum(['png', 'jpg', 'webp', 'pdf']),
  artboardIds: z.array(z.string().max(40)).min(1).max(12).optional(),
  scale: z.number().min(0.25).max(4).optional(),
  /** stream-screen sets: render one option of a select field (its presets apply) */
  forceSelect: z.object({ key: z.string().max(60), value: z.string().max(60) }).optional(),
});

export const AuthorizeBody = z.object({ projectId: z.string(), format: z.literal('webm').default('webm'), artboardId: z.string().max(40).optional() });

export function exportDeps(): ExportDeps {
  return { sql, storage: storage(), publicDir: publicDir() };
}

async function gate(user: SessionUser, templateId: string) {
  if (!(await canUseTemplate(user.id, templateId))) {
    const unlockProducts = await unlockProductsFor(templateId);
    await track('paywall_shown', { templateId, where: 'export' }, { userId: user.id });
    throw new HttpError(402, 'payment_required', 'Unlock this template to export it without the watermark', { unlockProducts });
  }
}

async function quota(user: SessionUser) {
  await rateLimit(`exports:${user.id}`, 20, 60);
  const used = await dailyCount('export_jobs', user.id);
  if (used >= EXPORT_DAILY_LIMIT) {
    throw new HttpError(429, 'quota_exceeded', `Daily export limit reached (${EXPORT_DAILY_LIMIT}/day). It resets on a rolling 24h window.`, { limit: EXPORT_DAILY_LIMIT, used });
  }
}

function forceFieldsFor(template: Template, sel?: { key: string; value: string }): Record<string, unknown> | undefined {
  if (!sel) return undefined;
  const field = template.fields.find((f) => f.key === sel.key && f.type === 'select');
  if (!field || !field.options?.some((o) => o.value === sel.value)) throw badRequest('Unknown screen option');
  return { ...(field.optionPresets?.[sel.value] ?? {}), [field.key]: sel.value };
}

export interface ExportStatus {
  jobId: string;
  status: string;
  downloadUrl?: string;
  error?: string;
  width?: number;
  height?: number;
}

async function statusOf(job: Pick<ExportJobRow, 'id' | 'status' | 'error' | 'output_asset_id' | 'user_id'>): Promise<ExportStatus> {
  const out: ExportStatus = { jobId: job.id, status: job.status };
  if (job.status === 'failed') out.error = 'Export failed — try again, or contact support if it keeps happening.';
  if (job.status === 'succeeded' && job.output_asset_id) {
    const [asset] = await sql<{ storage_key: string; filename: string | null; width: number | null; height: number | null }[]>`
      select storage_key, filename, width, height from user_assets where id = ${job.output_asset_id} and user_id = ${job.user_id}`;
    if (asset) {
      out.downloadUrl = await storage().downloadUrl(asset.storage_key, { filename: asset.filename ?? undefined, ttlSeconds: 600 });
      out.width = asset.width ?? undefined;
      out.height = asset.height ?? undefined;
    }
  }
  return out;
}

export async function requestExport(user: SessionUser, body: z.infer<typeof ExportBody>, deps: ExportDeps = exportDeps()): Promise<ExportStatus> {
  await quota(user);
  const project = await getProject(user.id, body.projectId);
  const st = await loadStudioTemplate(project.templateId, { version: project.document.templateVersion || project.templateVersion, user, allowArchived: true });
  if (!st) throw notFound('Template');
  const template = st.template;
  await gate(user, template.id);

  if (body.format !== 'png' && !template.exportFormats.includes(body.format)) throw badRequest(`This template exports as ${template.exportFormats.filter((f) => ['png', 'jpg', 'webp', 'pdf'].includes(f)).join(', ') || 'png'}`);
  if (body.format === 'pdf') return requestPdfExport(user, body, project, template, deps);
  const artboard = getArtboard(template, body.artboardId ?? project.document.artboardId);
  if (body.artboardId && artboard.id !== body.artboardId) throw badRequest('Unknown artboard');
  const scale = Math.min(body.scale ?? 1, template.maxExportScale);
  const brand = project.document.brandSync && (await hasSavedBrand(user.id)) ? await getBrand(user.id) : null;
  const input: ExportJobInput = { document: project.document, templateVersion: template.version, brand, forceFields: forceFieldsFor(template, body.forceSelect), variant: body.forceSelect?.value.replace(/[^\w-]+/g, '').slice(0, 40), scale };

  // SSRF / ownership: refuse the whole job if any image is foreign or external (never fetched)
  const refused = await refusedImageSources(sql, user.id, jobImageSources(template, input, artboard.id));
  if (refused.length) throw new HttpError(422, 'image_refused', 'This design uses images you can’t export (only your own uploads and WKeyClub assets are allowed).', { refused });

  const [job] = await sql<ExportJobRow[]>`
    insert into export_jobs (user_id, project_id, template_id, artboard_id, format, scale, status, input)
    values (${user.id}, ${project.id}, ${template.id}, ${artboard.id}, ${body.format}, ${scale}, 'queued', ${sql.json(input as never)})
    returning *`;
  await track('export_requested', { format: body.format, tool: toolKeyForKind(template.kind), templateId: template.id, scale }, { userId: user.id });

  const pixels = artboard.width * artboard.height * scale * scale;
  if (pixels > INLINE_MAX_PIXELS || pixels > DEFAULT_MAX_PIXELS) return { jobId: job.id, status: 'queued' };

  const claimed = await claimJob(sql, job.id);
  if (!claimed) return { jobId: job.id, status: 'queued' };
  const run = processClaimedJob(deps, claimed);
  const done = await Promise.race([run, new Promise<null>((r) => setTimeout(() => r(null), INLINE_WAIT_MS))]);
  if (!done) return { jobId: job.id, status: 'running' };
  return statusOf(done);
}

/** Multi-page PDF: same gate / quota / SSRF checks as rasters, one job and one quota unit for the whole document. */
async function requestPdfExport(user: SessionUser, body: z.infer<typeof ExportBody>, project: Awaited<ReturnType<typeof getProject>>, template: Template, deps: ExportDeps): Promise<ExportStatus> {
  const known = new Set(template.artboards.map((a) => a.id));
  const ids = body.artboardIds ? [...new Set(body.artboardIds)] : template.artboards.map((a) => a.id);
  if (ids.some((id) => !known.has(id))) throw badRequest('Unknown artboard');
  const brand = project.document.brandSync && (await hasSavedBrand(user.id)) ? await getBrand(user.id) : null;
  const input: ExportJobInput = { document: project.document, templateVersion: template.version, brand, artboardIds: ids };
  const refused = await refusedImageSources(sql, user.id, jobImageSources(template, input, ids[0]));
  if (refused.length) throw new HttpError(422, 'image_refused', 'This design uses images you can’t export (only your own uploads and WKeyClub assets are allowed).', { refused });

  const pageLabel = ids.length === template.artboards.length ? 'all' : ids.join(',').slice(0, 200);
  const [job] = await sql<ExportJobRow[]>`
    insert into export_jobs (user_id, project_id, template_id, artboard_id, format, scale, status, input)
    values (${user.id}, ${project.id}, ${template.id}, ${pageLabel}, 'pdf', 1, 'queued', ${sql.json(input as never)})
    returning *`;
  await track('export_requested', { format: 'pdf', templateId: template.id, pages: ids.length }, { userId: user.id });

  // pages render one at a time (each ≤ the inline pixel cap), so documents render inline
  const pageTooBig = ids.some((id) => {
    const a = template.artboards.find((x) => x.id === id)!;
    const s = pdfPageScale(a.width, a.height);
    return a.width * a.height * s * s > INLINE_MAX_PIXELS;
  });
  if (pageTooBig) return { jobId: job.id, status: 'queued' };
  const claimed = await claimJob(sql, job.id);
  if (!claimed) return { jobId: job.id, status: 'queued' };
  const run = processClaimedJob(deps, claimed);
  const done = await Promise.race([run, new Promise<null>((r) => setTimeout(() => r(null), INLINE_WAIT_MS))]);
  if (!done) return { jobId: job.id, status: 'running' };
  return statusOf(done);
}

export async function getExportStatus(userId: string, jobId: string): Promise<ExportStatus> {
  assertUuid(jobId, 'Export');
  const [job] = await sql<ExportJobRow[]>`select id, status, error, output_asset_id, user_id from export_jobs where id = ${jobId} and user_id = ${userId}`;
  if (!job) throw notFound('Export');
  return statusOf(job);
}

/**
 * Entitlement gate for client-side (MediaRecorder) WebM exports. Counts against the daily quota
 * (recorded as an analytics event; export_jobs only tracks server renders).
 */
export async function authorizeClientExport(user: SessionUser, body: z.infer<typeof AuthorizeBody>): Promise<{ ok: true; token: string }> {
  await rateLimit(`exports:${user.id}`, 20, 60);
  const project = await getProject(user.id, body.projectId);
  const st = await loadStudioTemplate(project.templateId, { version: project.templateVersion, user, allowArchived: true });
  if (!st) throw notFound('Template');
  await gate(user, st.template.id);
  if (!st.template.exportFormats.includes('webm') && !st.template.artboards.some((a) => a.durationMs > 0)) throw badRequest('This template has no animation to record');
  const [{ n }] = await sql<{ n: number }[]>`
    select count(*)::int as n from analytics_events where user_id = ${user.id} and name = 'export_succeeded' and props->>'format' = 'webm' and created_at > now() - interval '1 day'`;
  if (n >= EXPORT_DAILY_LIMIT) throw new HttpError(429, 'quota_exceeded', `Daily video export limit reached (${EXPORT_DAILY_LIMIT}/day).`);
  await track('export_succeeded', { format: 'webm', tool: toolKeyForKind(st.template.kind), templateId: st.template.id, artboardId: body.artboardId ?? project.document.artboardId, clientSide: true }, { userId: user.id });
  const token = signToken({ uid: user.id, pid: project.id, f: 'webm' }, 'client-export', 15 * 60);
  return { ok: true, token };
}
