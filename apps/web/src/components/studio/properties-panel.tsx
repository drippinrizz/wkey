'use client';
import { useState } from 'react';
import { AnimationPreset, BlendMode, getFont, resolveArtboard, type BrandProfile, type Layer, type ProjectDocument, type Template } from '@wkey/templates';
import { boundTextField, canDeleteLayer, editableProps, editedLayers, isUserLayerId, patchLayer, resetLayerProps, setFieldValue, type LayerPatch } from '@/lib/studio/doc-ops';
import { errorMessage } from '@/lib/studio/client';
import { Btn, ColorField, FontPicker, Hint, Icon, IconBtn, InlineRow, NumField, Row, Section, SelectBox, Segmented, Slider, Spinner, Switch, TextArea, TextBtn, capitalize } from './ui';
import { ImageFieldControl, brandSwatches } from './fields-panel';
import { layerLabel, layerTypeLabel } from './layers-panel';

type Any = Record<string, unknown>;

export interface PropertiesProps {
  template: Template;
  doc: ProjectDocument;
  brand: BrandProfile;
  resolveBrand: BrandProfile | null;
  layerId: string;
  change: (next: ProjectDocument, coalesce?: string) => void;
  seal: () => void;
  uploadImage: (file: File) => Promise<string>;
  removeBackground: (src: string) => Promise<string>;
  onDelete: () => void;
  onDuplicate: () => void;
}

const FILTER_LABELS: Record<string, string> = { brightness: 'Brightness', contrast: 'Contrast', saturate: 'Saturation', grayscale: 'Grayscale', blur: 'Blur' };

/** Small right-aligned value next to a slider label. */
function Value({ children }: { children: React.ReactNode }) {
  return <span className="text-[12px] tabular-nums text-mute">{children}</span>;
}

