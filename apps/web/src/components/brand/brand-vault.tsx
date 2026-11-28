'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BrandProfileSchema, KIND_LABELS, SOCIAL_LABELS, SOCIAL_PLATFORMS, STYLES, type BrandProfile, type StyleKey, type Template } from '@wkey/templates';
import { api, errorMessage, uploadImage } from '@/lib/studio/client';
import { ArtboardPreview } from '@/components/studio/artboard-preview';
import { ColorField, FontPicker, ImageInputs, Spinner } from './controls';
import { STYLE_PALETTES } from './palettes';
import { cn } from '@/lib/cn';
import { sentenceCase } from '@/lib/studio/tools';
import { buttonClass } from '@/components/ui/button';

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
    if (!validation.success) return setError('Fix the fields marked in red first.');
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
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
      {/* form */}
      <div className="flex min-w-0 flex-col gap-12" data-testid="brand-form">
        <Block title="Name and logo">
          <div className="grid gap-4 sm:grid-cols-2">
            <Text label="Channel name" value={brand.name} max={60} onChange={(v) => set('name', v)} placeholder="Night Owl" error={fieldErrors.name?.[0]} />
            <Text label="Handle" value={brand.handle} max={40} onChange={(v) => set('handle', v.replace(/^@/, ''))} placeholder="nightowl" prefix="@" error={fieldErrors.handle?.[0]} />
          </div>
          <Text label="Tagline" value={brand.tagline} max={120} onChange={(v) => set('tagline', v)} placeholder="Strategy games, explained" />
          <div className="grid gap-4 sm:grid-cols-2">
            <ImageInputs label="Logo" value={brand.logoUrl} onChange={(v) => set('logoUrl', v)} upload={upload} />
            <ImageInputs label="Avatar" value={brand.avatarUrl} onChange={(v) => set('avatarUrl', v)} upload={upload} round />
          </div>
        </Block>

        <Block title="Colors" intro="Leave a color empty and templates keep their own.">
          <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-5">
            {COLOR_KEYS.map((c) => (
              <div key={c.key} className="flex flex-col gap-1.5">
                <span className="label text-bone-2">{c.label}</span>
                <ColorField label={c.label} value={brand.colors[c.key]} onChange={(v) => set('colors', { ...brand.colors, [c.key]: v })} />
                <span className="text-[12px] text-mute">{c.hint}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2">
            <span className="flex items-center justify-between">
              <span className="label text-bone-2">Start from a style</span>
              <button type="button" onClick={() => set('colors', { primary: '', secondary: '', accent: '', background: '', text: '' })} className="text-[13px] text-mute hover:text-bone">
                Clear colors
              </button>
            </span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {STYLE_PALETTES.map(({ style, colors }) => (
                <button key={style.key} type="button" onClick={() => set('colors', colors)} className="flex flex-col gap-2 rounded-[6px] bg-ink-2 p-2 text-left transition-colors hover:bg-ink-3" title={style.blurb}>
                  <span className="flex h-6 overflow-hidden rounded-[4px]">
                    {[colors.background, colors.primary, colors.accent, colors.text].map((c, i) => (
                      <span key={i} className="flex-1" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="truncate text-[12px] text-bone-2">{sentenceCase(style.name)}</span>
                </button>
              ))}
            </div>
          </div>
        </Block>

        <Block title="Fonts" intro="Leave a font unset and templates keep their own.">
          <div className="grid gap-4 sm:grid-cols-2">
            {(['display', 'body'] as const).map((k) => (
              <div key={k} className="flex flex-col gap-2">
                <span className="label text-bone-2">{k === 'display' ? 'Headline font' : 'Body font'}</span>
                <FontPicker value={brand.fonts[k]} onChange={(v) => set('fonts', { ...brand.fonts, [k]: v })} />
                <div className="truncate rounded-[6px] bg-ink-2 px-3 py-3" style={{ fontFamily: brand.fonts[k] ? `"${brand.fonts[k]}"` : k === 'display' ? 'var(--font-display)' : 'var(--font-sans)', fontSize: k === 'display' ? 30 : 16, lineHeight: 1.15, color: brand.colors.primary || '#F2F2EE' }}>
                  {k === 'display' ? brand.name || 'Going live tonight' : brand.tagline || 'Every Tuesday and Friday from 7pm ET'}
                </div>
              </div>
            ))}
          </div>
        </Block>

        <Block title="Socials and schedule">
          <div className="grid gap-4 sm:grid-cols-2">
            {SOCIAL_PLATFORMS.map((p) => (
              <Text key={p} label={SOCIAL_LABELS[p]} value={brand.socials[p]} max={120} onChange={(v) => set('socials', { ...brand.socials, [p]: v })} placeholder={p === 'website' ? 'yoursite.com' : p === 'discord' ? 'discord.gg/invite' : '@handle'} />
            ))}
          </div>
          <Text label="Schedule" value={brand.schedule} max={200} onChange={(v) => set('schedule', v)} placeholder="Mon, Wed, Fri at 7pm ET" />
        </Block>
      </div>

      {/* mobile: floating save while there are unsaved changes */}
      {dirty && (
        <div className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-between gap-3 rounded-[8px] bg-ink-3 p-2 pl-4 shadow-2xl shadow-black/60 lg:hidden">
          <span className="text-[14px] text-bone-2">Unsaved changes</span>
          <button type="button" onClick={() => void save()} disabled={status === 'saving'} className={buttonClass('primary', 'md')}>
            {status === 'saving' && <Spinner />} Save
          </button>
        </div>
      )}

      {/* live preview + actions */}
      <div className="flex min-w-0 flex-col gap-10 lg:sticky lg:top-24 lg:self-start">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className={cn('text-[14px]', status === 'error' ? 'text-danger' : dirty ? 'text-bone-2' : 'text-mute')} data-testid="brand-status">
            {status === 'saving' ? 'Saving…' : status === 'error' ? error : dirty ? 'Unsaved changes' : status === 'saved' ? 'Saved' : 'All changes saved'}
          </span>
          <button type="button" onClick={() => void save()} disabled={!dirty || status === 'saving'} className={buttonClass('primary', 'md')} data-testid="brand-save">
            {status === 'saving' && <Spinner />} Save brand
          </button>
        </div>

        <section>
          <h2 className="text-lg font-semibold">Preview</h2>
          <p className="mb-4 mt-1 text-[14px] text-mute">Sample templates with your brand filled in. They update as you type.</p>
          {templates.length ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-4" data-testid="brand-previews">
              {templates.map((t) => (
                <figure key={t.id} className={cn('flex flex-col gap-1.5', t.artboards[0].height > t.artboards[0].width && 'row-span-2')}>
                  <ArtboardPreview template={t} doc={null} brand={brand} width={360} className="rounded-[6px]" />
                  <figcaption className="text-[13px] text-mute">{sentenceCase(KIND_LABELS[t.kind])}</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <p className="rounded-[8px] bg-ink-2 p-6 text-[14px] text-mute">Previews show up here once templates are published.</p>
          )}
        </section>

        <section className="rounded-[8px] bg-ink-2 p-5">
          <h2 className="text-lg font-semibold">Generate a starter kit</h2>
          <p className="mt-1 text-[14px] text-bone-2">Pick a style and we’ll add a thumbnail, a stream screen, a closing card and an overlay in that style to your projects, filled in with your brand.</p>
          <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {STYLES.map((s) => (
              <button key={s.key} type="button" onClick={() => setKitStyle(s.key)} aria-pressed={kitStyle === s.key} className={cn('flex flex-col gap-2 rounded-[6px] p-2 text-left transition-colors', kitStyle === s.key ? 'bg-ink-4 text-bone' : 'bg-ink-3 text-bone-2 hover:text-bone')} data-style={s.key}>
                <span className="flex gap-1">
                  {s.swatch.map((c, i) => (
                    <span key={i} className="size-3 rounded-[3px]" style={{ background: c }} />
                  ))}
                </span>
                <span className="truncate text-[12px]">{sentenceCase(s.name)}</span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => void generateKit()} disabled={kitState === 'busy'} className={buttonClass('bone', 'md')} data-testid="generate-kit">
              {kitState === 'busy' && <Spinner />} Generate kit
            </button>
            {kitMsg && <span className={cn('text-[14px]', kitState === 'error' ? 'text-danger' : 'text-bone-2')}>{kitMsg}</span>}
          </div>
        </section>
      </div>
    </div>
  );
}

function Block({ title, intro, children }: { title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        {intro && <p className="mt-1 text-[14px] text-mute">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function Text({ label, value, onChange, max, placeholder, prefix, error }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; prefix?: string; error?: string }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="label text-bone-2">{label}</span>
      <span className={cn('flex h-10 items-center rounded-[6px] border bg-ink-2 focus-within:border-bone-2', error ? 'border-danger' : 'border-line')}>
        {prefix && <span className="pl-3 text-[15px] text-mute">{prefix}</span>}
        <input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn('h-full w-full min-w-0 bg-transparent pr-3 text-[15px] outline-none placeholder:text-mute-2', prefix ? 'pl-1' : 'pl-3')} />
      </span>
      {error && <span className="text-[13px] text-danger">{error}</span>}
    </label>
  );
}
