'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BrandProfile } from '@wkey/templates';
import { Field, Input } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { WIDGET_INFO, WidgetConfig, type LiveData } from '@/lib/widgets/schema';
import { rotatorItems, widgetArtboard, widgetRenderData } from '@/lib/widgets/artboard';
import type { OwnerSource } from '@/lib/widgets/payload';
import { StudioBar } from './studio-bar';
import { LiveCanvas } from './live-canvas';
import { ConfigForm } from './config-forms';
import { StyleForm } from './style-form';
import { SourcePanel } from './source-panel';
import { Section, Segmented, NumberInput } from './controls';
import { apiFetch } from './api';

type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'invalid';
type PreviewBg = 'checker' | 'dark' | 'light';

const BG_CLASS: Record<PreviewBg, string> = { checker: 'checker', dark: 'bg-[#1d2128]', light: 'bg-[#e9e7e1]' };

/** Readable names for validation messages ("target: …" → "Go-live time: …"). */
const FIELD_NAMES: Record<string, string> = {
  target: 'Go-live time',
  startAt: 'Start time',
  timezone: 'Timezone',
  minutes: 'Minutes',
  caption: 'Caption',
  endText: 'Text at zero',
  items: 'Items',
  intervalSec: 'Seconds per item',
  label: 'Label',
  speed: 'Speed',
  separator: 'Separator',
  text: 'Text',
  prefix: 'Prefix',
  fontFamily: 'Font',
  fontWeight: 'Weight',
  fontSize: 'Size',
  textColor: 'Text color',
  accentColor: 'Accent color',
  trackColor: 'Bar track color',
  plateColor: 'Background color',
  letterSpacing: 'Letter spacing',
};

function SaveBadge({ state, error }: { state: SaveState; error: string | null }) {
  const text = { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving…', error: 'Not saved', invalid: 'Not saved, check settings' }[state];
  return (
    <span title={error ?? undefined} className={cn('px-2 text-[13px] text-mute', (state === 'error' || state === 'invalid') && 'text-danger')} aria-live="polite">
      {text}
    </span>
  );
}

function GoalControls({ token, live, target, onLive }: { token: string; live: LiveData; target: number; onLive: (l: LiveData) => void }) {
  const [value, setValue] = useState(live.goalCurrent ?? 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = live.goalCurrent ?? 0;

  const send = async (body: { goalCurrent?: number; goalIncrement?: number }) => {
    setBusy(true);
    setError(null);
    const res = await apiFetch<{ data: LiveData }>(`/api/s/${encodeURIComponent(token)}/data`, { method: 'POST', body });
    setBusy(false);
    if (res.ok) {
      onLive(res.data.data);
      setValue(res.data.data.goalCurrent ?? 0);
    } else setError(res.error);
  };

  return (
    <div className="rounded-[8px] bg-ink-2 p-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold">Goal progress</h2>
          <div className="mt-2 text-3xl font-semibold tabular-nums text-bone">
            {current.toLocaleString('en-US')} <span className="text-mute">of {target.toLocaleString('en-US')}</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[-1, 1, 5, 10].map((n) => (
            <Button key={n} size="sm" variant="secondary" disabled={busy || (n < 0 && current <= 0)} onClick={() => send({ goalIncrement: n })} aria-label={n > 0 ? `Add ${n}` : `Subtract ${Math.abs(n)}`}>
              {n > 0 ? `+${n}` : `−${Math.abs(n)}`}
            </Button>
          ))}
        </div>
      </div>
      <form
        className="mt-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send({ goalCurrent: Math.max(0, Math.round(value)) });
        }}
      >
        <NumberInput value={value} min={0} max={1_000_000_000} onChange={setValue} aria-label="Set goal value" className="max-w-36" />
        <Button type="submit" size="md" variant="secondary" disabled={busy}>
          Set number
        </Button>
        <Button type="button" size="md" variant="ghost" disabled={busy || current === 0} onClick={() => send({ goalCurrent: 0 })}>
          Reset to 0
        </Button>
      </form>
      {error && <p className="mt-2 text-[14px] text-danger">{error}</p>}
      <p className="mt-3 text-[13px] text-mute">You update this number by hand. WKeyClub doesn’t connect to Twitch or YouTube yet, so subs and follows aren’t counted for you.</p>
    </div>
  );
}