export function PropertiesPanel(p: PropertiesProps) {
  const { template, doc, brand, resolveBrand, layerId, change, seal } = p;
  const ab = doc.artboardId;
  const raw = editedLayers(template, doc, ab).find((l) => l.id === layerId) as (Layer & Any) | undefined;
  const resolved = resolveArtboard(template, doc, resolveBrand, { keepHidden: true });
  const res = resolved.layers.find((l) => l.id === layerId) as (Layer & Any) | undefined;
  if (!raw || !res) return <Hint className="p-4">Layer not found.</Hint>;
  const allowed = editableProps(template, doc, ab, layerId);
  const can = (k: string) => allowed === 'all' || allowed.has(k);
  const user = isUserLayerId(layerId);
  const locked = !user && allowed !== 'all' && allowed.size === 0;
  const overrides = doc.artboards?.[ab]?.overrides?.[layerId] ?? {};
  const set = (patch: LayerPatch, key = Object.keys(patch).join(',')) => change(patchLayer(template, doc, ab, layerId, patch), `prop:${layerId}:${key}`);
  const swatches = brandSwatches(brand, template);
  const linked = (k: string) => {
    const v = raw[k];
    if (v && typeof v === 'object' && 'ref' in (v as Any)) return template.fields.find((f) => f.key === (v as { ref: string }).ref)?.label ?? String((v as { ref: string }).ref);
    return null;
  };
  const hint = (k: string) => {
    const l = linked(k);
    if (!user && k in overrides) return <TextBtn onClick={() => change(resetLayerProps(doc, ab, layerId, [k]))}>Reset</TextBtn>;
    return l ? <span className="truncate text-[12px] text-mute" title={`Set by the ${l} field`}>From {l}</span> : undefined;
  };
  const num = (k: string, d = 0) => (typeof res[k] === 'number' ? (res[k] as number) : d);

  return (
    <div className="flex flex-col" data-testid="properties">
      <div className="flex items-center gap-1 border-b border-line py-3 pl-4 pr-2">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[14px] font-semibold">{layerLabel(raw)}</div>
          <div className="text-[12px] text-mute">
            {layerTypeLabel(raw)}
            {locked ? ' · locked' : user ? ' · added by you' : ' · from the template'}
          </div>
        </div>
        {user && <IconBtn icon="copy" label="Duplicate (⌘D)" onClick={p.onDuplicate} />}
        {canDeleteLayer(template, doc, ab, layerId) && <IconBtn icon="trash" label="Delete (Del)" onClick={p.onDelete} />}
      </div>

      {(can('x') || can('opacity')) && (
        <Section title="Layout">
          {can('x') && (
            <div className="grid grid-cols-2 gap-1.5">
              <NumField label="X" title="X position" value={raw.x} onChange={(v) => set({ x: v })} />
              <NumField label="Y" title="Y position" value={raw.y} onChange={(v) => set({ y: v })} />
              <NumField label="W" title="Width" value={raw.width} min={1} onChange={(v) => set({ width: v })} />
              <NumField label="H" title="Height" value={raw.height} min={1} onChange={(v) => set({ height: v })} />
              <NumField label={<Icon name="rotate" size={13} />} title="Rotation" value={raw.rotation ?? 0} suffix="°" onChange={(v) => set({ rotation: v })} />
            </div>
          )}
          {can('opacity') && (
            <Row label="Opacity" hint={<Value>{Math.round(num('opacity', 1) * 100)}%</Value>}>
              <Slider label="Opacity" value={num('opacity', 1)} min={0} max={1} onChange={(v) => set({ opacity: v })} onCommit={seal} />
            </Row>
          )}
          {can('blend') && (
            <Row label="Blend mode">
              <SelectBox value={String(res.blend ?? 'normal')} onChange={(e) => set({ blend: e.target.value })} aria-label="Blend mode">
                {BlendMode.options.map((b) => (
                  <option key={b} value={b}>
                    {capitalize(b)}
                  </option>
                ))}
              </SelectBox>
            </Row>
          )}
        </Section>
      )}

      {raw.type === 'text' && <TextProps {...p} raw={raw} res={res} can={can} set={set} hint={hint} swatches={swatches} values={resolved.values} />}
      {raw.type === 'image' && <ImageProps {...p} raw={raw} res={res} can={can} set={set} hint={hint} swatches={swatches} />}
      {(raw.type === 'shape' || raw.type === 'vector') && (
        <Section title={raw.type === 'shape' ? 'Shape' : 'Sticker'}>
          {raw.type === 'shape' && (raw as Any).shape !== 'line' && can('fill') && (
            <Row label="Fill" hint={hint('fill')}>
              <FillEditor value={res.fill} onChange={(f) => set({ fill: f })} onCommit={seal} swatches={swatches} />
            </Row>
          )}
          {raw.type === 'vector' && can('fill') && (
            <Row label="Fill" hint={hint('fill')}>
              <FillEditor value={res.fill} onChange={(f) => set({ fill: f })} onCommit={seal} swatches={swatches} allowNone />
            </Row>
          )}
          {can('stroke') && <StrokeEditor value={res.stroke as Any | undefined} onChange={(s) => set({ stroke: s })} onCommit={seal} swatches={swatches} hint={hint('stroke')} />}
          {raw.type === 'shape' && (raw as Any).shape === 'rect' && can('radius') && (
            <div className="grid grid-cols-2 gap-1.5">
              <Row label="Corner radius">
                <NumField title="Corner radius" value={num('radius')} min={0} onChange={(v) => set({ radius: v })} />
              </Row>
              <Row label="Chamfer">
                <NumField title="Chamfer" value={num('chamfer')} min={0} onChange={(v) => set({ chamfer: v })} />
              </Row>
            </div>
          )}
        </Section>
      )}
      {raw.type === 'widget' && (
        <Section title="Widget">
          <Hint>This is a live {String((raw as Any).widget).replace(/-/g, ' ')} widget. Its content comes from the widget fields, and it animates in the OBS browser source.</Hint>
          {can('fill') && (
            <Row label="Color" hint={hint('fill')}>
              <FillEditor value={res.fill} onChange={(f) => set({ fill: f })} onCommit={seal} swatches={swatches} />
            </Row>
          )}
          {can('fontFamily') && (
            <Row label="Font" hint={hint('fontFamily')}>
              <FontPicker value={String(res.fontFamily)} onChange={(f) => set({ fontFamily: f })} />
            </Row>
          )}
          {can('fontSize') && (
            <Row label="Font size">
              <NumField title="Font size" value={num('fontSize', 40)} min={4} max={1000} onChange={(v) => set({ fontSize: v })} />
            </Row>
          )}
        </Section>
      )}
      {raw.type === 'pattern' && can('color') && (
        <Section title="Pattern">
          <ColorField label="Pattern color" value={String(res.color)} onChange={(c) => set({ color: c })} onCommit={seal} swatches={swatches} />
        </Section>
      )}
      {(can('shadow') || can('innerShadow') || can('glow') || can('bevel') || can('texture') || can('animation')) && <EffectsProps {...p} raw={raw} res={res} can={can} set={set} hint={hint} swatches={swatches} />}
      {locked && <Hint className="p-4">This layer is part of the design and can’t be edited.</Hint>}
    </div>
  );
}

