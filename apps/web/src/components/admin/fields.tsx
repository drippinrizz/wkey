'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Admin form controls (client). */

export const inputCls =
  'w-full rounded-[6px] border border-line bg-ink-2 px-2.5 text-[13px] text-bone placeholder:text-mute-2 outline-none transition-colors focus:border-bone-2 disabled:opacity-50';

export function FormField({ label, hint, error, children, className, htmlFor, right }: { label: string; hint?: ReactNode; error?: string | string[]; children: ReactNode; className?: string; htmlFor?: string; right?: ReactNode }) {
  const err = Array.isArray(error) ? error.join(', ') : error;
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-bone-2">
          {label}
        </label>
        {right}
      </div>
      {children}
      {err ? <span className="text-[12px] text-danger">{err}</span> : hint ? <span className="text-[12px] text-mute">{hint}</span> : null}
    </div>
  );
}

export function CharCount({ value, ideal, max }: { value: string; ideal: number; max: number }) {
  const n = value.length;
  return <span className={cn('text-[12px] tabular-nums', n > max ? 'text-danger' : n > ideal ? 'text-warn' : 'text-mute')} title={`Ideal length ${ideal}, maximum ${max}`}>{n} / {ideal}</span>;
}

/** Ordered list of short strings (included items, platforms…). */
export function ListEditor({ value, onChange, placeholder, max = 60, id }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string; max?: number; id?: string }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim();
    if (!v || value.length >= max) return;
    onChange([...value, v]);
    setDraft('');
  };
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="rounded-[6px] border border-line">
      {value.length > 0 && (
        <ul className="divide-y divide-line/70">
          {value.map((item, i) => (
            <li key={`${i}-${item}`} className="flex items-center gap-2 px-2 py-1">
              <span className="w-5 text-[12px] tabular-nums text-mute">{i + 1}</span>
              <input
                value={item}
                onChange={(e) => onChange(value.map((x, k) => (k === i ? e.target.value : x)))}
                className="h-7 min-w-0 flex-1 bg-transparent text-[13px] text-bone outline-none"
                aria-label={`Item ${i + 1}`}
              />
              <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</IconBtn>
              <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === value.length - 1}>↓</IconBtn>
              <IconBtn label="Remove" onClick={() => onChange(value.filter((_, k) => k !== i))} danger>×</IconBtn>
            </li>
          ))}
        </ul>
      )}
      <div className={cn('flex gap-2 p-1.5', value.length > 0 && 'border-t border-line')}>
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className={cn(inputCls, 'h-8')}
        />
        <button type="button" onClick={add} className="h-8 shrink-0 rounded-[6px] bg-ink-3 px-3 text-[13px] font-semibold text-bone hover:bg-ink-4">
          Add
        </button>
      </div>
    </div>
  );
}

export function IconBtn({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn('grid size-6 shrink-0 place-items-center rounded-[4px] text-[13px] text-mute transition-colors disabled:opacity-25', danger ? 'hover:bg-danger/15 hover:text-danger' : 'hover:bg-ink-4 hover:text-bone')}
    >
      {children}
    </button>
  );
}

export interface CheckOption {
  value: string;
  label: string;
  sub?: string;
  disabled?: boolean;
}

