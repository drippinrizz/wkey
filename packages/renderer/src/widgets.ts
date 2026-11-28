import type { WidgetLayer } from '@wkey/templates';

export function formatDuration(ms: number, format: string = 'auto'): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  if (format === 'hh:mm:ss' || (format === 'auto' && h > 0)) return `${p(h)}:${p(m)}:${p(s)}`;
  return `${p(m + h * 60)}:${p(s)}`;
}

function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String).filter(Boolean);
  if (typeof v === 'string') return v.split('\n').map((s) => s.trim()).filter(Boolean);
  return [];
}

function toNumber(v: unknown, fallback = 0): number {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : fallback;
}

function toTime(v: unknown): number | null {
  if (typeof v === 'number') return v;
  if (typeof v === 'string' && v) {
    const t = Date.parse(v);
    return Number.isFinite(t) ? t : null;
  }
  return null;
}

/** Rotator-style cycling with a 400 ms crossfade between items. */
function rotate(items: string[], clock: number, intervalMs: number): WidgetFrame {
  if (!items.length) return { text: '' };
  const interval = Math.max(1000, intervalMs);
  const idx = Math.floor(clock / interval) % items.length;
  const into = clock % interval;
  const fade = 400;
  if (into < fade && clock >= interval) {
    return { text: items[idx], prevText: items[(idx - 1 + items.length) % items.length], mix: into / fade };
  }
  return { text: items[idx] };
}

export interface WidgetFrame {
  /** primary text to draw (rotator: current item) */
  text: string;
  /** rotator crossfade: previous item + mix 0..1 */
  prevText?: string;
  mix?: number;
  /** ticker: full strip text + scroll offset px */
  ticker?: { text: string; offset: number };
  /** goal bar progress 0..1 + label */
  goal?: { progress: number; label: string; numbers: string };
}

/**
 * Text/state of a widget at a moment. `now` is wall clock; `time` is animation clock.
 * `data` overrides config values with live data (e.g. goal current from an integration).
 */
export function widgetText(layer: WidgetLayer, now: number, time: number | undefined, data: Record<string, unknown> = {}): WidgetFrame {
  const cfg = { ...(layer.config ?? {}), ...((data[layer.id] as Record<string, unknown>) ?? {}) };
  const clock = time ?? 0;
  switch (layer.widget) {
    case 'countdown': {
      const target = toTime(cfg.target);
      if (target === null) {
        // fall back to a duration countdown: minutes from page load
        const minutes = toNumber(cfg.minutes, 5);
        const started = toNumber(data.loadedAt, now);
        const left = started + minutes * 60000 - now;
        return { text: left <= 0 ? String(cfg.endText ?? 'LIVE NOW') : formatDuration(left, String(cfg.format ?? 'auto')) };
      }
      const left = target - now;
      return { text: left <= 0 ? String(cfg.endText ?? 'LIVE NOW') : formatDuration(left, String(cfg.format ?? 'auto')) };
    }
    case 'clock': {
      const d = new Date(now);
      const tz = typeof cfg.timezone === 'string' && cfg.timezone ? cfg.timezone : undefined;
      try {
        // 'date' → "SAT 28 NOV", 'weekday' → "SATURDAY", '12h' / '24h' → time of day
        if (cfg.format === 'date' || cfg.format === 'weekday') {
          const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...o, timeZone: tz }).format(d);
          const text = cfg.format === 'weekday' ? part({ weekday: 'long' }) : `${part({ weekday: 'short' })} ${part({ day: 'numeric' })} ${part({ month: 'short' })}`;
          return { text: text.replace(/\./g, '') };
        }
        const text = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: cfg.format !== '24h', timeZone: tz }).format(d);
        return { text };
      } catch {
        return { text: d.toTimeString().slice(0, 5) };
      }
    }
    case 'session-timer': {
      const start = toTime(cfg.startedAt) ?? toNumber(data.sessionStart, now);
      return { text: `${cfg.prefix ? String(cfg.prefix) + ' ' : ''}${formatDuration(now - start, String(cfg.format ?? 'hh:mm:ss'))}` };
    }
    case 'rotator': {
      return rotate(toList(cfg.items), clock, toNumber(cfg.intervalMs, 5000));
    }
    case 'prompt': {
      // chat questions: live AI items (data.promptItems, shared by every prompt layer) over the authored fallbacks
      const items = toList(data.promptItems).length ? toList(data.promptItems) : toList(cfg.items);
      const interval = cfg.intervalMs !== undefined ? toNumber(cfg.intervalMs, 25000) : toNumber(cfg.intervalSec, 25) * 1000;
      return rotate(items, clock, interval);
    }
    case 'ticker': {
      const items = toList(cfg.items);
      const sep = String(cfg.separator ?? '   ✦   ');
      const strip = items.join(sep) + sep;
      const speed = toNumber(cfg.speed, 80);
      return { text: strip, ticker: { text: strip, offset: (clock / 1000) * speed } };
    }
    case 'goal-bar': {
      const current = toNumber(data.goalCurrent ?? cfg.current, 0);
      const target = Math.max(1, toNumber(data.goalTarget ?? cfg.target, 100));
      const label = String(cfg.label ?? 'GOAL');
      return {
        text: label,
        goal: { progress: Math.max(0, Math.min(1, current / target)), label, numbers: cfg.showNumbers === false ? '' : `${Math.round(current)} / ${Math.round(target)}` },
      };
    }
    case 'label':
    default:
      return { text: String(data[`${layer.id}.text`] ?? cfg.text ?? '') };
  }
}
