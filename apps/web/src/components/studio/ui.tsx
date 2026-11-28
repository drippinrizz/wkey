'use client';
/** Compact studio controls (Figma/Linear density) + inline SVG icon set. */
import { useEffect, useId, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { FONTS } from '@wkey/templates';
import { cn } from '@/lib/cn';
import { ensureFontFaces } from '@/lib/studio/client';

/* ------------------------------------------------------------------ icons */

const P: Record<string, ReactNode> = {
  undo: <path d="M5 7h7a4 4 0 0 1 0 8H8M5 7l3-3M5 7l3 3" />,
  redo: <path d="M15 7H8a4 4 0 0 0 0 8h4M15 7l-3-3M15 7l-3 3" />,
  back: <path d="M12 4 6 10l6 6" />,
  eye: <><path d="M2 10s3-6 8-6 8 6 8 6-3 6-8 6-8-6-8-6Z" /><circle cx="10" cy="10" r="2.5" /></>,
  eyeOff: <><path d="M2 10s3-6 8-6c1.6 0 3 .6 4.2 1.4M18 10s-3 6-8 6c-1.6 0-3-.6-4.2-1.4" /><path d="M3 17 17 3" /></>,
  lock: <><rect x="4.5" y="9" width="11" height="8" rx="1" /><path d="M7 9V6.5a3 3 0 0 1 6 0V9" /></>,
  up: <path d="m5 12 5-5 5 5" />,
  down: <path d="m5 8 5 5 5-5" />,
  top: <path d="M5 4h10M10 16V8M6 11l4-4 4 4" />,
  bottom: <path d="M5 16h10M10 4v8M6 9l4 4 4-4" />,
  trash: <><path d="M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10" /></>,
  copy: <><rect x="7" y="7" width="9" height="9" rx="1" /><path d="M4 13V5a1 1 0 0 1 1-1h8" /></>,
  text: <path d="M4 5h12M10 5v11M7.5 16h5" />,
  image: <><rect x="3" y="4" width="14" height="12" rx="1" /><circle cx="7.5" cy="8.5" r="1.5" /><path d="m3 14 4-4 3 3 2-2 5 5" /></>,
  rect: <rect x="4" y="5" width="12" height="10" rx="1" />,
  ellipse: <ellipse cx="10" cy="10" rx="6.5" ry="5.5" />,
  line: <path d="M4 16 16 4" />,
  plus: <path d="M10 4v12M4 10h12" />,
  minus: <path d="M4 10h12" />,
  play: <path d="M6 4v12l10-6Z" fill="currentColor" stroke="none" />,
  pause: <><rect x="5" y="4" width="3.5" height="12" fill="currentColor" stroke="none" /><rect x="11.5" y="4" width="3.5" height="12" fill="currentColor" stroke="none" /></>,
  download: <path d="M10 3v10M6 9l4 4 4-4M4 16h12" />,
  link: <><path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.8-2.8a3 3 0 0 0-4.2-4.2l-1 1" /><path d="M11.5 8.5a3 3 0 0 0-4.2 0l-2.8 2.8a3 3 0 0 0 4.2 4.2l1-1" /></>,
  spark: <path d="M10 2.5 11.6 8.4 17.5 10l-5.9 1.6L10 17.5l-1.6-5.9L2.5 10l5.9-1.6Z" />,
  grid: <><rect x="3" y="3" width="6" height="6" /><rect x="11" y="3" width="6" height="6" /><rect x="3" y="11" width="6" height="6" /><rect x="11" y="11" width="6" height="6" /></>,
  layers: <path d="m10 3 7 4-7 4-7-4 7-4ZM3 10.5l7 4 7-4M3 14l7 4 7-4" />,
  sliders: <path d="M4 6h7M15 6h1M4 14h1M9 14h7M13 4v4M7 12v4" />,
  fit: <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />,
  check: <path d="m4 10 4 4 8-8" />,
  x: <path d="m5 5 10 10M15 5 5 15" />,
  upload: <path d="M10 14V4M6 8l4-4 4 4M4 16h12" />,
  cut: <><circle cx="6" cy="14" r="2.5" /><circle cx="14" cy="14" r="2.5" /><path d="M7.8 12.2 15 3M12.2 12.2 5 3" /></>,
  guides: <path d="M3 6h14M3 14h14M6 3v14M14 3v14" strokeDasharray="2 2" />,
  monitor: <><rect x="2.5" y="4" width="15" height="10" rx="1" /><path d="M7 17h6M10 14v3" /></>,
  sticker: <path d="M4 4h8l4 4v8H4Z M12 4v4h4" />,
  reset: <path d="M4 10a6 6 0 1 0 2-4.5M4 4v3h3" />,
  brand: <><circle cx="10" cy="10" r="7" /><circle cx="10" cy="10" r="2.5" fill="currentColor" stroke="none" /></>,
  more: <><circle cx="5" cy="10" r="1" fill="currentColor" /><circle cx="10" cy="10" r="1" fill="currentColor" /><circle cx="15" cy="10" r="1" fill="currentColor" /></>,
  film: <><rect x="3" y="4" width="14" height="12" rx="1" /><path d="M6 4v12M14 4v12M3 8h3M3 12h3M14 8h3M14 12h3" /></>,
  rotate: <path d="M15 5a7 7 0 1 0 2 5M15 2v3h-3" />,
  pages: <><rect x="6" y="3" width="10" height="13" rx="1" /><path d="M4 6v11a1 1 0 0 0 1 1h8" /></>,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className={cn('shrink-0', className)} aria-hidden>
      {P[name]}
    </svg>
  );
}

