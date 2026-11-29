'use client';
/**
 * /buddy — the owner's control room: dress the buddy, give it a personality, point it at your chat,
 * grab the OBS URL, and poke it live (test chat, "say this on stream", mic). The preview is the
 * real rig running the real mind in free demo mode, so what you poke here is what OBS shows.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';
import { QUIP_PACE } from '@/lib/credits';
import {
  BUDDY_ACCESSORIES,
  BUDDY_BODIES,
  BUDDY_PERSONALITIES,
  BUDDY_SIZE,
  BuddyConfig,
  modelFor,
  type OwnerBuddy,
} from '@/lib/buddy/schema';
import { BuddyStage } from './stage';
import { homeForGameplay } from '@/lib/buddy/placement';
import { useBuddyMind } from './use-buddy-mind';
import { ColorField, Range, Section, Segmented, Toggle } from './controls';

type SaveState = 'saved' | 'dirty' | 'saving' | 'error' | 'invalid';

async function api<T>(url: string, init?: { method?: string; body?: unknown }): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  try {
    const res = await fetch(url, {
      method: init?.method ?? 'GET',
      headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const body = (await res.json().catch(() => ({}))) as { error?: { message?: string } } & T;
    if (!res.ok) return { ok: false, error: body?.error?.message ?? 'Something went wrong', status: res.status };
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: 'Network error', status: 0 };
  }
}

/* ------------------------------------------------------------------ speech recognition shim */

interface SpeechResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Recognizer {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

function makeRecognizer(): Recognizer | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return null;
  const r = new Ctor();
  r.continuous = true;
  r.interimResults = false;
  r.lang = 'en-US';
  return r;
}

/* ------------------------------------------------------------------ builder */

const QUICK_POKES = [
  { label: 'LUL', text: 'LUL that was hilarious' },
  { label: 'POG', text: 'POGGERS LETS GOOO' },
  { label: 'hi', text: 'hi everyone!' },
  { label: '❤️', text: 'this stream is so cute ❤️' },
  { label: 'rip', text: 'rip that run, unlucky' },
];

