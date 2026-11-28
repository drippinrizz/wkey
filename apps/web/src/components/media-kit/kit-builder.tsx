'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button, buttonClass } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { MediaKitData, KitSlug } from '@/lib/media-kit/schema';
import { buildKitView } from '@/lib/media-kit/present';
import { kitTheme, type KitBrandInput } from '@/lib/media-kit/theme';
import { StudioBar } from '@/components/widgets/studio-bar';
import { Section, Toggle } from '@/components/widgets/controls';
import { apiFetch, copyText } from '@/components/widgets/api';
import { ensureFontFaces } from '@/components/widgets/live-canvas';
import { KitDocument } from './kit-document';
import { OutreachPanel } from './outreach-panel';
import { TextField } from './fields';
import { AudienceSection, ContactSection, ContentSection, IdentitySection, LayoutSection, PartnershipsSection, PlatformsSection, RatesSection } from './kit-sections';

export interface BuilderKit {
  id: string;
  slug: string;
  published: boolean;
  data: MediaKitData;
  updatedAt: string;
  imageUrl: string | null;
  publicUrl: string;
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'invalid';

export function KitBuilder({ initial, brand, brandImages }: { initial: BuilderKit; brand: KitBrandInput; brandImages: { avatar: string; logo: string } }) {
  const router = useRouter();
  const [kit, setKit] = useState(initial);
  const [data, setDataState] = useState<MediaKitData>(initial.data);
  const [save, setSave] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [tab, setTab] = useState<'preview' | 'outreach'>('preview');
  const [slug, setSlug] = useState(initial.slug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const lastSaved = useRef(JSON.stringify(initial.data));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => ensureFontFaces(), []);

  const set = useCallback((fn: (d: MediaKitData) => MediaKitData) => setDataState((d) => fn(d)), []);

  const validation = useMemo(() => MediaKitData.safeParse(data), [data]);
  const issues = useMemo(() => {
    const m = new Map<string, string>();
    if (!validation.success) for (const i of validation.error.issues) if (!m.has(i.path.join('.'))) m.set(i.path.join('.'), i.message);
    return m;
  }, [validation]);

  const persist = useCallback(
    async (d: MediaKitData) => {
      const snapshot = JSON.stringify(d);
      setSave('saving');
      const res = await apiFetch<{ kit: BuilderKit }>(`/api/media-kits/${initial.id}`, { method: 'PATCH', body: { data: d } });
      if (res.ok) {
        lastSaved.current = snapshot;
        setKit((k) => ({ ...k, updatedAt: res.data.kit.updatedAt, imageUrl: res.data.kit.imageUrl }));
        setSave((cur) => (cur === 'saving' ? 'saved' : cur));
        setSaveError(null);
      } else {
        setSave('error');
        setSaveError(res.error);
      }
    },
    [initial.id],
  );

  useEffect(() => {
    if (JSON.stringify(data) === lastSaved.current) {
      clearTimeout(timer.current);
      setSave((cur) => (cur === 'saving' ? cur : 'saved'));
      return;
    }
    if (!validation.success) {
      setSave('invalid');
      return;
    }
    setSave('dirty');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void persist(validation.data), 800);
    return () => clearTimeout(timer.current);
  }, [data, validation, persist]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save !== 'saved') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [save]);

  const view = useMemo(() => buildKitView(validation.success ? validation.data : initial.data, { updatedAt: new Date(kit.updatedAt), imageUrl: kit.imageUrl }), [validation, initial.data, kit.updatedAt, kit.imageUrl]);
  const theme = useMemo(() => kitTheme(data.layout, brand), [data.layout, brand]);

  const share = async (patch: { slug?: string; published?: boolean }) => {
    setShareBusy(true);
    setSlugError(null);
    const res = await apiFetch<{ kit: BuilderKit }>(`/api/media-kits/${initial.id}`, { method: 'PATCH', body: patch });
    setShareBusy(false);
    if (res.ok) {
      setKit((k) => ({ ...k, slug: res.data.kit.slug, published: res.data.kit.published, publicUrl: res.data.kit.publicUrl, updatedAt: res.data.kit.updatedAt }));
      setSlug(res.data.kit.slug);
    } else setSlugError(res.error);
  };

  const remove = async () => {
    const res = await apiFetch(`/api/media-kits/${initial.id}`, { method: 'DELETE' });
    if (res.ok) {
      router.push('/studio/media-kit');
      router.refresh();
    } else setSaveError(res.error);
  };

  const slugCheck = KitSlug.safeParse(slug);
  const badge = { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving…', error: 'Not saved', invalid: 'Not saved, check fields' }[save];
  const sectionProps = { data, set, issues };

  return (
    <div className="min-h-dvh bg-ink">
      <StudioBar
        active="media-kit"
        crumbs={[{ href: '/studio/media-kit', label: 'Media kits' }, { label: data.title || data.identity.displayName || 'Untitled' }]}
        right={
          <span className={cn('px-2 text-[13px] text-mute', (save === 'error' || save === 'invalid') && 'text-danger')} title={saveError ?? undefined} aria-live="polite">
            {badge}
          </span>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(420px,520px)_minmax(0,1fr)]">
        <aside className="border-line lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:border-r">
          <div className="border-b border-line px-4 py-5 sm:px-6">
            <TextField label="Kit name" hint="Only you see this." value={data.title} maxLength={80} onChange={(title) => set((d) => ({ ...d, title }))} error={issues.get('title')} />
            {save === 'invalid' && <p className="mt-3 text-[13px] text-danger">{issues.size === 1 ? '1 field needs' : `${issues.size} fields need`} fixing before your changes save.</p>}
            {save === 'error' && saveError && (
              <div className="mt-3 flex items-center gap-3">
                <p className="text-[13px] text-danger">Couldn’t save: {saveError}</p>
                <Button size="sm" variant="secondary" onClick={() => validation.success && persist(validation.data)}>
                  Try again
                </Button>
              </div>
            )}
          </div>
          <LayoutSection {...sectionProps} brand={brand} />
          <IdentitySection {...sectionProps} brandImages={brandImages} imageUrl={kit.imageUrl} />
          <PlatformsSection {...sectionProps} />
          <AudienceSection {...sectionProps} />
          <ContentSection {...sectionProps} />
          <PartnershipsSection {...sectionProps} />
          <RatesSection {...sectionProps} />
          <ContactSection {...sectionProps} />
          <Section title="Share and download">
            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-medium text-bone-2">Page address</span>
              <div className="flex gap-2">
                <div className="flex h-10 min-w-0 flex-1 items-center rounded-[6px] border border-line bg-ink-2 pl-3 text-[14px] focus-within:border-bone-2">
                  <span className="shrink-0 text-mute">/kit/</span>
                  <input aria-label="Public address" value={slug} maxLength={40} onChange={(e) => setSlug(e.target.value.toLowerCase())} className="h-full min-w-0 flex-1 bg-transparent pr-3 text-bone outline-none" />
                </div>
                <Button size="md" variant="secondary" disabled={shareBusy || slug === kit.slug || !slugCheck.success} onClick={() => share({ slug })}>
                  Save
                </Button>
              </div>
              {(slugError || (!slugCheck.success && slug !== kit.slug)) && <span className="text-[13px] text-danger">{slugError ?? slugCheck.error?.issues[0]?.message}</span>}
            </div>
            <Toggle checked={kit.published} onChange={(published) => void share({ published })} label="Publish the page" hint="Anyone with the link can see it and download the PDFs." />
            <Toggle checked={data.indexable} onChange={(indexable) => set((d) => ({ ...d, indexable }))} label="Show in search results" hint="Off by default. Search engines are asked not to list the page unless you turn this on." />
            {kit.published && (
              <div className="flex gap-2">
                <input readOnly value={kit.publicUrl} aria-label="Public URL" onFocus={(e) => e.currentTarget.select()} className="h-10 min-w-0 flex-1 rounded-[6px] border border-line bg-ink-2 px-3 font-mono text-[13px] text-bone-2 outline-none focus:border-bone-2" />
                <Button
                  size="md"
                  onClick={async () => {
                    if (await copyText(kit.publicUrl)) {
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }
                  }}
                >
                  {copied ? 'Copied' : 'Copy link'}
                </Button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <a href={`/api/media-kits/${kit.id}/pdf`} target="_blank" rel="noopener" className={buttonClass('secondary', 'sm')}>
                Media kit PDF
              </a>
              <a href={`/api/media-kits/${kit.id}/pdf?variant=rate-card`} target="_blank" rel="noopener" className={buttonClass('secondary', 'sm')}>
                Rate card PDF
              </a>
              {kit.published && (
                <a href={kit.publicUrl} target="_blank" rel="noopener" className={buttonClass('ghost', 'sm')}>
                  Open page
                </a>
              )}
            </div>
            <p className="text-[13px] text-mute">PDFs use your last saved version.</p>
            <div className="pt-2">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-bone-2">Delete this kit and its public page?</span>
                  <Button size="sm" variant="danger" onClick={remove}>
                    Delete kit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>
                  Delete kit
                </Button>
              )}
            </div>
          </Section>
        </aside>

        <main className="min-w-0 p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div role="tablist" aria-label="Right panel" className="flex gap-1 rounded-[6px] bg-ink-2 p-0.5">
              {(['preview', 'outreach'] as const).map((t) => (
                <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('h-8 rounded-[5px] px-3 text-[14px] font-medium transition-colors', tab === t ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}>
                  {t === 'preview' ? 'Preview' : 'Email templates'}
                </button>
              ))}
            </div>
            <span className="hidden text-[13px] text-mute sm:block">{kit.published ? 'Published' : 'Draft. Only you can see it.'}</span>
          </div>
          {tab === 'preview' ? (
            <div className="overflow-hidden rounded-[8px] ring-1 ring-line">
              <KitDocument kit={view} theme={theme} compact />
            </div>
          ) : (
            <div className="max-w-3xl">
              <OutreachPanel kit={view} kitUrl={kit.published ? kit.publicUrl : null} />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