/* ------------------------------------------------------------------ buttons */

export function IconBtn({ icon, label, active, className, size = 16, ...props }: ComponentProps<'button'> & { icon: IconName; label: string; active?: boolean; size?: number }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'grid size-7 place-items-center rounded-xs text-bone-2 transition-colors hover:bg-ink-4 hover:text-bone disabled:pointer-events-none disabled:opacity-30',
        active && 'bg-ink-4 text-acid',
        className,
      )}
      {...props}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

export function Btn({ variant = 'secondary', className, ...props }: ComponentProps<'button'> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  const v = {
    primary: 'bg-acid text-acid-ink border-acid hover:bg-bone hover:border-bone',
    secondary: 'border-line-2 text-bone hover:border-bone-2 hover:bg-ink-3',
    ghost: 'border-transparent text-bone-2 hover:bg-ink-3 hover:text-bone',
    danger: 'border-danger/40 text-danger hover:bg-danger hover:text-ink',
  }[variant];
  return (
    <button
      type="button"
      className={cn('inline-flex h-7 items-center justify-center gap-1.5 whitespace-nowrap rounded-xs border px-2.5 font-mono text-[10.5px] uppercase tracking-[0.1em] transition-colors disabled:pointer-events-none disabled:opacity-40', v, className)}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ layout */

export function MicroLabel({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('font-mono text-[10px] uppercase leading-none tracking-[0.14em] text-mute', className)}>{children}</span>;
}

export function Section({ title, children, action, defaultOpen = true }: { title: string; children: ReactNode; action?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line">
      <div className="flex h-9 items-center justify-between px-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-1.5 text-left" aria-expanded={open}>
          <Icon name={open ? 'down' : 'up'} size={12} className="text-mute-2" />
          <MicroLabel className="text-bone-2">{title}</MicroLabel>
        </button>
        {action}
      </div>
      {open && <div className="flex flex-col gap-2.5 px-3 pb-3">{children}</div>}
    </section>
  );
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <MicroLabel>{label}</MicroLabel>
        {hint}
      </div>
      {children}
    </div>
  );
}

const inputCls = 'h-7 w-full min-w-0 rounded-xs border border-line bg-ink-3 px-2 text-[12px] text-bone outline-none placeholder:text-mute-2 focus:border-acid disabled:opacity-40';

export function TextInput({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(inputCls, className)} {...props} />;
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputCls, 'h-auto min-h-16 py-1.5 leading-snug', className)} {...props} />;
}

