'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { KIND_LABELS, resolveArtboard, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { createHistory, pushHistory, redoHistory, sealHistory, undoHistory } from '@/lib/studio/history';
import { canDeleteLayer, deleteLayer, duplicateLayer, editedLayers, isUserLayerId, moveLayerBy, newLayerId, reorderLayer, setArtboard } from '@/lib/studio/doc-ops';
import { ApiError, api, downscaleImage, errorMessage, getImage, uploadImage as uploadToCloud } from '@/lib/studio/client';
import { exportPdf, triggerDownload } from '@/lib/studio/exporting';
import { putLocalImage, readDraft, writeDraft } from '@/lib/studio/local-store';
import { toolModeForKind, TOOL_MODE_LABEL } from '@/lib/studio/tools';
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
import { AiConcepts, ObsUrl, RealSizesModal, ScreenSetModal } from './tool-panels';
import { Btn, Icon, IconBtn, MicroLabel, Modal, Section, Segmented, Spinner } from './ui';
import { cn } from '@/lib/cn';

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
      if (!img) throw new Error('Image not loaded yet — try again');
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
  const saveLabel: Record<SaveState, string> = { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving…', error: 'Save failed — retrying', local: 'Draft on this device', 'local-full': 'Draft too large for this device' };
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

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-ink text-bone" data-testid="editor" data-save-state={saveState}>
      {/* top bar */}
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-line bg-ink-2 px-2 sm:gap-2">
        <Link href={mode === 'cloud' ? '/projects' : '/tools'} className="flex items-center gap-2 rounded-xs px-1.5 py-1 hover:bg-ink-3" aria-label={mode === 'cloud' ? 'Back to projects' : 'Back to tools'}>
          <Icon name="back" size={14} className="text-mute" />
          <KeycapMark size={22} />
        </Link>
        <div className="flex min-w-0 flex-col justify-center">
          <input
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, 80))}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            maxLength={80}
            aria-label="Project name"
            className="h-5 w-[min(28vw,260px)] min-w-0 truncate rounded-xs bg-transparent px-1 text-[13px] font-medium outline-none hover:bg-ink-3 focus:bg-ink-3 focus:ring-1 focus:ring-acid"
          />
          <span className={cn('flex items-center gap-1 px-1 font-mono text-[9px] uppercase tracking-[0.12em]', saveState === 'error' ? 'text-danger' : saveState === 'dirty' || saveState === 'saving' ? 'text-warn' : 'text-mute')} title={saveError || undefined} data-testid="save-state">
            {saveState === 'saving' && <Spinner className="size-2" />}
            {saveLabel[saveState]}
            <span className="hidden text-mute-2 md:inline">· {KIND_LABELS[template.kind]}</span>
          </span>
        </div>
        <div className="ml-1 flex items-center border-l border-line pl-1 sm:ml-2 sm:pl-2">
          <IconBtn icon="undo" label="Undo (⌘Z)" onClick={undo} disabled={!hist.past.length} data-testid="undo" />
          <IconBtn icon="redo" label="Redo (⇧⌘Z)" onClick={redo} disabled={!hist.future.length} data-testid="redo" />
        </div>
        {template.artboards.length > 1 && !documentMode && (
          <div className="ml-1 hidden w-[min(30vw,300px)] md:block" data-testid="artboard-switcher">
            <Segmented value={artboard.id} options={template.artboards.map((a) => ({ value: a.id, label: a.aspect || a.label, title: a.label }))} onChange={(id) => { setSelectedId(null); setHist((h) => pushHistory(h, setArtboard(h.present, id))); setFitSignal((s) => s + 1); }} />
          </div>
        )}
        <div className="flex-1" />
        <div className="hidden items-center lg:flex">
          <IconBtn icon="minus" label="Zoom out (⌘−)" onClick={() => setZoom((z) => Math.max(0.05, z / 1.25))} />
          <button type="button" onClick={() => setFitSignal((s) => s + 1)} className="h-7 w-12 rounded-xs font-mono text-[10.5px] tabular-nums text-bone-2 hover:bg-ink-4" title="Fit to screen (⌘0)">
            {Math.round(zoom * 100)}%
          </button>
          <IconBtn icon="plus" label="Zoom in (⌘+)" onClick={() => setZoom((z) => Math.min(4, z * 1.25))} />
        </div>
        <IconBtn icon="guides" label={showGuides ? 'Hide guides' : 'Show guides'} active={showGuides} onClick={() => setShowGuides((g) => !g)} className="max-sm:hidden" />
        <IconBtn icon="eye" label={preview ? 'Exit preview' : 'Preview'} active={preview} onClick={() => { setPreview((p) => !p); setSelectedId(null); }} data-testid="preview-toggle" />
        {toolMode === 'thumbnail' && <Btn className="max-md:hidden" onClick={() => setModal('sizes')}><Icon name="monitor" size={12} /> Real sizes</Btn>}
        {toolMode === 'stream-screen' && <Btn className="max-md:hidden" onClick={() => setModal('set')}><Icon name="grid" size={12} /> Matching set</Btn>}
        {watermark && (
          <Btn variant="secondary" className="border-acid/60 text-acid" onClick={openPaywall} data-testid="unlock">
            <Icon name="lock" size={12} /> Unlock
          </Btn>
        )}
        <ExportMenu template={template} doc={doc} brand={resolveBrand} toolMode={toolMode} signedIn={signedIn} ensureSaved={ensureSaved} onPaywall={openPaywall} needSignIn={needSignIn} projectId={projectId} />
      </header>

      <div className="flex min-h-0 flex-1">
        {/* left panel */}
        <aside className="hidden w-[272px] shrink-0 flex-col border-r border-line bg-ink-2 md:flex">
          <div className="flex h-9 shrink-0 items-center gap-1 border-b border-line px-2">
            {(['fields', 'layers', 'add'] as LeftTab[]).map((t) => (
              <button key={t} type="button" onClick={() => setLeftTab(t)} className={cn('flex h-7 flex-1 items-center justify-center gap-1.5 rounded-xs font-mono text-[10px] uppercase tracking-[0.12em]', leftTab === t ? 'bg-ink-4 text-acid' : 'text-mute hover:text-bone')} data-tab={t}>
                <Icon name={t === 'fields' ? 'sliders' : t === 'layers' ? 'layers' : 'plus'} size={12} />
                {t}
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
          {!hydrated && <div className="absolute inset-0 grid place-items-center bg-ink/70"><Spinner className="text-acid" /></div>}
        </main>

        {/* right panel */}
        <aside className="hidden w-[288px] shrink-0 flex-col border-l border-line bg-ink-2 md:flex">
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{propsPanel ?? toolPanel}</div>
        </aside>
      </div>

      {/* mobile: bottom sheet + tab bar */}
      {mobilePanel && (
        <div className="max-h-[46dvh] shrink-0 overflow-y-auto border-t border-line bg-ink-2 md:hidden" data-testid="mobile-sheet">
          {mobilePanel === 'fields' ? fieldsPanel : mobilePanel === 'layers' ? layersPanel : mobilePanel === 'add' ? addPanel : mobilePanel === 'props' ? (propsPanel ?? <p className="p-3 text-[12px] text-mute">Tap a layer on the canvas to edit it.</p>) : toolPanel}
        </div>
      )}
      <nav className="flex h-12 shrink-0 items-stretch border-t border-line bg-ink-2 md:hidden" aria-label="Editor panels">
        {(
          [
            ['fields', 'sliders', 'Fields'],
            ['layers', 'layers', 'Layers'],
            ['add', 'plus', 'Add'],
            ['props', 'rect', 'Edit'],
            ['tool', 'spark', 'Tool'],
          ] as const
        ).map(([k, icon, label]) => (
          <button key={k} type="button" onClick={() => setMobilePanel((m) => (m === k ? null : k))} className={cn('flex flex-1 flex-col items-center justify-center gap-0.5 font-mono text-[9px] uppercase tracking-[0.1em]', mobilePanel === k ? 'text-acid' : 'text-mute')}>
            <Icon name={icon} size={15} />
            {label}
          </button>
        ))}
      </nav>

      {modal === 'sizes' && <RealSizesModal template={template} doc={doc} brand={resolveBrand} channel={String(values.handle ?? brand.name ?? '')} onClose={() => setModal(null)} />}
      {modal === 'set' && <ScreenSetModal template={template} doc={doc} brand={resolveBrand} change={change} onClose={() => setModal(null)} projectId={projectId} ensureSaved={ensureSaved} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to export your screen set.')} onPaywall={openPaywall} entitled={entitled} />}
      {modal === 'paywall' && (
        <Modal title="Unlock this template" onClose={() => setModal(null)}>
          <div className="flex flex-col gap-4 p-5" data-testid="paywall">
            <p className="text-[13px] leading-relaxed text-bone-2">
              <span className="font-medium text-bone">{template.name}</span> is a premium template. Customize it as much as you like — exports stay watermarked until you own it. Your project is saved and unlocks instantly after purchase.
            </p>
            {unlockProducts.length ? (
              <ul className="flex flex-col gap-1.5">
                {unlockProducts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/products/${p.slug}`} className="flex items-center justify-between rounded-xs border border-line px-3 py-2.5 hover:border-acid">
                      <span className="text-[13px]">{p.name}</span>
                      <span className="font-mono text-[12px] text-acid">{formatPrice(p.priceCents)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[12px] text-mute">This template isn’t on sale right now.</p>
            )}
          </div>
        </Modal>
      )}
      {modal === 'signin' && (
        <Modal title="Sign in to keep going" onClose={() => setModal(null)}>
          <div className="flex flex-col gap-4 p-5" data-testid="signin-prompt">
            <p className="text-[13px] leading-relaxed text-bone-2">{signInReason || 'Sign in to save and export.'} Your draft is kept on this device and moves into your account automatically.</p>
            <a href={signInHref} className="inline-flex h-9 items-center justify-center rounded-xs bg-acid font-mono text-[11px] uppercase tracking-[0.12em] text-acid-ink hover:bg-bone">
              Sign in — it’s free
            </a>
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
        <p className="text-[11px] leading-snug text-mute">
          Page {current} of {pages}. Pick a page in the strip under the canvas; double-click any text to edit it in place.
        </p>
        <Btn variant="primary" onClick={run} disabled={!!busy} data-testid="export-pdf-panel">
          {busy ? <Spinner /> : <Icon name="pages" size={12} />} {busy ? `${busy} ${pages} pages…` : `Export PDF (all ${pages} pages)`}
        </Btn>
        {url && (
          <a href={url} download className="text-[12px] text-bone-2 underline-offset-2 hover:underline">
            Download again
          </a>
        )}
        {error && <p className="text-[11px] text-danger" role="alert">{error}</p>}
      </Section>
      {stats && (
        <Section title="Your numbers">
          <p className="rounded-xs border border-line bg-ink-3 p-2.5 text-[11px] leading-snug text-bone-2">
            Stats and prices start as placeholders (00K, $0,000). Fill them in under Fields → Content with the figures from your own dashboards, and keep the source line current.
          </p>
        </Section>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ right panel when nothing is selected */

function ToolPanel({ template, doc, change, signedIn, toolMode, tier, entitled, needSignIn, openModal, ensureSaved, projectName, onUnlock }: { template: Template; doc: ProjectDocument; change: (d: ProjectDocument) => void; signedIn: boolean; toolMode: ReturnType<typeof toolModeForKind>; tier: 'free' | 'premium'; entitled: boolean; needSignIn: (r: string) => void; openModal: (m: 'sizes' | 'set') => void; ensureSaved: () => Promise<string | null>; projectName: string; onUnlock: () => void }) {
  return (
    <div className="flex flex-col" data-testid="tool-panel">
      <div className="border-b border-line px-3 py-3">
        <MicroLabel className="text-acid">{TOOL_MODE_LABEL[toolMode]}</MicroLabel>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span className="truncate text-[13px] font-medium">{template.name}</span>
          <span className={cn('shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em]', tier === 'free' ? 'bg-ink-4 text-bone-2' : entitled ? 'bg-acid text-ink' : 'border border-acid/50 text-acid')}>{tier === 'free' ? 'Free' : entitled ? 'Owned' : 'Premium'}</span>
        </div>
        {tier === 'premium' && !entitled && (
          <button type="button" onClick={onUnlock} className="mt-2 text-left text-[11px] leading-snug text-mute hover:text-acid">
            Preview is watermarked. Unlock to export clean files →
          </button>
        )}
      </div>
      {toolMode === 'thumbnail' && (
        <>
          <Section title="AI title concepts">
            <AiConcepts template={template} doc={doc} change={change} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to generate AI title concepts.')} />
          </Section>
          <Section title="Check readability">
            <Btn onClick={() => openModal('sizes')}>
              <Icon name="monitor" size={12} /> Preview at real sizes
            </Btn>
            <p className="text-[11px] leading-snug text-mute">See it at home-grid, search, sidebar and mobile sizes next to other videos.</p>
          </Section>
        </>
      )}
      {toolMode === 'stream-screen' && (
        <>
          <Section title="Matching set">
            <Btn variant="primary" onClick={() => openModal('set')} data-testid="open-set">
              <Icon name="grid" size={12} /> Generate matching set
            </Btn>
            <p className="text-[11px] leading-snug text-mute">Starting soon, BRB, intermission, just chatting, ending and offline — one design, six screens.</p>
          </Section>
          <Section title="Live in OBS">
            <ObsUrl kind="screen" ensureSaved={ensureSaved} projectName={projectName} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to get a live OBS URL.')} />
            <p className="text-[11px] leading-snug text-mute">Countdown and socials rotator animate live. Toggle Preview to see them move.</p>
          </Section>
        </>
      )}
      {toolMode === 'closing-card' && (
        <Section title="Closing card">
          <p className="text-[11px] leading-snug text-mute">Switch between 16:9, 9:16 and 1:1 in the top bar. Scrub the timeline to check the entrance animation, then export a WebM from the Export menu.</p>
          <p className="rounded-xs border border-line bg-ink-3 p-2.5 text-[11px] leading-snug text-bone-2">Drop into ChatClipThat or any editor as the last {Math.round((template.artboards[0].durationMs || 6000) / 1000)} seconds of your video.</p>
        </Section>
      )}
      {toolMode === 'overlay' && (
        <Section title="Overlay">
          <p className="text-[11px] leading-snug text-mute">Transparent areas show as a checkerboard. Dashed boxes mark where your webcam and chat sit — keep them clear.</p>
          <ObsUrl kind="overlay" ensureSaved={ensureSaved} projectName={projectName} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to get a live OBS URL.')} />
        </Section>
      )}
      {toolMode === 'widget' && (
        <Section title="Live in OBS">
          <p className="text-[11px] leading-snug text-mute">Widgets run live here: countdowns tick, goals fill and loop animations play. Transparent areas show as a checkerboard.</p>
          <ObsUrl kind="overlay" size={{ w: template.artboards[0].width, h: template.artboards[0].height }} guide="obs-widgets" ensureSaved={ensureSaved} projectName={projectName} signedIn={signedIn} onNeedSignIn={() => needSignIn('Sign in to get a live OBS URL.')} />
        </Section>
      )}
      {toolMode === 'document' && <DocumentPanel template={template} doc={doc} signedIn={signedIn} ensureSaved={ensureSaved} needSignIn={needSignIn} onUnlock={onUnlock} />}
      {toolMode === 'social' && (
        <Section title="Sizes">
          <p className="text-[11px] leading-snug text-mute">Each platform size is its own artboard. Dashed safe areas stay visible on every device. Export all sizes at once from the Export menu.</p>
        </Section>
      )}
      <Section title="Shortcuts" defaultOpen={false}>
        <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[11px] text-mute">
          {[
            ['Undo / redo', '⌘Z / ⇧⌘Z'],
            ['Nudge (×10)', '←↑→↓ (⇧)'],
            ['Duplicate your layer', '⌘D'],
            ['Delete', 'Del'],
            ['Edit text', 'Enter / dbl-click'],
            ['Forward / back', '⌘] / ⌘['],
            ['Zoom / fit', '⌘+ ⌘− / ⌘0'],
            ['Snap off while dragging', 'Alt'],
            ['Deselect', 'Esc'],
          ].map(([a, b]) => (
            <div key={a} className="contents">
              <dt>{a}</dt>
              <dd className="font-mono text-bone-2">{b}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </div>
  );
}
