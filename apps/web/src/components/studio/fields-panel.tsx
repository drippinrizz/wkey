'use client';
import { useRef, useState } from 'react';
import { STYLE_MAP, brandValue, type BrandProfile, type Field, type ProjectDocument, type Template } from '@wkey/templates';
import { resetField, setBrandSync, setFieldValue } from '@/lib/studio/doc-ops';
import { ACCEPT_IMAGES, errorMessage } from '@/lib/studio/client';
import { ColorField, FontPicker, Icon, IconBtn, MicroLabel, NumField, Row, Section, SelectBox, Segmented, Slider, Spinner, Switch, TextArea, TextInput } from './ui';
import { AssetThumb } from './asset-thumb';
import { cn } from '@/lib/cn';

const GROUPS: { key: Field['group']; label: string }[] = [
  { key: 'content', label: 'Content' },
  { key: 'media', label: 'Media' },
  { key: 'brand', label: 'Brand' },
  { key: 'style', label: 'Style' },
  { key: 'widget', label: 'Live widgets' },
];

export interface FieldsPanelProps {
  template: Template;
  doc: ProjectDocument;
  brand: BrandProfile;
  hasBrand: boolean;
  signedIn: boolean;
  values: Record<string, unknown>;
  change: (next: ProjectDocument, coalesce?: string) => void;
  seal: () => void;
  uploadImage: (file: File) => Promise<string>;
}

export function brandSwatches(brand: BrandProfile, template: Template) {
  const style = STYLE_MAP[template.style];
  return [
    ...(['primary', 'secondary', 'accent', 'background', 'text'] as const).filter((k) => brand.colors[k]).map((k) => ({ color: brand.colors[k], label: `Brand ${k}` })),
    ...(style ? style.swatch.map((c, i) => ({ color: c, label: `${style.name} ${i + 1}` })) : []),
    { color: '#FFFFFF', label: 'White' },
    { color: '#000000', label: 'Black' },
  ];
}

export function FieldsPanel(props: FieldsPanelProps) {
  const { template, doc, brand, hasBrand, signedIn, change } = props;
  const groups = GROUPS.map((g) => ({ ...g, fields: template.fields.filter((f) => (f.group ?? 'content') === g.key) })).filter((g) => g.fields.length);
  const bound = template.fields.some((f) => f.bind);
  return (
    <div className="flex flex-col">
      {bound && (
        <div className="flex items-start gap-3 border-b border-line px-3 py-3">
          <Icon name="brand" className="mt-0.5 text-acid" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium">Use my Brand Vault</span>
              <Switch label="Use my Brand Vault" checked={doc.brandSync && signedIn} disabled={!signedIn} onChange={(v) => change(setBrandSync(doc, v))} />
            </div>
            <p className="mt-1 text-[11px] leading-snug text-mute">
              {!signedIn ? 'Sign in to fill this design with your saved name, colors, fonts and socials.' : hasBrand ? 'Brand fields follow your vault until you change them here.' : (
                <>
                  Your vault is empty — <a href="/brand" className="text-acid underline-offset-2 hover:underline">set it up once</a>, use it everywhere.
                </>
              )}
            </p>
          </div>
        </div>
      )}
      {groups.map((g) => (
        <Section key={g.key} title={g.label}>
          {g.fields.map((f) => (
            <FieldControl key={f.key} field={f} {...props} />
          ))}
        </Section>
      ))}
      {!template.fields.length && <p className="p-3 text-[12px] text-mute">This template has no fields. Select layers on the canvas to edit them.</p>}
    </div>
  );
}

