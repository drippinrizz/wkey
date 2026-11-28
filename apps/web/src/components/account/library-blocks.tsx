import Link from 'next/link';
import type { LibraryExport, LibraryFile, LibraryProduct, LibraryTemplate } from '@/server/commerce/library';
import { buttonClass } from '@/components/ui/button';
import { PreviewImage } from './preview-image';
import { KIND_LABEL, formatBytes, formatDate } from './format';

export function FileList({ files }: { files: LibraryFile[] }) {
  if (!files.length) return null;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-3 py-2.5">
          <div className="min-w-0">
            <div className="truncate text-[14px] text-bone">{f.filename}</div>
            <div className="mt-0.5 text-[13px] text-mute">
              {formatBytes(f.bytes)}
              {f.version > 1 ? `, version ${f.version}` : ''}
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

function guideHref(g: string) {
  return g.startsWith('/') ? g : `/guides/${g}`;
}

/** One product the customer owns: preview, what it is, its files and what they can do with it. */
export function OwnedProductCard({ item }: { item: LibraryProduct }) {
  const p = item.product;
  const media = p.media.find((m) => m.kind === 'image') ?? p.media[0];
  const kind = KIND_LABEL[p.kind] ?? p.kind;
  const imageHref = item.openHref ?? (p.status === 'published' ? `/products/${p.slug}` : null);
  const image = <PreviewImage src={media?.url} alt={media?.alt || p.name} className="aspect-[16/10]" />;
  return (
    <article className="flex flex-col">
      {imageHref ? (
        <Link href={imageHref} tabIndex={-1} aria-hidden>
          {image}
        </Link>
      ) : (
        image
      )}
      <div className="mt-3">
        <h3 className="text-[16px] font-semibold leading-snug">{p.name}</h3>
        <p className="mt-0.5 text-[14px] text-mute">
          {kind}
          {item.viaBundle ? `, included with ${item.viaBundle.name}` : item.acquiredAt ? `, added ${formatDate(item.acquiredAt)}` : ''}
        </p>
        {p.kind === 'bundle' && p.bundleProductIds.length > 0 && (
          <p className="mt-1 text-[14px] text-mute">Includes {p.bundleProductIds.length} products. Each one is listed separately.</p>
        )}
      </div>
      {item.files.length > 0 && (
        <div className="mt-3">
          <FileList files={item.files} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {item.openHref && (
          <Link href={item.openHref} className={buttonClass('secondary', 'sm')}>
            Customize
          </Link>
        )}
        {p.installGuide && (
          <Link href={guideHref(p.installGuide)} className={buttonClass('ghost', 'sm')}>
            Setup guide
          </Link>
        )}
        {p.status === 'published' && (
          <Link href={`/products/${p.slug}`} className={buttonClass('ghost', 'sm')}>
            Product page
          </Link>
        )}
      </div>
    </article>
  );
}

/** Kinds rendered on a transparent background; their previews also exist staged over a sample scene. */
const TRANSPARENT_KINDS = new Set(['overlay', 'webcam-frame', 'closing-card']);

/** A template the customer can open in the editor without a watermark. */
export function TemplateTile({ t }: { t: LibraryTemplate }) {
  const scene = t.previewUrl && TRANSPARENT_KINDS.has(t.kind) ? t.previewUrl.replace(/\.webp$/, '--scene.webp') : null;
  return (
    <Link href={`/studio/new?template=${encodeURIComponent(t.id)}`} className="group flex flex-col">
      <PreviewImage src={scene ?? t.previewUrl} fallbackSrc={scene ? t.previewUrl : null} checker={!!scene} alt={t.name} className="aspect-[16/10]" />
      <span className="mt-2.5 truncate text-[15px] font-semibold group-hover:underline group-hover:underline-offset-4">{t.name}</span>
      <span className="mt-0.5 text-[13px] text-mute">{KIND_LABEL[t.kind] ?? t.kind}</span>
    </Link>
  );
}

/** A file exported from the studio, ready to download again. */
export function ExportTile({ e }: { e: LibraryExport }) {
  const isImage = e.mime.startsWith('image/');
  const format = e.mime.split('/')[1]?.toUpperCase();
  return (
    <div className="flex flex-col">
      <PreviewImage src={isImage ? e.previewUrl : null} alt={e.filename} checker fit="contain" className="aspect-[16/10]" />
      <div className="mt-2.5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-[14px] font-medium">{e.filename}</div>
          <div className="mt-0.5 text-[13px] text-mute">
            {e.width && e.height ? (
              <span className="font-mono text-[12px]">
                {e.width} × {e.height}
              </span>
            ) : (
              format
            )}
            , {formatBytes(e.bytes)}, {formatDate(e.createdAt)}
          </div>
        </div>
        <a href={e.downloadUrl} className={buttonClass('secondary', 'sm', 'shrink-0')}>
          Download
        </a>
      </div>
    </div>
  );
}