export function SelectBox({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(inputCls, 'appearance-none pr-6', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%238c8c86'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 8px center', backgroundSize: '8px' }} {...props}>
      {children}
    </select>
  );
}

/** Number input with a mono prefix label (X, Y, W…). Commits on change; arrow keys step (shift ×10). */
export function NumField({ label, value, onChange, step = 1, min, max, disabled, suffix, className }: { label?: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; disabled?: boolean; suffix?: string; className?: string }) {
  const [text, setText] = useState(fmt(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(fmt(value));
  }, [value]);
  const commit = (v: number) => {
    if (!Number.isFinite(v)) return;
    const c = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
    onChange(c);
    setText(fmt(c));
  };
  return (
    <label className={cn('flex h-7 min-w-0 items-center rounded-xs border border-line bg-ink-3 focus-within:border-acid', disabled && 'opacity-40', className)}>
      {label && <span className="w-6 shrink-0 pl-2 font-mono text-[10px] text-mute">{label}</span>}
      <input
        disabled={disabled}
        inputMode="decimal"
        className="h-full w-full min-w-0 bg-transparent px-1.5 text-[12px] tabular-nums text-bone outline-none"
        value={text}
        onFocus={() => (focused.current = true)}
        onBlur={() => {
          focused.current = false;
          commit(parseFloat(text));
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit(parseFloat(text));
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            commit((parseFloat(text) || 0) + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
          }
        }}
      />
      {suffix && <span className="pr-2 font-mono text-[10px] text-mute">{suffix}</span>}
    </label>
  );
}

function fmt(v: number) {
  return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '';
}

export function Slider({ value, onChange, min, max, step = 0.01, disabled, onCommit }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; disabled?: boolean; onCommit?: () => void }) {
  return (
    <input
      type="range"
      className="wk-range h-4 w-full min-w-0 cursor-pointer accent-[#C6FF3D] disabled:opacity-40"
      min={min}
      max={max}
      step={step}
      value={Number.isFinite(value) ? value : min}
      disabled={disabled}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      onPointerUp={onCommit}
      onKeyUp={onCommit}
    />
  );
}

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-4 w-7 shrink-0 rounded-full border transition-colors disabled:opacity-40', checked ? 'border-acid bg-acid' : 'border-line-2 bg-ink-4')}
    >
      <span className={cn('absolute top-[1px] size-3 rounded-full transition-[left,background]', checked ? 'left-[13px] bg-ink' : 'left-[1px] bg-mute')} />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, disabled }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className={cn('flex h-7 rounded-xs border border-line bg-ink-3 p-[2px]', disabled && 'pointer-events-none opacity-40')}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn('flex flex-1 items-center justify-center rounded-[1px] px-1.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors', o.value === value ? 'bg-ink-4 text-acid' : 'text-mute hover:text-bone')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;

