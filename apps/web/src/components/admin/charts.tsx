import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { pct, shortDay, num } from './format';

/**
 * Inline-SVG / HTML charts (no chart dependency). Bars are drawn in a stretched SVG
 * (preserveAspectRatio="none") so they fill any width; all text is HTML so it never scales.
 * Each column has a full-height hit target with a native tooltip (<title>).
 *
 * Categorical series use the validated dark-mode palette (dataviz reference, checked against
 * the panel surface: CVD ΔE ≥ 10, contrast ≥ 3:1). Single series use a neutral bone tone so the
 * brand acid stays reserved for the primary action; real problems use the danger colour.
 */
export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
/** single-series bars and meters */
export const NEUTRAL = '#c9c6bc';
/** real problems (failure rate below threshold, highlighted bars) */
export const DANGER = '#ff6b5e';
/** notable but not broken (biggest funnel drop) */
export const WARN = '#f0b43c';
const SURFACE = '#181816';

/** Stable series color by key order (color follows the entity, not its rank). */
export function seriesColors(keys: string[]): Record<string, string> {
  const out: Record<string, string> = {};
  keys.forEach((k, i) => (out[k] = i < SERIES.length - 1 ? SERIES[i] : '#5e5e5a'));
  return out;
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / exp;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return step * exp;
}

function XLabels({ days }: { days: string[] }) {
  if (!days.length) return null;
  const idx = days.length <= 7 ? days.map((_, i) => i) : [0, Math.floor((days.length - 1) / 3), Math.floor(((days.length - 1) * 2) / 3), days.length - 1];
  return (
    <div className="relative mt-1.5 h-4 text-[11px] tabular-nums text-mute">
      {idx.map((i) => (
        <span
          key={i}
          className="absolute top-0 whitespace-nowrap"
          style={{ left: `${((i + 0.5) / days.length) * 100}%`, transform: i === 0 ? 'translateX(-20%)' : i === days.length - 1 ? 'translateX(-80%)' : 'translateX(-50%)' }}
        >
          {shortDay(days[i])}
        </span>
      ))}
    </div>
  );
}

function YAxis({ max, format }: { max: number; format: (v: number) => string }) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
      {[max, max / 2, 0].map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="w-0 overflow-visible whitespace-nowrap text-[11px] tabular-nums text-mute" style={{ transform: 'translateY(-60%)' }}>
            {i < 2 ? format(v) : ''}
          </span>
        </div>
      ))}
    </div>
  );
}

export interface BarDatum {
  day: string;
  value: number;
  tooltip?: string;
  highlight?: boolean;
}

/** Single-series daily bars (e.g. revenue). */
export function DailyBars({ data, format, height = 160, color = NEUTRAL, label }: { data: BarDatum[]; format: (v: number) => string; height?: number; color?: string; label: string }) {
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const n = Math.max(1, data.length);
  const W = n * 10;
  const empty = data.every((d) => !d.value);
  return (
    <figure aria-label={label} className="min-w-0">
      <div className="relative pl-0" style={{ height }}>
        <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={label}>
          {[0, 50, 100].map((y) => (
            <line key={y} x1={0} x2={W} y1={y} y2={y} stroke="#2a2a2f" strokeWidth={1} vectorEffect="non-scaling-stroke" strokeDasharray={y === 100 ? undefined : '2 3'} />
          ))}
          {data.map((d, i) => {
            const h = (d.value / max) * 100;
            return (
              <g key={d.day}>
                {h > 0 && <rect x={i * 10 + 1.5} y={100 - h} width={7} height={h} fill={d.highlight ? DANGER : color} rx={0.6} />}
                <rect x={i * 10} y={0} width={10} height={100} fill="transparent" className="hover:fill-white/5">
                  <title>{d.tooltip ?? `${shortDay(d.day)} · ${format(d.value)}`}</title>
                </rect>
              </g>
            );
          })}
        </svg>
        {!empty && <YAxis max={max} format={format} />}
        {empty && <div className="absolute inset-0 grid place-items-center text-[13px] text-mute">No data for this period</div>}
      </div>
      <XLabels days={data.map((d) => d.day)} />
    </figure>
  );
}

export interface StackDay {
  day: string;
  byKey: Record<string, number>;
}

