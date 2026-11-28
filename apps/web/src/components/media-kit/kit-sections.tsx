'use client';
import { useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  AGE_BRACKETS,
  CURRENCIES,
  GENDER_LABELS,
  KIT_PLATFORMS,
  LAYOUT_INFO,
  MEDIA_KIT_LAYOUTS,
  PLATFORM_LABEL,
  type KitPlatform,
  type MediaKitData,
  type MediaKitLayout,
} from '@/lib/media-kit/schema';
import { kitTheme, type KitBrandInput } from '@/lib/media-kit/theme';
import { Section } from '@/components/widgets/controls';
import { AddButton, AreaField, FieldShell, ListField, RowCard, SelectField, StatField, TextField, move, type Issues } from './fields';

type SetData = (fn: (d: MediaKitData) => MediaKitData) => void;
interface Props {
  data: MediaKitData;
  set: SetData;
  issues: Issues;
}

const today = () => new Date().toISOString().slice(0, 10);

/* ------------------------------------------------------------------ layout */

export function LayoutSection({ data, set, brand }: Props & { brand: KitBrandInput }) {
  return (
    <Section index="01" title="Layout">
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Layout">
        {MEDIA_KIT_LAYOUTS.map((l: MediaKitLayout) => {
          const t = kitTheme(l, brand);
          const active = data.layout === l;
          return (
            <button
              key={l}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => set((d) => ({ ...d, layout: l }))}
              className={cn('flex flex-col overflow-hidden rounded-xs border text-left transition-colors', active ? 'border-acid' : 'border-line hover:border-line-2')}
            >
              <span className="flex h-16 flex-col justify-end gap-1 p-2" style={{ background: t.headerBand ?? t.bg }}>
                <span className="block h-2 w-3/4" style={{ background: t.headerBand ? t.onHeader : t.fg }} />
                <span className="block h-1 w-1/3" style={{ background: t.accent }} />
              </span>
              <span className="p-2 font-mono text-[10px] uppercase leading-tight tracking-[0.1em] text-bone-2">{LAYOUT_INFO[l].name}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-mute">{LAYOUT_INFO[data.layout].blurb} Colors come from your Brand Vault.</p>
    </Section>
  );
}

/* ------------------------------------------------------------------ identity */

type UploadState = { busy: boolean; error: string | null };

async function uploadImage(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Use a PNG, JPG or WebP image');
  if (file.size > 8 * 1024 * 1024) throw new Error('Image must be under 8 MB');
  const init = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ filename: file.name, contentType: file.type, bytes: file.size }),
  });
  if (init.status === 404) throw new Error('Uploads aren’t available yet — use your Brand Vault avatar or logo for now.');
  if (!init.ok) throw new Error(((await init.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? 'Upload failed');
  const { assetId, uploadUrl } = (await init.json()) as { assetId: string; uploadUrl: string };
  const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': file.type }, body: file });
  if (!put.ok) throw new Error('Upload failed');
  const done = await fetch(`/api/uploads/${assetId}/complete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  if (!done.ok) throw new Error(((await done.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? 'Upload failed');
  const { url } = (await done.json()) as { url: string };
  return url;
}

export function IdentitySection({ data, set, issues, brandImages, imageUrl }: Props & { brandImages: { avatar: string; logo: string }; imageUrl: string | null }) {
  const id = data.identity;
  const fileRef = useRef<HTMLInputElement>(null);
  const [up, setUp] = useState<UploadState>({ busy: false, error: null });
  const setId = (patch: Partial<MediaKitData['identity']>) => set((d) => ({ ...d, identity: { ...d.identity, ...patch } }));
  const e = (k: string) => issues.get(`identity.${k}`);

  return (
    <Section index="02" title="Identity">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Display name" value={id.displayName} maxLength={60} onChange={(displayName) => setId({ displayName })} error={e('displayName')} />
        <TextField label="Handle" value={id.handle} maxLength={40} placeholder="yourname" onChange={(handle) => setId({ handle: handle.replace(/^@/, '') })} error={e('handle')} />
      </div>
      <TextField label="Tagline" value={id.tagline} maxLength={120} placeholder="What you stream, in one line" onChange={(tagline) => setId({ tagline })} error={e('tagline')} />
      <AreaField label="Bio" value={id.bio} maxLength={1200} rows={5} onChange={(bio) => setId({ bio })} error={e('bio')} hint={`${id.bio.length} / 1200`} />

      <FieldShell label="Profile image" error={up.error ?? e('image')}>
        <div className="flex items-center gap-3">
          <div className="checker grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border border-line">
            {id.image && imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt="" className="size-full object-cover" />
            ) : (
              <span className="label">{id.image ? '…' : 'None'}</span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {brandImages.avatar && (
              <button type="button" onClick={() => setId({ image: brandImages.avatar })} className="h-8 rounded-xs border border-line-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-bone-2 hover:border-acid hover:text-acid">
                Brand avatar
              </button>
            )}
            {brandImages.logo && (
              <button type="button" onClick={() => setId({ image: brandImages.logo })} className="h-8 rounded-xs border border-line-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-bone-2 hover:border-acid hover:text-acid">
                Brand logo
              </button>
            )}
            <button
              type="button"
              disabled={up.busy}
              onClick={() => fileRef.current?.click()}
              className="h-8 rounded-xs border border-line-2 px-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-bone-2 hover:border-acid hover:text-acid disabled:opacity-40"
            >
              {up.busy ? 'Uploading…' : 'Upload'}
            </button>
            {id.image && (
              <button type="button" onClick={() => setId({ image: '' })} className="h-8 rounded-xs px-2.5 font-mono text-[10px] uppercase tracking-[0.12em] text-mute hover:text-danger">
                Remove
              </button>
            )}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={async (ev) => {
              const file = ev.target.files?.[0];
              ev.target.value = '';
              if (!file) return;
              setUp({ busy: true, error: null });
              try {
                const ref = await uploadImage(file);
                setId({ image: ref });
                setUp({ busy: false, error: null });
              } catch (err) {
                setUp({ busy: false, error: (err as Error).message });
              }
            }}
          />
        </div>
      </FieldShell>

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Location" value={id.location} maxLength={80} placeholder="City, country" onChange={(location) => setId({ location })} error={e('location')} />
        <ListField label="Languages" value={id.languages} max={8} onChange={(languages) => setId({ languages })} error={e('languages')} placeholder="English, Spanish" />
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ platforms */

export function PlatformsSection({ data, set, issues }: Props) {
  const rows = data.platforms;
  const setRow = (i: number, patch: Partial<MediaKitData['platforms'][number]>) => set((d) => ({ ...d, platforms: d.platforms.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const e = (i: number, k: string) => issues.get(`platforms.${i}.${k}`);
  return (
    <Section index="03" title="Platforms">
      <p className="text-xs text-mute">
        Copy numbers from your own analytics dashboards. Leave anything blank you don’t want to show — blank fields never appear on the kit. Automatic imports need platform sign-in, which isn’t connected yet.
      </p>
      {rows.map((p, i) => (
        <RowCard key={i} title={`${PLATFORM_LABEL[p.platform]}${p.handle ? ` · ${p.handle}` : ''}`} onRemove={() => set((d) => ({ ...d, platforms: d.platforms.filter((_, j) => j !== i) }))} onUp={i > 0 ? () => set((d) => ({ ...d, platforms: move(d.platforms, i, -1) })) : undefined} onDown={i < rows.length - 1 ? () => set((d) => ({ ...d, platforms: move(d.platforms, i, 1) })) : undefined}>
          <div className="grid gap-3 sm:grid-cols-[140px_1fr]">
            <SelectField label="Platform" value={p.platform} onChange={(v) => setRow(i, { platform: v as KitPlatform })}>
              {KIT_PLATFORMS.map((k) => (
                <option key={k} value={k}>
                  {PLATFORM_LABEL[k]}
                </option>
              ))}
            </SelectField>
            <TextField label="Handle / channel" value={p.handle} maxLength={80} onChange={(handle) => setRow(i, { handle })} error={e(i, 'handle')} />
          </div>
          <TextField label="Link" value={p.url} placeholder="https://" maxLength={300} onChange={(url) => setRow(i, { url })} error={e(i, 'url')} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatField label="Followers" value={p.followers} onChange={(followers) => setRow(i, { followers })} error={e(i, 'followers')} />
            <StatField label="Avg live viewers" value={p.avgLiveViewers} onChange={(avgLiveViewers) => setRow(i, { avgLiveViewers })} error={e(i, 'avgLiveViewers')} />
            <StatField label="Avg views / video" value={p.avgViewsPerVideo} onChange={(avgViewsPerVideo) => setRow(i, { avgViewsPerVideo })} error={e(i, 'avgViewsPerVideo')} />
            <StatField label="Engagement" suffix="%" value={p.engagementRate} onChange={(engagementRate) => setRow(i, { engagementRate })} error={e(i, 'engagementRate')} />
            <StatField label="Hours / month" value={p.hoursPerMonth} onChange={(hoursPerMonth) => setRow(i, { hoursPerMonth })} error={e(i, 'hoursPerMonth')} />
            <TextField label="As of" type="date" value={p.asOf} onChange={(asOf) => setRow(i, { asOf })} error={e(i, 'asOf')} />
          </div>
        </RowCard>
      ))}
      <AddButton
        disabled={rows.length >= 10}
        onClick={() => set((d) => ({ ...d, platforms: [...d.platforms, { platform: 'twitch', handle: '', url: '', followers: null, avgLiveViewers: null, avgViewsPerVideo: null, engagementRate: null, hoursPerMonth: null, asOf: today() }] }))}
      >
        Add platform
      </AddButton>
    </Section>
  );
}

/* ------------------------------------------------------------------ audience */

function PercentGrid({ title, labels, rows, onChange, error }: { title: string; labels: readonly string[]; rows: { label: string; percent: number | null }[]; onChange: (rows: { label: string; percent: number | null }[]) => void; error?: string }) {
  const value = (l: string) => rows.find((r) => r.label === l)?.percent ?? null;
  const total = rows.reduce((a, r) => a + (r.percent ?? 0), 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="label">{title}</span>
        <span className={cn('label', total > 100.0001 ? 'text-danger' : total > 0 ? 'text-bone-2' : '')}>{total > 0 ? `${Number(total.toFixed(1))}% total` : ''}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {labels.map((l) => (
          <StatField
            key={l}
            label={l}
            suffix="%"
            value={value(l)}
            onChange={(v) => {
              const next = labels.map((x) => ({ label: x, percent: x === l ? v : value(x) })).filter((r) => r.percent !== null);
              onChange(next);
            }}
          />
        ))}
      </div>
      {error && <span className="text-xs text-danger">{error}</span>}
    </div>
  );
}

export function AudienceSection({ data, set, issues }: Props) {
  const a = data.audience;
  const setA = (patch: Partial<MediaKitData['audience']>) => set((d) => ({ ...d, audience: { ...d.audience, ...patch } }));
  const firstIssue = (prefix: string) => [...issues.entries()].find(([k]) => k === prefix || k.startsWith(`${prefix}.`))?.[1];
  return (
    <Section index="04" title="Audience">
      <p className="text-xs text-mute">From your platform analytics (e.g. YouTube Studio → Audience). Each group can’t exceed 100%.</p>
      <PercentGrid title="Age" labels={AGE_BRACKETS} rows={a.age} onChange={(age) => setA({ age: age as MediaKitData['audience']['age'] })} error={firstIssue('audience.age')} />
      <PercentGrid title="Gender" labels={GENDER_LABELS} rows={a.gender} onChange={(gender) => setA({ gender: gender as MediaKitData['audience']['gender'] })} error={firstIssue('audience.gender')} />
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="label">Top countries</span>
          <span className="label">{a.countries.length ? `${Number(a.countries.reduce((s, r) => s + (r.percent ?? 0), 0).toFixed(1))}% total` : ''}</span>
        </div>
        {a.countries.map((c, i) => (
          <div key={i} className="grid grid-cols-[1fr_110px_auto] items-end gap-2">
            <TextField label={`Country ${i + 1}`} value={c.label} maxLength={60} onChange={(label) => setA({ countries: a.countries.map((r, j) => (j === i ? { ...r, label } : r)) })} error={issues.get(`audience.countries.${i}.label`)} />
            <StatField label="Share" suffix="%" value={c.percent} onChange={(percent) => setA({ countries: a.countries.map((r, j) => (j === i ? { ...r, percent } : r)) })} error={issues.get(`audience.countries.${i}.percent`)} />
            <button type="button" aria-label={`Remove country ${i + 1}`} onClick={() => setA({ countries: a.countries.filter((_, j) => j !== i) })} className="mb-1 grid size-8 place-items-center rounded-xs font-mono text-xs text-mute hover:bg-danger/10 hover:text-danger">
              ×
            </button>
          </div>
        ))}
        {firstIssue('audience.countries') && !a.countries.some((_, i) => issues.has(`audience.countries.${i}.label`) || issues.has(`audience.countries.${i}.percent`)) && <span className="text-xs text-danger">{firstIssue('audience.countries')}</span>}
        <AddButton disabled={a.countries.length >= 10} onClick={() => setA({ countries: [...a.countries, { label: '', percent: null }] })}>
          Add country
        </AddButton>
      </div>
      <ListField label="Top interests" value={a.interests} max={12} onChange={(interests) => setA({ interests })} placeholder="FPS, PC hardware, energy drinks" />
      <TextField label="Audience data as of" type="date" value={a.asOf} onChange={(asOf) => setA({ asOf })} error={issues.get('audience.asOf')} className="max-w-48" />
    </Section>
  );
}

/* ------------------------------------------------------------------ content + partnerships */

export function ContentSection({ data, set, issues }: Props) {
  return (
    <Section index="05" title="Content & games">
      <ListField label="Categories and games" value={data.categories} max={16} onChange={(categories) => set((d) => ({ ...d, categories }))} error={issues.get('categories')} placeholder="Valorant, Just Chatting, Coaching" />
    </Section>
  );
}

export function PartnershipsSection({ data, set, issues }: Props) {
  const rows = data.partnerships;
  const setRow = (i: number, patch: Partial<MediaKitData['partnerships'][number]>) => set((d) => ({ ...d, partnerships: d.partnerships.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  const e = (i: number, k: string) => issues.get(`partnerships.${i}.${k}`);
  return (
    <Section index="06" title="Previous partnerships">
      <p className="text-xs text-mute">Brand names as text only — no third-party logos. Only list work that actually happened.</p>
      {rows.map((p, i) => (
        <RowCard key={i} title={p.brand || `Partnership ${i + 1}`} onRemove={() => set((d) => ({ ...d, partnerships: d.partnerships.filter((_, j) => j !== i) }))} onUp={i > 0 ? () => set((d) => ({ ...d, partnerships: move(d.partnerships, i, -1) })) : undefined} onDown={i < rows.length - 1 ? () => set((d) => ({ ...d, partnerships: move(d.partnerships, i, 1) })) : undefined}>
          <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
            <TextField label="Brand" value={p.brand} maxLength={60} onChange={(brand) => setRow(i, { brand })} error={e(i, 'brand')} />
            <StatField label="Year" value={p.year} onChange={(year) => setRow(i, { year: year === null ? null : Math.round(year) })} error={e(i, 'year')} />
          </div>
          <TextField label="Campaign" value={p.campaign} maxLength={100} onChange={(campaign) => setRow(i, { campaign })} error={e(i, 'campaign')} />
          <TextField label="Deliverables" value={p.deliverables} maxLength={200} onChange={(deliverables) => setRow(i, { deliverables })} error={e(i, 'deliverables')} />
          <TextField label="Outcome" value={p.outcome} maxLength={240} placeholder="Only results you can back up" onChange={(outcome) => setRow(i, { outcome })} error={e(i, 'outcome')} />
        </RowCard>
      ))}
      <AddButton disabled={rows.length >= 12} onClick={() => set((d) => ({ ...d, partnerships: [...d.partnerships, { brand: '', campaign: '', deliverables: '', outcome: '', year: null }] }))}>
        Add partnership
      </AddButton>
    </Section>
  );
}

/* ------------------------------------------------------------------ rates */

export function RatesSection({ data, set, issues }: Props) {
  const r = data.rates;
  const setR = (patch: Partial<MediaKitData['rates']>) => set((d) => ({ ...d, rates: { ...d.rates, ...patch } }));
  const e = (k: string) => issues.get(`rates.${k}`);
  return (
    <Section index="07" title="Sponsorships & rate card">
      <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
        <SelectField label="Currency" value={r.currency} onChange={(v) => setR({ currency: v as MediaKitData['rates']['currency'] })}>
          {CURRENCIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </SelectField>
        <ListField label="Open to" value={r.opportunities} max={12} onChange={(opportunities) => setR({ opportunities })} placeholder="Sponsored streams, Integrations, Affiliate codes" />
      </div>
      {r.items.map((it, i) => (
        <RowCard key={i} title={it.deliverable || `Deliverable ${i + 1}`} onRemove={() => setR({ items: r.items.filter((_, j) => j !== i) })} onUp={i > 0 ? () => setR({ items: move(r.items, i, -1) }) : undefined} onDown={i < r.items.length - 1 ? () => setR({ items: move(r.items, i, 1) }) : undefined}>
          <TextField label="Deliverable" value={it.deliverable} maxLength={100} placeholder="Sponsored stream (2 hours)" onChange={(deliverable) => setR({ items: r.items.map((x, j) => (j === i ? { ...x, deliverable } : x)) })} error={e(`items.${i}.deliverable`)} />
          <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
            <SelectField label="Platform" value={it.platform} onChange={(v) => setR({ items: r.items.map((x, j) => (j === i ? { ...x, platform: v as KitPlatform | '' } : x)) })}>
              <option value="">Any</option>
              {KIT_PLATFORMS.map((k) => (
                <option key={k} value={k}>
                  {PLATFORM_LABEL[k]}
                </option>
              ))}
            </SelectField>
            <StatField label={`Price (${r.currency})`} value={it.price} onChange={(price) => setR({ items: r.items.map((x, j) => (j === i ? { ...x, price } : x)) })} error={e(`items.${i}.price`)} />
            <label className="mb-2.5 flex items-center gap-2 text-xs text-bone-2">
              <input type="checkbox" checked={it.from} onChange={(ev) => setR({ items: r.items.map((x, j) => (j === i ? { ...x, from: ev.target.checked } : x)) })} className="accent-[#C6FF3D]" />
              From
            </label>
          </div>
          <TextField label="Notes" value={it.notes} maxLength={160} onChange={(notes) => setR({ items: r.items.map((x, j) => (j === i ? { ...x, notes } : x)) })} error={e(`items.${i}.notes`)} />
        </RowCard>
      ))}
      <AddButton disabled={r.items.length >= 20} onClick={() => setR({ items: [...r.items, { deliverable: '', platform: '', price: null, from: false, notes: '' }] })}>
        Add deliverable
      </AddButton>
      {r.packages.map((p, i) => (
        <RowCard key={i} title={p.name || `Package ${i + 1}`} onRemove={() => setR({ packages: r.packages.filter((_, j) => j !== i) })}>
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <TextField label="Package name" value={p.name} maxLength={60} onChange={(name) => setR({ packages: r.packages.map((x, j) => (j === i ? { ...x, name } : x)) })} error={e(`packages.${i}.name`)} />
            <StatField label={`Price (${r.currency})`} value={p.price} onChange={(price) => setR({ packages: r.packages.map((x, j) => (j === i ? { ...x, price } : x)) })} error={e(`packages.${i}.price`)} />
          </div>
          <TextField label="Includes" value={p.includes} maxLength={300} onChange={(includes) => setR({ packages: r.packages.map((x, j) => (j === i ? { ...x, includes } : x)) })} />
          <TextField label="Notes" value={p.notes} maxLength={160} onChange={(notes) => setR({ packages: r.packages.map((x, j) => (j === i ? { ...x, notes } : x)) })} />
        </RowCard>
      ))}
      <AddButton disabled={r.packages.length >= 6} onClick={() => setR({ packages: [...r.packages, { name: '', includes: '', price: null, notes: '' }] })}>
        Add package
      </AddButton>
      <AreaField label="Terms" value={r.terms} rows={3} maxLength={500} onChange={(terms) => setR({ terms })} error={e('terms')} hint="Payment terms, usage rights, exclusivity" />
    </Section>
  );
}

export function ContactSection({ data, set, issues }: Props) {
  const c = data.contact;
  return (
    <Section index="08" title="Contact">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label="Business email" type="email" value={c.email} maxLength={200} onChange={(email) => set((d) => ({ ...d, contact: { ...d.contact, email } }))} error={issues.get('contact.email')} />
        <TextField label="Business inquiries link" value={c.inquiriesUrl} placeholder="https://" maxLength={300} onChange={(inquiriesUrl) => set((d) => ({ ...d, contact: { ...d.contact, inquiriesUrl } }))} error={issues.get('contact.inquiriesUrl')} />
      </div>
    </Section>
  );
}
