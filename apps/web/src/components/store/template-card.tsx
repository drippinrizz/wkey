import Link from 'next/link';
import { KIND_LABELS, STYLE_MAP, previewPath, type StyleKey, type TemplateKind } from '@wkey/templates';
import type { TemplateRow } from '@/server/types';
import { Badge } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import { ProductImage } from './product-image';
import { ArrowUpRight } from './bits';

/** Template tile for tool landing pages: opens the template in the studio (previews are always free). */
export function TemplateCard({ t, index }: { t: TemplateRow; index: number }) {
  const style = STYLE_MAP[t.style as StyleKey];
  const kind = KIND_LABELS[t.kind as TemplateKind] ?? t.kind;
  return (
    <Link href={`/studio/new?template=${encodeURIComponent(t.id)}`} className="group block">
      <div className="relative aspect-[16/10] overflow-hidden rounded-xs border border-line bg-ink-2 transition-colors group-hover:border-line-2">
        <div className="absolute inset-0 transition-transform duration-500 ease-[var(--ease-snap)] group-hover:scale-[1.03]">
          <ProductImage
            src={t.previewUrl || previewPath(t.id)}
            alt={`${t.name} — ${kind.toLowerCase()} template in the ${style?.name ?? t.style} style`}
            name={t.name}
            style={t.style}
            label={kind}
            index={String(index + 1).padStart(2, '0')}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          />
        </div>
        <div className="absolute left-2.5 top-2.5">{t.tier === 'free' ? <Badge tone="acid">Free</Badge> : <Badge tone="default">Premium</Badge>}</div>
        <div className="absolute inset-x-0 bottom-0 flex translate-y-full items-center justify-between bg-ink/90 px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-bone transition-transform duration-200 group-hover:translate-y-0">
          <span>Customize free</span>
          <ArrowUpRight className="text-acid" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <h3 className="font-semibold leading-tight transition-colors group-hover:text-acid">{t.name}</h3>
        <span className={cn('label shrink-0 text-[10px]')}>{style?.name ?? t.style}</span>
      </div>
    </Link>
  );
}
