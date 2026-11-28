'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';

const inputCls = 'h-10 w-full min-w-0 rounded-[6px] border bg-ink-2 px-3 text-[14px] text-bone placeholder:text-mute-2 outline-none transition-colors focus:border-bone-2';

/** Error lookup by dotted path (e.g. "platforms.0.followers") from zod issues. */
export type Issues = Map<string, string>;

export function FieldShell({ label, error, hint, children, className }: { label: string; error?: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <span className="text-[13px] font-medium text-bone-2">{label}</span>
      {children}
      {error ? <span className="text-[13px] text-danger">{error}</span> : hint ? <span className="text-[13px] text-mute">{hint}</span> : null}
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
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[13px] text-mute">{suffix}</span>}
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
    <FieldShell label={label} error={error} hint={hint ?? `Separate with commas, up to ${max}.`}>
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
  const iconBtn = 'grid size-7 place-items-center rounded-[6px] text-[14px] text-mute hover:bg-ink-4 hover:text-bone';
  return (
    <div className="rounded-[8px] bg-ink-2 p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="truncate text-[14px] font-semibold text-bone">{title}</span>
        <div className="flex shrink-0 items-center gap-1">
          {onUp && (
            <button type="button" onClick={onUp} aria-label="Move up" title="Move up" className={iconBtn}>
              ↑
            </button>
          )}
          {onDown && (
            <button type="button" onClick={onDown} aria-label="Move down" title="Move down" className={iconBtn}>
              ↓
            </button>
          )}
          <button type="button" onClick={onRemove} className="h-7 rounded-[6px] px-2 text-[13px] font-medium text-mute hover:bg-danger/10 hover:text-danger">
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
    <button type="button" onClick={onClick} disabled={disabled} className={buttonClass('secondary', 'sm', 'self-start')}>
      {children}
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