function FieldControl({ field, template, doc, brand, hasBrand, signedIn, values, change, seal, uploadImage }: FieldsPanelProps & { field: Field }) {
  const v = values[field.key];
  const userSet = doc.fields && field.key in doc.fields;
  const fromBrand = !userSet && doc.brandSync && signedIn && hasBrand && field.bind && brandValue(brand, field.bind) !== undefined;
  const set = (value: unknown, coalesce = true) => change(setFieldValue(template, doc, field.key, value), coalesce ? `field:${field.key}` : undefined);
  const hint = (
    <span className="flex items-center gap-1">
      {fromBrand && <span className="rounded-[2px] bg-acid/15 px-1 font-mono text-[9px] uppercase tracking-[0.1em] text-acid">Brand</span>}
      {userSet && (
        <button type="button" onClick={() => change(resetField(doc, field.key))} className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute hover:text-acid" title={field.bind && doc.brandSync ? 'Reset to brand value' : 'Reset to template default'}>
          {field.bind && doc.brandSync && signedIn && hasBrand ? 'Reset to brand' : 'Reset'}
        </button>
      )}
    </span>
  );

  let control: React.ReactNode;
  switch (field.type) {
    case 'text':
      control = <TextInput value={String(v ?? '')} maxLength={field.maxLength ?? 200} onChange={(e) => set(e.target.value)} onBlur={seal} aria-label={field.label} data-field={field.key} />;
      break;
    case 'longtext':
      control = <TextArea value={String(v ?? '')} maxLength={field.maxLength ?? 2000} onChange={(e) => set(e.target.value)} onBlur={seal} aria-label={field.label} data-field={field.key} />;
      break;
    case 'color':
      control = <ColorField value={String(v ?? '#FFFFFF')} onChange={(c) => set(c)} onCommit={seal} swatches={brandSwatches(brand, template)} />;
      break;
    case 'font':
      control = <FontPicker value={String(v ?? '')} onChange={(f) => set(f, false)} />;
      break;
    case 'number': {
      const num = typeof v === 'number' ? v : parseFloat(String(v ?? 0)) || 0;
      const hasRange = field.min !== undefined && field.max !== undefined;
      const step = hasRange && field.max! - field.min! <= 2 ? 0.01 : 1;
      control = (
        <div className="flex items-center gap-2">
          {hasRange && <Slider value={num} min={field.min!} max={field.max!} step={step} onChange={(n) => set(n)} onCommit={seal} />}
          <NumField value={num} min={field.min} max={field.max} step={step} onChange={(n) => set(n, false)} className={hasRange ? 'w-16 shrink-0' : ''} />
        </div>
      );
      break;
    }
    case 'toggle':
      return (
        <div className="flex items-center justify-between gap-2">
          <MicroLabel>{field.label}</MicroLabel>
          <span className="flex items-center gap-2">
            {hint}
            <Switch label={field.label} checked={!!v && v !== 'false'} onChange={(b) => set(b, false)} />
          </span>
        </div>
      );
    case 'select': {
      const opts = field.options ?? [];
      control =
        opts.length <= 3 ? (
          <Segmented value={String(v ?? '')} options={opts.map((o) => ({ value: o.value, label: o.label }))} onChange={(o) => set(o, false)} />
        ) : (
          <SelectBox value={String(v ?? '')} onChange={(e) => set(e.target.value, false)} aria-label={field.label} data-field={field.key}>
            {opts.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </SelectBox>
        );
      break;
    }
    case 'datetime':
      control = (
        <div className="flex items-center gap-1">
          <TextInput type="datetime-local" value={toLocalInput(v)} onChange={(e) => set(e.target.value ? new Date(e.target.value).toISOString() : '', false)} aria-label={field.label} />
          {!!v && <IconBtn icon="x" label="Clear" onClick={() => set('', false)} />}
        </div>
      );
      break;
    case 'list':
      control = <ListEditor value={Array.isArray(v) ? v.map(String) : typeof v === 'string' && v ? v.split('\n') : []} onChange={(list) => set(list)} onCommit={seal} />;
      break;
    case 'image':
      control = <ImageFieldControl value={String(v ?? '')} onChange={(src) => set(src, false)} upload={uploadImage} />;
      break;
  }
  return (
    <Row label={field.label} hint={hint}>
      {control}
      {field.help && <span className="text-[10.5px] leading-snug text-mute-2">{field.help}</span>}
    </Row>
  );
}

function toLocalInput(v: unknown): string {
  if (typeof v !== 'string' || !v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function ListEditor({ value, onChange, onCommit }: { value: string[]; onChange: (v: string[]) => void; onCommit: () => void }) {
  const update = (i: number, s: string) => onChange(value.map((x, j) => (j === i ? s : x)));
  return (
    <div className="flex flex-col gap-1">
      {value.map((item, i) => (
        <div key={i} className="flex items-center gap-1">
          <TextInput value={item} maxLength={120} onChange={(e) => update(i, e.target.value)} onBlur={onCommit} aria-label={`Item ${i + 1}`} />
          <IconBtn icon="up" label="Move up" disabled={i === 0} onClick={() => onChange(swap(value, i, i - 1))} />
          <IconBtn icon="x" label="Remove item" onClick={() => onChange(value.filter((_, j) => j !== i))} />
        </div>
      ))}
      <button type="button" onClick={() => onChange([...value, ''])} disabled={value.length >= 20} className="flex h-7 items-center justify-center gap-1 rounded-xs border border-dashed border-line-2 font-mono text-[10px] uppercase tracking-[0.1em] text-mute hover:border-acid hover:text-acid">
        <Icon name="plus" size={12} /> Add item
      </button>
    </div>
  );
}

function swap<T>(arr: T[], i: number, j: number) {
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

export function ImageFieldControl({ value, onChange, upload, compact }: { value: string; onChange: (src: string) => void; upload: (file: File) => Promise<string>; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onChange(await upload(file));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div
      className="flex flex-col gap-1"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void pick(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="flex items-center gap-2">
        <div className={cn('relative shrink-0 overflow-hidden rounded-xs border border-line checker', compact ? 'size-9' : 'size-12')}>{value ? <AssetThumb src={value} /> : <span className="absolute inset-0 grid place-items-center text-mute-2"><Icon name="image" /></span>}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="flex h-7 items-center justify-center gap-1.5 rounded-xs border border-line-2 font-mono text-[10px] uppercase tracking-[0.1em] text-bone hover:border-acid disabled:opacity-50">
            {busy ? <Spinner /> : <Icon name="upload" size={12} />} {busy ? 'Uploading' : value ? 'Replace' : 'Upload'}
          </button>
          {value && !busy && (
            <button type="button" onClick={() => onChange('')} className="text-left font-mono text-[9px] uppercase tracking-[0.1em] text-mute hover:text-danger">
              Remove image
            </button>
          )}
        </div>
      </div>
      {error && <span className="text-[11px] text-danger">{error}</span>}
      <input ref={input} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}
