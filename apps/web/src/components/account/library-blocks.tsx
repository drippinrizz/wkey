import Link from 'next/link';
import type { LibraryExport, LibraryFile, LibraryProduct, LibraryTemplate } from '@/server/commerce/library';
import { buttonClass } from '@/components/ui/button';
import { PreviewImage } from './preview-image';
import { KIND_LABEL, formatBytes, formatDate } from './format';

export function FileList({ files }: { files: LibraryFile[] }) {
  if (!files.length) return null;
  return (
    <ul className="divide-y divide-line border-t border-line">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-sm text-bone">{f.filename}</div>
            <div className="label mt-1 text-mute-2">
              {formatBytes(f.bytes)} · v{f.version}
            </div>
          </div>
          <a href={`/api/library/download?file=${f.id}`} className={buttonClass('secondary', 'sm', 'shrink-0')} download>
            Download
          </a>
        </li>
      ))}
    </ul>
  );
}

export function OwnedProductCard({ item }: { item: LibraryProduct }) {
  const p = item.product;
  const media = p.media.find((m) => m.kind === 'image') ?? p.media[0];
  return (
    <article className="flex flex-col rounded-sm border border-line bg-ink-2">
      <PreviewImage src={media?.url} alt={media?.alt || p.name} label={KIND_LABEL[p.kind] ?? p.kind} className="aspect-video rounded-t-sm border-b border-line" />
      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <div className="label flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{KIND_LABEL[p.kind] ?? p.kind}</span>
            {item.viaBundle ? (
              <span className="text-acid">via {item.viaBundle.name}</span>
            ) : item.acquiredAt ? (
              <span className="text-mute-2">Added {formatDate(item.acquiredAt)}</span>
            ) : null}
          </div>
          <h3 className="mt-2 text-lg font-bold leading-tight">{p.name}</h3>
          {p.tagline && <p className="mt-1 line-clamp-2 text-sm text-mute">{p.tagline}</p>}
          {p.kind === 'bundle' && p.bundleProductIds.length > 0 && (
            <p className="label mt-2 text-mute-2">Includes {p.bundleProductIds.length} products — listed in your library</p>
          )}
        </div>
        <FileList files={item.files} />
        <div className="mt-auto flex flex-wrap gap-2">
          {item.openHref && (
            <Link href={item.openHref} className={buttonClass('primary', 'sm')}>
              Customize
            </Link>
          )}
          {p.status === 'published' && (
            <Link href={`/products/${p.slug}`} className={buttonClass('ghost', 'sm')}>
              Details
            </Link>
          )}
          {p.installGuide && (
            <Link href={p.installGuide.startsWith('/') ? p.installGuide : `/guides/${p.installGuide}`} className={buttonClass('ghost', 'sm')}>
              Install guide
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function TemplateTile({ t }: { t: LibraryTemplate }) {
  return (
    <Link href={`/studio/new?template=${encodeURIComponent(t.id)}`} className="group flex flex-col rounded-sm border border-line bg-ink-2 transition-colors hover:border-acid">
      <PreviewImage src={t.previewUrl} alt={t.name} label={KIND_LABEL[t.kind] ?? t.kind} className="aspect-video rounded-t-sm border-b border-line" />
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{t.name}</div>
          <div className="label mt-1">{KIND_LABEL[t.kind] ?? t.kind}</div>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute transition-colors group-hover:text-acid">Open →</span>
      </div>
    </Link>
  );
}

export function ExportTile({ e }: { e: LibraryExport }) {
  const isImage = e.mime.startsWith('image/');
  return (
    <div className="flex flex-col rounded-sm border border-line bg-ink-2">
      <PreviewImage src={isImage ? e.previewUrl : null} alt={e.filename} label={e.mime.split('/')[1]?.toUpperCase()} checker className="aspect-video rounded-t-sm border-b border-line [&_img]:object-contain" />
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="min-w-0">
          <div className="truncate text-sm">{e.filename}</div>
          <div className="label mt-1 text-mute-2">
            {e.width && e.height ? `${e.width}×${e.height} · ` : ''}
            {formatBytes(e.bytes)} · {formatDate(e.createdAt)}
          </div>
        </div>
        <a href={e.downloadUrl} className={buttonClass('secondary', 'sm', 'shrink-0')}>
          Save
        </a>
      </div>
    </div>
  );
}
