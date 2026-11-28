'use client';
import { useEffect, useRef, useState } from 'react';
import { getArtboard, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { ApiError, api, errorMessage } from '@/lib/studio/client';
import { exportPdf, pickWebmMime, recordWebm, serverExport, triggerDownload, type RasterFormat } from '@/lib/studio/exporting';
import type { ToolMode } from '@/lib/studio/tools';
import { Btn, Hint, Icon, Label, Segmented, Spinner } from './ui';
import { cn } from '@/lib/cn';

const RES_PRESETS = [
  { value: '720', label: '720p', h: 720 },
  { value: '1080', label: '1080p', h: 1080 },
  { value: '1440', label: '1440p', h: 1440 },
];

export function ExportMenu({ template, doc, brand, toolMode, signedIn, ensureSaved, onPaywall, needSignIn, projectId }: { template: Template; doc: ProjectDocument; brand: BrandProfile | null; toolMode: ToolMode; signedIn: boolean; ensureSaved: () => Promise<string | null>; onPaywall: () => void; needSignIn: (reason: string) => void; projectId: string | null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const ab = getArtboard(template, doc.artboardId);
  const formats = (['png', 'jpg', 'webp'] as RasterFormat[]).filter((f) => f === 'png' || template.exportFormats.includes(f));
  const [format, setFormat] = useState<RasterFormat>(ab.transparent ? 'png' : formats.includes('jpg') && toolMode === 'thumbnail' ? 'jpg' : 'png');
  const [which, setWhich] = useState<'current' | 'all'>('current');
  const scales = Array.from({ length: Math.floor(template.maxExportScale) }, (_, i) => i + 1);
  const [scale, setScale] = useState('1');
  const [res, setRes] = useState('1080');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState<{ label: string; url: string }[]>([]);
  const webm = template.exportFormats.includes('webm') && template.artboards.some((a) => a.durationMs > 0);
  const [webmProgress, setWebmProgress] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);

  const scaleFor = (h: number) => (toolMode === 'overlay' ? Math.min(template.maxExportScale, (RES_PRESETS.find((r) => r.value === res)?.h ?? 1080) / h) : Number(scale));
  const targets = which === 'all' ? template.artboards : [ab];

  const run = async () => {
    if (!signedIn) return needSignIn('Sign in to export. Free templates export without a watermark.');
    setError('');
    setDone([]);
    const id = await ensureSaved();
    if (!id) return;
    for (const a of targets) {
      setBusy(a.label);
      try {
        const r = await serverExport({ projectId: id, artboardId: a.id, format, scale: Math.round(scaleFor(a.height) * 10000) / 10000 }, (s) => setBusy(`${a.label} (${s})`));
        setDone((d) => [...d, { label: `${a.label}, ${r.width} × ${r.height}`, url: r.downloadUrl! }]);
        triggerDownload(r.downloadUrl!);
      } catch (e) {
        if (e instanceof ApiError && e.status === 402) {
          setOpen(false);
          onPaywall();
        } else setError(errorMessage(e));
        break;
      }
    }
    setBusy(null);
  };

  const pdf = template.exportFormats.includes('pdf');
  const runPdf = async () => {
    if (!signedIn) return needSignIn('Sign in to export a PDF. Free templates export without a watermark.');
    setError('');
    const id = await ensureSaved();
    if (!id) return;
    setBusy('PDF');
    try {
      const r = await exportPdf(id, (s) => setBusy(`PDF (${s})`));
      setDone((d) => [...d, { label: `PDF, ${template.artboards.length} page${template.artboards.length > 1 ? 's' : ''}`, url: r.downloadUrl! }]);
      triggerDownload(r.downloadUrl!);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        setOpen(false);
        onPaywall();
      } else setError(errorMessage(e));
    }
    setBusy(null);
  };

  const runWebm = async () => {
    if (!signedIn) return needSignIn('Sign in to export video.');
    setError('');
    const id = await ensureSaved();
    if (!id) return;
    try {
      await api('/api/exports/authorize', { method: 'POST', json: { projectId: id, format: 'webm', artboardId: ab.id } });
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) {
        setOpen(false);
        return onPaywall();
      }
      return setError(errorMessage(e));
    }
    try {
      setWebmProgress(0);
      const blob = await recordWebm(template, doc, brand, ab.id, setWebmProgress);
      const url = URL.createObjectURL(blob);
      triggerDownload(url, `${template.id}-${ab.id}.webm`);
      setDone((d) => [...d, { label: `${ab.label}, WebM, ${(ab.durationMs / 1000).toFixed(1)} s`, url }]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setWebmProgress(null);
    }
  };

  return (
    <div ref={ref} className="relative">
      <Btn variant="primary" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="export-open">
        <Icon name="download" size={14} /> Export
      </Btn>
      {open && (
        <div className="absolute right-0 top-10 z-50 flex w-[300px] flex-col gap-4 rounded-[8px] border border-line bg-ink-2 p-4 shadow-2xl shadow-black/60" data-testid="export-menu">
          {template.artboards.length > 1 && (
            <div className="flex flex-col gap-1.5">
              <Label>{pdf ? 'Pages' : 'Sizes'}</Label>
              <Segmented value={which} options={[{ value: 'current', label: pdf ? 'This page' : ab.aspect || 'This one' }, { value: 'all', label: `All ${template.artboards.length}` }]} onChange={setWhich} />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label>Format</Label>
            <Segmented value={format} options={formats.map((f) => ({ value: f, label: f.toUpperCase() }))} onChange={setFormat} />
            {ab.transparent && format !== 'png' && <span className="text-[12px] text-warn">Only PNG keeps transparency.</span>}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>{toolMode === 'overlay' ? 'Resolution' : 'Scale'}</Label>
            {toolMode === 'overlay' ? (
              <Segmented value={res} options={RES_PRESETS.filter((r) => r.h / ab.height <= template.maxExportScale).map((r) => ({ value: r.value, label: r.label }))} onChange={setRes} />
            ) : (
              <Segmented value={scale} options={scales.map((s) => ({ value: String(s), label: `${s}×` }))} onChange={setScale} />
            )}
            <span className="font-mono text-[11px] text-mute">
              {targets.map((a) => `${Math.round(a.width * scaleFor(a.height))} × ${Math.round(a.height * scaleFor(a.height))}`).join(', ')}
            </span>
          </div>
          <Btn variant={pdf ? 'secondary' : 'primary'} className="h-9" onClick={run} disabled={!!busy || webmProgress !== null} data-testid="export-run">
            {busy && !busy.startsWith('PDF') ? <Spinner /> : <Icon name="download" size={14} />} {busy && !busy.startsWith('PDF') ? `Rendering ${busy}` : signedIn ? `Export ${format.toUpperCase()}${targets.length > 1 ? `, ${targets.length} files` : ''}` : 'Sign in to export'}
          </Btn>
          {pdf && (
            <div className="flex flex-col gap-1.5 border-t border-line pt-4">
              <Btn variant="primary" className="h-9" onClick={runPdf} disabled={!!busy || webmProgress !== null} data-testid="export-pdf">
                {busy?.startsWith('PDF') ? <Spinner /> : <Icon name="pages" size={14} />} {busy?.startsWith('PDF') ? `Rendering ${busy}` : `Export PDF, ${template.artboards.length} page${template.artboards.length > 1 ? 's' : ''}`}
              </Btn>
              <Hint>One file with every page, at print resolution.</Hint>
            </div>
          )}
          {webm && (
            <div className="flex flex-col gap-1.5 border-t border-line pt-4">
              <Label>Video</Label>
              <Btn onClick={runWebm} disabled={webmProgress !== null || !!busy || !pickWebmMime()} data-testid="export-webm">
                {webmProgress !== null ? <Spinner /> : <Icon name="film" size={14} />} {webmProgress !== null ? `Recording ${Math.round(webmProgress * 100)}%` : `Record WebM, ${(ab.durationMs / 1000).toFixed(1)} s`}
              </Btn>
              <Hint>Records in your browser in real time, so it takes {(ab.durationMs / 1000).toFixed(0)} seconds. {pickWebmMime() ? '' : 'Needs Chrome, Edge or Firefox.'}</Hint>
            </div>
          )}
          {error && <p className="text-[12px] text-danger" role="alert">{error}</p>}
          {done.length > 0 && (
            <ul className="flex flex-col gap-1.5 border-t border-line pt-3" data-testid="export-done">
              {done.map((d, i) => (
                <li key={i}>
                  <a href={d.url} className={cn('flex items-center justify-between gap-2 text-[12px] text-bone-2 hover:text-bone')} download>
                    <span className="truncate">{d.label}</span>
                    <Icon name="download" size={14} />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {!projectId && signedIn && <Hint>Saving your draft to your account first…</Hint>}
        </div>
      )}
    </div>
  );
}
