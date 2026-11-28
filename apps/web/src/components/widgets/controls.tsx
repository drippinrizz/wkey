'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Numbered builder section: "[ 02 ] STYLE" */
export function Section({ index, title, children, aside }: { index: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-6 sm:px-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="label">
          <span className="text-acid">[ {index} ]</span> {title}
        </h2>
        {aside}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-xs border border-line bg-ink-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-8 flex-1 whitespace-nowrap rounded-[2px] px-2 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors',
            value === o.value ? 'bg-bone text-ink' : 'text-bone-2 hover:text-bone',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4">
      <span className="flex flex-col gap-1">
        <span className="text-sm text-bone">{label}</span>
        {hint && <span className="text-xs text-mute">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 shrink-0 rounded-full border transition-colors', checked ? 'border-acid bg-acid' : 'border-line-2 bg-ink-3')}
      >
        <span className={cn('absolute top-0.5 size-4 rounded-full transition-all', checked ? 'left-[22px] bg-ink' : 'left-0.5 bg-bone-2')} />
      </button>
    </label>
  );
}

/** Color swatch + hex input, with optional alpha slider (#rrggbbaa). */
export function ColorField({ label, value, onChange, alpha = false }: { label: string; value: string; onChange: (v: string) => void; alpha?: boolean }) {
  const rgb = value.slice(0, 7);
  const a = value.length === 9 ? parseInt(value.slice(7, 9), 16) / 255 : 1;
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const withAlpha = (hex: string, alphaV: number) => (alpha && alphaV < 0.999 ? `${hex}${Math.round(alphaV * 255).toString(16).padStart(2, '0')}` : hex).toUpperCase();
  return (
    <div className="flex flex-col gap-1.5">
      <span className="label">{label}</span>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} color`} value={rgb} onChange={(e) => onChange(withAlpha(e.target.value, a))} className="h-10 w-12 shrink-0 cursor-pointer rounded-xs border border-line bg-ink-2 p-1" />
        <input
          aria-label={`${label} hex`}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(e.target.value)) onChange(e.target.value.toUpperCase());
          }}
          className="h-10 w-full min-w-0 rounded-xs border border-line bg-ink-2 px-3 font-mono text-xs uppercase text-bone outline-none focus:border-acid"
        />
      </div>
      {alpha && (
        <input type="range" aria-label={`${label} opacity`} min={0} max={1} step={0.01} value={a} onChange={(e) => onChange(withAlpha(rgb, parseFloat(e.target.value)))} className="accent-[#C6FF3D]" />
      )}
    </div>
  );
}

export function Range({ label, value, min, max, step = 1, onChange, unit = '' }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="label flex justify-between">
        <span>{label}</span>
        <span className="text-bone-2">
          {value}
          {unit}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="accent-[#C6FF3D]" />
    </label>
  );
}

/** Integer input that tolerates intermediate empty states while typing. */
export function NumberInput({ value, onChange, min, max, className, ...rest }: { value: number; onChange: (v: number) => void; min?: number; max?: number; className?: string; 'aria-label'?: string; id?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  return (
    <input
      {...rest}
      inputMode="numeric"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value.trim() !== '' && Number.isFinite(n) && (min === undefined || n >= min) && (max === undefined || n <= max)) onChange(n);
      }}
      className={cn('h-10 w-full rounded-xs border border-line bg-ink-2 px-3 text-sm text-bone outline-none focus:border-acid', className)}
    />
  );
}
