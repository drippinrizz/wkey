'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type { OwnerSource } from '@/lib/widgets/payload';
import { apiFetch, copyText } from './api';
import { Toggle } from './controls';

/** The OBS URL card: copy, size, enable/disable, rotate (invalidates the old URL), delete, setup steps. */
export function SourcePanel({ source, onChange }: { source: OwnerSource; onChange: (s: OwnerSource) => void }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<'enable' | 'rotate' | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'rotate' | 'delete' | null>(null);

  const copy = async () => {
    if (await copyText(source.url)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  const setEnabled = async (enabled: boolean) => {
    setBusy('enable');
    setError(null);
    const res = await apiFetch<{ source: OwnerSource }>(`/api/sources/${source.id}`, { method: 'PATCH', body: { enabled } });
    setBusy(null);
    if (res.ok) onChange(res.data.source);
    else setError(res.error);
  };

  const rotate = async () => {
    setBusy('rotate');
    setError(null);
    const res = await apiFetch<{ token: string; url: string }>(`/api/sources/${source.id}/rotate`, { method: 'POST' });
    setBusy(null);
    setConfirm(null);
    if (res.ok) onChange({ ...source, token: res.data.token, url: res.data.url, lastSeenAt: null });
    else setError(res.error);
  };

  const remove = async () => {
    setBusy('delete');
    setError(null);
    const res = await apiFetch(`/api/sources/${source.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/studio/widgets');
      router.refresh();
    } else {
      setBusy(null);
      setError(res.error);
    }
  };

  const w = source.size?.width ?? 1920;
  const h = source.size?.height ?? 1080;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="label">Browser source URL</span>
          <span className={`label ${source.enabled ? 'text-acid' : ''}`}>{source.enabled ? '● Enabled' : '○ Disabled'}</span>
        </div>
        <div className="flex gap-2">
          <input
            readOnly
            value={source.url}
            aria-label="Browser source URL"
            onFocus={(e) => e.currentTarget.select()}
            className="h-10 min-w-0 flex-1 rounded-xs border border-line bg-ink-2 px-3 font-mono text-xs text-bone-2 outline-none focus:border-acid"
          />
          <Button type="button" onClick={copy} className="w-24 shrink-0">
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="mt-2 text-xs text-mute">Treat this link like a password: anyone with it can show this source. Rotate it if it leaks.</p>
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xs border border-line bg-line text-sm">
        <div className="bg-ink-2 p-3">
          <dt className="label">OBS width</dt>
          <dd className="mt-1.5 font-mono text-bone">{w}</dd>
        </div>
        <div className="bg-ink-2 p-3">
          <dt className="label">OBS height</dt>
          <dd className="mt-1.5 font-mono text-bone">{h}</dd>
        </div>
      </dl>

      <Toggle checked={source.enabled} onChange={(v) => void setEnabled(v)} label="Enabled" hint="Disabled sources render nothing in OBS (transparent)." />

      {error && (
        <p role="alert" className="border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {confirm === 'rotate' ? (
          <div className="flex w-full flex-col gap-2 rounded-xs border border-warn/40 bg-warn/5 p-3">
            <p className="text-sm text-bone-2">The current URL stops working immediately. You’ll need to paste the new one into OBS.</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={rotate} disabled={busy === 'rotate'}>
                {busy === 'rotate' ? 'Rotating…' : 'Rotate URL'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : confirm === 'delete' ? (
          <div className="flex w-full flex-col gap-2 rounded-xs border border-danger/40 bg-danger/5 p-3">
            <p className="text-sm text-bone-2">Delete “{source.name}”? The URL stops working and this can’t be undone.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="danger" onClick={remove} disabled={busy === 'delete'}>
                {busy === 'delete' ? 'Deleting…' : 'Delete source'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button size="sm" variant="secondary" onClick={() => setConfirm('rotate')}>
              Rotate URL
            </Button>
            <Button size="sm" variant="danger" onClick={() => setConfirm('delete')}>
              Delete
            </Button>
          </>
        )}
      </div>

      <div className="rounded-xs border border-line p-4">
        <div className="label mb-3">Add to OBS</div>
        <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm text-bone-2 marker:font-mono marker:text-acid">
          <li>Copy the URL above.</li>
          <li>
            In OBS: <span className="text-bone">Sources → + → Browser</span>, name it, press OK.
          </li>
          <li>Paste the URL, set Width {w} and Height {h}.</li>
          <li>Leave Custom CSS empty (the page is already transparent), then OK.</li>
          <li>Position it in your scene. Edits here appear on stream within ~5 seconds.</li>
        </ol>
        <Link href="/guides/obs-browser-source" className="mt-3 inline-block font-mono text-[11px] uppercase tracking-[0.14em] text-acid hover:underline">
          Full OBS / Streamlabs guide →
        </Link>
      </div>
    </div>
  );
}
