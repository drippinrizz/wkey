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
import { QUIP_PACE, estimateBurn } from '@/lib/credits';
import { BUDDY_PLANS, MS_PER_HOUR, type PlanAccess } from '@/lib/buddy/plans';
import { CHARACTER_VOICES } from '@/lib/buddy/voices';
import {
  BUDDY_ACCESSORIES,
  BUDDY_BODIES,
  BUDDY_PERSONALITIES,
  BUDDY_SIZE,
  BuddyConfig,
  modelFor,
  type OwnerBuddy,
} from '@/lib/buddy/schema';
import { CapturePanel } from './capture-panel';
import { MemoryPanel } from './memory-panel';
import { BuddyRoom } from './buddy-room';
import { DEMO_LINES } from '@/lib/buddy/demo-lines';
import { reflexFor } from '@/lib/buddy/reactions';
import { HOME_CORNERS, homeForGameplay, type HomeCorner } from '@/lib/buddy/placement';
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

/* ------------------------------------------------------------------ builder */

export function BuddyBuilder({ initial, balance, access }: { initial: OwnerBuddy; balance: number; access:PlanAccess }) {
  const [config, setConfig] = useState<BuddyConfig>(initial.config);
  const [enabled, setEnabled] = useState(initial.enabled);
  const [url, setUrl] = useState(initial.url);
  const [save, setSave] = useState<SaveState>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [camCopy, setCamCopy] = useState('');
  const [sessionActive, setSessionActive] = useState(false);
  const [remainingVisualMs, setRemainingVisualMs] = useState(access.remainingMs);
  const [sayText, setSayText] = useState('');
  const [sayState, setSayState] = useState<'idle' | 'busy' | 'sent' | 'error'>('idle');
  const lastSaved = useRef(JSON.stringify({ config: initial.config, enabled: initial.enabled }));
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const pokeSeq = useRef(0);

  const validation = useMemo(() => BuddyConfig.safeParse(config), [config]);

  // demo mind: reflexes are identical to the stream; the brain is simulated for free
  const mind = useBuddyMind({
    preferredCorner: homeForGameplay(config.gameplaySide),
    keepFacingGame: config.keepFacingGame,
    pinnedCorner: config.pinnedCorner,
    buddyName: config.buddyName,
    brainEnabled: config.brain,
    roam: false,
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
    const line = { user: `room_guest_${pokeSeq.current}`, text: t, at: Date.now() };
    mindRef.current.onChat(line);
    const reflex = reflexFor(line, config.buddyName, new Set());
    const reply = reflex && DEMO_LINES[config.personality][reflex.reason];
    if (reflex && reply) {
      if (reflex.mention) mindRef.current.rehearseReply({say:reply, mood:'happy'}, 'room guest');
      else mindRef.current.speak({ say: reply, mood: reflex.mood });
    }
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
  const budget = estimateBurn({quipsPerHour:config.quipsPerHour, hoursPerStream:1, streamsPerWeek:1});
  const starter = budget.packs.find(pack => pack.id === 'starter')!;
  const plan = access.plan ? BUDDY_PLANS[access.plan] : null;

  return (
    <BuddyRoom
      buddyId={initial.id}
      config={config}
      mind={mind}
      saveBadge={saveBadge}
      saveError={!validation.success ? validation.error.issues[0]?.message : saveError}
      sessionActive={sessionActive}
      onPoke={sendPoke}
      panels={{
        look: (
          <Section title="Choose your buddy">
            <div className="room-cast" role="group" aria-label="Buddy body">
              {BUDDY_BODIES.map(body => (
                <button type="button" key={body.value} aria-pressed={modelFor(config.look.body)?.value === body.value} onClick={() => chooseBody(body.value)}>
                  <img src={`/buddies/${body.poster}`} alt="" width={80} height={80} />
                  <span>{body.label}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <ColorField label="Color" value={config.look.color} onChange={(color) => setLook({ color: color.slice(0, 7) })} />
              <ColorField label="Accent" value={config.look.accent} onChange={(accent) => setLook({ accent: accent.slice(0, 7) })} />
            </div>
            <Segmented label="Accessory" value={config.look.accessory} onChange={(accessory) => setLook({ accessory })} options={BUDDY_ACCESSORIES.map((a) => ({ value: a.value, label: a.label }))} />
            {modelFor(config.look.body)?.puppeteer &&
              <Toggle label="Puppeteer’s hand" checked={!!config.look.puppeteerHand} onChange={puppeteerHand=>setLook({puppeteerHand})} hint="Show the wrist and hand operating the paper bag from underneath." />}
          </Section>
        ),
        personality: (<>
          <Section title="Name and personality">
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
          <Section title="The brain">
            <Field label="Character voice" hint={plan ? 'Your buddy speaks through the OBS browser source. You can adjust its volume in the OBS audio mixer.' : 'Spoken replies in OBS are included with monthly buddy plans.'}>
              <audio key={config.look.body} aria-label={'Preview '+(CHARACTER_VOICES[config.look.body] ?? 'buddy')+' voice'} controls preload="none" className="w-full" src={'/buddies/voices/'+encodeURIComponent(config.look.body)+'.mp3'} />
            </Field>
            {plan && <Toggle checked={config.voiceEnabled !== false} onChange={voiceEnabled => set({ voiceEnabled })}
              label="Speak replies in OBS" hint="Turn off to keep replies in speech bubbles only." />}
            <Toggle
              checked={config.brain}
              onChange={(brain) => set({ brain })}
              label="AI quips"
              hint="Turn this on for original AI commentary. Your buddy can still react with expressions when it’s off."
            />
            {config.brain && (
              <>
                <Range label="AI line budget" value={Math.min(config.quipsPerHour,plan?.maxQuips ?? QUIP_PACE.max)} min={QUIP_PACE.min} max={plan?.maxQuips ?? QUIP_PACE.max} onChange={(quipsPerHour) => set({ quipsPerHour: Math.round(quipsPerHour) })} unit=" lines/hour max" />
                {plan ? <p className="text-sm text-mute">AI commentary is included with {plan.name}.</p> : <>
                <p className="text-[13px] text-mute">At this limit, up to {budget.creditsPerStream} credits per hour (${(starter.centsPerHour / 100).toFixed(2)} at Starter pricing). Quiet stretches can use zero.</p>
                <p className="text-[13px] text-mute">
                  Each generated AI line costs 1 credit. You have <span className="tabular-nums text-bone-2">{balance.toLocaleString('en-US')}</span> credits.{' '}
                  <Link href="/credits" target="_blank" className="text-bone-2 underline underline-offset-2 hover:text-bone">
                    Get more credits
                  </Link>
                </p>
                </>}
              </>
            )}
          </Section>
        </>),
        memories: (
          access.memories ? <MemoryPanel enabled={config.memory !== false} setEnabled={memory => set({memory})} /> :
          <Section title="Memories"><p>Remember shared moments across streams with Cohost.</p><Link className="underline" href="/plans">View plans</Link></Section>
        ),
        stream: (<>
          <Section title="What it watches">
            <Link href="/plans" className="text-sm underline">{plan ? plan.name+' · Manage plan' : 'View buddy plans'}</Link>
            {!!plan?.visualHours && <p className="text-sm text-mute">{(remainingVisualMs/MS_PER_HOUR).toLocaleString('en-US',{maximumFractionDigits:2})} of {plan.visualHours} visual hours remaining this cycle</p>}
            <Field label="Twitch channel" hint="The buddy listens to this channel’s public chat and events through the WKeyClub API.">
              <Input value={config.channel} maxLength={25} placeholder="yourchannel" spellCheck={false} onChange={(e) => set({ channel: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '') })} data-testid="buddy-channel" />
            </Field>
            {access.legacy && !plan && <div>
              <Button size="sm" variant="secondary" onClick={async () => {
                const res = await api<{ url:string; key:string }>('/api/buddy/cam-key');
                try {
                  if (!res.ok) throw new Error();
                  await navigator.clipboard.writeText(JSON.stringify(res.data));
                  setCamCopy('Copied CAM connection');
                } catch { setCamCopy('Couldn’t copy CAM connection'); }
              }}>Copy CAM connection</Button>
              <p className="mt-1 text-[13px] text-mute" role="status">{camCopy || 'Private connection for the computer running your CAM model.'}</p>
            </div>}
          </Section>

          <Section title="Overlay placement">
            <label className="flex flex-col gap-1 text-sm">Home corner
              <select value={config.pinnedCorner ?? 'auto'} className="rounded-md bg-ink-3 p-2" onChange={e => set({pinnedCorner:e.target.value === 'auto' ? undefined : e.target.value as HomeCorner})}>
                <option value="auto">Automatic · roam and avoid the HUD</option>
                {HOME_CORNERS.map(corner => <option key={corner} value={corner}>{corner.startsWith('top') ? 'Top' : 'Bottom'} {corner.endsWith('left') ? 'left' : 'right'}</option>)}
              </select>
            </label>
            <p className="text-[13px] text-mute">Picking a corner keeps your buddy there, even during a raid or a big play. Corners are relative to the OBS browser source.</p>
            <div className="grid gap-1">
              <span className="text-sm">Gameplay direction</span>
              <Segmented label="Gameplay direction" value={config.gameplaySide ?? (config.pinnedCorner?.endsWith('right') ? 'left' : 'right')} onChange={gameplaySide => set({gameplaySide})} options={[{value:'left',label:'Left'},{value:'right',label:'Right'}]} />
            </div>
            <Toggle label="Stay turned toward the game" checked={!!config.keepFacingGame} onChange={keepFacingGame => set({keepFacingGame})}
              hint="Hold the watching pose while gameplay is coming in, including during chat replies." />
            <p className="text-[13px] text-mute">For desktop mouse tracking, add the <a className="underline" href="/buddies/wkey-pointer.lua" download>WKeyClub pointer script</a> in OBS under Tools → Scripts, then select your buddy source and display.</p>
          </Section>
          <CapturePanel key={url} canWatch={plan ? remainingVisualMs>0 : access.canWatch} subscribed={!!plan} onVisualUsage={setRemainingVisualMs} onSessionChange={setSessionActive} enabled={enabled} config={config} token={url.split('/').pop()!} onLiveSignal={(s) => mindRef.current.onSignal(s)} />
          <Section title="On stream now">
            <div className="flex gap-2">
              <Input value={sayText} maxLength={200} placeholder="Make it say something…" onChange={(e) => setSayText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void sayOnStream()} />
              <Button size="md" variant="secondary" disabled={sayState === 'busy' || !sayText.trim()} onClick={() => void sayOnStream()}>
                {sayState === 'sent' ? 'Sent' : 'Say on stream'}
              </Button>
            </div>
            {sayState === 'error' && <p className="text-[13px] text-danger">Couldn’t send that. Try again.</p>}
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
              {modelFor(config.look.body)?.stageArea==='source' || config.pinnedCorner ? <>
                <li>Paste the URL and match the browser width and height to your OBS canvas.</li>
                <li>Choose Transform → Fit to Screen so the buddy uses the corners of your stream.</li>
              </> : <>
                <li>Paste the URL. Set the size to {BUDDY_SIZE.width} × {BUDDY_SIZE.height}.</li>
                <li>Place the source in a corner of your scene.</li>
              </>}
            </ol>
            <button type="button" onClick={() => void rotate()} className="self-start text-[13px] text-mute underline underline-offset-2 hover:text-bone">
              Reset the URL (the old one stops working)
            </button>
          </Section>
        </>),
      }}
    />
  );
}
