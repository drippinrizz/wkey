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
  alignLeft: <path d="M4 5h12M4 9h8M4 13h12M4 17h6" />,
  alignCenter: <path d="M4 5h12M6 9h8M4 13h12M7 17h6" />,
  alignRight: <path d="M4 5h12M8 9h8M4 13h12M10 17h6" />,
  alignTop: <path d="M4 3h12M7 6v9M13 6v5" />,
  alignMiddle: <path d="M4 10h12M7 5v10M13 7v6" />,
  alignBottom: <path d="M4 17h12M7 5v9M13 9v5" />,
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
      aria-pressed={active === undefined ? undefined : active}
      className={cn(
        'grid size-8 place-items-center rounded-[6px] text-bone-2 transition-colors hover:bg-ink-4 hover:text-bone disabled:pointer-events-none disabled:opacity-30',
        active && 'bg-ink-4 text-bone',
        className,
      )}
      {...props}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

/**
 * Editor button. `primary` (acid) is reserved for the export action in view; `bone` is the
 * strongest non-export action; `secondary` is the default control.
 */
export function Btn({ variant = 'secondary', className, ...props }: ComponentProps<'button'> & { variant?: 'primary' | 'bone' | 'secondary' | 'ghost' | 'danger' }) {
  const v = {
    primary: 'bg-acid text-acid-ink hover:bg-acid-2',
    bone: 'bg-bone text-ink hover:bg-bone-2',
    secondary: 'bg-ink-4 text-bone hover:bg-line',
    ghost: 'text-bone-2 hover:bg-ink-3 hover:text-bone',
    danger: 'text-danger hover:bg-danger/10',
  }[variant];
  return (
    <button
      type="button"
      className={cn('inline-flex h-8 items-center justify-center gap-1.5 whitespace-nowrap rounded-[6px] px-3 text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40', v, className)}
      {...props}
    />
  );
}

/* ------------------------------------------------------------------ layout */

/** Field / control label: sentence case, readable. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('text-[12px] font-medium leading-4 text-bone-2', className)}>{children}</span>;
}

/** Secondary text under a control. */
export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-[12px] leading-[1.45] text-mute', className)}>{children}</p>;
}

/** Collapsible group in a side panel: a sentence-case heading, then its controls. */
export function Section({ title, children, action, defaultOpen = true }: { title: string; children: ReactNode; action?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-line last:border-b-0">
      <div className="flex h-10 items-center justify-between pl-4 pr-3">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex min-w-0 items-center gap-1.5 text-left text-[13px] font-semibold text-bone" aria-expanded={open}>
          {title}
          <Icon name="down" size={12} className={cn('text-mute-2 transition-transform', !open && '-rotate-90')} />
        </button>
        {action}
      </div>
      {open && <div className="flex flex-col gap-3 px-4 pb-4">{children}</div>}
    </section>
  );
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex min-h-4 items-center justify-between gap-2">
        <Label>{label}</Label>
        {hint}
      </div>
      {children}
    </div>
  );
}

/** Label on the left, a small control (switch, value) on the right. */
export function InlineRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-6 items-center justify-between gap-2">
      <Label>{label}</Label>
      <span className="flex items-center gap-2">{children}</span>
    </div>
  );
}

/** Quiet text button used for "Reset", "Remove" and similar inline actions. */
export function TextBtn({ className, ...props }: ComponentProps<'button'>) {
  return <button type="button" className={cn('text-[12px] text-mute transition-colors hover:text-bone disabled:opacity-40', className)} {...props} />;
}

const inputCls = 'h-8 w-full min-w-0 rounded-[6px] border border-line bg-ink-3 px-2.5 text-[13px] text-bone outline-none placeholder:text-mute-2 focus:border-bone-2 disabled:opacity-40';

export function TextInput({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(inputCls, className)} {...props} />;
}

export function TextArea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(inputCls, 'h-auto min-h-16 py-1.5 leading-snug', className)} {...props} />;
}

export function SelectBox({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select className={cn(inputCls, 'appearance-none pr-7', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%23a29f94'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center', backgroundSize: '8px' }} {...props}>
      {children}
    </select>
  );
}

/** Number input with a short prefix (X, Y, W, H or an icon). Commits on blur/Enter; arrow keys step (shift ×10). */
export function NumField({ label, title, value, onChange, step = 1, min, max, disabled, suffix, className }: { label?: ReactNode; title?: string; value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; disabled?: boolean; suffix?: string; className?: string }) {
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
    <label title={title} className={cn('flex h-8 min-w-0 items-center rounded-[6px] border border-line bg-ink-3 focus-within:border-bone-2', disabled && 'opacity-40', className)}>
      {label && <span className="flex w-7 shrink-0 items-center justify-center text-[12px] text-mute">{label}</span>}
      <input
        disabled={disabled}
        inputMode="decimal"
        aria-label={title}
        className={cn('h-full w-full min-w-0 bg-transparent pr-2 text-[13px] tabular-nums text-bone outline-none', !label && 'pl-2.5')}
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
      {suffix && <span className="pr-2.5 text-[12px] text-mute">{suffix}</span>}
    </label>
  );
}

function fmt(v: number) {
  return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : '';
}

