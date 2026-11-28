'use client';
import { useState } from 'react';
import { AnimationPreset, BlendMode, getFont, resolveArtboard, type BrandProfile, type Layer, type ProjectDocument, type Template } from '@wkey/templates';
import { boundTextField, canDeleteLayer, editableProps, editedLayers, isUserLayerId, patchLayer, resetLayerProps, setFieldValue, type LayerPatch } from '@/lib/studio/doc-ops';
import { errorMessage } from '@/lib/studio/client';
import { ColorField, FontPicker, Icon, IconBtn, MicroLabel, NumField, Row, Section, SelectBox, Segmented, Slider, Spinner, Switch, TextArea } from './ui';
import { ImageFieldControl, brandSwatches } from './fields-panel';
import { layerLabel } from './layers-panel';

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

export function PropertiesPanel(p: PropertiesProps) {
  const { template, doc, brand, resolveBrand, layerId, change, seal } = p;
  const ab = doc.artboardId;
  const raw = editedLayers(template, doc, ab).find((l) => l.id === layerId) as (Layer & Any) | undefined;
  const resolved = resolveArtboard(template, doc, resolveBrand, { keepHidden: true });
  const res = resolved.layers.find((l) => l.id === layerId) as (Layer & Any) | undefined;
  if (!raw || !res) return <p className="p-3 text-[12px] text-mute">Layer not found.</p>;
  const allowed = editableProps(template, doc, ab, layerId);
  const can = (k: string) => allowed === 'all' || allowed.has(k);
  const user = isUserLayerId(layerId);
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
    if (!user && k in overrides)
      return (
        <button type="button" className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute hover:text-acid" onClick={() => change(resetLayerProps(doc, ab, layerId, [k]))}>
          Reset
        </button>
      );
    return l ? <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-acid/80">↳ {l}</span> : undefined;
  };
  const num = (k: string, d = 0) => (typeof res[k] === 'number' ? (res[k] as number) : d);

  return (
    <div className="flex flex-col" data-testid="properties">
      <div className="flex h-11 items-center gap-2 border-b border-line px-3">
        <div className="min-w-0 flex-1">
          <div className="truncate text-[12.5px] font-medium">{layerLabel(raw)}</div>
          <MicroLabel className="text-[9px]">
            {raw.type}
            {!user && allowed !== 'all' && allowed.size === 0 ? ' · locked' : user ? ' · your layer' : ' · template layer'}
          </MicroLabel>
        </div>
        {user && <IconBtn icon="copy" label="Duplicate (⌘D)" onClick={p.onDuplicate} />}
        {canDeleteLayer(template, doc, ab, layerId) && <IconBtn icon="trash" label="Delete (Del)" onClick={p.onDelete} />}
      </div>

      {(can('x') || can('opacity')) && (
        <Section title="Layout">
          {can('x') && (
            <div className="grid grid-cols-2 gap-1.5">
              <NumField label="X" value={raw.x} onChange={(v) => set({ x: v })} />
              <NumField label="Y" value={raw.y} onChange={(v) => set({ y: v })} />
              <NumField label="W" value={raw.width} min={1} onChange={(v) => set({ width: v })} />
              <NumField label="H" value={raw.height} min={1} onChange={(v) => set({ height: v })} />
              <NumField label="R" value={raw.rotation ?? 0} suffix="°" onChange={(v) => set({ rotation: v })} />
            </div>
          )}
          {can('opacity') && (
            <Row label="Opacity" hint={<span className="font-mono text-[10px] text-mute">{Math.round(num('opacity', 1) * 100)}%</span>}>
              <Slider value={num('opacity', 1)} min={0} max={1} onChange={(v) => set({ opacity: v })} onCommit={seal} />
            </Row>
          )}
          {can('blend') && (
            <Row label="Blend">
              <SelectBox value={String(res.blend ?? 'normal')} onChange={(e) => set({ blend: e.target.value })} aria-label="Blend mode">
                {BlendMode.options.map((b) => (
                  <option key={b} value={b}>
                    {b}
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
              <NumField label="R" value={num('radius')} min={0} onChange={(v) => set({ radius: v })} />
              <NumField label="CH" value={num('chamfer')} min={0} onChange={(v) => set({ chamfer: v })} />
            </div>
          )}
        </Section>
      )}
      {raw.type === 'widget' && (
        <Section title="Widget">
          <p className="text-[11px] leading-snug text-mute">Live {String((raw as Any).widget)} — its content comes from the widget fields. It animates in the OBS browser source.</p>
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
          {can('fontSize') && <NumField label="SZ" value={num('fontSize', 40)} min={4} max={1000} onChange={(v) => set({ fontSize: v })} />}
        </Section>
      )}
      {raw.type === 'pattern' && can('color') && (
        <Section title="Pattern">
          <ColorField value={String(res.color)} onChange={(c) => set({ color: c })} onCommit={seal} swatches={swatches} />
        </Section>
      )}
      {(can('shadow') || can('animation')) && <EffectsProps {...p} raw={raw} res={res} can={can} set={set} hint={hint} swatches={swatches} />}
      {!user && allowed !== 'all' && allowed.size === 0 && <p className="p-3 text-[11px] text-mute">This layer is part of the design and can’t be edited.</p>}
    </div>
  );
}

type Sub = PropertiesProps & { raw: Layer & Any; res: Layer & Any; can: (k: string) => boolean; set: (patch: LayerPatch, key?: string) => void; hint: (k: string) => React.ReactNode; swatches: { color: string; label: string }[] };

function TextProps({ template, doc, change, seal, raw, res, can, set, hint, swatches, values }: Sub & { values: Record<string, unknown> }) {
  const field = boundTextField(raw);
  const family = String(res.fontFamily);
  const weights = getFont(family)?.files.filter((f) => f.style === 'normal').map((f) => f.weight) ?? [400];
  const n = (k: string, d = 0) => (typeof res[k] === 'number' ? (res[k] as number) : d);
  return (
    <Section title="Text">
      {can('text') && (
        <Row label={field ? `Text ↳ ${template.fields.find((f) => f.key === field)?.label ?? field}` : 'Text'}>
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
        <div className="grid grid-cols-2 gap-1.5">
          <SelectBox value={String(res.fontWeight ?? 400)} onChange={(e) => set({ fontWeight: Number(e.target.value) })} aria-label="Weight">
            {[...new Set([...weights, Number(res.fontWeight ?? 400)])].sort().map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </SelectBox>
          <NumField label="SZ" value={n('fontSize', 40)} min={4} max={2000} onChange={(v) => set({ fontSize: v })} />
          <NumField label="LS" value={n('letterSpacing')} step={0.01} min={-0.5} max={2} suffix="em" onChange={(v) => set({ letterSpacing: v })} />
          <NumField label="LH" value={n('lineHeight', 1.1)} step={0.05} min={0.5} max={3} onChange={(v) => set({ lineHeight: v })} />
        </div>
      )}
      {can('align') && (
        <div className="grid grid-cols-2 gap-1.5">
          <Segmented value={String(res.align ?? 'left') as 'left'} options={[{ value: 'left', label: 'L' }, { value: 'center', label: 'C' }, { value: 'right', label: 'R' }] as { value: 'left'; label: string }[]} onChange={(v) => set({ align: v })} />
          <Segmented value={String(res.verticalAlign ?? 'top') as 'top'} options={[{ value: 'top', label: 'T' }, { value: 'middle', label: 'M' }, { value: 'bottom', label: 'B' }] as { value: 'top'; label: string }[]} onChange={(v) => set({ verticalAlign: v })} />
        </div>
      )}
      {can('transform') && (
        <div className="flex items-center justify-between">
          <MicroLabel>Uppercase</MicroLabel>
          <Switch label="Uppercase" checked={res.transform === 'uppercase'} onChange={(b) => set({ transform: b ? 'uppercase' : 'none' })} />
        </div>
      )}
      {can('italic') && getFont(family)?.files.some((f) => f.style === 'italic') && (
        <div className="flex items-center justify-between">
          <MicroLabel>Italic</MicroLabel>
          <Switch label="Italic" checked={!!res.italic} onChange={(b) => set({ italic: b })} />
        </div>
      )}
      {can('autoFit') && (
        <div className="flex items-center justify-between">
          <MicroLabel>Shrink to fit box</MicroLabel>
          <Switch label="Shrink to fit" checked={res.autoFit !== false} onChange={(b) => set({ autoFit: b })} />
        </div>
      )}
      {can('skewX') && (
        <Row label="Skew" hint={<span className="font-mono text-[10px] text-mute">{Math.round(n('skewX'))}°</span>}>
          <Slider value={n('skewX')} min={-30} max={30} step={1} onChange={(v) => set({ skewX: v })} onCommit={seal} />
        </Row>
      )}
      {can('fill') && (
        <Row label="Fill" hint={hint('fill')}>
          <FillEditor value={res.fill} onChange={(f) => set({ fill: f })} onCommit={seal} swatches={swatches} />
        </Row>
      )}
      {can('stroke') && <StrokeEditor value={res.stroke as Any | undefined} onChange={(s) => set({ stroke: s })} onCommit={seal} swatches={swatches} hint={hint('stroke')} />}
      {can('background') && (
        <div className="flex items-center justify-between">
          <MicroLabel>Label plate</MicroLabel>
          <Switch label="Label plate" checked={!!res.background} onChange={(b) => set({ background: b ? { fill: swatches[0]?.color ?? '#C6FF3D', paddingX: 16, paddingY: 8, radius: 2 } : undefined })} />
        </div>
      )}
      {can('background') && !!res.background && (
        <ColorField value={typeof (res.background as Any).fill === 'string' ? String((res.background as Any).fill) : '#C6FF3D'} onChange={(c) => set({ background: { ...(res.background as Any), fill: c } })} onCommit={seal} swatches={swatches} />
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
          <div className="flex flex-col gap-1">
            <button
              type="button"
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
              className="flex h-7 items-center justify-center gap-1.5 rounded-xs border border-acid/50 font-mono text-[10px] uppercase tracking-[0.1em] text-acid hover:bg-acid hover:text-ink disabled:opacity-60"
              data-testid="remove-bg"
            >
              {cut === 'busy' ? <Spinner /> : <Icon name="cut" size={13} />} {cut === 'busy' ? 'Removing background…' : 'Remove background'}
            </button>
            <span className="text-[10.5px] text-mute-2">{cut === 'error' ? <span className="text-danger">{cutMsg}</span> : 'Works best on people / webcam shots.'}</span>
          </div>
        )}
        {can('fit') && <Segmented value={String(res.fit ?? 'cover') as 'cover'} options={(['cover', 'contain', 'fill'] as const).map((v) => ({ value: v as 'cover', label: v }))} onChange={(v) => set({ fit: v })} />}
        {can('zoom') && (
          <Row label="Zoom" hint={<span className="font-mono text-[10px] text-mute">{n('zoom', 1).toFixed(2)}×</span>}>
            <Slider value={n('zoom', 1)} min={0.5} max={4} onChange={(v) => set({ zoom: v })} onCommit={seal} />
          </Row>
        )}
        {can('focusX') && (
          <div className="grid grid-cols-2 gap-2">
            <Row label="Focus X">
              <Slider value={n('focusX', 0.5)} min={0} max={1} onChange={(v) => set({ focusX: v })} onCommit={seal} />
            </Row>
            <Row label="Focus Y">
              <Slider value={n('focusY', 0.5)} min={0} max={1} onChange={(v) => set({ focusY: v })} onCommit={seal} />
            </Row>
          </div>
        )}
        {can('mask') && (
          <Row label="Mask">
            <SelectBox value={String(res.mask ?? 'none')} onChange={(e) => set({ mask: e.target.value })} aria-label="Mask">
              {['none', 'rounded', 'circle', 'hexagon', 'slant'].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </SelectBox>
          </Row>
        )}
        {can('radius') && res.mask !== 'circle' && <NumField label="R" value={n('radius')} min={0} onChange={(v) => set({ radius: v })} />}
        {can('stroke') && <StrokeEditor label="Border" value={res.stroke as Any | undefined} onChange={(s) => set({ stroke: s })} onCommit={seal} swatches={swatches} hint={hint('stroke')} />}
      </Section>
      {can('filters') && (
        <Section title="Adjust" defaultOpen={false}>
          {(
            [
              ['brightness', 0, 2, 1],
              ['contrast', 0, 2, 1],
              ['saturate', 0, 3, 1],
              ['grayscale', 0, 1, 0],
              ['blur', 0, 20, 0],
            ] as const
          ).map(([k, min, max, d]) => (
            <Row key={k} label={k} hint={<span className="font-mono text-[10px] text-mute">{Number(filters[k] ?? d).toFixed(2)}</span>}>
              <Slider value={Number(filters[k] ?? d)} min={min} max={max} step={k === 'blur' ? 0.5 : 0.01} onChange={(v) => setFilter(k, v)} onCommit={seal} />
            </Row>
          ))}
        </Section>
      )}
    </>
  );
}

function EffectsProps({ template, raw, res, can, set, seal, swatches }: Sub) {
  const shadow = res.shadow as Any | undefined;
  const anim = res.animation as Any | undefined;
  const animated = template.artboards.some((a) => a.durationMs > 0) || !!raw.animation;
  return (
    <Section title="Effects" defaultOpen={!!shadow}>
      {can('shadow') && (
        <>
          <div className="flex items-center justify-between">
            <MicroLabel>Shadow / glow</MicroLabel>
            <Switch label="Shadow" checked={!!shadow} onChange={(b) => set({ shadow: b ? { color: '#000000', blur: 24, x: 0, y: 8 } : undefined })} />
          </div>
          {shadow && (
            <>
              <ColorField value={typeof shadow.color === 'string' ? shadow.color : '#000000'} onChange={(c) => set({ shadow: { ...shadow, color: c } }, 'shadow.color')} onCommit={seal} swatches={swatches} />
              <div className="grid grid-cols-3 gap-1.5">
                <NumField label="B" value={Number(shadow.blur ?? 0)} min={0} max={200} onChange={(v) => set({ shadow: { ...shadow, blur: v } })} />
                <NumField label="X" value={Number(shadow.x ?? 0)} onChange={(v) => set({ shadow: { ...shadow, x: v } })} />
                <NumField label="Y" value={Number(shadow.y ?? 0)} onChange={(v) => set({ shadow: { ...shadow, y: v } })} />
              </div>
            </>
          )}
        </>
      )}
      {can('animation') && animated && (
        <Row label="Entrance / loop">
          <SelectBox value={String(anim?.preset ?? 'none')} onChange={(e) => set({ animation: e.target.value === 'none' ? undefined : { duration: 800, delay: 0, loop: false, easing: 'ease-out', intensity: 0.5, ...(anim ?? {}), preset: e.target.value } })} aria-label="Animation">
            {AnimationPreset.options.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </SelectBox>
          {anim && (
            <div className="grid grid-cols-2 gap-1.5">
              <NumField label="D" value={Number(anim.delay ?? 0)} min={0} max={60000} step={50} suffix="ms" onChange={(v) => set({ animation: { ...anim, delay: v } })} />
              <NumField label="T" value={Number(anim.duration ?? 800)} min={50} max={60000} step={50} suffix="ms" onChange={(v) => set({ animation: { ...anim, duration: v } })} />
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
      {mode === 'solid' && <ColorField value={solid} onChange={onChange} onCommit={onCommit} swatches={swatches} />}
      {g && (
        <>
          {g.stops.slice(0, 2).map((s, i) => (
            <ColorField key={i} value={typeof s.color === 'string' ? s.color : '#FFFFFF'} onChange={(c) => onChange({ ...g, stops: g.stops.map((x, j) => (j === i ? { ...x, color: c } : x)) })} onCommit={onCommit} />
          ))}
          {g.type === 'linear' && (
            <Row label="Angle" hint={<span className="font-mono text-[10px] text-mute">{Math.round(g.angle ?? 90)}°</span>}>
              <Slider value={g.angle ?? 90} min={0} max={360} step={1} onChange={(a) => onChange({ ...g, angle: a })} onCommit={onCommit} />
            </Row>
          )}
        </>
      )}
    </div>
  );
}

function StrokeEditor({ value, onChange, onCommit, swatches, hint, label = 'Stroke' }: { value: Any | undefined; onChange: (v: unknown) => void; onCommit: () => void; swatches: { color: string; label: string }[]; hint?: React.ReactNode; label?: string }) {
  const on = !!value && Number(value.width) > 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <MicroLabel>{label}</MicroLabel>
        <span className="flex items-center gap-2">
          {hint}
          <Switch label={label} checked={on} onChange={(b) => onChange(b ? { color: '#0B0B0C', width: 6, position: 'outside', ...(value ?? {}), ...(Number(value?.width) > 0 ? {} : { width: 6 }) } : undefined)} />
        </span>
      </div>
      {on && (
        <div className="flex flex-col gap-1.5">
          <ColorField value={typeof value!.color === 'string' ? (value!.color as string) : '#000000'} onChange={(c) => onChange({ ...value, color: c })} onCommit={onCommit} swatches={swatches} />
          <NumField label="W" value={Number(value!.width ?? 0)} min={0} max={200} onChange={(w) => onChange({ ...value, width: w })} />
        </div>
      )}
    </div>
  );
}
