'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import type { OwnerSource } from '@/lib/widgets/payload';
import { apiFetch, copyText } from './api';
import { Toggle } from './controls';

/** The OBS URL panel: copy, setup steps with the size, enable/disable, rotate (invalidates the old URL), delete. */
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
    <div className="flex flex-col gap-8">
      <section aria-labelledby="obs-url">
        <h2 id="obs-url" className="text-[15px] font-semibold">
          Add to OBS
        </h2>
        <div className="mt-3 flex gap-2">
          <input
            readOnly
            value={source.url}
            aria-label="Browser source URL"
            onFocus={(e) => e.currentTarget.select()}
            className="h-10 min-w-0 flex-1 rounded-[6px] border border-line bg-ink-2 px-3 font-mono text-[13px] text-bone-2 outline-none focus:border-bone-2"
          />
          <Button type="button" onClick={copy} className="w-28 shrink-0">
            {copied ? 'Copied' : 'Copy URL'}
          </Button>
        </div>
        <p className="mt-2 text-[13px] text-mute">Keep this URL private. Anyone who has it can show this source. If it leaks, replace it below.</p>

        <ol className="mt-5 flex list-decimal flex-col gap-2 pl-5 text-[14px] text-bone-2 marker:text-mute">
          <li>Copy the URL above.</li>
          <li>In OBS, click + under Sources and choose Browser. Give it a name and click OK.</li>
          <li>
            Paste the URL into the URL field. Set Width to <span className="font-mono text-[13px] text-bone">{w}</span> and Height to{' '}
            <span className="font-mono text-[13px] text-bone">{h}</span>.
          </li>
          <li>Leave Custom CSS empty, since the page is already transparent. Click OK.</li>
          <li>Move the source where you want it in your scene. Changes you make here show up on stream within about 5 seconds.</li>
        </ol>
        <Link href="/guides/obs-browser-source" className="mt-3 inline-block text-[14px] text-bone-2 underline underline-offset-4 hover:text-bone">
          Read the full OBS and Streamlabs guide
        </Link>
      </section>

      <section aria-labelledby="source-manage" className="flex flex-col gap-4">
        <h2 id="source-manage" className="text-[15px] font-semibold">
          Manage source
        </h2>
        <Toggle checked={source.enabled} onChange={(v) => void setEnabled(v)} label="Show on stream" hint="When this is off, the source is blank in OBS." />

        {error && (
          <p role="alert" className="rounded-[6px] bg-danger/10 px-3 py-2 text-[14px] text-danger">
            {error}
          </p>
        )}

        {confirm === 'rotate' ? (
          <div className="flex flex-col gap-3 rounded-[6px] bg-ink-2 p-4">
            <p className="text-[14px] text-bone-2">The current URL stops working right away. You’ll need to paste the new one into OBS.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={rotate} disabled={busy === 'rotate'}>
                {busy === 'rotate' ? 'Replacing…' : 'Replace URL'}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(null)}>
                Cancel
              </Button>
            </div>
          </div>
        ) : confirm === 'delete' ? (
          <div className="flex flex-col gap-3 rounded-[6px] bg-danger/10 p-4">
            <p className="text-[14px] text-bone-2">Delete “{source.name}”? Its URL stops working, and you can’t undo this.</p>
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
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setConfirm('rotate')}>
              Replace URL
            </Button>
            <Button size="sm" variant="danger" onClick={() => setConfirm('delete')}>
              Delete source
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
