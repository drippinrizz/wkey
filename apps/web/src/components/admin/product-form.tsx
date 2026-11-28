'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { STYLES, TOOL_ROUTES } from '@wkey/templates';
import { cn } from '@/lib/cn';
import { buttonClass } from '@/components/ui/button';
import { centsToDollarInput, parseDollars, PRODUCT_KINDS, SEO_HINTS, SLUG_RE } from '@/server/admin/validation';
import { AdminApiError, adminFetch, errorText } from './api';
import { CharCount, CheckList, FormField, IconBtn, LightMarkdown, ListEditor, Notice, Toggle, inputCls, slugify } from './fields';
import { ProductFiles, type FileRow } from './product-files';
import { humanize, money, pct } from './format';

export interface ProductFormValue {
  id?: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categoryId: string | null;
  kind: (typeof PRODUCT_KINDS)[number];
  style: string | null;
  priceCents: number;
  compareAtCents: number | null;
  status: 'draft' | 'published' | 'archived';
  featured: boolean;
  sort: number;
  platforms: string[];
  included: string[];
  media: { url: string; alt: string; kind: 'image' | 'video' }[];
  tool: string | null;
  installGuide: string | null;
  licenseType: 'standard' | 'extended';
  membershipIncluded: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  templateIds: string[];
  bundleProductIds: string[];
  publishedAt?: string | Date | null;
}

export interface ProductFormProps {
  initial: ProductFormValue | null;
  categories: { id: string; name: string }[];
  templates: { id: string; name: string; kind: string; tier: string; status: string }[];
  products: { id: string; name: string; slug: string; kind: string; priceCents: number; status: string }[];
  files?: FileRow[];
}

const PLATFORMS = ['twitch', 'youtube', 'kick', 'tiktok', 'x', 'instagram', 'discord', 'obs', 'streamlabs'];
const PLATFORM_LABEL: Record<string, string> = { twitch: 'Twitch', youtube: 'YouTube', kick: 'Kick', tiktok: 'TikTok', x: 'X', instagram: 'Instagram', discord: 'Discord', obs: 'OBS', streamlabs: 'Streamlabs' };
const GUIDES = ['obs-browser-source', 'obs-overlay', 'obs-stream-screens', 'obs-widgets', 'streamlabs', 'twitch-panels'];

const EMPTY: ProductFormValue = {
  slug: '', name: '', tagline: '', description: '', categoryId: null, kind: 'template_pack', style: null, priceCents: 0, compareAtCents: null, status: 'draft',
  featured: false, sort: 0, platforms: [], included: [], media: [], tool: null, installGuide: null, licenseType: 'standard', membershipIncluded: true,
  seoTitle: null, seoDescription: null, templateIds: [], bundleProductIds: [],
};

