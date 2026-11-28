'use client';
import { useState } from 'react';
import Link from 'next/link';
import { STREAM_SCREEN_TYPES, getArtboard, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { screenField, screenForceFields, setFieldValue } from '@/lib/studio/doc-ops';
import { ApiError, api, errorMessage } from '@/lib/studio/client';
import { serverExport, triggerDownload } from '@/lib/studio/exporting';
import { ArtboardPreview } from './artboard-preview';
import { Btn, Icon, MicroLabel, Modal, Row, SelectBox, Spinner, TextInput } from './ui';
import { cn } from '@/lib/cn';

/* ------------------------------------------------------------------ AI concepts */

type Concept = { title: string; hook: string; layoutHint: string; palette: [string, string, string] };

export function titleFieldKey(template: Template): string | null {
  const texts = template.fields.filter((f) => f.type === 'text' || f.type === 'longtext');
  return (texts.find((f) => f.key === 'title') ?? texts.find((f) => /title|headline/i.test(f.key)) ?? texts[0])?.key ?? null;
}

export function AiConcepts({ template, doc, change, signedIn, onNeedSignIn }: { template: Template; doc: ProjectDocument; change: (d: ProjectDocument) => void; signedIn: boolean; onNeedSignIn: () => void }) {
  const [topic, setTopic] = useState('');
  const [game, setGame] = useState('');
  const [tone, setTone] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'error' | 'unavailable'>('idle');
  const [msg, setMsg] = useState('');
  const [concepts, setConcepts] = useState<Concept[]>([]);
  const key = titleFieldKey(template);
  const colorFields = template.fields.filter((f) => f.type === 'color');

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signedIn) return onNeedSignIn();
    setState('busy');
    setMsg('');
    try {
      const r = await api<{ concepts: Concept[] }>('/api/ai/thumbnail-concepts', { method: 'POST', json: { topic, game: game || undefined, tone: tone || undefined } });
      setConcepts(r.concepts);
      setState('idle');
    } catch (err) {
      if (err instanceof ApiError && err.status === 501) setState('unavailable');
      else {
        setState('error');
        setMsg(errorMessage(err));
      }
    }
  };

  if (state === 'unavailable')
    return <p className="rounded-xs border border-line bg-ink-3 p-2.5 text-[11px] leading-snug text-mute">AI concepts aren’t enabled on this server yet. Everything else works — write your title in the fields panel.</p>;

  return (
    <div className="flex flex-col gap-2.5">
      <form onSubmit={run} className="flex flex-col gap-2">
        <Row label="What’s the video about?">
          <TextInput value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={300} placeholder="e.g. first ranked game after a 2-year break" required minLength={3} data-testid="ai-topic" />
        </Row>
        <div className="grid grid-cols-2 gap-1.5">
          <TextInput value={game} onChange={(e) => setGame(e.target.value)} maxLength={80} placeholder="Game (optional)" aria-label="Game" />
          <SelectBox value={tone} onChange={(e) => setTone(e.target.value)} aria-label="Tone">
            <option value="">Any tone</option>
            {['hype', 'funny', 'serious', 'mysterious', 'educational', 'dramatic'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </SelectBox>
        </div>
        <Btn type="submit" variant="primary" disabled={state === 'busy' || topic.trim().length < 3}>
          {state === 'busy' ? <Spinner /> : <Icon name="spark" size={12} />} {state === 'busy' ? 'Thinking…' : 'Get title concepts'}
        </Btn>
      </form>
      {state === 'error' && <p className="text-[11px] text-danger">{msg}</p>}
      {concepts.map((c, i) => (
        <div key={i} className="rounded-xs border border-line bg-ink-3 p-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="font-display text-[19px] uppercase leading-[0.95] tracking-tight">{c.title}</div>
            <div className="flex shrink-0 gap-0.5">
              {c.palette.map((p, j) => (
                <span key={j} className="size-3 rounded-[2px] border border-line-2" style={{ background: p }} title={p} />
              ))}
            </div>
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-bone-2">{c.hook}</p>
          <p className="mt-1 text-[10.5px] leading-snug text-mute">{c.layoutHint}</p>
          <div className="mt-2 flex gap-1.5">
            {key && (
              <Btn variant="primary" className="h-6" onClick={() => change(setFieldValue(template, doc, key, c.title))} data-testid="apply-concept">
                Use title
              </Btn>
            )}
            {colorFields.length > 0 && (
              <Btn
                className="h-6"
                onClick={() => {
                  let d = doc;
                  const accent = colorFields.find((f) => /accent|primary|neon/i.test(f.key));
                  const bg = colorFields.find((f) => /bg|background|paper/i.test(f.key));
                  if (accent) d = setFieldValue(template, d, accent.key, c.palette[2]);
                  if (bg) d = setFieldValue(template, d, bg.key, c.palette[0]);
                  change(d);
                }}
              >
                Use palette
              </Btn>
            )}
          </div>
        </div>
      ))}
      <p className="text-[10px] leading-snug text-mute-2">Concepts are suggestions — they never invent stats about your channel.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ OBS URL */

export function ObsUrl({ kind, ensureSaved, projectName, signedIn, onNeedSignIn, size, guide }: { kind: 'overlay' | 'screen'; ensureSaved: () => Promise<string | null>; projectName: string; signedIn: boolean; onNeedSignIn: () => void; size?: { w: number; h: number }; guide?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'soon' | 'error'>('idle');
  const [url, setUrl] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const go = async () => {
    if (!signedIn) return onNeedSignIn();
    setState('busy');
    try {
      const projectId = await ensureSaved();
      if (!projectId) return setState('idle');
      const r = await api<{ id: string; token: string; url: string }>('/api/sources', { method: 'POST', json: { kind, projectId, name: projectName.slice(0, 80) || 'Stream source', config: {} } });
      setUrl(r.url);
      setSourceId(r.id);
      setState('done');
    } catch (e) {
      if (e instanceof ApiError && (e.status === 404 || e.status === 405)) setState('soon');
      else {
        setState('error');
        setMsg(errorMessage(e));
      }
    }
  };
  return (
    <div className="flex flex-col gap-2">
      {state === 'done' ? (
        <>
          <div className="flex items-center gap-1">
            <TextInput readOnly value={url} onFocus={(e) => e.target.select()} aria-label="OBS browser source URL" data-testid="obs-url" />
            <Btn
              onClick={async () => {
                await navigator.clipboard?.writeText(url).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </Btn>
          </div>
          <p className="text-[10.5px] leading-snug text-mute">OBS → Sources → + → Browser. Paste the URL, set {size ? `${size.w}×${size.h}` : kind === 'overlay' ? '1920×1080' : 'the canvas size'}. Edits here update live.</p>
          {sourceId && (
            <Link href={`/studio/widgets/${sourceId}`} className="font-mono text-[10px] uppercase tracking-[0.1em] text-acid hover:underline">
              Manage source →
            </Link>
          )}
        </>
      ) : (
        <Btn onClick={go} disabled={state === 'busy'} data-testid="get-obs-url">
          {state === 'busy' ? <Spinner /> : <Icon name="link" size={12} />} Get OBS URL
        </Btn>
      )}
      {state === 'soon' && <p className="text-[11px] leading-snug text-warn">Hosted OBS sources are rolling out — export a PNG for now and check back soon.</p>}
      {state === 'error' && <p className="text-[11px] text-danger">{msg}</p>}
      <Link href={guide ? `/guides/${guide}` : kind === 'overlay' ? '/guides/obs-overlay' : '/guides/obs-stream-screens'} className="font-mono text-[10px] uppercase tracking-[0.1em] text-mute hover:text-acid">
        How to add it to OBS →
      </Link>
    </div>
  );
}

/* ------------------------------------------------------------------ real sizes (thumbnail) */

const FEED_TITLES = [
  'I Built A Base Nobody Could Find',
  'Ranking Every Starter Weapon (Honestly)',
  'The 3AM Speedrun Attempt',
  'We Tried The Hardest Co-op Map Blind',
  'Why This Strategy Shouldn’t Work',
  'Teaching My Friend The Game In 24 Hours',
];

function FakeThumb({ seed, className }: { seed: number; className?: string }) {
  const hues = [[18, 30, 40], [260, 40, 18], [140, 35, 16], [350, 45, 20], [200, 50, 18], [40, 50, 22]][seed % 6];
  return <div className={cn('relative overflow-hidden rounded-md', className)} style={{ aspectRatio: '16 / 9', background: `linear-gradient(135deg, hsl(${hues[0]} ${hues[1]}% ${hues[2]}%), hsl(${hues[0] + 40} ${hues[1]}% ${hues[2] + 12}%))` }}><span className="absolute bottom-1 right-1 rounded-[3px] bg-black/80 px-1 font-mono text-[9px] text-white">{8 + seed}:{String(10 + seed * 7).slice(0, 2)}</span></div>;
}

export function RealSizesModal({ template, doc, brand, onClose, channel }: { template: Template; doc: ProjectDocument; brand: BrandProfile | null; onClose: () => void; channel: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const Thumb = ({ w, duration = '12:47' }: { w: number; duration?: string }) => (
    <div className="relative shrink-0 overflow-hidden rounded-md bg-ink-3" style={{ width: w, aspectRatio: '16 / 9' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="Your thumbnail" className="h-full w-full object-cover" />}
      <span className="absolute bottom-1 right-1 rounded-[3px] bg-black/85 px-1 font-mono text-[10px] font-medium text-white">{duration}</span>
    </div>
  );
  const meta = (
    <>
      <div className="text-[12px] text-[#aaa]">{channel || 'yourchannel'}</div>
      <div className="text-[12px] text-[#aaa]">48K views · 2 days ago</div>
    </>
  );
  return (
    <Modal title="Preview at real sizes" onClose={onClose} wide>
      <div className="hidden">
        <ArtboardPreview template={template} doc={doc} brand={brand} width={720} eager onRendered={(c) => setSrc(c.toDataURL('image/jpeg', 0.9))} />
      </div>
      <div className="grid gap-8 bg-[#0f0f0f] p-6 font-sans text-white lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-8">
          <div>
            <MicroLabel>Home grid · 360 × 202</MicroLabel>
            <div className="mt-3 grid grid-cols-[repeat(auto-fill,360px)] gap-x-4 gap-y-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex w-[360px] flex-col gap-2.5">
                  {i === 1 ? <Thumb w={360} /> : <FakeThumb seed={i} className="w-[360px]" />}
                  <div className="flex gap-3">
                    <span className="size-9 shrink-0 rounded-full bg-[#333]" />
                    <div className="min-w-0">
                      <div className="line-clamp-2 text-[14px] font-medium leading-5">{i === 1 ? 'Your video title goes right here' : FEED_TITLES[i]}</div>
                      {meta}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <MicroLabel>Search results · 246 × 138</MicroLabel>
            <div className="mt-3 flex flex-col gap-3">
              {[2, 0].map((i, k) => (
                <div key={i} className="flex gap-3">
                  {k === 0 ? <Thumb w={246} duration="18:02" /> : <FakeThumb seed={i + 3} className="w-[246px] shrink-0" />}
                  <div className="min-w-0 pt-0.5">
                    <div className="line-clamp-2 text-[15px] leading-5">{k === 0 ? 'Your video title goes right here' : FEED_TITLES[4]}</div>
                    {meta}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-8">
          <div>
            <MicroLabel>Up next sidebar · 168 × 94</MicroLabel>
            <div className="mt-3 flex flex-col gap-2">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex gap-2">
                  {i === 1 ? <Thumb w={168} duration="9:31" /> : <FakeThumb seed={i + 1} className="w-[168px] shrink-0" />}
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-[13px] font-medium leading-[18px]">{i === 1 ? 'Your video title goes right here' : FEED_TITLES[(i + 2) % 6]}</div>
                    <div className="text-[11px] text-[#aaa]">{i === 1 ? channel || 'yourchannel' : 'somechannel'}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div>
            <MicroLabel>Mobile feed · full width</MicroLabel>
            <div className="mt-3 w-[300px] overflow-hidden rounded-[22px] border-4 border-[#222] bg-[#0f0f0f] pb-3">
              <div className="h-5" />
              <div className="relative w-full" style={{ aspectRatio: '16 / 9' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {src && <img src={src} alt="Your thumbnail on mobile" className="h-full w-full object-cover" />}
                <span className="absolute bottom-1 right-1 rounded-[3px] bg-black/85 px-1 font-mono text-[10px] text-white">12:47</span>
              </div>
              <div className="flex gap-2.5 px-3 pt-2.5">
                <span className="size-8 shrink-0 rounded-full bg-[#333]" />
                <div className="min-w-0">
                  <div className="line-clamp-2 text-[13px] font-medium leading-[18px]">Your video title goes right here</div>
                  <div className="text-[11px] text-[#aaa]">{channel || 'yourchannel'} · 48K views</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <p className="border-t border-line px-6 py-3 text-[11px] text-mute">Generic feed mock with fictional titles. The timestamp badge sits bottom-right on every platform — keep key text out of that corner.</p>
    </Modal>
  );
}

/* ------------------------------------------------------------------ matching screen set */

export function ScreenSetModal({ template, doc, brand, change, onClose, projectId, ensureSaved, signedIn, onNeedSignIn, onPaywall, entitled }: { template: Template; doc: ProjectDocument; brand: BrandProfile | null; change: (d: ProjectDocument) => void; onClose: () => void; projectId: string | null; ensureSaved: () => Promise<string | null>; signedIn: boolean; onNeedSignIn: () => void; onPaywall: () => void; entitled: boolean }) {
  const field = screenField(template)!;
  const options = field.options ?? STREAM_SCREEN_TYPES.map((s) => ({ value: s.value, label: s.label }));
  const current = String(doc.fields[field.key] ?? field.default ?? options[0]?.value);
  const [progress, setProgress] = useState<Record<string, 'queued' | 'busy' | 'done' | 'error'>>({});
  const [error, setError] = useState('');
  const exporting = Object.values(progress).some((s) => s === 'busy' || s === 'queued');
  const ab = getArtboard(template, doc.artboardId);

  const exportAll = async () => {
    if (!signedIn) return onNeedSignIn();
    setError('');
    const id = projectId ?? (await ensureSaved());
    if (!id) return;
    await ensureSaved();
    setProgress(Object.fromEntries(options.map((o) => [o.value, 'queued'])));
    for (const o of options) {
      setProgress((p) => ({ ...p, [o.value]: 'busy' }));
      try {
        const r = await serverExport({ projectId: id, format: 'png', artboardId: ab.id, forceSelect: { key: field.key, value: o.value } });
        triggerDownload(r.downloadUrl!);
        setProgress((p) => ({ ...p, [o.value]: 'done' }));
        await new Promise((res) => setTimeout(res, 400));
      } catch (e) {
        setProgress((p) => ({ ...p, [o.value]: 'error' }));
        if (e instanceof ApiError && e.status === 402) {
          onPaywall();
          break;
        }
        setError(errorMessage(e));
      }
    }
  };

  return (
    <Modal title="Matching set — all six screens" onClose={onClose} wide>
      <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((o) => (
          <button key={o.value} type="button" onClick={() => change(setFieldValue(template, doc, field.key, o.value))} className={cn('group flex flex-col gap-2 rounded-xs border p-2 text-left transition-colors', o.value === current ? 'border-acid' : 'border-line hover:border-line-2')} data-screen={o.value}>
            <ArtboardPreview template={template} doc={doc} brand={brand} resolve={{ forceFields: screenForceFields(field, o.value) }} width={420} watermark={!entitled} className="rounded-[2px]" />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-bone-2">{o.label}</span>
              <span className="font-mono text-[10px] uppercase tracking-[0.1em]">
                {progress[o.value] === 'busy' && <Spinner className="text-acid" />}
                {progress[o.value] === 'done' && <span className="text-ok">Saved</span>}
                {progress[o.value] === 'error' && <span className="text-danger">Failed</span>}
                {o.value === current && !progress[o.value] && <span className="text-acid">Editing</span>}
              </span>
            </div>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
        <p className="text-[11px] text-mute">Every screen shares your fields and brand. Click one to edit it; export renders all six as PNGs.{error && <span className="ml-2 text-danger">{error}</span>}</p>
        <Btn variant="primary" onClick={exportAll} disabled={exporting} data-testid="export-set">
          {exporting ? <Spinner /> : <Icon name="download" size={12} />} {signedIn ? 'Export all 6 (PNG)' : 'Sign in to export'}
        </Btn>
      </div>
    </Modal>
  );
}