/** Searchable multi-select checklist. */
export function CheckList({ options, value, onChange, placeholder = 'Filter…', height = 220, empty = 'Nothing to pick' }: { options: CheckOption[]; value: string[]; onChange: (v: string[]) => void; placeholder?: string; height?: number; empty?: string }) {
  const [q, setQ] = useState('');
  const selected = useMemo(() => new Set(value), [value]);
  // items selected when the list mounted float to the top (stable while editing)
  const [pinned] = useState(() => new Set(value));
  const ordered = useMemo(() => [...options.filter((o) => pinned.has(o.value)), ...options.filter((o) => !pinned.has(o.value))], [options, pinned]);
  const shown = ordered.filter((o) => !q || `${o.label} ${o.value} ${o.sub ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="rounded-[6px] border border-line">
      <div className="flex items-center gap-2 border-b border-line p-1.5">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className={cn(inputCls, 'h-7')} aria-label="Filter options" />
        <span className="shrink-0 px-1 text-[12px] tabular-nums text-mute">{value.length} selected</span>
        {value.length > 0 && (
          <button type="button" onClick={() => onChange([])} className="shrink-0 px-1 text-[12px] font-medium text-mute hover:text-bone">
            Clear
          </button>
        )}
      </div>
      <ul className="overflow-y-auto" style={{ maxHeight: height }}>
        {shown.map((o) => (
          <li key={o.value}>
            <label className={cn('flex cursor-pointer items-center gap-2.5 px-2.5 py-1.5 text-[13px] hover:bg-ink-3', o.disabled && !selected.has(o.value) && 'cursor-not-allowed opacity-40')}>
              <input
                type="checkbox"
                className="accent-[#f3f1ea]"
                checked={selected.has(o.value)}
                disabled={o.disabled && !selected.has(o.value)}
                onChange={(e) => onChange(e.target.checked ? [...value, o.value] : value.filter((v) => v !== o.value))}
              />
              <span className="min-w-0 flex-1 truncate text-bone-2">{o.label}</span>
              {o.sub && <span className="shrink-0 text-[12px] text-mute">{o.sub}</span>}
            </label>
          </li>
        ))}
        {!shown.length && <li className="px-3 py-4 text-center text-[13px] text-mute">{options.length ? 'No matches' : empty}</li>}
      </ul>
    </div>
  );
}

export function Toggle({ checked, onChange, label, id }: { checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center gap-2.5 text-[13px] text-bone-2"
    >
      <span className={cn('relative h-4 w-7 rounded-full border transition-colors', checked ? 'border-bone bg-bone' : 'border-line-2 bg-ink-3')}>
        <span className={cn('absolute top-0.5 size-2.5 rounded-full transition-all', checked ? 'left-3.5 bg-ink' : 'left-0.5 bg-mute')} />
      </span>
      {label}
    </button>
  );
}

/** Tiny markdown renderer for previews: paragraphs, **bold**, *italic*, `code`, "- " lists, "## " headings. No HTML passthrough. */
export function LightMarkdown({ source }: { source: string }) {
  const blocks = source.replace(/\r/g, '').split(/\n{2,}/);
  const inline = (s: string, key: number): ReactNode[] =>
    s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={`${key}-${i}`}>{part.slice(2, -2)}</strong>;
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={`${key}-${i}`}>{part.slice(1, -1)}</code>;
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={`${key}-${i}`}>{part.slice(1, -1)}</em>;
      return part;
    });
  return (
    <div className="prose-wk text-[14px]">
      {blocks.map((b, i) => {
        const lines = b.split('\n').filter((l) => l.trim());
        if (!lines.length) return null;
        if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
          return (
            <ul key={i}>
              {lines.map((l, k) => (
                <li key={k}>{inline(l.replace(/^\s*[-*]\s+/, ''), k)}</li>
              ))}
            </ul>
          );
        }
        if (lines[0].startsWith('### ')) return <h3 key={i}>{inline(lines.join(' ').slice(4), i)}</h3>;
        if (lines[0].startsWith('## ')) return <h2 key={i}>{inline(lines.join(' ').slice(3), i)}</h2>;
        return <p key={i}>{inline(lines.join(' '), i)}</p>;
      })}
    </div>
  );
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function Notice({ tone = 'info', children, onClose }: { tone?: 'info' | 'error' | 'ok'; children: ReactNode; onClose?: () => void }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start justify-between gap-3 rounded-[6px] px-3 py-2 text-[13px]',
        tone === 'error' ? 'bg-danger/10 text-danger' : tone === 'ok' ? 'bg-ink-3 text-bone' : 'bg-ink-3 text-bone-2',
      )}
    >
      <div className="min-w-0 break-words">{children}</div>
      {onClose && (
        <button type="button" onClick={onClose} aria-label="Dismiss" className="shrink-0 opacity-70 hover:opacity-100">
          ×
        </button>
      )}
    </div>
  );
}
