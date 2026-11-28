'use client';
import { useRef, useState } from 'react';
import { STYLE_MAP, brandValue, type BrandProfile, type Field, type ProjectDocument, type Template } from '@wkey/templates';
import { resetField, setBrandSync, setFieldValue } from '@/lib/studio/doc-ops';
import { ACCEPT_IMAGES, errorMessage } from '@/lib/studio/client';
import { Btn, ColorField, FontPicker, Hint, Icon, IconBtn, InlineRow, NumField, Row, Section, SelectBox, Segmented, Slider, Spinner, Switch, TextArea, TextBtn, TextInput } from './ui';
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
        <div className="mx-2 mb-2 rounded-[6px] bg-ink-3 px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium">Use my brand vault</span>
            <Switch label="Use my brand vault" checked={doc.brandSync && signedIn} disabled={!signedIn} onChange={(v) => change(setBrandSync(doc, v))} />
          </div>
          <p className="mt-1 text-[12px] leading-snug text-mute">
            {!signedIn ? 'Sign in to fill this design with your saved name, colors, fonts and socials.' : hasBrand ? 'Brand fields use your vault until you change them here.' : (
              <>
                Your brand vault is empty.{' '}
                <a href="/brand" className="text-bone-2 underline underline-offset-2 hover:text-bone">
                  Set it up
                </a>{' '}
                and new designs start with your name and colors.
              </>
            )}
          </p>
        </div>
      )}
      {groups.map((g) => (
        <Section key={g.key} title={g.label}>
          {g.fields.map((f) => (
            <FieldControl key={f.key} field={f} {...props} />
          ))}
        </Section>
      ))}
      {!template.fields.length && <Hint className="p-4">This template has no fields. Select layers on the canvas to edit them.</Hint>}
    </div>
  );
}

function FieldControl({ field, template, doc, brand, hasBrand, signedIn, values, change, seal, uploadImage }: FieldsPanelProps & { field: Field }) {
  const v = values[field.key];
  const userSet = doc.fields && field.key in doc.fields;
  const fromBrand = !userSet && doc.brandSync && signedIn && hasBrand && field.bind && brandValue(brand, field.bind) !== undefined;
  const set = (value: unknown, coalesce = true) => change(setFieldValue(template, doc, field.key, value), coalesce ? `field:${field.key}` : undefined);
  const hint = (
    <span className="flex items-center gap-2">
      {fromBrand && <span className="text-[12px] text-mute">From brand</span>}
      {userSet && (
        <TextBtn onClick={() => change(resetField(doc, field.key))} title={field.bind && doc.brandSync ? 'Reset to your brand value' : 'Reset to the template default'}>
          {field.bind && doc.brandSync && signedIn && hasBrand ? 'Use brand' : 'Reset'}
        </TextBtn>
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
        <InlineRow label={field.label}>
          {hint}
          <Switch label={field.label} checked={!!v && v !== 'false'} onChange={(b) => set(b, false)} />
        </InlineRow>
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
      {field.help && <Hint>{field.help}</Hint>}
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
      <Btn variant="ghost" className="justify-start px-2" onClick={() => onChange([...value, ''])} disabled={value.length >= 20}>
        <Icon name="plus" size={14} /> Add item
      </Btn>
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
        <div className={cn('checker relative shrink-0 overflow-hidden rounded-[6px]', compact ? 'size-9' : 'size-12')}>{value ? <AssetThumb src={value} /> : <span className="absolute inset-0 grid place-items-center text-mute-2"><Icon name="image" /></span>}</div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Btn onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <Spinner /> : <Icon name="upload" size={14} />} {busy ? 'Uploading…' : value ? 'Replace image' : 'Upload image'}
          </Btn>
          {value && !busy && (
            <TextBtn onClick={() => onChange('')} className="self-start hover:text-danger">
              Remove
            </TextBtn>
          )}
        </div>
      </div>
      {error && <span className="text-[12px] text-danger">{error}</span>}
      <input ref={input} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}
