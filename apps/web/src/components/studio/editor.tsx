'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { KIND_LABELS, resolveArtboard, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { createHistory, pushHistory, redoHistory, sealHistory, undoHistory } from '@/lib/studio/history';
import { canDeleteLayer, deleteLayer, duplicateLayer, editedLayers, isUserLayerId, moveLayerBy, newLayerId, reorderLayer, screenField, setArtboard } from '@/lib/studio/doc-ops';
import { ApiError, api, downscaleImage, errorMessage, getImage, uploadImage as uploadToCloud } from '@/lib/studio/client';
import { exportPdf, triggerDownload } from '@/lib/studio/exporting';
import { putLocalImage, readDraft, writeDraft } from '@/lib/studio/local-store';
import { sentenceCase, toolModeForKind, TOOL_MODE_LABEL } from '@/lib/studio/tools';
import { track } from '@/lib/track';
import { KeycapMark } from '@/components/site/logo';
import { formatPrice } from '@/lib/site';
import { CanvasStage } from './canvas-stage';
import { FieldsPanel } from './fields-panel';
import { LayersPanel } from './layers-panel';
import { AddPanel } from './add-panel';
import { PropertiesPanel } from './properties-panel';
import { ExportMenu } from './export-menu';
import { PageStrip } from './page-strip';
import { Timeline } from './timeline';
import { AiGenerate, ObsUrl, RealSizesModal, ScreenSetModal } from './tool-panels';
import { Btn, Hint, Icon, IconBtn, Modal, Section, Segmented, Spinner } from './ui';
import { cn } from '@/lib/cn';
import { CREDIT_COSTS } from '@/lib/credits';

export interface UnlockProduct {
  slug: string;
  name: string;
  priceCents: number;
}

export interface EditorProps {
  mode: 'cloud' | 'local';
  projectId: string | null;
  initialName: string;
  initialDoc: ProjectDocument;
  template: Template;
  tier: 'free' | 'premium';
  entitled: boolean;
  unlockProducts: UnlockProduct[];
  brand: BrandProfile;
  hasBrand: boolean;
  signedIn: boolean;
  signInHref: string;
}

type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'local' | 'local-full';
type LeftTab = 'fields' | 'layers' | 'add';
type MobilePanel = LeftTab | 'props' | 'tool' | null;

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
};

