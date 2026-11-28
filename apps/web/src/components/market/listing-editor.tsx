'use client';
import { useCallback, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Badge, Field, Input, Select, Textarea } from '@/components/ui/primitives';
import { adminFetch, errorText } from '@/components/admin/api';
import { formatPrice } from '@/lib/site';

/** Full listing editor: details, deliverable files (presigned PUT), preview images, submit. */

export interface ListingView {
  product: {
    id: string;
    slug: string;
    name: string;
    tagline: string;
    description: string;
    kind: string;
    priceCents: number;
    licenseType: string;
    included: string[];
    media: { url: string; alt: string; kind: string }[];
  };
  reviewStatus: 'draft' | 'pending_review' | 'approved' | 'rejected' | 'delisted';
  rejectionReason: string | null;
  files: { id: string; filename: string; mime: string; bytes: number; status: string }[];
}

const STATUS_COPY: Record<ListingView['reviewStatus'], { label: string; tone: 'default' | 'acid' | 'outline'; body: string }> = {
  draft: { label: 'Draft', tone: 'outline', body: 'Only you can see this. Submit it when the files and previews are ready.' },
  pending_review: { label: 'In review', tone: 'default', body: 'The AI moderator passed this to a human for a closer look. It’s locked until the decision comes back, usually within a day.' },
  approved: { label: 'Live', tone: 'acid', body: 'This listing is live in the market. Delisting it is the only change possible while live — ask support.' },
  rejected: { label: 'Not approved', tone: 'outline', body: 'Fix the flagged items and submit again.' },
  delisted: { label: 'Delisted', tone: 'outline', body: 'Moderation removed this listing. People who bought it keep their downloads.' },
};

