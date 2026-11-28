'use client';
import { useMemo, useState } from 'react';
import { resolveArtboard, type BrandProfile, type Layer, type ProjectDocument, type Template } from '@wkey/templates';
import { editedLayers, isUserLayerId, layerCan, renameLayer, reorderLayer, setLayerVisible } from '@/lib/studio/doc-ops';
import { Icon, IconBtn, type IconName } from './ui';
import { cn } from '@/lib/cn';

const TYPE_ICON: Record<Layer['type'], IconName> = { text: 'text', image: 'image', shape: 'rect', vector: 'sticker', pattern: 'grid', widget: 'film', effect: 'film' };

const SHAPE_NAMES: Record<string, string> = { rect: 'Rectangle', ellipse: 'Ellipse', line: 'Line' };
const TYPE_NAMES: Record<Layer['type'], string> = { text: 'Text', image: 'Image', shape: 'Shape', vector: 'Graphic', pattern: 'Pattern', widget: 'Widget', effect: 'Effect' };

/** "Text", "Image", "Rectangle"… for the layer list and the properties header. */
export function layerTypeLabel(l: Layer): string {
  if (l.type === 'shape') return SHAPE_NAMES[l.shape] ?? 'Shape';
  return TYPE_NAMES[l.type] ?? 'Layer';
}

export function layerLabel(l: Layer): string {
  if (l.name) return l.name;
  if (l.type === 'text') return l.text.replace(/\{\{\s*|\s*\}\}/g, '').slice(0, 28) || 'Text';
  if (l.type === 'widget') {
    const w = String(l.widget).replace(/-/g, ' ');
    return `${w.charAt(0).toUpperCase()}${w.slice(1)} widget`;
  }
  return layerTypeLabel(l);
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
    <ul className="flex flex-col px-2 py-1" role="listbox" aria-label="Layers">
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
                'group flex h-8 items-center gap-2 rounded-[6px] pl-2.5 pr-1 text-[13px]',
                l.locked ? 'cursor-default text-mute-2' : 'cursor-pointer hover:bg-ink-3',
                selected && 'bg-ink-4 text-bone hover:bg-ink-4',
                !visible && 'opacity-45',
              )}
            >
              <Icon name={TYPE_ICON[l.type]} size={13} className={selected ? 'text-bone' : 'text-mute'} />
              {renaming === l.id ? (
                <input
                  autoFocus
                  defaultValue={layerLabel(l)}
                  maxLength={80}
                  className="h-6 min-w-0 flex-1 rounded-[4px] border border-bone-2 bg-ink-3 px-1.5 text-[13px] outline-none"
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
      <li className="px-2.5 pb-4 pt-3 text-[12px] leading-snug text-mute">Layers with a lock are part of the design. Double-click a layer you added to rename it.</li>
    </ul>
  );
}
