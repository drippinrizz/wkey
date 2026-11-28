'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BrandProfileSchema, KIND_LABELS, SOCIAL_LABELS, SOCIAL_PLATFORMS, STYLES, type BrandProfile, type StyleKey, type Template } from '@wkey/templates';
import { api, errorMessage, uploadImage } from '@/lib/studio/client';
import { ArtboardPreview } from '@/components/studio/artboard-preview';
import { ColorField, FontPicker, ImageInputs, Spinner } from './controls';
import { STYLE_PALETTES } from './palettes';
import { cn } from '@/lib/cn';

type Status = 'clean' | 'dirty' | 'saving' | 'saved' | 'error';

const COLOR_KEYS: { key: keyof BrandProfile['colors']; label: string; hint: string }[] = [
  { key: 'primary', label: 'Primary', hint: 'Headlines, accents' },
  { key: 'secondary', label: 'Secondary', hint: 'Sub text, details' },
  { key: 'accent', label: 'Accent', hint: 'Highlights, alerts' },
  { key: 'background', label: 'Background', hint: 'Canvas color' },
  { key: 'text', label: 'Text', hint: 'Body copy' },
];

export function BrandVault({ initial, templates }: { initial: BrandProfile; templates: Template[] }) {
  const router = useRouter();
  const [brand, setBrand] = useState<BrandProfile>(initial);
  const [savedJson, setSavedJson] = useState(JSON.stringify(initial));
  const [status, setStatus] = useState<Status>('clean');
  const [error, setError] = useState('');
  const [kitStyle, setKitStyle] = useState<StyleKey>(STYLES[0].key);
  const [kitState, setKitState] = useState<'idle' | 'busy' | 'error'>('idle');
  const [kitMsg, setKitMsg] = useState('');
  const dirty = JSON.stringify(brand) !== savedJson;
  const validation = useMemo(() => BrandProfileSchema.safeParse(brand), [brand]);
  const fieldErrors = validation.success ? {} : (validation.error.flatten().fieldErrors as Record<string, string[] | undefined>);

  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);

  const set = <K extends keyof BrandProfile>(k: K, v: BrandProfile[K]) => {
    setBrand((b) => ({ ...b, [k]: v }));
    setStatus('dirty');
  };

  const save = async () => {
    if (!validation.success) return setError('Fix the highlighted fields first');
    setStatus('saving');
    setError('');
    try {
      const r = await api<{ brand: BrandProfile }>('/api/brand', { method: 'PUT', json: { brand } });
      setBrand(r.brand);
      setSavedJson(JSON.stringify(r.brand));
      setStatus('saved');
      return true;
    } catch (e) {
      setStatus('error');
      setError(errorMessage(e));
      return false;
    }
  };

  const generateKit = async () => {
    setKitState('busy');
    setKitMsg('');
    if (dirty && !(await save())) return setKitState('idle');
    try {
      const r = await api<{ projectIds: string[]; kinds: string[] }>('/api/brand/kit', { method: 'POST', json: { style: kitStyle } });
      setKitMsg(`Created ${r.projectIds.length} projects`);
      router.push('/projects?kit=1');
    } catch (e) {
      setKitState('error');
      setKitMsg(errorMessage(e));
    }
  };

  const upload = async (file: File) => (await uploadImage(file, 'brand', file.name)).url;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* form */}
      <div className="flex min-w-0 flex-col gap-10" data-testid="brand-form">
        <Block index="01" title="Identity">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text label="Creator / channel name" value={brand.name} max={60} onChange={(v) => set('name', v)} placeholder="Night Owl" error={fieldErrors.name?.[0]} />
            <Text label="Handle" value={brand.handle} max={40} onChange={(v) => set('handle', v.replace(/^@/, ''))} placeholder="nightowl" prefix="@" error={fieldErrors.handle?.[0]} />
          </div>
          <Text label="Tagline" value={brand.tagline} max={120} onChange={(v) => set('tagline', v)} placeholder="Strategy games, explained." />
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageInputs label="Logo" value={brand.logoUrl} onChange={(v) => set('logoUrl', v)} upload={upload} />
            <ImageInputs label="Avatar" value={brand.avatarUrl} onChange={(v) => set('avatarUrl', v)} upload={upload} round />
          </div>
        </Block>

        <Block index="02" title="Colors">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {COLOR_KEYS.map((c) => (
              <div key={c.key} className="flex flex-col gap-1.5">
                <span className="label">{c.label}</span>
                <ColorField value={brand.colors[c.key]} onChange={(v) => set('colors', { ...brand.colors, [c.key]: v })} />
                <span className="text-[11px] text-mute-2">{c.hint}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <span className="label flex items-center justify-between">One-click palettes<button type="button" onClick={() => set('colors', { primary: '', secondary: '', accent: '', background: '', text: '' })} className="text-mute hover:text-acid">Clear all</button></span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {STYLE_PALETTES.map(({ style, colors }) => (
                <button key={style.key} type="button" onClick={() => set('colors', colors)} className="group flex flex-col gap-1.5 rounded-xs border border-line p-2 text-left transition-colors hover:border-acid" title={style.blurb}>
                  <span className="flex h-6 overflow-hidden rounded-[2px]">
                    {[colors.background, colors.primary, colors.accent, colors.text].map((c, i) => (
                      <span key={i} className="flex-1" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.1em] text-mute group-hover:text-bone">{style.name}</span>
                </button>
              ))}
            </div>
          </div>
        </Block>

        <Block index="03" title="Type">
          <div className="grid gap-4 sm:grid-cols-2">
            {(['display', 'body'] as const).map((k) => (
              <div key={k} className="flex flex-col gap-2">
                <span className="label">{k === 'display' ? 'Display — headlines' : 'Body — details'}</span>
                <FontPicker value={brand.fonts[k]} onChange={(v) => set('fonts', { ...brand.fonts, [k]: v })} />
                <div className="truncate rounded-xs border border-line bg-ink-2 px-3 py-3" style={{ fontFamily: brand.fonts[k] ? `"${brand.fonts[k]}"` : k === 'display' ? 'var(--font-display)' : 'var(--font-sans)', fontSize: k === 'display' ? 34 : 16, lineHeight: 1.1, color: brand.colors.primary || '#F2F2EE' }}>
                  {k === 'display' ? (brand.name || 'Going live tonight').toUpperCase() : brand.tagline || 'Every Tuesday and Friday from 7pm ET.'}
                </div>
              </div>
            ))}
          </div>
        </Block>

        <Block index="04" title="Socials & schedule">
          <div className="grid gap-3 sm:grid-cols-2">
            {SOCIAL_PLATFORMS.map((p) => (
              <Text key={p} label={SOCIAL_LABELS[p]} value={brand.socials[p]} max={120} onChange={(v) => set('socials', { ...brand.socials, [p]: v })} placeholder={p === 'website' ? 'yoursite.com' : p === 'discord' ? 'discord.gg/invite' : '@handle'} />
            ))}
          </div>
          <Text label="Schedule" value={brand.schedule} max={200} onChange={(v) => set('schedule', v)} placeholder="MON / WED / FRI — 7PM ET" />
        </Block>
      </div>

      {/* mobile: floating save while there are unsaved changes */}
      {dirty && (
        <div className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-between gap-3 rounded-sm border border-line-2 bg-ink-2/95 p-2 pl-3 shadow-2xl backdrop-blur lg:hidden">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-warn">Unsaved changes</span>
          <button type="button" onClick={() => void save()} disabled={status === 'saving'} className="inline-flex h-9 items-center gap-2 rounded-xs bg-acid px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-acid-ink disabled:opacity-50">
            {status === 'saving' && <Spinner />} Save
          </button>
        </div>
      )}

      {/* live preview + actions */}
      <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-ink-2 p-3">
          <span className={cn('font-mono text-[11px] uppercase tracking-[0.12em]', status === 'error' ? 'text-danger' : dirty ? 'text-warn' : 'text-mute')} data-testid="brand-status">
            {status === 'saving' ? 'Saving…' : status === 'error' ? error : dirty ? 'Unsaved changes' : status === 'saved' ? 'Saved — every project uses it' : 'All changes saved'}
          </span>
          <button type="button" onClick={() => void save()} disabled={!dirty || status === 'saving'} className="inline-flex h-9 items-center gap-2 rounded-xs bg-acid px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-acid-ink hover:bg-bone disabled:opacity-40" data-testid="brand-save">
            {status === 'saving' && <Spinner />} Save brand
          </button>
        </div>

        <div>
          <div className="label mb-3 flex items-center justify-between">
            <span>
              <span className="text-acid">[ live ]</span> Define once, generate everything
            </span>
          </div>
          {templates.length ? (
            <div className="grid grid-cols-2 gap-2" data-testid="brand-previews">
              {templates.map((t) => (
                <figure key={t.id} className={cn('flex flex-col gap-1.5', t.artboards[0].height > t.artboards[0].width && 'row-span-2')}>
                  <ArtboardPreview template={t} doc={null} brand={brand} width={360} className="rounded-xs border border-line" />
                  <figcaption className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-mute">{KIND_LABELS[t.kind]}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="rounded-xs border border-dashed border-line-2 p-6 text-sm text-mute">Templates appear here once the catalog is published.</p>
          )}
        </div>

        <div className="rounded-sm border border-line bg-ink-2 p-4">
          <div className="display text-3xl">Generate my kit</div>
          <p className="mt-2 text-sm text-mute">Pick a style. We create a thumbnail, stream screens, a closing card and an overlay in it — already wearing your brand.</p>
          <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {STYLES.map((s) => (
              <button key={s.key} type="button" onClick={() => setKitStyle(s.key)} aria-pressed={kitStyle === s.key} className={cn('flex flex-col gap-1.5 rounded-xs border p-2 text-left transition-colors', kitStyle === s.key ? 'border-acid bg-acid/5' : 'border-line hover:border-line-2')} data-style={s.key}>
                <span className="flex gap-0.5">
                  {s.swatch.map((c, i) => (
                    <span key={i} className="size-3 rounded-[2px]" style={{ background: c }} />
                  ))}
                </span>
                <span className="truncate font-mono text-[9.5px] uppercase tracking-[0.1em]">{s.name}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void generateKit()} disabled={kitState === 'busy'} className="inline-flex h-10 items-center gap-2 rounded-xs border border-bone bg-bone px-4 font-mono text-[11px] uppercase tracking-[0.12em] text-ink hover:border-acid hover:bg-acid disabled:opacity-50" data-testid="generate-kit">
              {kitState === 'busy' && <Spinner />} Generate my kit
            </button>
            {kitMsg && <span className={cn('text-sm', kitState === 'error' ? 'text-danger' : 'text-ok')}>{kitMsg}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

function Block({ index, title, children }: { index: string; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div className="label flex items-center gap-3 border-b border-line pb-3">
        <span className="text-acid">[ {index} ]</span>
        <span className="text-bone-2">{title}</span>
      </div>
      {children}
    </section>
  );
}

function Text({ label, value, onChange, max, placeholder, prefix, error }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; prefix?: string; error?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="label">{label}</span>
      <span className={cn('flex h-10 items-center rounded-xs border bg-ink-2 focus-within:border-acid', error ? 'border-danger' : 'border-line')}>
        {prefix && <span className="pl-3 font-mono text-sm text-mute">{prefix}</span>}
        <input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-full w-full min-w-0 bg-transparent px-3 text-sm outline-none placeholder:text-mute-2" />
      </span>
      {error && <span className="text-xs text-danger">{error}</span>}
    </label>
  );
}