export function ProductForm({ initial, categories, templates, products, files }: ProductFormProps) {
  const router = useRouter();
  const isNew = !initial?.id;
  const [v, setV] = useState<ProductFormValue>(initial ?? EMPTY);
  const [price, setPrice] = useState(centsToDollarInput(v.priceCents));
  const [compareAt, setCompareAt] = useState(centsToDollarInput(v.compareAtCents));
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const set = <K extends keyof ProductFormValue>(k: K, val: ProductFormValue[K]) => setV((s) => ({ ...s, [k]: val }));

  const priceCents = parseDollars(price);
  const compareCents = parseDollars(compareAt);
  const bundleOptions = products.filter((p) => p.kind !== 'bundle' && p.id !== v.id);
  const bundleSum = useMemo(() => bundleOptions.filter((p) => v.bundleProductIds.includes(p.id)).reduce((a, p) => a + p.priceCents, 0), [bundleOptions, v.bundleProductIds]);
  const slugOk = SLUG_RE.test(v.slug);

  const onName = (name: string) => setV((s) => ({ ...s, name, slug: slugTouched ? s.slug : slugify(name) }));

  const addPreviews = () => {
    const have = new Set(v.media.map((m) => m.url));
    const add = v.templateIds.map((t) => ({ url: `/previews/${t}.webp`, alt: `${v.name || 'Product'}: ${templates.find((x) => x.id === t)?.name ?? t}`, kind: 'image' as const })).filter((m) => !have.has(m.url));
    set('media', [...v.media, ...add]);
  };

  async function save() {
    setMsg(null);
    const local: Record<string, string[]> = {};
    if (priceCents === null || Number.isNaN(priceCents)) local.priceCents = ['Enter a price like 19 or 19.99. Use 0 for free.'];
    if (compareCents !== null && Number.isNaN(compareCents)) local.compareAtCents = ['Enter an amount like 29.00, or leave it blank'];
    if (Object.keys(local).length) {
      setErrors(local);
      setMsg({ tone: 'error', text: 'Fix the highlighted fields' });
      return;
    }
    const payload = {
      ...v,
      priceCents: priceCents as number,
      compareAtCents: compareCents,
      categoryId: v.categoryId || null,
      style: v.style || null,
      tool: v.tool || null,
      installGuide: v.installGuide || null,
      bundleProductIds: v.kind === 'bundle' ? v.bundleProductIds : [],
      media: v.media.filter((m) => m.url.trim()),
    };
    delete (payload as { id?: string }).id;
    delete (payload as { publishedAt?: unknown }).publishedAt;
    setBusy('save');
    try {
      if (isNew) {
        const r = await adminFetch<{ id: string }>('/api/admin/products', 'POST', payload);
        router.push(`/admin/products/${r.id}?created=1`);
      } else {
        await adminFetch(`/api/admin/products/${v.id}`, 'PUT', payload);
        setErrors({});
        setMsg({ tone: 'ok', text: 'Saved' });
        router.refresh();
      }
    } catch (e) {
      if (e instanceof AdminApiError) setErrors(e.fieldErrors);
      setMsg({ tone: 'error', text: errorText(e) });
    } finally {
      setBusy(null);
    }
  }

  async function duplicate() {
    setBusy('dup');
    try {
      const r = await adminFetch<{ id: string }>(`/api/admin/products/${v.id}/duplicate`, 'POST');
      router.push(`/admin/products/${r.id}?duplicated=1`);
    } catch (e) {
      setMsg({ tone: 'error', text: errorText(e) });
      setBusy(null);
    }
  }

  async function remove() {
    if (!confirm(`Delete "${v.name}" permanently? Products that have orders can’t be deleted. Archive them instead.`)) return;
    setBusy('del');
    try {
      await adminFetch(`/api/admin/products/${v.id}`, 'DELETE');
      router.push('/admin/products');
      router.refresh();
    } catch (e) {
      setMsg({ tone: 'error', text: errorText(e) });
      setBusy(null);
    }
  }

  const e = (k: string) => errors[k];
  const discount = priceCents !== null && compareCents && !Number.isNaN(priceCents) && compareCents > priceCents ? 1 - priceCents / compareCents : null;

  return (
    <form
      onSubmit={(ev) => {
        ev.preventDefault();
        void save();
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* ---------------- main column */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Basics">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Name" htmlFor="p-name" error={e('name')}>
                <input id="p-name" value={v.name} onChange={(x) => onName(x.target.value)} className={cn(inputCls, 'h-9')} maxLength={120} required />
              </FormField>
              <FormField label="Slug" htmlFor="p-slug" error={e('slug') ?? (v.slug && !slugOk ? 'Use lowercase letters, numbers and single dashes' : undefined)} hint={`/products/${v.slug || '…'}`}>
                <input
                  id="p-slug"
                  value={v.slug}
                  onChange={(x) => {
                    setSlugTouched(true);
                    set('slug', x.target.value.toLowerCase());
                  }}
                  className={cn(inputCls, 'h-9 font-mono', v.slug && !slugOk && 'border-danger')}
                  maxLength={80}
                />
              </FormField>
              <FormField label="Tagline" htmlFor="p-tagline" className="sm:col-span-2" error={e('tagline')} right={<CharCount value={v.tagline} ideal={120} max={200} />}>
                <input id="p-tagline" value={v.tagline} onChange={(x) => set('tagline', x.target.value)} className={cn(inputCls, 'h-9')} maxLength={200} />
              </FormField>
              <FormField
                label="Description"
                htmlFor="p-desc"
                className="sm:col-span-2"
                error={e('description')}
                hint="Light markdown: a blank line starts a paragraph. **bold**, *italic*, - list item, ## heading."
                right={
                  <button type="button" onClick={() => setPreview((p) => !p)} className="text-[13px] font-medium text-bone-2 hover:text-bone">
                    {preview ? 'Edit' : 'Preview'}
                  </button>
                }
              >
                {preview ? (
                  <div className="min-h-40 rounded-[6px] border border-line bg-ink px-4 py-2">{v.description ? <LightMarkdown source={v.description} /> : <span className="text-mute">Nothing yet</span>}</div>
                ) : (
                  <textarea id="p-desc" value={v.description} onChange={(x) => set('description', x.target.value)} className={cn(inputCls, 'min-h-40 py-2 leading-relaxed')} />
                )}
              </FormField>
            </div>
          </Card>

          <Card title="Templates unlocked" meta={`${v.templateIds.length} selected`}>
            <CheckList
              options={templates.map((t) => ({ value: t.id, label: t.name, sub: `${humanize(t.kind)}, ${t.tier}${t.status !== 'published' ? `, ${t.status}` : ''}` }))}
              value={v.templateIds}
              onChange={(ids) => set('templateIds', ids)}
              placeholder="Filter templates…"
              empty="No templates yet. Publish one under Templates."
            />
            {e('templateIds') && <p className="mt-2 text-[12px] text-danger">{e('templateIds')!.join(', ')}</p>}
            <p className="mt-2 text-[12px] text-mute">Owners of this product can export these templates without the watermark. Draft templates stay hidden from the studio until published.</p>
          </Card>

          {v.kind === 'bundle' && (
            <Card title="Bundle contents" meta={`${v.bundleProductIds.length} products`}>
              <CheckList
                options={bundleOptions.map((p) => ({ value: p.id, label: p.name, sub: `${p.priceCents ? money(p.priceCents) : 'Free'}${p.status !== 'published' ? `, ${p.status}` : ''}` }))}
                value={v.bundleProductIds}
                onChange={(ids) => set('bundleProductIds', ids)}
                placeholder="Filter products…"
              />
              {e('bundleProductIds') && <p className="mt-2 text-[12px] text-danger">{e('bundleProductIds')!.join(', ')}</p>}
              <div className="mt-4 grid grid-cols-3 gap-3 text-[13px] tabular-nums">
                <div>
                  <div className="text-mute">Sum of parts</div>
                  <div className="mt-1 text-bone">{money(bundleSum)}</div>
                </div>
                <div>
                  <div className="text-mute">Bundle price</div>
                  <div className="mt-1 text-bone">{priceCents !== null && !Number.isNaN(priceCents) ? money(priceCents) : '–'}</div>
                </div>
                <div>
                  <div className="text-mute">Customer saves</div>
                  <div className={cn('mt-1', bundleSum && priceCents !== null && priceCents < bundleSum ? 'text-bone' : 'text-warn')}>
                    {bundleSum && priceCents !== null && !Number.isNaN(priceCents) ? `${money(bundleSum - priceCents)} (${pct(1 - priceCents / bundleSum, 0)})` : '–'}
                  </div>
                </div>
              </div>
              {bundleSum > 0 && compareCents === null && (
                <button type="button" onClick={() => setCompareAt(centsToDollarInput(bundleSum))} className="mt-3 text-[13px] font-medium text-bone-2 underline underline-offset-4 hover:text-bone">
                  Use the sum of parts as the compare-at price
                </button>
              )}
            </Card>
          )}

          <Card
            title="Media"
            meta="The first image is the card cover"
            actions={
              <button type="button" onClick={addPreviews} disabled={!v.templateIds.length} className="text-[13px] font-medium text-bone-2 hover:text-bone disabled:opacity-40">
                Use template previews
              </button>
            }
          >
            {v.media.length > 0 && (
              <ul className="mb-3 flex flex-col gap-2">
                {v.media.map((m, i) => (
                  <li key={i} className="flex items-start gap-3 rounded-[6px] bg-ink-3 p-2">
                    <div className="checker grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-[4px]">
                      {m.kind === 'image' && m.url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={m.url} alt="" className="h-full w-full object-cover" onError={(ev) => ((ev.target as HTMLImageElement).style.opacity = '0')} />
                      ) : (
                        <span className="text-[12px] text-mute">{m.kind === 'video' ? 'Video' : 'No image'}</span>
                      )}
                    </div>
                    <div className="grid min-w-0 flex-1 gap-1.5 sm:grid-cols-[1fr_1fr_90px]">
                      <input value={m.url} onChange={(x) => set('media', v.media.map((y, k) => (k === i ? { ...y, url: x.target.value } : y)))} placeholder="/previews/… or https://" aria-label="Media URL" className={cn(inputCls, 'h-8 font-mono text-[12px]', e(`media`) && 'border-danger')} />
                      <input value={m.alt} onChange={(x) => set('media', v.media.map((y, k) => (k === i ? { ...y, alt: x.target.value } : y)))} placeholder="Alt text" aria-label="Alt text" className={cn(inputCls, 'h-8')} />
                      <select value={m.kind} onChange={(x) => set('media', v.media.map((y, k) => (k === i ? { ...y, kind: x.target.value as 'image' | 'video' } : y)))} aria-label="Media kind" className={cn(inputCls, 'h-8')}>
                        <option value="image">Image</option>
                        <option value="video">Video</option>
                      </select>
                    </div>
                    <div className="flex shrink-0 flex-col">
                      <IconBtn label="Move up" disabled={i === 0} onClick={() => set('media', swap(v.media, i, i - 1))}>↑</IconBtn>
                      <IconBtn label="Move down" disabled={i === v.media.length - 1} onClick={() => set('media', swap(v.media, i, i + 1))}>↓</IconBtn>
                      <IconBtn label="Remove" danger onClick={() => set('media', v.media.filter((_, k) => k !== i))}>×</IconBtn>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {e('media') && <p className="mb-2 text-[12px] text-danger">{e('media')!.join(', ')}. Use a site path starting with / or an https:// URL.</p>}
            <button type="button" onClick={() => set('media', [...v.media, { url: '', alt: '', kind: 'image' }])} className={buttonClass('secondary', 'sm')}>
              Add media
            </button>
          </Card>

          <Card title="What’s included" meta="Shown as a list on the product page">
            <ListEditor value={v.included} onChange={(x) => set('included', x)} placeholder="e.g. 6 stream screens (1080p + 4K)" />
          </Card>

          {!isNew && v.id && <ProductFiles productId={v.id} initial={files ?? []} />}

          <Card title="SEO">
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
              <FormField label="SEO title" htmlFor="p-seot" error={e('seoTitle')} hint={`Uses the product name if blank. Aim for ${SEO_HINTS.title.ideal} characters or fewer.`} right={<CharCount value={v.seoTitle ?? ''} ideal={SEO_HINTS.title.ideal} max={SEO_HINTS.title.max} />}>
                <input id="p-seot" value={v.seoTitle ?? ''} onChange={(x) => set('seoTitle', x.target.value)} className={cn(inputCls, 'h-9')} maxLength={120} placeholder={v.name} />
              </FormField>
              <FormField label="SEO description" htmlFor="p-seod" error={e('seoDescription')} hint={`Uses the tagline if blank. Aim for ${SEO_HINTS.description.ideal} characters or fewer.`} right={<CharCount value={v.seoDescription ?? ''} ideal={SEO_HINTS.description.ideal} max={SEO_HINTS.description.max} />}>
                <textarea id="p-seod" value={v.seoDescription ?? ''} onChange={(x) => set('seoDescription', x.target.value)} className={cn(inputCls, 'min-h-20 py-2')} maxLength={320} placeholder={v.tagline} />
              </FormField>
              <div className="rounded-[6px] bg-ink px-3 py-2.5">
                <div className="mb-1.5 text-[12px] text-mute">Search result preview</div>
                <div className="truncate text-[15px] text-[#8ab4f8]">{(v.seoTitle || v.name || 'Product name') + ' · WKeyClub'}</div>
                <div className="truncate font-mono text-[12px] text-mute">wkeyclub.com/products/{v.slug || '…'}</div>
                <div className="line-clamp-2 text-[12px] text-bone-2">{v.seoDescription || v.tagline || 'Description…'}</div>
              </div>
            </div>
          </Card>
        </div>

        {/* ---------------- side column */}
        <div className="flex min-w-0 flex-col gap-5">
          <Card title="Status">
            <div className="grid gap-4">
              <div className="grid grid-cols-3 gap-1 rounded-[6px] border border-line p-1" role="radiogroup" aria-label="Status">
                {(['draft', 'published', 'archived'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={v.status === s}
                    onClick={() => set('status', s)}
                    className={cn('h-8 rounded-[4px] text-[13px] font-medium', v.status === s ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}
                  >
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>
              {e('status') && <span className="text-[12px] text-danger">{e('status')}</span>}
              <div className="text-[13px] text-mute">
                {v.publishedAt ? `First published ${new Date(v.publishedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC` : 'Not published yet. Publishing records the first publish date.'}
              </div>
              <div className="flex items-center justify-between gap-3">
                <Toggle checked={v.featured} onChange={(x) => set('featured', x)} label="Featured" />
                <label className="flex items-center gap-2">
                  <span className="text-[13px] font-medium text-bone-2">Sort</span>
                  <input type="number" value={v.sort} onChange={(x) => set('sort', parseInt(x.target.value || '0', 10) || 0)} className={cn(inputCls, 'h-8 w-20 text-right tabular-nums')} aria-label="Sort" />
                </label>
              </div>
            </div>
          </Card>

          <Card title="Pricing">
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Price (USD)" htmlFor="p-price" error={e('priceCents')} hint={priceCents === 0 ? 'Free. Customers can claim it.' : undefined}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] text-mute">$</span>
                  <input id="p-price" inputMode="decimal" value={price} onChange={(x) => setPrice(x.target.value)} className={cn(inputCls, 'h-9 pl-6 text-right tabular-nums', e('priceCents') && 'border-danger')} placeholder="0.00" />
                </div>
              </FormField>
              <FormField label="Compare-at" htmlFor="p-compare" error={e('compareAtCents')} hint={discount ? `${pct(discount, 0)} off` : 'Optional'}>
                <div className="relative">
                  <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[13px] text-mute">$</span>
                  <input id="p-compare" inputMode="decimal" value={compareAt} onChange={(x) => setCompareAt(x.target.value)} className={cn(inputCls, 'h-9 pl-6 text-right tabular-nums', e('compareAtCents') && 'border-danger')} placeholder="None" />
                </div>
              </FormField>
            </div>
          </Card>

          <Card title="Organization">
            <div className="grid gap-3">
              <FormField label="Category" htmlFor="p-cat" error={e('categoryId')}>
                <select id="p-cat" value={v.categoryId ?? ''} onChange={(x) => set('categoryId', x.target.value || null)} className={cn(inputCls, 'h-9')}>
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Kind" htmlFor="p-kind" error={e('kind')}>
                  <select id="p-kind" value={v.kind} onChange={(x) => set('kind', x.target.value as ProductFormValue['kind'])} className={cn(inputCls, 'h-9')}>
                    {PRODUCT_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {humanize(k)}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Style" htmlFor="p-style" error={e('style')}>
                  <select id="p-style" value={v.style ?? ''} onChange={(x) => set('style', x.target.value || null)} className={cn(inputCls, 'h-9')}>
                    <option value="">None</option>
                    {STYLES.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Opens in tool" htmlFor="p-tool" error={e('tool')}>
                  <select id="p-tool" value={v.tool ?? ''} onChange={(x) => set('tool', x.target.value || null)} className={cn(inputCls, 'h-9')}>
                    <option value="">None</option>
                    {Object.entries(TOOL_ROUTES).map(([k, t]) => (
                      <option key={k} value={k}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Install guide" htmlFor="p-guide" error={e('installGuide')}>
                  <input id="p-guide" list="guide-slugs" value={v.installGuide ?? ''} onChange={(x) => set('installGuide', x.target.value || null)} className={cn(inputCls, 'h-9 font-mono text-[12px]')} placeholder="obs-overlay" />
                  <datalist id="guide-slugs">
                    {GUIDES.map((g) => (
                      <option key={g} value={g} />
                    ))}
                  </datalist>
                </FormField>
              </div>
              <FormField label="Platforms">
                <div className="flex flex-wrap gap-1.5">
                  {[...new Set([...PLATFORMS, ...v.platforms])].map((p) => {
                    const on = v.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={on}
                        onClick={() => set('platforms', on ? v.platforms.filter((x) => x !== p) : [...v.platforms, p])}
                        className={cn('h-7 rounded-[6px] border px-2 text-[13px]', on ? 'border-bone-2 bg-ink-4 text-bone' : 'border-line text-mute hover:text-bone')}
                      >
                        {PLATFORM_LABEL[p] ?? humanize(p)}
                      </button>
                    );
                  })}
                </div>
              </FormField>
            </div>
          </Card>

          <Card title="License">
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-1 rounded-[6px] border border-line p-1">
                {(['standard', 'extended'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => set('licenseType', l)} aria-pressed={v.licenseType === l} className={cn('h-8 rounded-[4px] text-[13px] font-medium', v.licenseType === l ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}>
                    {l === 'standard' ? 'Standard' : 'Extended'}
                  </button>
                ))}
              </div>
              <Toggle checked={v.membershipIncluded} onChange={(x) => set('membershipIncluded', x)} label="Include in membership (not live yet)" />
            </div>
          </Card>
        </div>
      </div>

      {/* ---------------- sticky action bar */}
      <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-ink px-4 py-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <button type="submit" disabled={!!busy} className={buttonClass('primary', 'sm')}>
          {busy === 'save' ? 'Saving…' : isNew ? 'Create product' : 'Save changes'}
        </button>
        {!isNew && (
          <>
            <button type="button" onClick={duplicate} disabled={!!busy} className={buttonClass('secondary', 'sm')}>
              {busy === 'dup' ? 'Duplicating…' : 'Duplicate'}
            </button>
            {v.status === 'published' && (
              <Link href={`/products/${v.slug}`} target="_blank" className={buttonClass('ghost', 'sm')}>
                View in store
              </Link>
            )}
            <button type="button" onClick={remove} disabled={!!busy} className={cn(buttonClass('danger', 'sm'), 'sm:ml-auto')}>
              Delete
            </button>
          </>
        )}
        {msg && (
          <div className="w-full sm:order-last">
            <Notice tone={msg.tone} onClose={() => setMsg(null)}>
              {msg.text}
            </Notice>
          </div>
        )}
      </div>
    </form>
  );
}

function swap<T>(arr: T[], i: number, j: number): T[] {
  const next = [...arr];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export function Card({ title, meta, actions, children }: { title: string; meta?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-[8px] bg-ink-2">
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 pt-3.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <h2 className="text-[15px] font-semibold text-bone">{title}</h2>
          {meta && <span className="text-[13px] text-mute">{meta}</span>}
        </div>
        {actions}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}
