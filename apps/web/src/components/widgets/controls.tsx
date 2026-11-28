'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** A group of settings in a builder sidebar: a plain sentence-case heading, then its controls. */
export function Section({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-6 last:border-b-0 sm:px-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-semibold text-bone">{title}</h2>
        {aside}
      </div>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

/** Small field label used by the builder controls. */
export function ControlLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('text-[13px] font-medium text-bone-2', className)}>{children}</span>;
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-[6px] bg-ink-3 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'h-8 flex-1 whitespace-nowrap rounded-[5px] px-2.5 text-[13px] font-medium transition-colors',
            value === o.value ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone',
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
      <span className="flex flex-col gap-0.5">
        <span className="text-[14px] text-bone">{label}</span>
        {hint && <span className="text-[13px] text-mute">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors', checked ? 'bg-bone' : 'bg-ink-4')}
      >
        <span className={cn('absolute top-1 size-4 rounded-full transition-all', checked ? 'left-5 bg-ink' : 'left-1 bg-mute')} />
      </button>
    </label>
  );
}

const fieldCls = 'h-10 w-full min-w-0 rounded-[6px] border border-line bg-ink-2 px-3 text-[14px] text-bone outline-none transition-colors focus:border-bone-2';

/** Color swatch + hex input, with optional alpha slider (#rrggbbaa). */
export function ColorField({ label, value, onChange, alpha = false }: { label: string; value: string; onChange: (v: string) => void; alpha?: boolean }) {
  const rgb = value.slice(0, 7);
  const a = value.length === 9 ? parseInt(value.slice(7, 9), 16) / 255 : 1;
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const withAlpha = (hex: string, alphaV: number) => (alpha && alphaV < 0.999 ? `${hex}${Math.round(alphaV * 255).toString(16).padStart(2, '0')}` : hex).toUpperCase();
  return (
    <div className="flex flex-col gap-1.5">
      <ControlLabel>{label}</ControlLabel>
      <div className="flex items-center gap-2">
        <input type="color" aria-label={`${label} color`} value={rgb} onChange={(e) => onChange(withAlpha(e.target.value, a))} className="h-10 w-11 shrink-0 cursor-pointer rounded-[6px] border border-line bg-ink-2 p-1" />
        <input
          aria-label={`${label} hex`}
          value={text}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            if (/^#([0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(e.target.value)) onChange(e.target.value.toUpperCase());
          }}
          className={cn(fieldCls, 'font-mono text-[13px]')}
        />
      </div>
      {alpha && (
        <label className="mt-1 flex items-center gap-3">
          <span className="w-14 shrink-0 text-[13px] text-mute">Opacity</span>
          <input type="range" aria-label={`${label} opacity`} min={0} max={1} step={0.01} value={a} onChange={(e) => onChange(withAlpha(rgb, parseFloat(e.target.value)))} className="w-full min-w-0 accent-[#d3d0c6]" />
          <span className="w-10 shrink-0 text-right text-[13px] tabular-nums text-bone-2">{Math.round(a * 100)}%</span>
        </label>
      )}
    </div>
  );
}

export function Range({ label, value, min, max, step = 1, onChange, unit = '' }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; unit?: string }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="flex justify-between">
        <ControlLabel>{label}</ControlLabel>
        <span className="text-[13px] tabular-nums text-bone-2">
          {value}
          {unit}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="accent-[#d3d0c6]" />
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
      className={cn(fieldCls, 'tabular-nums', className)}
    />
  );
}