/** Hex color with native picker + swatches. Accepts any CSS color string the schema allows. */
export function ColorField({ value, onChange, swatches = [], disabled, onCommit, placeholder }: { value: string; onChange: (v: string) => void; swatches?: { color: string; label: string }[]; disabled?: boolean; onCommit?: () => void; placeholder?: string }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const hex = HEX6.test(value) ? value : /^#[0-9a-fA-F]{8}$/.test(value) ? value.slice(0, 7) : '#000000';
  return (
    <div className={cn('flex flex-col gap-1.5', disabled && 'pointer-events-none opacity-40')}>
      <div className="flex h-7 items-center rounded-xs border border-line bg-ink-3 focus-within:border-acid">
        <label htmlFor={id} className="relative ml-1 size-5 shrink-0 cursor-pointer overflow-hidden rounded-[2px] border border-line-2 checker" title="Pick color">
          {value && <span className="absolute inset-0" style={{ background: value }} />}
          <input id={id} type="color" className="absolute inset-0 cursor-pointer opacity-0" value={hex} onChange={(e) => onChange(e.target.value.toUpperCase())} onBlur={onCommit} />
        </label>
        <input
          className="h-full w-full min-w-0 bg-transparent px-2 font-mono text-[11px] uppercase text-bone outline-none"
          value={text}
          placeholder={placeholder ?? 'Not set'}
          spellCheck={false}
          onChange={(e) => {
            setText(e.target.value);
            const v = e.target.value.trim();
            if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(v) || v === 'transparent') onChange(v.toUpperCase());
          }}
          onBlur={() => {
            setText(value);
            onCommit?.();
          }}
        />
      </div>
      {swatches.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {swatches.map((s, i) => (
            <button key={`${s.color}-${i}`} type="button" title={s.label} aria-label={`${s.label} ${s.color}`} onClick={() => onChange(s.color.toUpperCase())} className={cn('size-5 rounded-[2px] border transition-transform hover:scale-110', s.color.toUpperCase() === value.toUpperCase() ? 'border-acid' : 'border-line-2')} style={{ background: s.color }} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Font select with live previews from the shared registry. */
export function FontPicker({ value, onChange, disabled, sample, emptyLabel }: { value: string; onChange: (v: string) => void; disabled?: boolean; sample?: string; /** offer an "unset" option with this label */ emptyLabel?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ensureFontFaces();
    if (!open) return;
    const close = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', close);
    window.addEventListener('keydown', esc);
    return () => {
      window.removeEventListener('pointerdown', close);
      window.removeEventListener('keydown', esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(inputCls, 'flex items-center justify-between text-left')}
      >
        <span className="truncate" style={{ fontFamily: `"${value}"` }}>
          {value || emptyLabel || 'Font'}
        </span>
        <Icon name="down" size={12} className="text-mute" />
      </button>
      {open && (
        <ul role="listbox" className="absolute left-0 right-0 top-8 z-50 max-h-72 overflow-auto rounded-xs border border-line-2 bg-ink-2 py-1 shadow-2xl shadow-black/60">
          {emptyLabel && (
            <li>
              <button type="button" role="option" aria-selected={!value} onClick={() => (onChange(''), setOpen(false))} className={cn('w-full px-2.5 py-1.5 text-left font-mono text-[10px] uppercase tracking-[0.1em] hover:bg-ink-4', !value ? 'text-acid' : 'text-mute')}>
                {emptyLabel}
              </button>
            </li>
          )}
          {FONTS.map((f) => (
            <li key={f.family}>
              <button
                type="button"
                role="option"
                aria-selected={f.family === value}
                onClick={() => {
                  onChange(f.family);
                  setOpen(false);
                }}
                className={cn('flex w-full items-baseline justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-ink-4', f.family === value && 'text-acid')}
              >
                <span className="truncate text-[15px]" style={{ fontFamily: `"${f.family}"`, fontWeight: f.files.at(-1)?.weight }}>
                  {sample || f.family}
                </span>
                <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-mute">{sample ? f.family : f.category}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block size-3 animate-spin rounded-full border-[1.5px] border-current border-r-transparent', className)} aria-hidden />;
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onPointerDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal aria-label={title}>
      <div className={cn('flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-sm border border-line-2 bg-ink-2 shadow-2xl', wide ? 'max-w-6xl' : 'max-w-md')}>
        <div className="flex h-11 shrink-0 items-center justify-between border-b border-line px-4">
          <MicroLabel className="text-bone-2">{title}</MicroLabel>
          <IconBtn icon="x" label="Close" onClick={onClose} />
        </div>
        <div className="min-h-0 overflow-auto">{children}</div>
      </div>
    </div>
  );
}
