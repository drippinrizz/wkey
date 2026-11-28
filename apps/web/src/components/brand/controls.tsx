'use client';
import { useRef, useState } from 'react';
import { ACCEPT_IMAGES, errorMessage } from '@/lib/studio/client';
import { AssetThumb } from '@/components/studio/asset-thumb';
import { ColorField as StudioColorField, FontPicker as StudioFontPicker, Spinner } from '@/components/studio/ui';
import { cn } from '@/lib/cn';

export { Spinner };

/**
 * Brand Vault color: '' means "not set" — templates keep their own designed color.
 * Only 6-digit hex or '' is ever saved (BrandProfile contract).
 */
export function ColorField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <StudioColorField value={value} placeholder="Not set" onChange={(v) => /^#[0-9A-Fa-f]{6}$/.test(v) && onChange(v.toUpperCase())} />
      {value ? (
        <button type="button" onClick={() => onChange('')} className="self-start font-mono text-[9.5px] uppercase tracking-[0.12em] text-mute hover:text-danger">
          Clear
        </button>
      ) : (
        <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-mute-2">Template default</span>
      )}
    </div>
  );
}

/** Brand font: '' = not set (each template keeps its designed type). */
export function FontPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <StudioFontPicker value={value} onChange={onChange} emptyLabel="Not set — template default" />;
}

export function ImageInputs({ label, value, onChange, upload, round }: { label: string; value: string; onChange: (v: string) => void; upload: (f: File) => Promise<string>; round?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pick = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    setError('');
    try {
      onChange(await upload(f));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = '';
    }
  };
  return (
    <div className="flex flex-col gap-1.5" onDragOver={(e) => e.preventDefault()} onDrop={(e) => (e.preventDefault(), void pick(e.dataTransfer.files?.[0]))}>
      <span className="label">{label}</span>
      <div className="flex items-center gap-3">
        <div className={cn('relative size-16 shrink-0 overflow-hidden border border-line checker', round ? 'rounded-full' : 'rounded-xs')}>{value && <AssetThumb src={value} alt={label} className="absolute inset-0 h-full w-full object-cover" />}</div>
        <div className="flex flex-col items-start gap-1">
          <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="inline-flex h-8 items-center gap-2 rounded-xs border border-line-2 px-3 font-mono text-[10.5px] uppercase tracking-[0.12em] hover:border-acid disabled:opacity-50">
            {busy && <Spinner />} {busy ? 'Uploading' : value ? 'Replace' : 'Upload'}
          </button>
          {value && !busy && (
            <button type="button" onClick={() => onChange('')} className="font-mono text-[10px] uppercase tracking-[0.12em] text-mute hover:text-danger">
              Remove
            </button>
          )}
        </div>
      </div>
      {error && <span className="text-xs text-danger">{error}</span>}
      <input ref={ref} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}
