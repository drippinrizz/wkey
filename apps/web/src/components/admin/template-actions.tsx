'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { buttonClass } from '@/components/ui/button';
import { adminFetch, errorText } from './api';
import { Notice, inputCls } from './fields';
import { cn } from '@/lib/cn';

export function TemplateStatusActions({ id, status, everPublished, pendingVersion, sort, previewUrl }: { id: string; status: 'draft' | 'published' | 'archived'; everPublished: boolean; pendingVersion: number | null; sort: number; previewUrl: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sortVal, setSortVal] = useState(String(sort));
  const [preview, setPreview] = useState(previewUrl ?? '');

  const run = async (fn: () => Promise<unknown>, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    setErr(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setErr(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const setStatus = (s: 'archived' | 'published' | 'draft', c?: string) => run(() => adminFetch(`/api/admin/templates/${id}/status`, 'POST', { status: s }), c);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {status === 'published' && (
          <button type="button" disabled={busy} className={buttonClass('secondary', 'sm')} onClick={() => setStatus('draft', 'Unpublish? The template disappears from the studio picker; existing projects keep rendering.')}>
            Unpublish
          </button>
        )}
        {status !== 'archived' && (
          <button type="button" disabled={busy} className={buttonClass('danger', 'sm')} onClick={() => setStatus('archived', 'Archive this template? It is hidden everywhere; projects pinned to its versions keep rendering from history.')}>
            Archive
          </button>
        )}
        {status === 'archived' && (
          <button type="button" disabled={busy} className={buttonClass('secondary', 'sm')} onClick={() => setStatus(everPublished ? 'published' : 'draft')}>
            Restore{everPublished ? ' as published' : ' as draft'}
          </button>
        )}
        {status === 'draft' && everPublished && (
          <button type="button" disabled={busy} className={buttonClass('primary', 'sm')} onClick={() => setStatus('published')}>
            Republish current
          </button>
        )}
        {pendingVersion && (
          <button type="button" disabled={busy} className={buttonClass('ghost', 'sm')} onClick={() => run(() => adminFetch(`/api/admin/templates/${id}/pending`, 'DELETE'), `Discard pending draft v${pendingVersion}?`)}>
            Discard draft v{pendingVersion}
          </button>
        )}
      </div>
      <div className="grid grid-cols-[80px_1fr_auto] items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-bone-2">Sort</span>
          <input value={sortVal} onChange={(e) => setSortVal(e.target.value.replace(/[^\d-]/g, ''))} className={cn(inputCls, 'h-8 text-right tabular-nums')} />
        </label>
        <label className="flex min-w-0 flex-col gap-1">
          <span className="text-[13px] font-medium text-bone-2">Preview image URL</span>
          <input value={preview} onChange={(e) => setPreview(e.target.value)} placeholder={`/previews/${id}.webp`} className={cn(inputCls, 'h-8 font-mono text-[12px]')} />
        </label>
        <button
          type="button"
          disabled={busy}
          className={buttonClass('secondary', 'sm')}
          onClick={() => run(() => adminFetch(`/api/admin/templates/${id}/meta`, 'PATCH', { sort: parseInt(sortVal || '0', 10) || 0, previewUrl: preview.trim() || null }))}
        >
          Save
        </button>
      </div>
      {err && (
        <Notice tone="error" onClose={() => setErr(null)}>
          {err}
        </Notice>
      )}
    </div>
  );
}