export function Editor(props: EditorProps) {
  const { mode, projectId, template, tier, entitled, unlockProducts, brand, hasBrand, signedIn, signInHref } = props;
  const toolMode = toolModeForKind(template.kind);
  const [hist, setHist] = useState(() => createHistory(props.initialDoc));
  const doc = hist.present;
  const [name, setName] = useState(props.initialName);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0.5);
  const [fitSignal, setFitSignal] = useState(0);
  const [preview, setPreview] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [leftTab, setLeftTab] = useState<LeftTab>('fields');
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>(null);
  const [modal, setModal] = useState<null | 'sizes' | 'set' | 'paywall' | 'signin'>(null);
  const [signInReason, setSignInReason] = useState('');
  const [time, setTime] = useState<number | undefined>(undefined);
  const [saveState, setSaveState] = useState<SaveState>(mode === 'local' ? 'local' : 'saved');
  const [saveError, setSaveError] = useState('');
  const [hydrated, setHydrated] = useState(mode === 'cloud');

  const resolveBrand = signedIn && hasBrand && doc.brandSync ? brand : null;
  const watermark = tier === 'premium' && !entitled;
  const artboard = template.artboards.find((a) => a.id === doc.artboardId) ?? template.artboards[0];
  const values = useMemo(() => resolveArtboard(template, doc, resolveBrand).values, [template, doc, resolveBrand]);

  /* ---------------------------------------------------------------- history */
  const change = useCallback((next: ProjectDocument, coalesce?: string) => setHist((h) => pushHistory(h, next, { coalesce })), []);
  const seal = useCallback(() => setHist((h) => sealHistory(h)), []);
  const undo = useCallback(() => setHist((h) => undoHistory(h)), []);
  const redo = useCallback(() => setHist((h) => redoHistory(h)), []);

  // selection must exist on the current artboard
  useEffect(() => {
    if (selectedId && !editedLayers(template, doc, doc.artboardId).some((l) => l.id === selectedId)) setSelectedId(null);
  }, [doc, selectedId, template]);

  /* ---------------------------------------------------------------- local draft */
  useEffect(() => {
    if (mode !== 'local') return;
    const draft = readDraft(template.id);
    if (draft) {
      setHist(createHistory({ ...draft.document, templateVersion: template.version }));
      setName(draft.name || props.initialName);
    }
    setHydrated(true);
    track('open_tool', { tool: toolMode, templateId: template.id, anonymous: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (mode !== 'local' || !hydrated) return;
    const t = setTimeout(() => setSaveState(writeDraft(template.id, { name, document: doc, updatedAt: Date.now() }) ? 'local' : 'local-full'), 400);
    return () => clearTimeout(t);
  }, [mode, hydrated, doc, name, template.id]);

  /* ---------------------------------------------------------------- cloud autosave */
  const docRef = useRef(doc);
  const nameRef = useRef(name);
  docRef.current = doc;
  nameRef.current = name;
  const saved = useRef({ doc: props.initialDoc, name: props.initialName });
  const inflight = useRef<Promise<boolean> | null>(null);
  const retries = useRef(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (mode !== 'cloud' || !projectId) return true;
    if (inflight.current) await inflight.current;
    const d = docRef.current;
    const n = nameRef.current.trim() || template.name;
    if (d === saved.current.doc && n === saved.current.name) {
      setSaveState('saved');
      return true;
    }
    setSaveState('saving');
    const p = api(`/api/projects/${projectId}`, { method: 'PATCH', json: { name: n.slice(0, 80), document: d } }).then(
      () => {
        saved.current = { doc: d, name: n };
        retries.current = 0;
        setSaveError('');
        setSaveState(docRef.current === d && (nameRef.current.trim() || template.name) === n ? 'saved' : 'dirty');
        return true;
      },
      (e: unknown) => {
        setSaveState('error');
        setSaveError(errorMessage(e));
        const permanent = e instanceof ApiError && [400, 401, 403, 404, 413].includes(e.status);
        if (!permanent) {
          const delay = Math.min(30_000, 2000 * 2 ** retries.current++);
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => void saveNow(), delay);
        }
        return false;
      },
    );
    inflight.current = p;
    const ok = await p;
    inflight.current = null;
    return ok;
  }, [mode, projectId, template.name]);

  useEffect(() => {
    if (mode !== 'cloud') return;
    if (doc === saved.current.doc && name === saved.current.name) return;
    setSaveState((s) => (s === 'saving' ? s : 'dirty'));
    const t = setTimeout(() => void saveNow(), 1500);
    return () => clearTimeout(t);
  }, [doc, name, mode, saveNow]);

  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      if (mode === 'cloud' && (docRef.current !== saved.current.doc || inflight.current)) {
        e.preventDefault();
        void saveNow();
      }
    };
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [mode, saveNow]);

  const needSignIn = useCallback((reason: string) => {
    setSignInReason(reason);
    setModal('signin');
  }, []);

  /** Make sure the latest document is on the server; returns the project id (null if signed out). */
  const ensureSaved = useCallback(async (): Promise<string | null> => {
    if (mode !== 'cloud' || !projectId) {
      needSignIn('Sign in to save this design to your account and export it.');
      return null;
    }
    await saveNow();
    return projectId;
  }, [mode, projectId, saveNow, needSignIn]);

  const openPaywall = useCallback(() => {
    setModal('paywall');
    track('paywall_shown', { templateId: template.id, where: 'studio' });
  }, [template.id]);

  /* ---------------------------------------------------------------- images */
  const uploadImage = useCallback(
    async (file: File): Promise<string> => {
      if (mode === 'cloud') return (await uploadToCloud(file, 'upload', file.name)).url;
      return putLocalImage(await downscaleImage(file));
    },
    [mode],
  );

  const removeBackground = useCallback(
    async (src: string): Promise<string> => {
      const img = await getImage(src);
      if (!img) throw new Error('The image hasn’t loaded yet. Try again in a moment.');
      if (signedIn) {
        const blob = await (await fetch(img.src)).blob();
        const form = new FormData();
        form.append('image', blob, 'image');
        const res = await fetch('/api/cutout', { method: 'POST', body: form });
        if (res.ok) return ((await res.json()) as { url: string }).url;
        if (res.status !== 501) throw new ApiError(res.status, 'cutout', ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message ?? 'Background removal failed');
      }
      const { segmentPerson } = await import('@/lib/studio/segment');
      const png = await segmentPerson(img);
      const file = new File([png], 'cutout.png', { type: 'image/png' });
      return mode === 'cloud' ? (await uploadToCloud(file, 'cutout', 'cutout.png')).url : putLocalImage(png);
    },
    [mode, signedIn],
  );

  /* ---------------------------------------------------------------- layer actions */
  const del = useCallback(() => {
    if (!selectedId || !canDeleteLayer(template, doc, doc.artboardId, selectedId)) return;
    change(deleteLayer(template, doc, doc.artboardId, selectedId));
    setSelectedId(null);
  }, [selectedId, template, doc, change]);
  const dup = useCallback(() => {
    if (!selectedId || !isUserLayerId(selectedId)) return;
    const id = newLayerId();
    change(duplicateLayer(template, doc, doc.artboardId, selectedId, id));
    setSelectedId(id);
  }, [selectedId, template, doc, change]);

  /* ---------------------------------------------------------------- keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || modal) return;
      const mod = e.metaKey || e.ctrlKey;
      const k = e.key.toLowerCase();
      if (mod && k === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && k === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && k === 's') {
        e.preventDefault();
        void (mode === 'cloud' ? saveNow() : needSignIn('Sign in to save this design to your account.'));
        return;
      }
      if (mod && k === 'd') {
        e.preventDefault();
        dup();
        return;
      }
      if (mod && (k === '=' || k === '+')) {
        e.preventDefault();
        setZoom((z) => Math.min(4, z * 1.25));
        return;
      }
      if (mod && k === '-') {
        e.preventDefault();
        setZoom((z) => Math.max(0.05, z / 1.25));
        return;
      }
      if (mod && k === '0') {
        e.preventDefault();
        setFitSignal((s) => s + 1);
        return;
      }
      if (mod && (k === ']' || k === '[') && selectedId) {
        e.preventDefault();
        change(reorderLayer(template, doc, doc.artboardId, selectedId, k === ']' ? (e.shiftKey ? 'top' : 'up') : e.shiftKey ? 'bottom' : 'down'));
        return;
      }
      if (k === 'escape') {
        setSelectedId(null);
        setEditingId(null);
        return;
      }
      if (!selectedId) return;
      if (k === 'delete' || k === 'backspace') {
        e.preventDefault();
        del();
        return;
      }
      if (k === 'enter') {
        const l = editedLayers(template, doc, doc.artboardId).find((x) => x.id === selectedId);
        if (l?.type === 'text') {
          e.preventDefault();
          setEditingId(selectedId);
        }
        return;
      }
      const step = e.shiftKey ? 10 : 1;
      const d = { arrowleft: [-step, 0], arrowright: [step, 0], arrowup: [0, -step], arrowdown: [0, step] }[k];
      if (d) {
        e.preventDefault();
        change(moveLayerBy(template, doc, doc.artboardId, selectedId, d[0], d[1]), `nudge:${selectedId}`);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, undo, redo, dup, del, selectedId, template, doc, change, mode, saveNow, needSignIn]);

  /* ---------------------------------------------------------------- render */
  const saveLabel: Record<SaveState, string> = { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving…', error: 'Couldn’t save. Retrying', local: 'Draft saved on this device', 'local-full': 'Draft is too large to keep on this device' };
  const animated = artboard.durationMs > 0;
  // widgets always tick in the editor (countdowns, rotators, loop animations); stream screens while previewing
  const live = toolMode === 'widget' || (preview && toolMode === 'stream-screen');
  const documentMode = toolMode === 'document';
  const selectArtboard = (id: string) => {
    if (id === doc.artboardId) return;
    setSelectedId(null);
    setEditingId(null);
    setHist((h) => pushHistory(h, setArtboard(h.present, id)));
    setFitSignal((s) => s + 1);
  };
  const fieldsPanel = <FieldsPanel template={template} doc={doc} brand={brand} hasBrand={hasBrand} signedIn={signedIn} values={values} change={change} seal={seal} uploadImage={uploadImage} />;
  const layersPanel = <LayersPanel template={template} doc={doc} brand={resolveBrand} selectedId={selectedId} onSelect={(id) => { setSelectedId(id); if (id) setMobilePanel((m) => (m ? 'props' : m)); }} change={change} />;
  const addPanel = <AddPanel template={template} doc={doc} change={change} onAdded={setSelectedId} uploadImage={uploadImage} signedIn={signedIn} accent={String(values.accent ?? values.primary ?? brand.colors.primary)} />;
  const propsPanel = selectedId ? (
    <PropertiesPanel template={template} doc={doc} brand={brand} resolveBrand={resolveBrand} layerId={selectedId} change={change} seal={seal} uploadImage={uploadImage} removeBackground={removeBackground} onDelete={del} onDuplicate={dup} />
  ) : null;
  const toolPanel = (
    <ToolPanel
      {...{ template, doc, change, signedIn, toolMode, tier, entitled }}
      needSignIn={needSignIn}
      openModal={(m) => setModal(m)}
      ensureSaved={ensureSaved}
      projectName={name}
      onUnlock={openPaywall}
    />
  );
  const LEFT_TABS: { key: LeftTab; label: string }[] = [
    { key: 'fields', label: 'Fields' },
    { key: 'layers', label: 'Layers' },
    { key: 'add', label: 'Add' },
  ];

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ink text-bone" data-testid="editor" data-save-state={saveState}>
      {/* top bar */}
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-ink-2 px-2 sm:gap-1.5 sm:px-3">
        <Link href={mode === 'cloud' ? '/projects' : '/tools'} className="flex h-8 items-center gap-1.5 rounded-[6px] px-1.5 hover:bg-ink-3" aria-label={mode === 'cloud' ? 'Back to projects' : 'Back to tools'} title={mode === 'cloud' ? 'Back to projects' : 'Back to tools'}>
          <Icon name="back" size={14} className="text-mute" />
          <KeycapMark size={22} />
        </Link>
        <div className="ml-1 flex min-w-0 flex-col justify-center">
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 80))}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            maxLength={80}
            aria-label="Project name"
            className="h-6 w-[min(28vw,280px)] min-w-0 truncate rounded-[4px] bg-transparent px-1 text-[13px] font-semibold outline-none hover:bg-ink-3 focus:bg-ink-3"
          />
          <span className={cn('flex items-center gap-1.5 px-1 text-[12px] leading-4', saveState === 'error' || saveState === 'local-full' ? 'text-danger' : 'text-mute')} title={saveError || undefined} data-testid="save-state">
            {saveState === 'saving' && <Spinner className="size-2.5" />}
            {saveLabel[saveState]}
            <span className="hidden text-mute-2 md:inline">· {sentenceCase(KIND_LABELS[template.kind])}</span>
          </span>
        </div>
        <div className="ml-2 flex items-center">
          <IconBtn icon="undo" label="Undo (⌘Z)" onClick={undo} disabled={!hist.past.length} data-testid="undo" />
          <IconBtn icon="redo" label="Redo (⇧⌘Z)" onClick={redo} disabled={!hist.future.length} data-testid="redo" />
        </div>
        {template.artboards.length > 1 && !documentMode && (
          <div className="ml-2 hidden w-[min(30vw,300px)] md:block" data-testid="artboard-switcher">
            <Segmented value={artboard.id} options={template.artboards.map((a) => ({ value: a.id, label: a.aspect || a.label, title: a.label }))} onChange={(id) => { setSelectedId(null); setHist((h) => pushHistory(h, setArtboard(h.present, id))); setFitSignal((s) => s + 1); }} />
          </div>
        )}
        <div className="flex-1" />
        <div className="hidden items-center lg:flex">
          <IconBtn icon="minus" label="Zoom out (⌘−)" onClick={() => setZoom((z) => Math.max(0.05, z / 1.25))} />
          <button type="button" onClick={() => setFitSignal((s) => s + 1)} className="h-8 w-12 rounded-[6px] text-[12px] tabular-nums text-bone-2 hover:bg-ink-4 hover:text-bone" title="Fit to screen (⌘0)">
            {Math.round(zoom * 100)}%
          </button>
          <IconBtn icon="plus" label="Zoom in (⌘+)" onClick={() => setZoom((z) => Math.min(4, z * 1.25))} />
        </div>
        <IconBtn icon="guides" label={showGuides ? 'Hide guides' : 'Show guides'} active={showGuides} onClick={() => setShowGuides((g) => !g)} className="max-sm:hidden" />
        <IconBtn icon="eye" label={preview ? 'Exit preview' : 'Preview'} active={preview} onClick={() => { setPreview((p) => !p); setSelectedId(null); }} data-testid="preview-toggle" />
        {toolMode === 'thumbnail' && <Btn variant="ghost" className="max-md:hidden" onClick={() => setModal('sizes')}><Icon name="monitor" size={14} /> Preview sizes</Btn>}
        {toolMode === 'stream-screen' && <Btn variant="ghost" className="max-md:hidden" onClick={() => setModal('set')}><Icon name="grid" size={14} /> Matching set</Btn>}
        {watermark && (
          <Btn onClick={openPaywall} data-testid="unlock">
            <Icon name="lock" size={14} /> Unlock
          </Btn>
        )}
        <div className="ml-1">
          <ExportMenu template={template} doc={doc} brand={resolveBrand} toolMode={toolMode} signedIn={signedIn} ensureSaved={ensureSaved} onPaywall={openPaywall} needSignIn={needSignIn} projectId={projectId} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* left panel */}
        <aside className="hidden w-[280px] shrink-0 flex-col border-r border-line bg-ink-2 md:flex">
          <div className="flex h-11 shrink-0 items-center gap-1 px-2" role="tablist" aria-label="Left panel">
            {LEFT_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={leftTab === t.key}
                onClick={() => setLeftTab(t.key)}
                className={cn('h-8 rounded-[6px] px-3 text-[13px] font-medium transition-colors', leftTab === t.key ? 'bg-ink-4 text-bone' : 'text-mute hover:text-bone')}
                data-tab={t.key}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{leftTab === 'fields' ? fieldsPanel : leftTab === 'layers' ? layersPanel : addPanel}</div>
        </aside>

        {/* stage */}
        <main className="relative flex min-w-0 flex-1 flex-col">
          <CanvasStage
            template={template}
            doc={doc}
            brand={resolveBrand}
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              if (id && mobilePanel) setMobilePanel('props');
            }}
            zoom={zoom}
            onZoom={setZoom}
            fitSignal={fitSignal}
            preview={preview}
            showGuides={showGuides}
            watermark={watermark}
            time={time}
            live={live}
            change={change}
            seal={seal}
            editingId={editingId}
            setEditingId={setEditingId}
          />
          {animated && <Timeline durationMs={artboard.durationMs} time={time} setTime={setTime} />}
          {documentMode && <PageStrip template={template} doc={doc} brand={resolveBrand} current={artboard.id} onSelect={selectArtboard} />}
          {!hydrated && <div className="absolute inset-0 grid place-items-center bg-ink/70"><Spinner className="text-bone-2" /></div>}
        </main>

        {/* right panel */}
        <aside className="hidden w-[296px] shrink-0 flex-col border-l border-line bg-ink-2 md:flex">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{propsPanel ?? toolPanel}</div>
        </aside>
      </div>

      {/* mobile: bottom sheet + tab bar */}
      {mobilePanel && (
        <div className="max-h-[46dvh] shrink-0 overflow-y-auto border-t border-line bg-ink-2 md:hidden" data-testid="mobile-sheet">
          {mobilePanel === 'fields' ? fieldsPanel : mobilePanel === 'layers' ? layersPanel : mobilePanel === 'add' ? addPanel : mobilePanel === 'props' ? (propsPanel ?? <Hint className="p-4">Tap a layer on the canvas to edit it.</Hint>) : toolPanel}
        </div>
      )}
      <nav className="flex h-14 shrink-0 items-stretch border-t border-line bg-ink-2 md:hidden" aria-label="Editor panels">
        {(
          [
            ['fields', 'sliders', 'Fields'],
            ['layers', 'layers', 'Layers'],
            ['add', 'plus', 'Add'],
            ['props', 'rect', 'Layer'],
            ['tool', 'more', 'More'],
          ] as const
        ).map(([k, icon, label]) => (
          <button key={k} type="button" aria-pressed={mobilePanel === k} onClick={() => setMobilePanel((m) => (m === k ? null : k))} className={cn('flex flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium', mobilePanel === k ? 'text-bone' : 'text-mute')}>
            <Icon name={icon} size={16} />
            {label}
          </button>
        ))}
      </nav>

      {modal === 'sizes' && <RealSizesModal template={template} doc={doc} brand={resolveBrand} channel={String(values.handle ?? brand.name ?? '')} onClose={() => setModal(null)} />}
      {modal === 'set' && <ScreenSetModal template={template} doc={doc} brand={resolveBrand} change={change} onClose={() => setModal(null)} projectId={projectId} ensureSaved={ensureSaved} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to export your screen set.')} onPaywall={openPaywall} entitled={entitled} />}
      {modal === 'paywall' && (
        <Modal title="Unlock this template" onClose={() => setModal(null)}>
          <div className="flex flex-col gap-4 px-5 pb-5" data-testid="paywall">
            <p className="text-[14px] leading-relaxed text-bone-2">
              <span className="font-medium text-bone">{template.name}</span> is a premium template. You can edit everything, but exports carry a watermark until you own it. Your project stays saved and exports clean as soon as you buy it.
            </p>
            {unlockProducts.length ? (
              <ul className="flex flex-col gap-1">
                {unlockProducts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/products/${p.slug}`} className="flex items-center justify-between gap-3 rounded-[6px] bg-ink-3 px-3 py-2.5 transition-colors hover:bg-ink-4">
                      <span className="text-[14px]">{p.name}</span>
                      <span className="text-[14px] font-semibold tabular-nums">{formatPrice(p.priceCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Hint>This template isn’t for sale right now.</Hint>
            )}
          </div>
        </Modal>
      )}
      {modal === 'signin' && (
        <Modal title="Sign in to continue" onClose={() => setModal(null)}>
          <div className="flex flex-col gap-4 px-5 pb-5" data-testid="signin-prompt">
            <p className="text-[14px] leading-relaxed text-bone-2">{signInReason || 'Sign in to save and export.'} Your draft stays on this device and moves into your account when you sign in.</p>
            <a href={signInHref} className="inline-flex h-10 items-center justify-center rounded-[6px] bg-bone text-[14px] font-semibold text-ink transition-colors hover:bg-bone-2">
              Sign in
            </a>
            <Hint>Accounts are free.</Hint>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ document mode: pages + PDF */

function DocumentPanel({ template, doc, signedIn, ensureSaved, needSignIn, onUnlock }: { template: Template; doc: ProjectDocument; signedIn: boolean; ensureSaved: () => Promise<string | null>; needSignIn: (r: string) => void; onUnlock: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [url, setUrl] = useState('');
  const pages = template.artboards.length;
  const current = template.artboards.findIndex((a) => a.id === doc.artboardId) + 1 || 1;
  const run = async () => {
    if (!signedIn) return needSignIn('Sign in to export a PDF. Free templates export without a watermark.');
    setError('');
    const id = await ensureSaved();
    if (!id) return;
    setBusy('Rendering');
    try {
      const r = await exportPdf(id, (s) => setBusy(s === 'queued' ? 'Queued' : 'Rendering'));
      setUrl(r.downloadUrl!);
      triggerDownload(r.downloadUrl!);
    } catch (e) {
      if (e instanceof ApiError && e.status === 402) onUnlock();
      else setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };
  const stats = template.fields.some((f) => /^stat\d+Value$/.test(f.key) || /price/i.test(f.key));
  return (
    <>
      <Section title="Pages">
        <Hint>
          Page {current} of {pages}. Pick a page in the strip under the canvas. Double-click any text to edit it in place.
        </Hint>
        <Btn onClick={run} disabled={!!busy} data-testid="export-pdf-panel">
          {busy ? <Spinner /> : <Icon name="pages" size={14} />} {busy ? `${busy} ${pages} pages…` : `Export PDF, ${pages} pages`}
        </Btn>
        {url && (
          <a href={url} download className="text-[13px] text-bone-2 underline underline-offset-2 hover:text-bone">
            Download again
          </a>
        )}
        {error && <p className="text-[12px] text-danger" role="alert">{error}</p>}
      </Section>
      {stats && (
        <Section title="Your numbers">
          <Hint>Stats and prices start as placeholders like 00K and $0,000. Replace them in the Fields panel, under Content, with figures from your own dashboards, and keep the source line up to date.</Hint>
        </Section>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ right panel when nothing is selected */

function ToolPanel({ template, doc, change, signedIn, toolMode, tier, entitled, needSignIn, openModal, ensureSaved, projectName, onUnlock }: { template: Template; doc: ProjectDocument; change: (d: ProjectDocument) => void; signedIn: boolean; toolMode: ReturnType<typeof toolModeForKind>; tier: 'free' | 'premium'; entitled: boolean; needSignIn: (r: string) => void; openModal: (m: 'sizes' | 'set') => void; ensureSaved: () => Promise<string | null>; projectName: string; onUnlock: () => void }) {
  const aspects = [...new Set(template.artboards.map((a) => a.aspect).filter(Boolean))];
  const screens = toolMode === 'stream-screen' ? screenField(template)?.options?.map((o) => sentenceCase(o.label)) ?? [] : [];
  return (
    <div className="flex flex-col" data-testid="tool-panel">
      <div className="border-b border-line px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-mute">{TOOL_MODE_LABEL[toolMode]}</span>
          <span className="shrink-0 rounded-[4px] bg-ink-4 px-1.5 py-0.5 text-[11px] font-medium text-bone-2">{tier === 'free' ? 'Free' : entitled ? 'Owned' : 'Premium'}</span>
        </div>
        <div className="mt-1 text-[14px] font-semibold leading-snug">{template.name}</div>
        {tier === 'premium' && !entitled && (
          <p className="mt-2 text-[12px] leading-snug text-mute">
            Exports have a watermark until you own this template.{' '}
            <button type="button" onClick={onUnlock} className="text-bone-2 underline underline-offset-2 hover:text-bone">
              Unlock it
            </button>
          </p>
        )}
      </div>
      {toolMode === 'thumbnail' && (
        <>
          <Section title="AI thumbnail generator">
            <AiGenerate template={template} doc={doc} change={change} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to generate thumbnails with AI.')} />
          </Section>
          <Section title="Readability">
            <Hint>See your thumbnail next to other videos at the sizes YouTube uses on the home page, in search, in the sidebar and on phones.</Hint>
            <Btn onClick={() => openModal('sizes')}>
              <Icon name="monitor" size={14} /> Preview at real sizes
            </Btn>
          </Section>
        </>
      )}
      {toolMode === 'stream-screen' && (
        <>
          <Section title="Matching set">
            <Hint>{screens.length ? `${screens.length} screens from this one design: ${screens.join(', ')}.` : 'Every screen type from this one design.'}</Hint>
            <Btn onClick={() => openModal('set')} data-testid="open-set">
              <Icon name="grid" size={14} /> Open matching set
            </Btn>
          </Section>
          <Section title="OBS browser source">
            <ObsUrl kind="screen" ensureSaved={ensureSaved} projectName={projectName} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to get an OBS URL.')} />
            <Hint>The countdown and socials rotator animate in OBS. Turn on Preview to see them move here.</Hint>
          </Section>
        </>
      )}
      {toolMode === 'closing-card' && (
        <Section title="Closing card">
          <Hint>
            {aspects.length > 1 ? `Switch between ${aspects.join(', ')} in the top bar. ` : ''}Use the timeline under the canvas to check the entrance animation, then export a WebM from the Export menu.
          </Hint>
          <Hint>Put it at the end of your video in ChatClipThat or any video editor. It runs for {Math.round((template.artboards[0].durationMs || 6000) / 1000)} seconds.</Hint>
        </Section>
      )}
      {toolMode === 'overlay' && (
        <Section title="OBS browser source">
          <Hint>Transparent areas show as a checkerboard. Dashed boxes mark where your webcam and chat go, so keep them clear.</Hint>
          <ObsUrl kind="overlay" ensureSaved={ensureSaved} projectName={projectName} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to get an OBS URL.')} />
        </Section>
      )}
      {toolMode === 'widget' && (
        <Section title="OBS browser source">
          <Hint>Widgets run live here: countdowns tick, goals fill and loop animations play. Transparent areas show as a checkerboard.</Hint>
          <ObsUrl kind="overlay" size={{ w: template.artboards[0].width, h: template.artboards[0].height }} guide="obs-widgets" ensureSaved={ensureSaved} projectName={projectName} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to get an OBS URL.')} />
        </Section>
      )}
      {template.artboards.some((ab) => ab.layers.some((l) => l.type === 'widget' && l.widget === 'prompt')) && (
        <Section title="AI chat questions">
          <Hint>
            While you’re live, AI writes fresh questions for your chat. Each batch of 12 uses {CREDIT_COSTS.chat_prompts} AI credit, about 12 an hour. Without credits, the questions you wrote in the design show instead.
          </Hint>
          <Link href="/credits" target="_blank" className="self-start text-[13px] text-bone-2 underline underline-offset-2 hover:text-bone" data-testid="prompt-credits-link">
            Get AI credits
          </Link>
        </Section>
      )}
      {toolMode === 'document' && <DocumentPanel template={template} doc={doc} signedIn={signedIn} ensureSaved={ensureSaved} needSignIn={needSignIn} onUnlock={onUnlock} />}
      {toolMode === 'social' && (
        <Section title="Sizes">
          <Hint>Each platform size is a separate artboard. Switch between them in the top bar, and keep important content inside the dashed safe areas. The Export menu can export every size at once.</Hint>
        </Section>
      )}
      <Section title="Keyboard shortcuts" defaultOpen={false}>
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 text-[12px] text-bone-2">
          {[
            ['Undo, redo', '⌘Z, ⇧⌘Z'],
            ['Nudge (10 px with ⇧)', '←↑→↓'],
            ['Duplicate your layer', '⌘D'],
            ['Delete', 'Del'],
            ['Edit text (or double-click it)', 'Enter'],
            ['Bring forward, send back', '⌘], ⌘['],
            ['Zoom, fit', '⌘+ ⌘−, ⌘0'],
            ['Turn off snapping while dragging', 'Alt'],
            ['Deselect', 'Esc'],
          ].map(([a, b]) => (
            <div key={a} className="contents">
              <dt>{a}</dt>
              <dd className="text-right font-mono text-[11px] text-mute">{b}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
