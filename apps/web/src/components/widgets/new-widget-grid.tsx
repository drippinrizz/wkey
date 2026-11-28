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
        <p role="alert" className="mb-4 border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <ul className="grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {WIDGET_TYPES.map((type) => {
          const info = WIDGET_INFO[type];
          const size = WIDGET_SIZES[type];
          return (
            <li key={type} className="bg-ink">
              <button
                type="button"
                onClick={() => create(type)}
                disabled={!!busy || atLimit}
                className="group flex h-full w-full flex-col text-left transition-colors hover:bg-ink-2 disabled:opacity-50"
              >
                <div className="relative aspect-[16/7] w-full overflow-hidden border-b border-line">
                  <Thumb type={type} brand={brand} />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between">
                    <span className="label">
                      <span className="text-acid">[ {info.index} ]</span> {size.width}×{size.height}
                    </span>
                    <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-mute transition-colors group-hover:text-acid">
                      {busy === type ? 'Creating…' : 'Create →'}
                    </span>
                  </div>
                  <div className="text-lg font-bold">{info.name}</div>
                  <p className="text-sm text-mute">{info.blurb}</p>
                </div>
              </button>
            </li>
          );
        })}
        <li className="grid-bg hidden flex-col justify-end gap-2 bg-ink p-4 sm:flex xl:flex">
          <span className="label">
            <span className="text-acid">[ + ]</span> Overlays & screens
          </span>
          <p className="text-sm text-mute">Full overlay and stream-screen designs get their OBS URL from the studio editor (“Get OBS URL”) and show up below.</p>
        </li>
      </ul>
    </div>
  );
}