export function BuddyBuilder({ initial, balance }: { initial: OwnerBuddy; balance: number }) {
  const [config, setConfig] = useState<BuddyConfig>(initial.config);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [url, setUrl] = useState(initial.url);
  const [save, setSave] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [camCopy, setCamCopy] = useState('');
  const [poke, setPoke] = useState('');
  const [sayText, setSayText] = useState('');
  const [sayState, setSayState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const [micOn, setMicOn] = useState(false);
  const [micSupported, setMicSupported] = useState(true);
  const lastSaved = useRef(JSON.stringify({ config: initial.config, enabled: initial.enabled }));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pokeSeq = useRef(0);

  const validation = useMemo(() => BuddyConfig.safeParse(config), [config]);

  // demo mind: reflexes are identical to the stream; the brain is simulated for free
  const mind = useBuddyMind({
    preferredCorner: homeForGameplay(config.gameplaySide),
    buddyName: config.buddyName,
    brainEnabled: false,
    quipsPerHour: config.quipsPerHour,
    personality: config.personality,
  });
  const mindRef = useRef(mind);
  mindRef.current = mind;

  const set = (patch: Partial<BuddyConfig>) => setConfig((c) => ({ ...c, ...patch }));
  const setLook = (patch: Partial<BuddyConfig['look']>) => setConfig((c) => ({ ...c, look: { ...c.look, ...patch } }));
  function chooseBody(body: string) {
    const before = modelFor(config.look.body), after = modelFor(body);
    const defaultPalette = config.look.color === before?.color && config.look.accent === before?.accent;
    setLook(after && defaultPalette ? { body, color:after.color, accent:after.accent } : { body });
  }

  const persist = useCallback(async (cfg: BuddyConfig, on: boolean) => {
    const snapshot = JSON.stringify({ config: cfg, enabled: on });
    setSave('saving');
    const res = await api<{ buddy: OwnerBuddy }>(`/api/buddy`, { method: 'PATCH', body: { config: cfg, enabled: on } });
    if (res.ok) {
      lastSaved.current = snapshot;
      setSave((cur) => (JSON.stringify({ config: cfg, enabled: on }) === snapshot && cur === 'saving' ? 'saved' : cur));
      setSaveError(null);
    } else {
      setSave('error');
      setSaveError(res.error);
    }
  }, []);

  // debounced autosave
  useEffect(() => {
    const snapshot = JSON.stringify({ config, enabled });
    if (snapshot === lastSaved.current) {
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
    timer.current = setTimeout(() => void persist(validation.data, enabled), 700);
    return () => clearTimeout(timer.current);
  }, [config, enabled, validation, persist]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save === 'dirty' || save === 'saving' || save === 'error') e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [save]);

  const sendPoke = (text: string) => {
    const t = text.trim();
    if (!t) return;
    pokeSeq.current += 1;
    mindRef.current.onChat({ user: `you${pokeSeq.current % 2 ? '' : '_again'}`, text: t, at: Date.now() });
  };

  const sayOnStream = async () => {
    const t = sayText.trim();
    if (!t) return;
    setSayState('busy');
    const res = await api(`/api/buddy/live`, { method: 'POST', body: { say: t } });
    if (res.ok) {
      setSayState('sent');
      setSayText('');
      mindRef.current.speak({ say: t, mood: 'happy' });
      setTimeout(() => setSayState('idle'), 2000);
    } else setSayState('error');
  };

  // mic: speech recognition → POST heard lines (batched per result)
  const recognizer = useRef<Recognizer | null>(null);
  useEffect(() => {
    if (!micOn) {
      recognizer.current?.stop();
      recognizer.current = null;
      return;
    }
    const r = makeRecognizer();
    if (!r) {
      setMicSupported(false);
      setMicOn(false);
      return;
    }
    recognizer.current = r;
    r.onresult = (e) => {
      const lines: string[] = [];
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const t = res[0].transcript.trim();
          if (t.length > 2) lines.push(t.slice(0, 200));
        }
      }
      if (lines.length) {
        void api(`/api/buddy/live`, { method: 'POST', body: { heard: lines } });
        mindRef.current.onHeard();
      }
    };
    r.onend = () => {
      // Chrome stops recognition after silence; keep listening while the toggle is on
      if (recognizer.current === r) {
        try {
          r.start();
        } catch {
          /* tab lost mic */
        }
      }
    };
    r.onerror = () => {};
    try {
      r.start();
    } catch {
      setMicOn(false);
    }
    return () => {
      if (recognizer.current === r) recognizer.current = null;
      r.onend = null;
      r.stop();
    };
  }, [micOn]);

  const rotate = async () => {
    const res = await api<{ url: string }>(`/api/buddy/rotate`, { method: 'POST' });
    if (res.ok) setUrl(res.data.url);
  };

  const copyUrl = async () => {
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const saveBadge = { saved: 'Saved', dirty: 'Unsaved changes', saving: 'Saving…', error: 'Not saved', invalid: 'Not saved, check settings' }[save];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[420px_minmax(0,1fr)]">
      {/* settings */}
      <aside className="border-t border-line lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:overflow-y-auto lg:border-r lg:border-t-0">
        <div className="flex items-center justify-between px-4 pt-4 sm:px-6">
          <h1 className="text-lg font-bold">Your buddy</h1>
          <span className={cn('text-[13px] text-mute', (save === 'error' || save === 'invalid') && 'text-danger')} aria-live="polite" title={saveError ?? undefined}>
            {saveBadge}
          </span>
        </div>

        <Section title="Who it is">
          <Field label="Name" hint="Chat can talk to it by name — that's when it answers back.">
            <Input value={config.buddyName} maxLength={24} onChange={(e) => set({ buddyName: e.target.value })} data-testid="buddy-name" />
          </Field>
          <div className="flex flex-col gap-2">
            <span className="text-[13px] font-semibold text-bone-2">Personality</span>
            {BUDDY_PERSONALITIES.map((p) => (
              <button
                key={p.value}
                type="button"
                aria-pressed={config.personality === p.value}
                onClick={() => set({ personality: p.value })}
                className={cn('rounded-[8px] px-3 py-2.5 text-left transition-colors', config.personality === p.value ? 'bg-ink-4' : 'bg-ink-2 hover:bg-ink-3')}
              >
                <span className="block text-[14px] font-semibold">{p.label}</span>
                <span className="block text-[13px] text-mute">{p.blurb}</span>
              </button>
            ))}
          </div>
          <Field label="Quirks" hint="Optional. A few words the AI leans into — “terrified of creepers”, “thinks it's the real streamer”.">
            <Textarea value={config.quirks} maxLength={200} rows={2} onChange={(e) => set({ quirks: e.target.value })} />
          </Field>
        </Section>

        <Section title="The look">
          <Segmented label="Body" value={config.look.body} onChange={chooseBody} options={BUDDY_BODIES.map((b) => ({ value: b.value, label: b.label }))} />
          <Segmented label="Game is on the buddy’s" value={config.gameplaySide ?? 'right'} onChange={(gameplaySide) => setConfig(c=>({...c,gameplaySide}))} options={[{value:'left',label:'Left'},{value:'right',label:'Right'}]} />
          <p className="text-[13px] text-mute">For desktop mouse tracking, add the <a className="underline" href="/buddies/wkey-pointer.lua" download>WKeyClub pointer script</a> in OBS under Tools → Scripts, then select your buddy source and display.</p>
          <div className="grid grid-cols-2 gap-3">
            <ColorField label="Color" value={config.look.color} onChange={(color) => setLook({ color: color.slice(0, 7) })} />
            <ColorField label="Accent" value={config.look.accent} onChange={(accent) => setLook({ accent: accent.slice(0, 7) })} />
          </div>
          <Segmented label="Accessory" value={config.look.accessory} onChange={(accessory) => setLook({ accessory })} options={BUDDY_ACCESSORIES.map((a) => ({ value: a.value, label: a.label }))} />
          {modelFor(config.look.body)?.puppeteer &&
            <Toggle label="Puppeteer’s hand" checked={!!config.look.puppeteerHand} onChange={puppeteerHand=>setLook({puppeteerHand})} hint="Show the wrist and hand operating the paper bag from underneath." />}
        </Section>

        <Section title="What it watches">
          <Field label="Twitch channel" hint="The buddy listens to this channel’s public chat and events through the WKeyClub API.">
            <Input value={config.channel} maxLength={25} placeholder="yourchannel" spellCheck={false} onChange={(e) => set({ channel: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} data-testid="buddy-channel" />
          </Field>
          <div>
            <Button size="sm" variant="secondary" onClick={async () => {
              const res = await api<{ url:string; key:string }>('/api/buddy/cam-key');
              try {
                if (!res.ok) throw new Error();
                await navigator.clipboard.writeText(JSON.stringify(res.data));
                setCamCopy('Copied CAM connection');
              } catch { setCamCopy('Couldn’t copy CAM connection'); }
            }}>Copy CAM connection</Button>
            <p className="mt-1 text-[13px] text-mute" role="status">{camCopy || 'Private connection for the computer running your CAM model.'}</p>
          </div>
        </Section>

        <Section title="The brain">
          <Toggle
            checked={config.brain}
            onChange={(brain) => set({ brain })}
            label="AI quips"
            hint="Off, the buddy still reacts to everything — it just doesn't talk."
          />
          {config.brain && (
            <>
              <Range label="Chattiness" value={config.quipsPerHour} min={QUIP_PACE.min} max={QUIP_PACE.max} onChange={(quipsPerHour) => set({ quipsPerHour: Math.round(quipsPerHour) })} unit=" quips/hour max" />
              <p className="text-[13px] text-mute">
                Each quip costs 1 credit. You have <span className="tabular-nums text-bone-2">{balance.toLocaleString('en-US')}</span> credits —{' '}
                <Link href="/credits" target="_blank" className="text-bone-2 underline underline-offset-2 hover:text-bone">
                  get more
                </Link>
                . Mentions by name answer first; out of credits it keeps vibing silently.
              </p>
            </>
          )}
        </Section>

        <Section title="On stream now">
          <div className="flex gap-2">
            <Input value={sayText} maxLength={200} placeholder="Make it say something…" onChange={(e) => setSayText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void sayOnStream()} />
            <Button size="md" variant="secondary" disabled={sayState === 'busy' || !sayText.trim()} onClick={() => void sayOnStream()}>
              {sayState === 'sent' ? 'Sent' : 'Say it'}
            </Button>
          </div>
          {sayState === 'error' && <p className="text-[13px] text-danger">Couldn’t send that. Try again.</p>}
          <Toggle
            checked={micOn}
            onChange={setMicOn}
            label="Hear my mic"
            hint={micSupported ? 'Keep this tab open while live; what you say reaches the buddy in a few seconds.' : 'Speech recognition needs Chrome or Edge.'}
          />
          <Toggle checked={enabled} onChange={setEnabled} label="Buddy enabled" hint="Off, the OBS source renders nothing." />
        </Section>

        <Section title="Add to OBS">
          <div className="flex items-center gap-1.5">
            <Input readOnly value={url} onFocus={(e) => e.target.select()} aria-label="OBS browser source URL" data-testid="obs-url" className="font-mono text-[13px]" />
            <Button size="md" variant="secondary" onClick={() => void copyUrl()}>
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
          <ol className="list-decimal space-y-1 pl-5 text-[13px] text-bone-2">
            <li>In OBS, add a <span className="font-semibold">Browser</span> source to your scene.</li>
            {modelFor(config.look.body)?.stageArea==='source' ? <>
              <li>Paste the URL and match the browser width and height to your OBS canvas.</li>
              <li>Choose Transform → Fit to Screen so the jelly can move between all four game corners.</li>
            </> : <>
              <li>Paste the URL. Set the size to {BUDDY_SIZE.width} × {BUDDY_SIZE.height}.</li>
              <li>Place the source in a corner of your scene.</li>
            </>}
          </ol>
          <button type="button" onClick={() => void rotate()} className="self-start text-[13px] text-mute underline underline-offset-2 hover:text-bone">
            Reset the URL (the old one stops working)
          </button>
        </Section>
      </aside>

      {/* preview */}
      <div className="p-4 sm:p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] text-bone-2">
            <span className="font-semibold text-bone">Live preview</span>
            <span className="ml-2 text-mute">Exactly what OBS shows — poke it.</span>
          </p>
            <Link href="/buddy/motion" className="text-sm text-bone-2 underline underline-offset-4">Open motion studio</Link>
        </div>
        <div className="checker relative flex aspect-[16/10] max-h-[62vh] w-full items-end justify-center overflow-hidden rounded-[8px]">
          <div className="relative h-full py-4" style={{ aspectRatio: `${BUDDY_SIZE.width} / ${BUDDY_SIZE.height}` }}>
            <BuddyStage config={validation.success ? validation.data : config} state={mind.state} bursts={mind.bursts} />
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold text-bone-2">Pretend to be chat:</span>
          {QUICK_POKES.map((p) => (
            <Button key={p.label} size="sm" variant="secondary" onClick={() => sendPoke(p.text)}>
              {p.label}
            </Button>
          ))}
          <form
            className="flex min-w-56 flex-1 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendPoke(poke);
              setPoke('');
            }}
          >
            <Input value={poke} maxLength={200} placeholder={`Try “${config.buddyName} are you alive?”`} onChange={(e) => setPoke(e.target.value)} aria-label="Pretend chat message" />
            <Button type="submit" size="md" variant="secondary" disabled={!poke.trim()}>
              Send
            </Button>
          </form>
        </div>
        <p className="mt-2 text-[13px] text-mute">
          Reflexes (poses, bursts, waving, falling asleep) are free and run in the preview too. AI quips only run on stream, so the preview never spends credits — mentions here strike the thinking pose instead.
        </p>
      </div>
    </div>
  );
}
