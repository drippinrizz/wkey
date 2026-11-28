'use client';
import { collectImageSources, getArtboard, resolveArtboard, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { renderArtboard } from '@wkey/renderer';
import { ApiError, api, getImage, loadArtboardFonts } from './client';

export type RasterFormat = 'png' | 'jpg' | 'webp';

export interface ExportRequest {
  projectId: string;
  artboardId?: string;
  format: RasterFormat | 'pdf';
  scale?: number;
  forceSelect?: { key: string; value: string };
  /** pdf: pages to include, in order (default: every artboard) */
  artboardIds?: string[];
}

export interface ExportResult {
  jobId: string;
  status: string;
  downloadUrl?: string;
  width?: number;
  height?: number;
  error?: string;
}

/** Server export: POST, then poll until done (large jobs run on the worker). */
export async function serverExport(req: ExportRequest, onStatus?: (s: string) => void): Promise<ExportResult> {
  let res = await api<ExportResult>('/api/exports', { method: 'POST', json: req });
  const started = Date.now();
  while (res.status === 'queued' || res.status === 'running') {
    onStatus?.(res.status);
    if (Date.now() - started > 5 * 60_000) throw new ApiError(504, 'timeout', 'This export is taking longer than 5 minutes. Check your library later for the file.');
    await new Promise((r) => setTimeout(r, 1500));
    res = await api<ExportResult>(`/api/exports/${res.jobId}`);
  }
  if (res.status !== 'succeeded' || !res.downloadUrl) throw new ApiError(500, 'export_failed', res.error ?? 'Export failed');
  return res;
}

/** One multi-page PDF of every artboard (or the given pages), rendered server-side at print quality. */
export function exportPdf(projectId: string, onStatus?: (s: string) => void, artboardIds?: string[]): Promise<ExportResult> {
  return serverExport({ projectId, format: 'pdf', ...(artboardIds?.length ? { artboardIds } : {}) }, onStatus);
}

export function triggerDownload(url: string, filename?: string) {
  const a = document.createElement('a');
  a.href = url;
  if (filename) a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function pickWebmMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const m of ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported(m)) return m;
  return null;
}

/**
 * Record the artboard's timeline (exactly `durationMs`) to WebM in the browser with
 * canvas.captureStream(30) + MediaRecorder. Same renderer as preview/export.
 */
export async function recordWebm(template: Template, doc: ProjectDocument, brand: BrandProfile | null, artboardId: string, onProgress?: (p: number) => void, maxLongSide = 1920): Promise<Blob> {
  const mime = pickWebmMime();
  if (!mime) throw new ApiError(400, 'unsupported', 'Video export needs Chrome, Edge or Firefox');
  const ab = getArtboard(template, artboardId);
  const duration = ab.durationMs || 6000;
  const resolved = resolveArtboard(template, doc, brand, { artboardId: ab.id });
  await loadArtboardFonts(resolved);
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(collectImageSources(resolved).map(async (s) => { const i = await getImage(s); if (i) images.set(s, i); }));
  const scale = Math.min(1, maxLongSide / Math.max(ab.width, ab.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(ab.width * scale);
  canvas.height = Math.round(ab.height * scale);
  const ctx = canvas.getContext('2d')!;
  const draw = (t: number) => renderArtboard(ctx, resolved, { scale, images, time: t });
  draw(0);
  const stream = canvas.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<Blob>((resolve, reject) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    rec.onerror = () => reject(new ApiError(500, 'record_failed', 'Recording failed'));
  });
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const frame = () => {
      const t = Math.min(duration, performance.now() - t0);
      draw(t);
      onProgress?.(t / duration);
      if (t >= duration) return resolve();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  rec.stop();
  stream.getTracks().forEach((tr) => tr.stop());
  return done;
}