/** Stacked daily bars with a legend (≤ 8 keys; the rest folds into "other"). */
export function StackedDailyBars({ days, keys, height = 170, label, colors }: { days: StackDay[]; keys: string[]; height?: number; label: string; colors?: Record<string, string> }) {
  const shown = keys.slice(0, 7);
  const folded = keys.length > 7;
  const series = folded ? [...shown, 'other'] : shown;
  const color = colors ?? seriesColors(series);
  const val = (d: StackDay, k: string) => (k === 'other' && folded ? keys.slice(7).reduce((a, x) => a + (d.byKey[x] ?? 0), 0) : (d.byKey[k] ?? 0));
  const totals = days.map((d) => series.reduce((a, k) => a + val(d, k), 0));
  const max = niceMax(Math.max(0, ...totals));
  const n = Math.max(1, days.length);
  const W = n * 10;
  const sums = Object.fromEntries(series.map((k) => [k, days.reduce((a, d) => a + val(d, k), 0)]));
  return (
    <figure aria-label={label} className="min-w-0">
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" role="img" aria-label={label}>
          {[0, 50, 100].map((y) => (
            <line key={y} x1={0} x2={W} y1={y} y2={y} stroke="#2a2a2f" strokeWidth={1} vectorEffect="non-scaling-stroke" strokeDasharray={y === 100 ? undefined : '2 3'} />
          ))}
          {days.map((d, i) => {
            let y = 100;
            return (
              <g key={d.day}>
                {series.map((k) => {
                  const h = (val(d, k) / max) * 100;
                  if (h <= 0) return null;
                  y -= h;
                  return <rect key={k} x={i * 10 + 1.5} y={y} width={7} height={h} fill={color[k]} stroke={SURFACE} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />;
                })}
                <rect x={i * 10} y={0} width={10} height={100} fill="transparent" className="hover:fill-white/5">
                  <title>
                    {`${shortDay(d.day)} · ${num(totals[i])} total\n` +
                      series
                        .filter((k) => val(d, k))
                        .map((k) => `${k}: ${num(val(d, k))}`)
                        .join('\n')}
                  </title>
                </rect>
              </g>
            );
          })}
        </svg>
        {totals.some(Boolean) && <YAxis max={max} format={(v) => num(v)} />}
        {!totals.some(Boolean) && <div className="absolute inset-0 grid place-items-center text-[13px] text-mute">No data for this period</div>}
      </div>
      <XLabels days={days.map((d) => d.day)} />
      {series.length > 0 && totals.some(Boolean) && (
        <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
          {series.map((k) => (
            <span key={k} className="flex items-center gap-1.5 text-[12px] text-bone-2">
              <span className="size-2 rounded-[2px]" style={{ background: color[k] }} />
              {k}
              <span className="tabular-nums text-mute">{num(sums[k])}</span>
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}

export interface FunnelStepView {
  name: string;
  count: number;
  stepRate: number;
  overallRate: number;
}

/** Horizontal funnel; the step with the largest absolute drop is flagged in the warn colour. */
export function FunnelBars({ steps, biggestLeak, labels }: { steps: FunnelStepView[]; biggestLeak: number | null; labels?: Record<string, string> }) {
  const first = steps[0]?.count ?? 0;
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((s, i) => {
        const leak = i === biggestLeak && first > 0;
        const w = first ? Math.max(0.5, (s.count / first) * 100) : 0;
        return (
          <li key={s.name} className="grid grid-cols-[minmax(96px,132px)_1fr_auto] items-center gap-3">
            <span className="truncate text-[13px] text-bone-2" title={s.name}>
              {labels?.[s.name] ?? s.name}
            </span>
            <div className="relative h-5 rounded-[3px] bg-ink-4/60">
              <div className="absolute inset-y-0 left-0 rounded-[3px]" style={{ width: `${w}%`, background: leak ? WARN : NEUTRAL, opacity: leak ? 1 : 1 - i * 0.12 }} />
              <span className="absolute inset-y-0 left-2 flex items-center text-[12px] font-semibold tabular-nums" style={{ color: w > 18 ? '#111110' : '#f3f1ea', left: w > 18 ? 8 : `calc(${w}% + 6px)` }}>
                {num(s.count)}
              </span>
            </div>
            <span className={cn('w-28 text-right text-[12px] tabular-nums', leak ? 'text-warn' : 'text-mute')}>
              {i === 0 ? 'Visitors' : `${pct(s.stepRate, 0)} of previous`}
              {leak && <span className="block">Biggest drop</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Ranked horizontal bars (top products, failure reasons…). */
export function RankBars({ rows, format, color = NEUTRAL, empty = 'Nothing yet' }: { rows: { key: string; label: ReactNode; value: number; sub?: ReactNode }[]; format: (v: number) => string; color?: string; empty?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (!rows.length) return <div className="py-6 text-center text-[13px] text-mute">{empty}</div>;
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.key} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate text-bone-2">{r.label}</span>
            <span className="shrink-0 text-[13px] tabular-nums text-bone">
              {format(r.value)}
              {r.sub && <span className="ml-2 text-mute">{r.sub}</span>}
            </span>
          </div>
          <div className="mt-1 h-1 rounded-full bg-ink-4/60">
            <div className="h-1 rounded-full" style={{ width: `${max ? (r.value / max) * 100 : 0}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Thin ratio meter (e.g. success rate). */
export function Meter({ value, warnBelow = 0.95 }: { value: number | null; warnBelow?: number }) {
  const v = value ?? 0;
  return (
    <div className="h-1.5 w-full rounded-full bg-ink-4/70">
      <div className="h-1.5 rounded-full" style={{ width: `${v * 100}%`, background: value !== null && value < warnBelow ? DANGER : NEUTRAL }} />
    </div>
  );
}

/** Sparkline (single series line, 2px). */
export function Sparkline({ values, height = 28, color = NEUTRAL, label }: { values: number[]; height?: number; color?: string; label: string }) {
  const max = Math.max(1, ...values);
  const n = values.length;
  if (n < 2) return null;
  const pts = values.map((v, i) => `${(i / (n - 1)) * 100},${100 - (v / max) * 92 - 4}`).join(' ');
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label={label}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