export function Slider({ value, onChange, min, max, step = 0.01, disabled, onCommit, label }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; disabled?: boolean; onCommit?: () => void; label?: string }) {
  return (
    <input
      type="range"
      aria-label={label}
      className="wk-range h-4 w-full min-w-0 cursor-pointer accent-[#d3d0c6] disabled:opacity-40"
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
      className={cn('relative h-5 w-8 shrink-0 rounded-full transition-colors disabled:opacity-40', checked ? 'bg-bone' : 'bg-ink-4')}
    >
      <span className={cn('absolute top-[3px] size-3.5 rounded-full transition-[left,background]', checked ? 'left-[15px] bg-ink' : 'left-[3px] bg-mute')} />
    </button>
  );
}

export function Segmented<T extends string>({ value, options, onChange, disabled }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className={cn('flex h-8 rounded-[6px] bg-ink-3 p-0.5', disabled && 'pointer-events-none opacity-40')}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          title={o.title}
          aria-label={o.title}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn('flex min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-[4px] px-1.5 text-[12px] font-medium transition-colors', o.value === value ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const HEX6 = /^#[0-9a-fA-F]{6}$/;

/** Hex color with native picker + swatches. Accepts any CSS color string the schema allows. */
export function ColorField({ value, onChange, swatches = [], disabled, onCommit, placeholder, label }: { value: string; onChange: (v: string) => void; swatches?: { color: string; label: string }[]; disabled?: boolean; onCommit?: () => void; placeholder?: string; label?: string }) {
  const id = useId();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const hex = HEX6.test(value) ? value : /^#[0-9a-fA-F]{8}$/.test(value) ? value.slice(0, 7) : '#000000';
  return (
    <div className={cn('flex flex-col gap-1.5', disabled && 'pointer-events-none opacity-40')}>
      <div className="flex h-8 items-center rounded-[6px] border border-line bg-ink-3 focus-within:border-bone-2">
        <label htmlFor={id} className="checker relative ml-1.5 size-5 shrink-0 cursor-pointer overflow-hidden rounded-[4px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]" title="Pick a color">
          {value && <span className="absolute inset-0" style={{ background: value }} />}
          <input id={id} type="color" aria-label={label ? `${label} picker` : 'Color picker'} className="absolute inset-0 cursor-pointer opacity-0" value={hex} onChange={(e) => onChange(e.target.value.toUpperCase())} onBlur={onCommit} />
        </label>
        <input
          className="h-full w-full min-w-0 bg-transparent px-2 font-mono text-[12px] text-bone outline-none placeholder:font-sans placeholder:text-mute-2"
          value={text}
          aria-label={label ? `${label} hex` : 'Hex color'}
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
        <div className="flex flex-wrap gap-1.5">
          {swatches.map((s, i) => (
            <button
              key={`${s.color}-${i}`}
              type="button"
              title={s.label}
              aria-label={`${s.label} ${s.color}`}
              onClick={() => onChange(s.color.toUpperCase())}
              className={cn('size-5 rounded-[4px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]', s.color.toUpperCase() === value.toUpperCase() && 'outline outline-2 outline-offset-1 outline-bone-2')}
              style={{ background: s.color }}
            />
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
        <span className={cn('truncate', !value && 'text-mute')} style={value ? { fontFamily: `"${value}"` } : undefined}>
          {value || emptyLabel || 'Font'}
        </span>
        <Icon name="down" size={12} className="text-mute" />
      </button>
      {open && (
        <ul role="listbox" className="absolute left-0 right-0 top-9 z-50 max-h-72 overflow-auto rounded-[6px] border border-line bg-ink-3 py-1 shadow-xl shadow-black/50">
          {emptyLabel && (
            <li>
              <button type="button" role="option" aria-selected={!value} onClick={() => (onChange(''), setOpen(false))} className={cn('w-full px-2.5 py-1.5 text-left text-[13px] hover:bg-ink-4', !value ? 'bg-ink-4 text-bone' : 'text-bone-2')}>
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
                className={cn('flex w-full items-baseline justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-ink-4', f.family === value && 'bg-ink-4')}
              >
                <span className="truncate text-[15px]" style={{ fontFamily: `"${f.family}"`, fontWeight: f.files.at(-1)?.weight }}>
                  {sample || f.family}
                </span>
                <span className="shrink-0 text-[11px] text-mute">{sample ? f.family : capitalize(f.category)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** "slide-up" → "Slide up", "cover" → "Cover". For enum values shown in menus. */
export function capitalize(v: string) {
  const t = v.replace(/-/g, ' ');
  return t.charAt(0).toUpperCase() + t.slice(1);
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
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/70 p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal aria-label={title}>
      <div className={cn('flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-[8px] bg-ink-2 shadow-2xl shadow-black/60', wide ? 'max-w-6xl' : 'max-w-md')}>
        <div className="flex h-12 shrink-0 items-center justify-between pl-5 pr-3">
          <h2 className="text-[15px] font-semibold text-bone">{title}</h2>
          <IconBtn icon="x" label="Close" onClick={onClose} />
        </div>
        <div className="min-h-0 overflow-auto">{children}</div>
      </div>
    </div>
  );
}
