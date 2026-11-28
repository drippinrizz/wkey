'use client';
import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { adminFetch, errorText } from './api';
import { Notice } from './fields';
import { bytes, dt } from './format';

export interface FileRow {
  id: string;
  filename: string;
  mime: string;
  bytes: number;
  version: number;
  createdAt: string | Date;
}

interface Upload {
  name: string;
  progress: number;
  state: 'uploading' | 'verifying' | 'done' | 'error';
  error?: string;
}

function putWithProgress(url: string, file: File, contentType: string, onProgress: (p: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.setRequestHeader('Content-Type', contentType);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage rejected the upload (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Network error during upload (check bucket CORS for direct uploads)'));
    xhr.send(file);
  });
}

/**
 * Downloadable files: presigned PUT straight to storage (products/<productId>/<fileId>/<name>),
 * then the server verifies the object exists before recording product_files.
 */
export function ProductFiles({ productId, initial }: { productId: string; initial: FileRow[] }) {
  const [files, setFiles] = useState<FileRow[]>(initial);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const patch = (name: string, p: Partial<Upload>) => setUploads((u) => u.map((x) => (x.name === name ? { ...x, ...p } : x)));

  async function upload(list: FileList | File[]) {
    setErr(null);
    for (const file of Array.from(list)) {
      setUploads((u) => [...u.filter((x) => x.name !== file.name), { name: file.name, progress: 0, state: 'uploading' }]);
      try {
        const contentType = file.type || 'application/octet-stream';
        const ticket = await adminFetch<{ uploadUrl: string; ticket: string; contentType: string }>(`/api/admin/products/${productId}/files`, 'POST', { filename: file.name, contentType, bytes: file.size });
        await putWithProgress(ticket.uploadUrl, file, ticket.contentType, (p) => patch(file.name, { progress: p }));
        patch(file.name, { state: 'verifying', progress: 1 });
        const { file: row } = await adminFetch<{ file: FileRow }>(`/api/admin/products/${productId}/files/complete`, 'POST', { ticket: ticket.ticket });
        setFiles((f) => [row, ...f]);
        patch(file.name, { state: 'done' });
        setTimeout(() => setUploads((u) => u.filter((x) => x.name !== file.name)), 1500);
      } catch (e) {
        patch(file.name, { state: 'error', error: errorText(e) });
      }
    }
  }

  async function remove(f: FileRow) {
    if (!confirm(`Delete ${f.filename} v${f.version}? Customers lose access to this file immediately.`)) return;
    try {
      await adminFetch(`/api/admin/products/${productId}/files/${f.id}`, 'DELETE');
      setFiles((x) => x.filter((y) => y.id !== f.id));
    } catch (e) {
      setErr(errorText(e));
    }
  }

  return (
    <section className="min-w-0 rounded-sm border border-line bg-ink-2">
      <header className="flex min-h-10 items-center justify-between gap-2 border-b border-line px-4 py-2">
        <div className="flex items-baseline gap-3">
          <h2 className="label text-bone-2">Downloadable files</h2>
          <span className="font-mono text-[11px] text-mute-2">{files.length} file{files.length === 1 ? '' : 's'} · delivered via signed URLs</span>
        </div>
      </header>
      <div className="flex flex-col gap-3 p-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (e.dataTransfer.files.length) void upload(e.dataTransfer.files);
          }}
          className={cn('flex flex-col items-center justify-center gap-2 rounded-xs border border-dashed px-4 py-6 text-center transition-colors', drag ? 'border-acid bg-acid/5' : 'border-line-2')}
        >
          <span className="font-mono text-[12px] text-bone-2">Drop files here</span>
          <button type="button" onClick={() => input.current?.click()} className="label hover:text-acid">
            or choose files
          </button>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            data-testid="product-file-input"
            onChange={(e) => {
              if (e.target.files?.length) void upload(e.target.files);
              e.target.value = '';
            }}
          />
          <span className="font-mono text-[10px] text-mute-2">ZIP, PDF, PNG, OBS scene JSON… up to 500 MB. Re-uploading the same filename creates a new version.</span>
        </div>
        {uploads.map((u) => (
          <div key={u.name} className="rounded-xs border border-line px-3 py-2">
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="truncate text-bone-2">{u.name}</span>
              <span className={u.state === 'error' ? 'text-signal' : u.state === 'done' ? 'text-acid' : 'text-mute'}>{u.state === 'uploading' ? `${Math.round(u.progress * 100)}%` : u.state}</span>
            </div>
            <div className="mt-1.5 h-1 rounded-[1px] bg-ink-4">
              <div className={cn('h-1 rounded-[1px]', u.state === 'error' ? 'bg-signal' : 'bg-acid')} style={{ width: `${u.progress * 100}%` }} />
            </div>
            {u.error && <div className="mt-1 font-mono text-[11px] text-signal">{u.error}</div>}
          </div>
        ))}
        {err && (
          <Notice tone="error" onClose={() => setErr(null)}>
            {err}
          </Notice>
        )}
        {files.length > 0 && (
          <ul className="divide-y divide-line/70 rounded-xs border border-line">
            {files.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-3 py-2 text-[13px]">
                <span className="rounded-xs bg-ink-4 px-1.5 font-mono text-[10px] text-bone-2">v{f.version}</span>
                <a href={`/api/admin/products/${productId}/files/${f.id}`} className="min-w-0 flex-1 truncate text-bone hover:text-acid" title="Download (signed URL)">
                  {f.filename}
                </a>
                <span className="hidden font-mono text-[11px] text-mute sm:inline">{f.mime}</span>
                <span className="font-mono text-[11px] tabular-nums text-mute">{bytes(f.bytes)}</span>
                <span className="hidden font-mono text-[11px] text-mute md:inline">{dt(f.createdAt)}</span>
                <button type="button" onClick={() => remove(f)} className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute hover:text-signal">
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
