import Link from 'next/link';
import { STYLE_MAP, previewPath, type StyleKey } from '@wkey/templates';
import type { TemplateRow } from '@/server/types';
import { Badge } from '@/components/ui/primitives';
import { ProductImage } from './product-image';
import { templateKindLabel, templateName, TRANSPARENT_KINDS } from './files';
import { cn } from '@/lib/cn';

/** Template tile for tool and style pages: opens the template in the editor (editing is always free). */
export function TemplateCard({ t, preload }: { t: TemplateRow; index?: number; preload?: boolean }) {
  const style = STYLE_MAP[t.style as StyleKey];
  const kind = templateKindLabel(t.kind);
  const name = templateName(t.name);
  return (
    <Link href={`/studio/new?template=${encodeURIComponent(t.id)}`} className="group block">
      <div className={cn('relative aspect-[16/10] overflow-hidden rounded-[6px]', TRANSPARENT_KINDS.has(t.kind) ? 'checker' : 'bg-ink-2')}>
        <ProductImage
          src={t.previewUrl || previewPath(t.id)}
          alt={`${name}, ${kind.toLowerCase()} template in the ${style?.name ?? t.style} style`}
          name={name}
          label={kind}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          preload={preload}
        />
        {t.tier === 'free' && (
          <div className="absolute left-2.5 top-2.5">
            <Badge>Free</Badge>
          </div>
        )}
      </div>
      <h3 className="mt-3 font-semibold leading-snug text-bone group-hover:underline group-hover:underline-offset-4">{name}</h3>
      <p className="mt-0.5 text-[14px] text-mute">
        {kind}
        {style ? ` · ${style.name}` : ''}
      </p>
    </Link>
  );
}
