'use client';
import { useMemo, useState } from 'react';
import { resolveArtboard, type BrandProfile, type Layer, type ProjectDocument, type Template } from '@wkey/templates';
import { editedLayers, isUserLayerId, layerCan, renameLayer, reorderLayer, setLayerVisible } from '@/lib/studio/doc-ops';
import { Icon, IconBtn, type IconName } from './ui';
import { cn } from '@/lib/cn';

const TYPE_ICON: Record<Layer['type'], IconName> = { text: 'text', image: 'image', shape: 'rect', vector: 'sticker', pattern: 'grid', widget: 'film' };

export function layerLabel(l: Layer): string {
  if (l.name) return l.name;
  if (l.type === 'text') return l.text.replace(/\{\{\s*|\s*\}\}/g, '').slice(0, 28) || 'Text';
  if (l.type === 'widget') return `${l.widget} widget`;
  if (l.type === 'shape') return l.shape;
  return l.type;
}

export function LayersPanel({ template, doc, brand, selectedId, onSelect, change }: { template: Template; doc: ProjectDocument; brand: BrandProfile | null; selectedId: string | null; onSelect: (id: string | null) => void; change: (d: ProjectDocument) => void }) {
  const ab = doc.artboardId;
  const layers = useMemo(() => editedLayers(template, doc, ab), [template, doc, ab]);
  const visibility = useMemo(() => {
    const r = resolveArtboard(template, doc, brand, { keepHidden: true });
    return new Map(r.layers.map((l) => [l.id, l.visible !== false]));
  }, [template, doc, brand]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const top = [...layers].reverse();

  return (
    <ul className="flex flex-col py-1" role="listbox" aria-label="Layers">
      {top.map((l) => {
        const user = isUserLayerId(l.id);
        const selected = l.id === selectedId;
        const visible = visibility.get(l.id) ?? true;
        const canVis = layerCan(template, doc, ab, l.id, 'visibility');
        const canMove = user || !l.locked;
        return (
          <li key={l.id}>
            <div
              role="option"
              aria-selected={selected}
              tabIndex={0}
              onClick={() => !l.locked && onSelect(l.id)}
              onKeyDown={(e) => e.key === 'Enter' && !l.locked && onSelect(l.id)}
              onDoubleClick={() => user && setRenaming(l.id)}
              data-layer={l.id}
              className={cn(
                'group flex h-8 items-center gap-2 px-3 text-[12px]',
                l.locked ? 'cursor-default text-mute-2' : 'cursor-pointer hover:bg-ink-3',
                selected && 'bg-acid/10 text-bone shadow-[inset_2px_0_0_#C6FF3D]',
                !visible && 'opacity-45',
              )}
            >
              <Icon name={TYPE_ICON[l.type]} size={13} className={selected ? 'text-acid' : 'text-mute'} />
              {renaming === l.id ? (
                <input
                  autoFocus
                  defaultValue={layerLabel(l)}
                  maxLength={80}
                  className="h-6 min-w-0 flex-1 rounded-xs border border-acid bg-ink-3 px-1.5 text-[12px] outline-none"
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') setRenaming(null);
                  }}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (name) change(renameLayer(template, doc, ab, l.id, name));
                    setRenaming(null);
                  }}
                />
              ) : (
                <span className="min-w-0 flex-1 truncate">{layerLabel(l)}</span>
              )}
              {l.locked && <Icon name="lock" size={12} className="text-mute-2" />}
              {canMove && (
                <span className={cn('flex items-center', !selected && 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100')}>
                  <IconBtn icon="up" label="Bring forward" size={12} className="size-6" onClick={(e) => (e.stopPropagation(), change(reorderLayer(template, doc, ab, l.id, 'up')))} />
                  <IconBtn icon="down" label="Send backward" size={12} className="size-6" onClick={(e) => (e.stopPropagation(), change(reorderLayer(template, doc, ab, l.id, 'down')))} />
                </span>
              )}
              {canVis && (
                <IconBtn icon={l.visible === false ? 'eyeOff' : 'eye'} label={l.visible === false ? 'Show layer' : 'Hide layer'} size={13} className="size-6" onClick={(e) => (e.stopPropagation(), change(setLayerVisible(template, doc, ab, l.id, l.visible === false)))} />
              )}
            </div>
          </li>
        );
      })}
      <li className="px-3 pt-3 text-[10.5px] leading-snug text-mute-2">Locked layers are part of the design. Double-click your own layers to rename them.</li>
    </ul>
  );
}