type Sub = PropertiesProps & { raw: Layer & Any; res: Layer & Any; can: (k: string) => boolean; set: (patch: LayerPatch, key?: string) => void; hint: (k: string) => React.ReactNode; swatches: { color: string; label: string }[] };

function TextProps({ template, doc, change, seal, raw, res, can, set, hint, swatches, values }: Sub & { values: Record<string, unknown> }) {
  const field = boundTextField(raw);
  const fieldLabel = field ? (template.fields.find((f) => f.key === field)?.label ?? field) : null;
  const family = String(res.fontFamily);
  const weights = getFont(family)?.files.filter((f) => f.style === 'normal').map((f) => f.weight) ?? [400];
  const n = (k: string, d = 0) => (typeof res[k] === 'number' ? (res[k] as number) : d);
  return (
    <Section title="Text">
      {can('text') && (
        <Row label="Text" hint={fieldLabel ? <span className="truncate text-[12px] text-mute" title={`Same text as the ${fieldLabel} field`}>From {fieldLabel}</span> : undefined}>
          <TextArea
            value={field ? String(values[field] ?? '') : String(raw.text ?? '')}
            onChange={(e) => (field ? change(setFieldValue(template, doc, field, e.target.value), `field:${field}`) : set({ text: e.target.value }))}
            onBlur={seal}
            maxLength={2000}
            aria-label="Text content"
            data-testid="prop-text"
          />
        </Row>
      )}
      {can('fontFamily') && (
        <Row label="Font" hint={hint('fontFamily')}>
          <FontPicker value={family} onChange={(f) => set({ fontFamily: f })} />
        </Row>
      )}
      {can('fontWeight') && (
        <div className="grid grid-cols-2 gap-x-1.5 gap-y-3">
          <Row label="Weight">
            <SelectBox value={String(res.fontWeight ?? 400)} onChange={(e) => set({ fontWeight: Number(e.target.value) })} aria-label="Font weight">
              {[...new Set([...weights, Number(res.fontWeight ?? 400)])].sort().map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </SelectBox>
          </Row>
          <Row label="Size">
            <NumField title="Font size" value={n('fontSize', 40)} min={4} max={2000} onChange={(v) => set({ fontSize: v })} />
          </Row>
          <Row label="Letter spacing">
            <NumField title="Letter spacing" value={n('letterSpacing')} step={0.01} min={-0.5} max={2} suffix="em" onChange={(v) => set({ letterSpacing: v })} />
          </Row>
          <Row label="Line height">
            <NumField title="Line height" value={n('lineHeight', 1.1)} step={0.05} min={0.5} max={3} onChange={(v) => set({ lineHeight: v })} />
          </Row>
        </div>
      )}
      {can('align') && (
        <Row label="Alignment">
          <div className="grid grid-cols-2 gap-1.5">
            <Segmented
              value={String(res.align ?? 'left') as 'left'}
              options={[
                { value: 'left', label: <Icon name="alignLeft" size={14} />, title: 'Align left' },
                { value: 'center', label: <Icon name="alignCenter" size={14} />, title: 'Align center' },
                { value: 'right', label: <Icon name="alignRight" size={14} />, title: 'Align right' },
              ] as { value: 'left'; label: React.ReactNode; title: string }[]}
              onChange={(v) => set({ align: v })}
            />
            <Segmented
              value={String(res.verticalAlign ?? 'top') as 'top'}
              options={[
                { value: 'top', label: <Icon name="alignTop" size={14} />, title: 'Align top' },
                { value: 'middle', label: <Icon name="alignMiddle" size={14} />, title: 'Align middle' },
                { value: 'bottom', label: <Icon name="alignBottom" size={14} />, title: 'Align bottom' },
              ] as { value: 'top'; label: React.ReactNode; title: string }[]}
              onChange={(v) => set({ verticalAlign: v })}
            />
          </div>
        </Row>
      )}
      {can('transform') && (
        <InlineRow label="All caps">
          <Switch label="All caps" checked={res.transform === 'uppercase'} onChange={(b) => set({ transform: b ? 'uppercase' : 'none' })} />
        </InlineRow>
      )}
      {can('italic') && getFont(family)?.files.some((f) => f.style === 'italic') && (
        <InlineRow label="Italic">
          <Switch label="Italic" checked={!!res.italic} onChange={(b) => set({ italic: b })} />
        </InlineRow>
      )}
      {can('autoFit') && (
        <InlineRow label="Shrink to fit the box">
          <Switch label="Shrink to fit the box" checked={res.autoFit !== false} onChange={(b) => set({ autoFit: b })} />
        </InlineRow>
      )}
      {can('skewX') && (
        <Row label="Skew" hint={<Value>{Math.round(n('skewX'))}°</Value>}>
          <Slider label="Skew" value={n('skewX')} min={-30} max={30} step={1} onChange={(v) => set({ skewX: v })} onCommit={seal} />
        </Row>
      )}
      {can('fill') && (
        <Row label="Fill" hint={hint('fill')}>
          <FillEditor value={res.fill} onChange={(f) => set({ fill: f })} onCommit={seal} swatches={swatches} />
        </Row>
      )}
      {can('stroke') && <StrokeEditor value={res.stroke as Any | undefined} onChange={(s) => set({ stroke: s })} onCommit={seal} swatches={swatches} hint={hint('stroke')} />}
      {can('background') && (
        <InlineRow label="Background plate">
          <Switch label="Background plate" checked={!!res.background} onChange={(b) => set({ background: b ? { fill: swatches[0]?.color ?? '#C6FF3D', paddingX: 16, paddingY: 8, radius: 2 } : undefined })} />
        </InlineRow>
      )}
      {can('background') && !!res.background && (
        <ColorField label="Background plate" value={typeof (res.background as Any).fill === 'string' ? String((res.background as Any).fill) : '#C6FF3D'} onChange={(c) => set({ background: { ...(res.background as Any), fill: c } })} onCommit={seal} swatches={swatches} />
      )}
    </Section>
  );
}

function ImageProps({ template, doc, change, seal, raw, res, can, set, hint, swatches, uploadImage, removeBackground }: Sub) {
  const [cut, setCut] = useState<'idle' | 'busy' | 'error'>('idle');
  const [cutMsg, setCutMsg] = useState('');
  const src = String(res.src ?? '');
  const ref = raw.src && typeof raw.src === 'object' ? (raw.src as { ref: string }).ref : null;
  const setSrc = (s: string) => (ref ? change(setFieldValue(template, doc, ref, s)) : set({ src: s }));
  const n = (k: string, d = 0) => (typeof res[k] === 'number' ? (res[k] as number) : d);
  const filters = (res.filters as Any | undefined) ?? {};
  const setFilter = (k: string, v: number) => set({ filters: { brightness: 1, contrast: 1, saturate: 1, grayscale: 0, blur: 0, ...filters, [k]: v } }, `filters.${k}`);
  return (
    <>
      <Section title="Image">
        {(can('src') || ref) && (
          <Row label="Source" hint={hint('src')}>
            <ImageFieldControl value={src} onChange={setSrc} upload={uploadImage} />
          </Row>
        )}
        {src && (can('src') || ref) && (
          <div className="flex flex-col gap-1.5">
            <Btn
              disabled={cut === 'busy'}
              onClick={async () => {
                setCut('busy');
                setCutMsg('');
                try {
                  setSrc(await removeBackground(src));
                  setCut('idle');
                } catch (e) {
                  setCut('error');
                  setCutMsg(errorMessage(e));
                }
              }}
              data-testid="remove-bg"
            >
              {cut === 'busy' ? <Spinner /> : <Icon name="cut" size={14} />} {cut === 'busy' ? 'Removing background…' : 'Remove background'}
            </Btn>
            {cut === 'error' ? <p className="text-[12px] text-danger">{cutMsg}</p> : <Hint>Works best on photos of people, like webcam shots.</Hint>}
          </div>
        )}
        {can('fit') && (
          <Row label="Fit">
            <Segmented value={String(res.fit ?? 'cover') as 'cover'} options={(['cover', 'contain', 'fill'] as const).map((v) => ({ value: v as 'cover', label: capitalize(v) }))} onChange={(v) => set({ fit: v })} />
          </Row>
        )}
        {can('zoom') && (
          <Row label="Zoom" hint={<Value>{n('zoom', 1).toFixed(2)}×</Value>}>
            <Slider label="Zoom" value={n('zoom', 1)} min={0.5} max={4} onChange={(v) => set({ zoom: v })} onCommit={seal} />
          </Row>
        )}
        {can('focusX') && (
          <div className="grid grid-cols-2 gap-3">
            <Row label="Focus left to right">
              <Slider label="Horizontal focus" value={n('focusX', 0.5)} min={0} max={1} onChange={(v) => set({ focusX: v })} onCommit={seal} />
            </Row>
            <Row label="Focus top to bottom">
              <Slider label="Vertical focus" value={n('focusY', 0.5)} min={0} max={1} onChange={(v) => set({ focusY: v })} onCommit={seal} />
            </Row>
          </div>
        )}
        {can('mask') && (
          <Row label="Mask">
            <SelectBox value={String(res.mask ?? 'none')} onChange={(e) => set({ mask: e.target.value })} aria-label="Mask">
              {['none', 'rounded', 'circle', 'hexagon', 'slant'].map((m) => (
                <option key={m} value={m}>
                  {capitalize(m)}
                </option>
              ))}
            </SelectBox>
          </Row>
        )}
        {can('radius') && res.mask !== 'circle' && (
          <Row label="Corner radius">
            <NumField title="Corner radius" value={n('radius')} min={0} onChange={(v) => set({ radius: v })} />
          </Row>
        )}
        {can('stroke') && <StrokeEditor label="Border" value={res.stroke as Any | undefined} onChange={(s) => set({ stroke: s })} onCommit={seal} swatches={swatches} hint={hint('stroke')} />}
      </Section>
      {can('filters') && (
        <Section title="Adjustments" defaultOpen={false}>
          {(
            [
              ['brightness', 0, 2, 1],
              ['contrast', 0, 2, 1],
              ['saturate', 0, 3, 1],
              ['grayscale', 0, 1, 0],
              ['blur', 0, 20, 0],
            ] as const
          ).map(([k, min, max, d]) => (
            <Row key={k} label={FILTER_LABELS[k]} hint={<Value>{Number(filters[k] ?? d).toFixed(2)}</Value>}>
              <Slider label={FILTER_LABELS[k]} value={Number(filters[k] ?? d)} min={min} max={max} step={k === 'blur' ? 0.5 : 0.01} onChange={(v) => setFilter(k, v)} onCommit={seal} />
            </Row>
          ))}
        </Section>
      )}
    </>
  );
}

function EffectsProps({ template, raw, res, can, set, seal, swatches }: Sub) {
  const shadow = res.shadow as Any | undefined;
  const innerShadow = res.innerShadow as Any | undefined;
  const glow = res.glow as Any | undefined;
  const bevel = res.bevel as Any | undefined;
  const texture = res.texture as Any | undefined;
  const anim = res.animation as Any | undefined;
  const animated = template.artboards.some((a) => a.durationMs > 0) || !!raw.animation;
  return (
    <Section title="Effects" defaultOpen={!!(shadow || innerShadow || glow || bevel || texture)}>
      {can('shadow') && (
        <>
          <InlineRow label="Shadow">
            <Switch label="Shadow" checked={!!shadow} onChange={(b) => set({ shadow: b ? { color: '#000000', blur: 24, x: 0, y: 8 } : undefined })} />
          </InlineRow>
          {shadow && (
            <>
              <ColorField label="Shadow" value={typeof shadow.color === 'string' ? shadow.color : '#000000'} onChange={(c) => set({ shadow: { ...shadow, color: c } }, 'shadow.color')} onCommit={seal} swatches={swatches} />
              <div className="grid grid-cols-3 gap-1.5">
                <Row label="Blur">
                  <NumField title="Shadow blur" value={Number(shadow.blur ?? 0)} min={0} max={200} onChange={(v) => set({ shadow: { ...shadow, blur: v } })} />
                </Row>
                <Row label="X offset">
                  <NumField title="Shadow X offset" value={Number(shadow.x ?? 0)} onChange={(v) => set({ shadow: { ...shadow, x: v } })} />
                </Row>
                <Row label="Y offset">
                  <NumField title="Shadow Y offset" value={Number(shadow.y ?? 0)} onChange={(v) => set({ shadow: { ...shadow, y: v } })} />
                </Row>
              </div>
            </>
          )}
        </>
      )}
      {can('innerShadow') && (
        <>
          <InlineRow label="Inner shadow">
            <Switch label="Inner shadow" checked={!!innerShadow} onChange={(b) => set({ innerShadow: b ? { color: '#000000', blur: 16, x: 0, y: 6 } : undefined })} />
          </InlineRow>
          {innerShadow && (
            <>
              <ColorField label="Inner shadow" value={typeof innerShadow.color === 'string' ? innerShadow.color : '#000000'} onChange={(c) => set({ innerShadow: { ...innerShadow, color: c } }, 'innerShadow.color')} onCommit={seal} swatches={swatches} />
              <div className="grid grid-cols-3 gap-1.5">
                <Row label="Blur">
                  <NumField title="Inner shadow blur" value={Number(innerShadow.blur ?? 0)} min={0} max={200} onChange={(v) => set({ innerShadow: { ...innerShadow, blur: v } })} />
                </Row>
                <Row label="X offset">
                  <NumField title="Inner shadow X offset" value={Number(innerShadow.x ?? 0)} onChange={(v) => set({ innerShadow: { ...innerShadow, x: v } })} />
                </Row>
                <Row label="Y offset">
                  <NumField title="Inner shadow Y offset" value={Number(innerShadow.y ?? 0)} onChange={(v) => set({ innerShadow: { ...innerShadow, y: v } })} />
                </Row>
              </div>
            </>
          )}
        </>
      )}
      {can('glow') && (
        <>
          <InlineRow label="Glow">
            <Switch label="Glow" checked={!!glow} onChange={(b) => set({ glow: b ? { color: swatches[0]?.color ?? '#C6FF3D', blur: 16, spread: 0, inset: false, opacity: 1 } : undefined })} />
          </InlineRow>
          {glow && (
            <>
              <ColorField label="Glow" value={typeof glow.color === 'string' ? glow.color : '#C6FF3D'} onChange={(c) => set({ glow: { ...glow, color: c } }, 'glow.color')} onCommit={seal} swatches={swatches} />
              <div className="grid grid-cols-2 gap-1.5">
                <Row label="Blur">
                  <NumField title="Glow blur" value={Number(glow.blur ?? 16)} min={0} max={200} onChange={(v) => set({ glow: { ...glow, blur: v } })} />
                </Row>
                <Row label="Spread">
                  <NumField title="Glow spread" value={Number(glow.spread ?? 0)} min={0} max={3} step={1} onChange={(v) => set({ glow: { ...glow, spread: v } })} />
                </Row>
              </div>
              <Row label="Opacity" hint={<Value>{Math.round(Number(glow.opacity ?? 1) * 100)}%</Value>}>
                <Slider label="Glow opacity" value={Number(glow.opacity ?? 1)} min={0} max={1} onChange={(v) => set({ glow: { ...glow, opacity: v } })} onCommit={seal} />
              </Row>
              <InlineRow label="Inset (inner glow)">
                <Switch label="Inset glow" checked={!!glow.inset} onChange={(b) => set({ glow: { ...glow, inset: b } })} />
              </InlineRow>
            </>
          )}
        </>
      )}
      {can('bevel') && (
        <>
          <InlineRow label="Bevel">
            <Switch label="Bevel" checked={!!bevel} onChange={(b) => set({ bevel: b ? { intensity: 0.4, size: 0, angle: 135, light: '#ffffff', shadow: '#000000', inset: false } : undefined })} />
          </InlineRow>
          {bevel && (
            <>
              <Row label="Intensity" hint={<Value>{Math.round(Number(bevel.intensity ?? 0.4) * 100)}%</Value>}>
                <Slider label="Bevel intensity" value={Number(bevel.intensity ?? 0.4)} min={0} max={1} onChange={(v) => set({ bevel: { ...bevel, intensity: v } })} onCommit={seal} />
              </Row>
              <div className="grid grid-cols-2 gap-1.5">
                <Row label="Size">
                  <NumField title="Bevel size (0 = auto)" value={Number(bevel.size ?? 0)} min={0} max={400} onChange={(v) => set({ bevel: { ...bevel, size: v } })} />
                </Row>
                <Row label="Light angle">
                  <NumField title="Bevel light angle" value={Number(bevel.angle ?? 135)} suffix="°" onChange={(v) => set({ bevel: { ...bevel, angle: v } })} />
                </Row>
              </div>
              <ColorField label="Light" value={typeof bevel.light === 'string' ? bevel.light : '#ffffff'} onChange={(c) => set({ bevel: { ...bevel, light: c } }, 'bevel.light')} onCommit={seal} swatches={swatches} />
              <ColorField label="Shade" value={typeof bevel.shadow === 'string' ? bevel.shadow : '#000000'} onChange={(c) => set({ bevel: { ...bevel, shadow: c } }, 'bevel.shadow')} onCommit={seal} swatches={swatches} />
              <InlineRow label="Inset (pressed)">
                <Switch label="Inset bevel" checked={!!bevel.inset} onChange={(b) => set({ bevel: { ...bevel, inset: b } })} />
              </InlineRow>
            </>
          )}
        </>
      )}
      {can('texture') && (
        <>
          <InlineRow label="Texture">
            <Switch label="Texture" checked={!!texture} onChange={(b) => set({ texture: b ? { type: 'grain', intensity: 0.5, scale: 1, color: '#000000', blend: 'overlay', opacity: 1, seed: 1 } : undefined })} />
          </InlineRow>
          {texture && (
            <>
              <Row label="Type">
                <SelectBox value={String(texture.type ?? 'grain')} onChange={(e) => set({ texture: { ...texture, type: e.target.value } })} aria-label="Texture type">
                  {['grain', 'noise', 'speckle'].map((t) => (
                    <option key={t} value={t}>
                      {capitalize(t)}
                    </option>
                  ))}
                </SelectBox>
              </Row>
              <Row label="Intensity" hint={<Value>{Math.round(Number(texture.intensity ?? 0.5) * 100)}%</Value>}>
                <Slider label="Texture intensity" value={Number(texture.intensity ?? 0.5)} min={0} max={1} onChange={(v) => set({ texture: { ...texture, intensity: v } })} onCommit={seal} />
              </Row>
              <ColorField label="Texture" value={typeof texture.color === 'string' ? texture.color : '#000000'} onChange={(c) => set({ texture: { ...texture, color: c } }, 'texture.color')} onCommit={seal} swatches={swatches} />
              <div className="grid grid-cols-2 gap-1.5">
                <Row label="Scale">
                  <NumField title="Texture scale" value={Number(texture.scale ?? 1)} min={0.25} max={8} step={0.25} onChange={(v) => set({ texture: { ...texture, scale: v } })} />
                </Row>
                <Row label="Seed">
                  <NumField title="Texture seed" value={Number(texture.seed ?? 1)} min={0} step={1} onChange={(v) => set({ texture: { ...texture, seed: v } })} />
                </Row>
              </div>
              <Row label="Blend mode">
                <SelectBox value={String(texture.blend ?? 'overlay')} onChange={(e) => set({ texture: { ...texture, blend: e.target.value } })} aria-label="Texture blend mode">
                  {BlendMode.options.map((b) => (
                    <option key={b} value={b}>
                      {capitalize(b)}
                    </option>
                  ))}
                </SelectBox>
              </Row>
              <Row label="Opacity" hint={<Value>{Math.round(Number(texture.opacity ?? 1) * 100)}%</Value>}>
                <Slider label="Texture opacity" value={Number(texture.opacity ?? 1)} min={0} max={1} onChange={(v) => set({ texture: { ...texture, opacity: v } })} onCommit={seal} />
              </Row>
            </>
          )}
        </>
      )}
      {can('animation') && animated && (
        <Row label="Animation">
          <SelectBox value={String(anim?.preset ?? 'none')} onChange={(e) => set({ animation: e.target.value === 'none' ? undefined : { duration: 800, delay: 0, loop: false, easing: 'ease-out', intensity: 0.5, ...(anim ?? {}), preset: e.target.value } })} aria-label="Animation">
            {AnimationPreset.options.map((a) => (
              <option key={a} value={a}>
                {capitalize(a)}
              </option>
            ))}
          </SelectBox>
          {anim && (
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              <Row label="Delay">
                <NumField title="Animation delay" value={Number(anim.delay ?? 0)} min={0} max={60000} step={50} suffix="ms" onChange={(v) => set({ animation: { ...anim, delay: v } })} />
              </Row>
              <Row label="Duration">
                <NumField title="Animation duration" value={Number(anim.duration ?? 800)} min={50} max={60000} step={50} suffix="ms" onChange={(v) => set({ animation: { ...anim, duration: v } })} />
              </Row>
            </div>
          )}
        </Row>
      )}
    </Section>
  );
}

/* ------------------------------------------------------------------ fill + stroke editors */

type Grad = { type: 'linear' | 'radial'; angle?: number; cx?: number; cy?: number; r?: number; stops: { offset: number; color: string }[] };

export function FillEditor({ value, onChange, onCommit, swatches, allowNone }: { value: unknown; onChange: (v: unknown) => void; onCommit: () => void; swatches: { color: string; label: string }[]; allowNone?: boolean }) {
  const isGrad = !!value && typeof value === 'object' && 'stops' in (value as Any);
  const mode = value === undefined || value === null || value === '' ? 'none' : isGrad ? (value as Grad).type : 'solid';
  const g = isGrad ? (value as Grad) : null;
  const solid = typeof value === 'string' ? value : g?.stops[0]?.color ?? '#FFFFFF';
  const options = [
    ...(allowNone ? [{ value: 'none', label: 'None' }] : []),
    { value: 'solid', label: 'Solid' },
    { value: 'linear', label: 'Linear' },
    { value: 'radial', label: 'Radial' },
  ];
  return (
    <div className="flex flex-col gap-1.5">
      <Segmented
        value={mode}
        options={options}
        onChange={(m) => {
          if (m === 'none') onChange(undefined);
          else if (m === 'solid') onChange(solid);
          else onChange({ type: m, ...(m === 'linear' ? { angle: g?.angle ?? 90 } : { cx: 0.5, cy: 0.5, r: 0.75 }), stops: g?.stops?.length ? g.stops : [{ offset: 0, color: solid }, { offset: 1, color: swatches[2]?.color ?? '#000000' }] });
        }}
      />
      {mode === 'solid' && <ColorField label="Fill" value={solid} onChange={onChange} onCommit={onCommit} swatches={swatches} />}
      {g && (
        <>
          {g.stops.slice(0, 2).map((s, i) => (
            <ColorField key={i} label={i === 0 ? 'Gradient start' : 'Gradient end'} value={typeof s.color === 'string' ? s.color : '#FFFFFF'} onChange={(c) => onChange({ ...g, stops: g.stops.map((x, j) => (j === i ? { ...x, color: c } : x)) })} onCommit={onCommit} />
          ))}
          {g.type === 'linear' && (
            <Row label="Angle" hint={<Value>{Math.round(g.angle ?? 90)}°</Value>}>
              <Slider label="Gradient angle" value={g.angle ?? 90} min={0} max={360} step={1} onChange={(a) => onChange({ ...g, angle: a })} onCommit={onCommit} />
            </Row>
          )}
        </>
      )}
    </div>
  );
}

function StrokeEditor({ value, onChange, onCommit, swatches, hint, label = 'Outline' }: { value: Any | undefined; onChange: (v: unknown) => void; onCommit: () => void; swatches: { color: string; label: string }[]; hint?: React.ReactNode; label?: string }) {
  const on = !!value && Number(value.width) > 0;
  return (
    <div className="flex flex-col gap-1.5">
      <InlineRow label={label}>
        {hint}
        <Switch label={label} checked={on} onChange={(b) => onChange(b ? { color: '#0B0B0C', width: 6, position: 'outside', ...(value ?? {}), ...(Number(value?.width) > 0 ? {} : { width: 6 }) } : undefined)} />
      </InlineRow>
      {on && (
        <div className="flex flex-col gap-1.5">
          <ColorField label={label} value={typeof value!.color === 'string' ? (value!.color as string) : '#000000'} onChange={(c) => onChange({ ...value, color: c })} onCommit={onCommit} swatches={swatches} />
          <Row label="Width">
            <NumField title={`${label} width`} value={Number(value!.width ?? 0)} min={0} max={200} onChange={(w) => onChange({ ...value, width: w })} />
          </Row>
        </div>
      )}
    </div>
  );
}