function prettyBytes(n: number): string {
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

const MIME_BY_EXT: Record<string, string> = {
  zip: 'application/zip', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', svg: 'image/svg+xml', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg',
  pdf: 'application/pdf', json: 'application/json', txt: 'text/plain', md: 'text/plain', cfg: 'text/plain',
  ttf: 'font/ttf', otf: 'font/otf',
};

export function ListingEditor({ listing, isNew }: { listing: ListingView | null; isNew?: boolean }) {
  const router = useRouter();
  const p = listing?.product;
  const [name, setName] = useState(p?.name ?? '');
  const [tagline, setTagline] = useState(p?.tagline ?? '');
  const [description, setDescription] = useState(p?.description ?? '');
  const [kind, setKind] = useState(p?.kind ?? 'asset_pack');
  const [price, setPrice] = useState(p ? (p.priceCents / 100).toFixed(2) : '5.00');
  const [licenseType, setLicenseType] = useState(p?.licenseType ?? 'standard');
  const [included, setIncluded] = useState((p?.included ?? []).join('\n'));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewInput = useRef<HTMLInputElement>(null);

  const editable = isNew || listing?.reviewStatus === 'draft' || listing?.reviewStatus === 'rejected';
  const status = listing ? STATUS_COPY[listing.reviewStatus] : null;

  const detailsBody = () => ({
    name: name.trim(),
    tagline: tagline.trim(),
    description: description.trim(),
    kind,
    priceCents: Math.round(Number(price) * 100),
    licenseType,
    included: included.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 12),
  });

  const run = useCallback(async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setError('');
    try {
      await fn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(null);
    }
  }, []);

  const saveDetails = () =>
    run('save', async () => {
      if (isNew) {
        const created = await adminFetch<{ id: string }>('/api/sell/listings', 'POST', detailsBody());
        router.replace(`/sell/${created.id}`);
      } else {
        await adminFetch(`/api/sell/listings/${p!.id}`, 'PATCH', detailsBody());
        router.refresh();
      }
    });

  const putWithProgress = (url: string, file: File) =>
    new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', url);
      xhr.setRequestHeader('content-type', file.type || 'application/octet-stream');
      xhr.upload.onprogress = (e) => e.lengthComputable && setUploadPct(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
      xhr.onerror = () => reject(new Error('Upload failed'));
      xhr.send(file);
    });

  const addFile = (file: File) =>
    run('file', async () => {
      const ext = file.name.toLowerCase().split('.').pop() ?? '';
      const contentType = file.type || MIME_BY_EXT[ext] || 'application/octet-stream';
      const r = await adminFetch<{ fileId: string; uploadUrl: string }>(`/api/sell/listings/${p!.id}/files`, 'POST', {
        filename: file.name,
        contentType,
        bytes: file.size,
      });
      setUploadPct(0);
      try {
        await putWithProgress(r.uploadUrl, file);
        await adminFetch(`/api/sell/listings/${p!.id}/files/${r.fileId}`, 'POST');
      } finally {
        setUploadPct(null);
      }
      router.refresh();
    });

  const addPreview = (file: File) =>
    run('preview', async () => {
      const up = await adminFetch<{ assetId: string; uploadUrl: string }>('/api/uploads', 'POST', {
        filename: file.name,
        contentType: file.type,
        bytes: file.size,
      });
      setUploadPct(0);
      try {
        await putWithProgress(up.uploadUrl, file);
        await adminFetch(`/api/uploads/${up.assetId}/complete`, 'POST');
      } finally {
        setUploadPct(null);
      }
      await adminFetch(`/api/sell/listings/${p!.id}/previews`, 'POST', { assetId: up.assetId, alt: `${name} preview` });
      router.refresh();
    });

  const previews = (p?.media ?? []).filter((m) => m.kind === 'image');

  return (
    <div className="flex max-w-2xl flex-col gap-8">
      {status && (
        <div className="flex items-start gap-3 rounded-[8px] bg-ink-2 p-4">
          <Badge tone={status.tone}>{status.label}</Badge>
          <div className="text-[14px] text-bone-2">
            {status.body}
            {listing?.reviewStatus === 'rejected' && listing.rejectionReason && (
              <p className="mt-1.5 rounded-[6px] bg-ink-3 px-3 py-2 text-[13px] text-warn">“{listing.rejectionReason}”</p>
            )}
          </div>
        </div>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-[17px] font-semibold">Details</h2>
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} disabled={!editable} required minLength={3} maxLength={80} />
        </Field>
        <Field label="One-line pitch" hint="Shown under the name on cards.">
          <Input value={tagline} onChange={(e) => setTagline(e.target.value)} disabled={!editable} maxLength={140} />
        </Field>
        <Field label="Description" hint="At least 40 characters. What’s inside, what it’s for, sizes and formats.">
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} disabled={!editable} maxLength={5000} rows={6} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value)} disabled={!editable}>
              <option value="asset_pack">Asset pack</option>
              <option value="document">Document</option>
            </Select>
          </Field>
          <Field label="Price (USD)" hint="0 = free. Paid listings start at $1.">
            <Input type="number" min={0} max={5000} step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} disabled={!editable} />
          </Field>
          <Field label="License">
            <Select value={licenseType} onChange={(e) => setLicenseType(e.target.value)} disabled={!editable}>
              <option value="standard">Standard</option>
              <option value="extended">Extended</option>
            </Select>
          </Field>
        </div>
        <Field label="What’s included" hint="One line per item, e.g. “12 animated emotes (GIF + PNG)”.">
          <Textarea value={included} onChange={(e) => setIncluded(e.target.value)} disabled={!editable} rows={3} />
        </Field>
        {editable && (
          <div>
            <Button onClick={() => void saveDetails()} disabled={busy !== null || !name.trim()}>
              {busy === 'save' ? 'Saving…' : isNew ? 'Create draft' : 'Save details'}
            </Button>
          </div>
        )}
      </section>

      {!isNew && p && (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold">Files buyers get</h2>
            <p className="text-[14px] text-mute">Up to 20 files, 200 MB each. ZIPs, images, audio, PDFs, fonts and text — no executables.</p>
            {listing!.files.length > 0 && (
              <ul className="max-w-xl text-[14px]">
                {listing!.files.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 border-b border-line py-2">
                    <span className="min-w-0 flex-1 truncate font-medium text-bone">{f.filename}</span>
                    <span className="text-[13px] tabular-nums text-mute">{prettyBytes(f.bytes)}</span>
                    {f.status === 'pending' && <Badge tone="outline">uploading</Badge>}
                    {editable && (
                      <button
                        type="button"
                        className="text-[13px] text-mute hover:text-danger"
                        onClick={() => void run('delete-file', async () => {
                          await adminFetch(`/api/sell/listings/${p.id}/files/${f.id}`, 'DELETE');
                          router.refresh();
                        })}
                      >
                        Remove
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {editable && (
              <div className="flex items-center gap-3">
                <input
                  ref={fileInput}
                  type="file"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void addFile(f);
                    e.target.value = '';
                  }}
                />
                <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => fileInput.current?.click()}>
                  {busy === 'file' ? (uploadPct !== null ? `Uploading ${uploadPct}%` : 'Uploading…') : 'Add a file'}
                </Button>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-[17px] font-semibold">Preview images</h2>
            <p className="text-[14px] text-mute">What buyers see before they buy. PNG, JPEG or WebP; the first one is the card image.</p>
            {previews.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {previews.map((m, i) => (
                  <div key={m.url} className="group relative h-24 w-40 overflow-hidden rounded-[6px] bg-ink-2">
                    {/* eslint-disable-next-line @next/next/no-img-element — signed redirect URL, not optimizable */}
                    <img src={m.url} alt={m.alt} className="h-full w-full object-cover" />
                    {editable && (
                      <button
                        type="button"
                        aria-label="Remove preview"
                        className="absolute right-1.5 top-1.5 hidden h-6 w-6 items-center justify-center rounded-[4px] bg-ink/80 text-[12px] text-bone group-hover:flex"
                        onClick={() => void run('preview-del', async () => {
                          await adminFetch(`/api/sell/listings/${p.id}/previews`, 'DELETE', { index: i });
                          router.refresh();
                        })}
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {editable && (
              <div>
                <input
                  ref={previewInput}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void addPreview(f);
                    e.target.value = '';
                  }}
                />
                <Button variant="secondary" size="sm" disabled={busy !== null} onClick={() => previewInput.current?.click()}>
                  {busy === 'preview' ? (uploadPct !== null ? `Uploading ${uploadPct}%` : 'Uploading…') : 'Add a preview image'}
                </Button>
              </div>
            )}
          </section>

          {editable && (
            <section className="flex flex-col gap-3 rounded-[8px] bg-ink-2 p-5">
              <h2 className="text-[17px] font-semibold">Submit for review</h2>
              <p className="text-[14px] text-bone-2">
                Price: <span className="font-semibold text-bone">{Number(price) === 0 ? 'Free' : formatPrice(Math.round(Number(price) * 100), 'usd')}</span>
                {Number(price) > 0 && <> — you earn {formatPrice(Math.round(Number(price) * 100 * 0.9), 'usd')} per sale after the 10% platform fee.</>}
              </p>
              <p className="text-[13px] text-mute">
                Every listing is screened the moment you submit: clean listings go live right away; anything the AI moderator can’t clear goes to a human.
              </p>
              <div>
                <Button
                  disabled={busy !== null}
                  onClick={() => void run('submit', async () => {
                    await adminFetch(`/api/sell/listings/${p.id}`, 'PATCH', detailsBody());
                    await adminFetch(`/api/sell/listings/${p.id}/submit`, 'POST');
                    router.refresh();
                  })}
                >
                  {busy === 'submit' ? 'Submitting…' : 'Submit for review'}
                </Button>
              </div>
            </section>
          )}

          {editable && (
            <div>
              <Button
                variant="danger"
                size="sm"
                disabled={busy !== null}
                onClick={() => {
                  if (!confirm('Delete this draft listing? Its files are removed too.')) return;
                  void run('delete', async () => {
                    await adminFetch(`/api/sell/listings/${p.id}`, 'DELETE');
                    router.push('/sell');
                    router.refresh();
                  });
                }}
              >
                Delete listing
              </Button>
            </div>
          )}
        </>
      )}

      {error && <p className="text-[14px] text-danger">{error}</p>}
    </div>
  );
}
