/**
 * Media kit view model (client-safe) — the single place that decides what appears in the hosted
 * page, the PDF and the outreach templates. Anything the creator left empty is dropped here, so no
 * output can show a placeholder number, a zero they never typed, or a derived "total reach".
 */
import { PLATFORM_LABEL, type KitPlatform, type MediaKitData, type MediaKitLayout } from './schema';

export interface StatView {
  key: 'followers' | 'avgLiveViewers' | 'avgViewsPerVideo' | 'engagementRate' | 'hoursPerMonth';
  label: string;
  value: string;
  raw: number;
}

export interface PlatformView {
  platform: KitPlatform;
  label: string;
  handle: string;
  url: string;
  stats: StatView[];
  asOf: string;
}

export interface PercentView {
  label: string;
  percent: number;
  display: string;
}

export interface RateView {
  deliverable: string;
  platform: string;
  price: string;
  /** numeric price (null = on request) */
  amount: number | null;
  notes: string;
}

export interface KitView {
  layout: MediaKitLayout;
  displayName: string;
  handle: string;
  tagline: string;
  bio: string;
  imageUrl: string | null;
  location: string;
  languages: string[];
  platforms: PlatformView[];
  audience: { age: PercentView[]; gender: PercentView[]; countries: PercentView[]; interests: string[]; asOf: string } | null;
  categories: string[];
  partnerships: { brand: string; campaign: string; deliverables: string; outcome: string; year: string }[];
  rates: { currency: string; items: RateView[]; packages: { name: string; includes: string; price: string; notes: string }[]; terms: string; opportunities: string[] } | null;
  contact: { email: string; inquiriesUrl: string } | null;
  updatedAt: Date;
  /** "Numbers are self-reported by the creator. Last updated Nov 28, 2026." */
  provenance: string;
}

const STAT_LABELS: Record<StatView['key'], string> = {
  followers: 'Followers',
  avgLiveViewers: 'Avg live viewers',
  avgViewsPerVideo: 'Avg views per video',
  engagementRate: 'Engagement rate',
  hoursPerMonth: 'Hours streamed per month',
};

export function compactNumber(n: number): string {
  if (n < 10_000) return Math.round(n).toLocaleString('en-US');
  return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: n < 1_000_000 ? 1 : 2 }).format(n);
}

function statValue(key: StatView['key'], n: number): string {
  if (key === 'engagementRate') return `${Number(n.toFixed(2))}%`;
  if (key === 'hoursPerMonth') return `${Number(n.toFixed(1))} h`;
  return compactNumber(n);
}

export function formatMoney(amount: number, currency: string): string {
  try {
    const zeroDecimal = ['JPY', 'KRW'].includes(currency) || Number.isInteger(amount);
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: zeroDecimal ? 0 : 2, maximumFractionDigits: zeroDecimal ? 0 : 2 }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

export function formatDate(d: string | Date): string {
  const date = typeof d === 'string' ? new Date(`${d}T12:00:00Z`) : d;
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(date);
}

function percentRows(rows: { label: string; percent: number | null }[]): PercentView[] {
  return rows
    .filter((r) => r.label && typeof r.percent === 'number')
    .map((r) => ({ label: r.label, percent: r.percent as number, display: `${Number((r.percent as number).toFixed(1))}%` }));
}

export function buildKitView(data: MediaKitData, opts: { updatedAt: Date; imageUrl?: string | null }): KitView {
  const id = data.identity;
  const platforms: PlatformView[] = data.platforms
    .map((p) => {
      const stats: StatView[] = [];
      for (const key of Object.keys(STAT_LABELS) as StatView['key'][]) {
        const raw = p[key];
        if (typeof raw === 'number' && Number.isFinite(raw)) stats.push({ key, label: STAT_LABELS[key], value: statValue(key, raw), raw });
      }
      return { platform: p.platform, label: PLATFORM_LABEL[p.platform], handle: p.handle, url: p.url, stats, asOf: p.asOf ? formatDate(p.asOf) : '' };
    })
    // a platform with no handle, link or numbers carries no information
    .filter((p) => p.handle || p.url || p.stats.length);

  const age = percentRows(data.audience.age);
  const gender = percentRows(data.audience.gender);
  const countries = percentRows(data.audience.countries);
  const interests = data.audience.interests.filter(Boolean);
  const hasAudience = age.length || gender.length || countries.length || interests.length;

  const cur = data.rates.currency;
  const items: RateView[] = data.rates.items.map((r) => ({
    deliverable: r.deliverable,
    platform: r.platform ? PLATFORM_LABEL[r.platform] : '',
    price: typeof r.price === 'number' ? `${r.from ? 'from ' : ''}${formatMoney(r.price, cur)}` : 'On request',
    amount: typeof r.price === 'number' ? r.price : null,
    notes: r.notes,
  }));
  const packages = data.rates.packages.map((p) => ({ name: p.name, includes: p.includes, price: typeof p.price === 'number' ? formatMoney(p.price, cur) : 'On request', notes: p.notes }));
  const hasRates = items.length || packages.length || data.rates.terms || data.rates.opportunities.length;

  const updatedLabel = formatDate(opts.updatedAt);
  return {
    layout: data.layout,
    displayName: id.displayName || (id.handle ? `@${id.handle}` : 'Creator'),
    handle: id.handle,
    tagline: id.tagline,
    bio: id.bio,
    imageUrl: opts.imageUrl ?? null,
    location: id.location,
    languages: id.languages.filter(Boolean),
    platforms,
    audience: hasAudience ? { age, gender, countries, interests, asOf: data.audience.asOf ? formatDate(data.audience.asOf) : '' } : null,
    categories: data.categories.filter(Boolean),
    partnerships: data.partnerships.map((p) => ({ brand: p.brand, campaign: p.campaign, deliverables: p.deliverables, outcome: p.outcome, year: p.year ? String(p.year) : '' })),
    rates: hasRates ? { currency: cur, items, packages, terms: data.rates.terms, opportunities: data.rates.opportunities.filter(Boolean) } : null,
    contact: data.contact.email || data.contact.inquiriesUrl ? { email: data.contact.email, inquiriesUrl: data.contact.inquiriesUrl } : null,
    updatedAt: opts.updatedAt,
    provenance: `Numbers are self-reported by the creator. Last updated ${updatedLabel}.`,
  };
}
