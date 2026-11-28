'use client';
import { useRef, useState } from 'react';
import { ACCEPT_IMAGES, errorMessage } from '@/lib/studio/client';
import { AssetThumb } from '@/components/studio/asset-thumb';
import { buttonClass } from '@/components/ui/button';
import { ColorField as StudioColorField, FontPicker as StudioFontPicker, Spinner } from '@/components/studio/ui';
import { cn } from '@/lib/cn';

export { Spinner };

/**
 * Brand vault color: '' means "not set", so templates keep their own designed color.
 * Only 6-digit hex or '' is ever saved (BrandProfile contract).
 */
export function ColorField({ value, onChange, label }: { value: string; onChange: (v: string) => void; label?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <StudioColorField label={label} value={value} placeholder="Not set" onChange={(v) => /^#[0-9A-Fa-f]{6}$/.test(v) && onChange(v.toUpperCase())} />
      {value && (
        <button type="button" onClick={() => onChange('')} className="self-start text-[12px] text-mute hover:text-bone">
          Clear
        </button>
      )}
    </div>
  );
}

/** Brand font: '' = not set (each template keeps its designed type). */
export function FontPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <StudioFontPicker value={value} onChange={onChange} emptyLabel="Not set (template default)" />;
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
      <span className="label text-bone-2">{label}</span>
      <div className="flex items-center gap-3">
        <div className={cn('checker relative size-16 shrink-0 overflow-hidden', round ? 'rounded-full' : 'rounded-[6px]')}>{value && <AssetThumb src={value} alt={label} className="absolute inset-0 h-full w-full object-cover" />}</div>
        <div className="flex flex-col items-start gap-1">
          <button type="button" onClick={() => ref.current?.click()} disabled={busy} className={buttonClass('secondary', 'sm')}>
            {busy && <Spinner />} {busy ? 'Uploading…' : value ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
          </button>
          {value && !busy && (
            <button type="button" onClick={() => onChange('')} className="text-[13px] text-mute hover:text-bone">
              Remove
            </button>
          )}
        </div>
      </div>
      {error && <span className="text-[13px] text-danger">{error}</span>}
      <input ref={ref} type="file" accept={ACCEPT_IMAGES} className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
    </div>
  );
}
