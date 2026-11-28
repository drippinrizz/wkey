/** Client-safe formatting helpers for the admin dashboard (tabular, compact, UTC). */

export function money(cents: number | null | undefined, opts: { compact?: boolean; currency?: string } = {}): string {
  if (cents === null || cents === undefined) return '–';
  const v = cents / 100;
  if (opts.compact && Math.abs(v) >= 10_000) {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: (opts.currency ?? 'usd').toUpperCase(), notation: 'compact', maximumFractionDigits: 1 }).format(v);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: (opts.currency ?? 'usd').toUpperCase(),
    minimumFractionDigits: cents % 100 === 0 && opts.compact ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(v);
}

/** micro-dollars (ai_usage.cost_micros) → "$0.4213" */
export function microsToUsd(micros: number): string {
  const v = micros / 1e6;
  return `$${v < 10 ? v.toFixed(v < 1 ? 4 : 2) : v.toFixed(2)}`;
}

export function num(n: number | null | undefined, digits = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '–';
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(n);
}

export function pct(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return '–';
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function signedPct(ratio: number | null | undefined): string {
  if (ratio === null || ratio === undefined) return 'new';
  const v = ratio * 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(Math.abs(v) < 10 ? 1 : 0)}%`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');

/** "Nov 28 14:02" (UTC) */
export function dt(d: Date | string | null | undefined): string {
  if (!d) return '–';
  const x = new Date(d);
  return `${MONTHS[x.getUTCMonth()]} ${x.getUTCDate()} ${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`;
}

/** "2026-11-28" (UTC) */
export function ymd(d: Date | string | null | undefined): string {
  if (!d) return '–';
  return new Date(d).toISOString().slice(0, 10);
}

/** "Nov 28" from YYYY-MM-DD */
export function shortDay(day: string): string {
  const [, m, d] = day.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

export function ago(d: Date | string | null | undefined, now = Date.now()): string {
  if (!d) return '–';
  const s = Math.round((now - new Date(d).getTime()) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export function bytes(n: number | null | undefined): string {
  if (n === null || n === undefined) return '–';
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function ms(n: number | null | undefined): string {
  if (n === null || n === undefined) return '–';
  return n >= 10_000 ? `${(n / 1000).toFixed(1)}s` : `${Math.round(n)}ms`;
}

export function megapixels(px: number | null | undefined): string {
  if (px === null || px === undefined) return '–';
  return `${(px / 1e6).toFixed(px >= 1e7 ? 0 : 1)}MP`;
}

export function shortId(id: string): string {
  return id.slice(0, 8);
}

const PROPER: Record<string, string> = { youtube: 'YouTube', tiktok: 'TikTok', obs: 'OBS', ai: 'AI', seo: 'SEO', x: 'X', ok: 'OK' };

/** Enum value → sentence-case label: "template_pack" → "Template pack", "stream-screen" → "Stream screen". */
export function humanize(value: string | null | undefined): string {
  if (!value) return '';
  const lower = value.toLowerCase();
  if (PROPER[lower]) return PROPER[lower];
  const s = value.replace(/[_-]+/g, ' ').trim();
  return s.charAt(0).toUpperCase() + s.slice(1);
}
