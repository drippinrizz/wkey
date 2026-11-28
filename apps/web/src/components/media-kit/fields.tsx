'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

const inputCls = 'h-10 w-full min-w-0 rounded-xs border bg-ink-2 px-3 text-sm text-bone placeholder:text-mute-2 outline-none transition-colors focus:border-acid';

/** Error lookup by dotted path (e.g. "platforms.0.followers") from zod issues. */
export type Issues = Map<string, string>;

export function FieldShell({ label, error, hint, children, className }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="label">{label}</span>
      {children}
      {error ? <span className="text-xs text-danger">{error}</span> : hint ? <span className="text-xs text-mute">{hint}</span> : null}
    </label>
  );
}

export function TextField({ label, value, onChange, error, hint, placeholder, maxLength, type = 'text', className }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: ReactNode; placeholder?: string; maxLength?: number; type?: string; className?: string }) {
  return (
    <FieldShell label={label} error={error} hint={hint} className={className}>
      <input type={type} value={value} placeholder={placeholder} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className={cn(inputCls, error ? 'border-danger' : 'border-line')} />
    </FieldShell>
  );
}

export function AreaField({ label, value, onChange, error, hint, rows = 4, maxLength }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: ReactNode; rows?: number; maxLength?: number }) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      <textarea value={value} rows={rows} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} className={cn(inputCls, 'h-auto py-2 leading-relaxed', error ? 'border-danger' : 'border-line')} />
    </FieldShell>
  );
}

/**
 * Optional number: empty = null (omitted from the kit). Never defaults to 0 — a zero the creator didn't
 * type would be a fabricated stat. Non-numeric input is kept as text so the creator sees the mistake.
 */
export function StatField({ label, value, onChange, error, suffix, className, step }: { label: string; value: number | null; onChange: (v: number | null) => void; error?: string; suffix?: string; className?: string; step?: string }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => {
    const cur = text.trim() === '' ? null : Number(text.replace(/,/g, ''));
    if (cur !== value) setText(value === null ? '' : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const [local, setLocal] = useState<string | null>(null);
  return (
    <FieldShell label={label} error={local ?? error} className={className}>
      <div className="relative">
        <input
          inputMode="decimal"
          step={step}
          value={text}
          placeholder="—"
          aria-invalid={!!(local ?? error)}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            const clean = raw.replace(/,/g, '').trim();
            if (clean === '') {
              setLocal(null);
              onChange(null);
              return;
            }
            const n = Number(clean);
            if (!Number.isFinite(n)) {
              setLocal('Numbers only');
              return;
            }
            setLocal(null);
            onChange(n);
          }}
          className={cn(inputCls, suffix && 'pr-8', local ?? error ? 'border-danger' : 'border-line')}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-mute">{suffix}</span>}
      </div>
    </FieldShell>
  );
}

/** Comma / newline separated list. */
export function ListField({ label, value, onChange, error, hint, max, placeholder }: { label: string; value: string[]; onChange: (v: string[]) => void; error?: string; hint?: ReactNode; max: number; placeholder?: string }) {
  const [text, setText] = useState(value.join(', '));
  useEffect(() => {
    const parsed = split(text, max);
    if (parsed.join('|') !== value.join('|')) setText(value.join(', '));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <FieldShell label={label} error={error} hint={hint ?? `Separate with commas · up to ${max}`}>
      <input
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          onChange(split(e.target.value, max));
        }}
        className={cn(inputCls, error ? 'border-danger' : 'border-line')}
      />
    </FieldShell>
  );
}

function split(text: string, max: number) {
  return text
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, max);
}

export function SelectField({ label, value, onChange, children, error }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode; error?: string }) {
  return (
    <FieldShell label={label} error={error}>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={cn(inputCls, 'appearance-none', error ? 'border-danger' : 'border-line')}>
        {children}
      </select>
    </FieldShell>
  );
}

export function RowCard({ title, onRemove, children, onUp, onDown }: { title: string; onRemove: () => void; children: ReactNode; onUp?: () => void; onDown?: () => void }) {
  return (
    <div className="rounded-xs border border-line bg-ink-2/50 p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="label truncate text-bone-2">{title}</span>
        <div className="flex shrink-0 items-center gap-1">
          {onUp && (
            <button type="button" onClick={onUp} aria-label="Move up" className="grid size-7 place-items-center rounded-xs font-mono text-xs text-mute hover:bg-ink-3 hover:text-bone">
              ↑
            </button>
          )}
          {onDown && (
            <button type="button" onClick={onDown} aria-label="Move down" className="grid size-7 place-items-center rounded-xs font-mono text-xs text-mute hover:bg-ink-3 hover:text-bone">
              ↓
            </button>
          )}
          <button type="button" onClick={onRemove} className="h-7 rounded-xs px-2 font-mono text-[10px] uppercase tracking-[0.12em] text-mute hover:bg-danger/10 hover:text-danger">
            Remove
          </button>
        </div>
      </div>
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

export function AddButton({ onClick, children, disabled }: { onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-10 items-center justify-center rounded-xs border border-dashed border-line-2 font-mono text-[11px] uppercase tracking-[0.12em] text-bone-2 transition-colors hover:border-acid hover:text-acid disabled:opacity-40"
    >
      + {children}
    </button>
  );
}

export function move<T>(arr: T[], i: number, d: -1 | 1): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const out = [...arr];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