export function WidgetBuilder({ initial, brand }: { initial: OwnerSource; brand: BrandProfile | null }) {
  const [source, setSource] = useState(initial);
  const [config, setConfig] = useState<WidgetConfig>(initial.config!);
  const [name, setName] = useState(initial.name);
  const [live, setLive] = useState<LiveData>(initial.live);
  const [save, setSave] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [epoch, setEpoch] = useState(0);
  const [loadedAt, setLoadedAt] = useState(() => Date.now());
  const [bg, setBg] = useState<PreviewBg>('checker');
  const lastSaved = useRef(JSON.stringify({ config: initial.config, name: initial.name }));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const validation = useMemo(() => WidgetConfig.safeParse(config), [config]);
  const issues = validation.success ? [] : validation.error.issues.map((i) => {
    const key = i.path.filter((p) => p !== 'style').join('.');
    return `${FIELD_NAMES[key] ?? (key || 'Settings')}: ${i.message}`;
  });

  const persist = useCallback(async (cfg: WidgetConfig, nm: string) => {
    const snapshot = JSON.stringify({ config: cfg, name: nm });
    setSave('saving');
    const res = await apiFetch<{ source: OwnerSource }>(`/api/sources/${initial.id}`, { method: 'PATCH', body: { config: cfg, name: nm.trim() || 'Untitled widget' } });
    if (res.ok) {
      lastSaved.current = snapshot;
      setSource((s) => ({ ...res.data.source, token: s.token, url: s.url }));
      setSave((cur) => (JSON.stringify({ config: cfg, name: nm }) === snapshot && cur === 'saving' ? 'saved' : cur));
      setSaveError(null);
    } else {
      setSave('error');
      setSaveError(res.error);
    }
  }, [initial.id]);

  // debounced autosave
  useEffect(() => {
    const snapshot = JSON.stringify({ config, name });
    if (snapshot === lastSaved.current) {
      clearTimeout(timer.current);
      setSave((cur) => (cur === 'saving' ? cur : 'saved'));
      return;
    }
    if (!validation.success || !name.trim()) {
      setSave('invalid');
      return;
    }
    setSave('dirty');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void persist(validation.data, name), 700);
    return () => clearTimeout(timer.current);
  }, [config, name, validation, persist]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save === 'dirty' || save === 'saving' || save === 'error') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [save]);

  const artboard = useMemo(() => (validation.success ? widgetArtboard(validation.data, { brand }) : null), [validation, brand]);
  const data = useMemo(() => widgetRenderData(live, loadedAt), [live, loadedAt]);
  const brandItems = useMemo(() => (config.type === 'social-rotator' ? rotatorItems({ ...config, source: 'brand' }, brand) : []), [config, brand]);
  const info = WIDGET_INFO[config.type];
  const size = source.size ?? { width: 0, height: 0 };

  const replay = () => {
    setEpoch((e) => e + 1);
    setLoadedAt(Date.now());
  };

  return (
    <div className="min-h-dvh bg-ink">
      <StudioBar active="widgets" crumbs={[{ href: '/studio/widgets', label: 'Widgets' }, { label: name || 'Untitled' }]} right={<SaveBadge state={save} error={saveError} />} />
      <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[440px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
        {/* preview */}
        <div className="p-4 sm:p-6 lg:col-start-2 lg:row-start-1">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[14px] text-bone-2">
              <span className="font-semibold text-bone">{info.name}</span>
              <span className="ml-2 font-mono text-[13px] text-mute">
                {size.width} × {size.height}
              </span>
            </p>
            <div className="flex items-center gap-2">
              <div className="w-60">
                <Segmented label="Preview background" value={bg} onChange={setBg} options={[{ value: 'checker', label: 'Transparent' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
              </div>
              <Button size="sm" variant="secondary" onClick={replay} title="Restart the preview as if OBS just loaded the source">
                Replay
              </Button>
            </div>
          </div>
          <div className={cn('relative flex aspect-[16/9] max-h-[60vh] w-full items-center justify-center overflow-hidden rounded-[8px]', BG_CLASS[bg])}>
            {artboard ? (
              <LiveCanvas artboard={artboard} data={data} epoch={epoch} className="absolute inset-4 sm:inset-8" label={`${info.name} preview`} />
            ) : (
              <p className="px-6 text-center text-[14px] text-danger">Fix the settings listed on the left to see the preview.</p>
            )}
          </div>
          {config.type === 'goal-bar' && (
            <div className="mt-5">
              <GoalControls token={source.token} live={live} target={config.target} onLive={setLive} />
            </div>
          )}
        </div>

        {/* settings */}
        <aside className="border-t border-line lg:sticky lg:top-14 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:border-r lg:border-t-0">
          <Section title="Settings">
            <Field label="Name" hint="Only you see this." error={!name.trim() ? 'Enter a name' : undefined}>
              <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            </Field>
            <ConfigForm config={config} onChange={setConfig} brandItems={brandItems} />
            {issues.length > 0 && (
              <ul role="alert" className="flex flex-col gap-1 rounded-[6px] bg-danger/10 px-3 py-2 text-[13px] text-danger">
                {issues.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Style">
            <StyleForm style={config.style} onChange={(style) => setConfig({ ...config, style } as WidgetConfig)} brand={brand} usesTrack={config.type === 'goal-bar'} maxFont={config.type === 'countdown' ? 300 : 200} />
          </Section>
          {save === 'error' && saveError && (
            <div className="px-4 py-4 sm:px-6">
              <p className="text-[14px] text-danger">Couldn’t save: {saveError}</p>
              <Button size="sm" variant="secondary" className="mt-2" onClick={() => validation.success && persist(validation.data, name)}>
                Try again
              </Button>
            </div>
          )}
        </aside>

        {/* OBS */}
        <div className="border-t border-line p-4 sm:p-6 lg:col-start-2 lg:row-start-2 lg:border-t-0 lg:pt-4">
          <div className="max-w-2xl">
            <SourcePanel source={source} onChange={setSource} />
          </div>
        </div>
      </div>
    </div>
  );
}
