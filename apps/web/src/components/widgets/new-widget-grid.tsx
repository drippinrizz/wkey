'use client';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { BrandProfile } from '@wkey/templates';
import { WIDGET_INFO, WIDGET_TYPES, defaultWidgetConfig, type WidgetType } from '@/lib/widgets/schema';
import { WIDGET_SIZES, widgetArtboard, widgetRenderData } from '@/lib/widgets/artboard';
import { applyBrand } from '@/lib/widgets/presets';
import { LiveCanvas } from './live-canvas';
import { apiFetch } from './api';

function Thumb({ type, brand }: { type: WidgetType; brand: BrandProfile | null }) {
  const artboard = useMemo(() => {
    let cfg = defaultWidgetConfig(type);
    if (brand) cfg = { ...cfg, style: applyBrand(cfg.style, brand) };
    if (cfg.type === 'social-rotator' && cfg.source === 'brand') {
      const art = widgetArtboard(cfg, { brand });
      const items = (art.layers.find((l) => l.type === 'widget')?.config as { items?: string[] }).items ?? [];
      if (!items.length) cfg = { ...cfg, source: 'custom', items: ['Twitch  yourname', 'YouTube  @yourname'] };
    }
    return widgetArtboard(cfg, { brand });
  }, [type, brand]);
  const data = useMemo(() => ({ ...widgetRenderData({ goalCurrent: 0 }, Date.now()) }), []);
  return <LiveCanvas artboard={artboard} data={data} fps={15} className="checker absolute inset-0 p-4" label={`${WIDGET_INFO[type].name} example`} />;
}

export function NewWidgetGrid({ brand, atLimit }: { brand: BrandProfile | null; atLimit: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<WidgetType | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = async (type: WidgetType) => {
    setBusy(type);
    setError(null);
    const res = await apiFetch<{ id: string }>('/api/sources', { method: 'POST', body: { kind: 'widget', widgetType: type } });
    if (!res.ok) {
      setError(res.error);
      setBusy(null);
      return;
    }
    router.push(`/studio/widgets/${res.data.id}`);
  };

  return (
    <div>
      {error && (
        <p role="alert" className="mb-4 rounded-[6px] bg-danger/10 px-3 py-2 text-[14px] text-danger">
          {error}
        </p>
      )}
      <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {WIDGET_TYPES.map((type) => {
          const info = WIDGET_INFO[type];
          const size = WIDGET_SIZES[type];
          return (
            <li key={type}>
              <button type="button" onClick={() => create(type)} disabled={!!busy || atLimit} className="group flex w-full flex-col text-left disabled:cursor-not-allowed disabled:opacity-50">
                <div className="relative aspect-[16/7] w-full overflow-hidden rounded-[6px]">
                  <Thumb type={type} brand={brand} />
                </div>
                <div className="mt-3 flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-bone group-hover:underline group-hover:underline-offset-4 group-disabled:no-underline">{info.name}</span>
                  <span className="shrink-0 font-mono text-[12px] text-mute">
                    {size.width} × {size.height}
                  </span>
                </div>
                <p className="mt-1 text-[14px] text-mute">{busy === type ? 'Creating widget…' : info.blurb}</p>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
