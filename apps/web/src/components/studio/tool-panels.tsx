'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { STREAM_SCREEN_TYPES, getArtboard, type BrandProfile, type ProjectDocument, type Template } from '@wkey/templates';
import { aiFillFields, applyFillVariant, screenField, screenForceFields, setFieldValue } from '@/lib/studio/doc-ops';
import { ApiError, api, errorMessage } from '@/lib/studio/client';
import { serverExport, triggerDownload } from '@/lib/studio/exporting';
import { ArtboardPreview } from './artboard-preview';
import { sentenceCase } from '@/lib/studio/tools';
import { Btn, Hint, Icon, Label, Modal, Row, SelectBox, Spinner, TextInput, capitalize } from './ui';
import { cn } from '@/lib/cn';
import { CREDIT_COSTS } from '@/lib/credits';

/* ------------------------------------------------------------------ AI thumbnail generator */

type FillVariant = { hook: string; values: Record<string, string> };

export function titleFieldKey(template: Template): string | null {
  const texts = template.fields.filter((f) => f.type === 'text' || f.type === 'longtext');
  return (texts.find((f) => f.key === 'title') ?? texts.find((f) => /title|headline/i.test(f.key)) ?? texts[0])?.key ?? null;
}

export function AiGenerate({ template, doc, change, signedIn, onNeedSignIn }: { template: Template; doc: ProjectDocument; change: (d: ProjectDocument) => void; signedIn: boolean; onNeedSignIn: () => void }) {
  const [topic, setTopic] = useState('');
  const [game, setGame] = useState('');
  const [tone, setTone] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'error' | 'broke' | 'unavailable'>('idle');
  const [msg, setMsg] = useState('');
  const [variants, setVariants] = useState<FillVariant[]>([]);
  const [applied, setApplied] = useState(-1);
  const [pickColors, setPickColors] = useState(true);
  const [balance, setBalance] = useState<number | null>(null);
  const cost = CREDIT_COSTS.thumbnail_fill;
  const titleKey = titleFieldKey(template);
  const fields = aiFillFields(template, { colors: pickColors });
  const hasColors = template.fields.some((f) => f.type === 'color');
  const fieldType = new Map(fields.map((f) => [f.key, f.type]));
  const fieldLabel = new Map(fields.map((f) => [f.key, f.label]));

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    api<{ balance: number }>('/api/credits')
      .then((r) => live && setBalance(r.balance))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn]);

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signedIn) return onNeedSignIn();
    setState('busy');
    setMsg('');
    setApplied(-1);
    try {
      const r = await api<{ variants: FillVariant[]; balance: number }>('/api/ai/thumbnail-fill', { method: 'POST', json: { topic, game: game || undefined, tone: tone || undefined, fields } });
      setVariants(r.variants);
      setBalance(r.balance);
      setState('idle');
    } catch (err) {
      if (err instanceof ApiError && err.status === 501) setState('unavailable');
      else if (err instanceof ApiError && err.code === 'insufficient_credits') {
        setState('broke');
        setMsg(err.message);
        const b = (err.details as { balance?: number } | undefined)?.balance;
        if (typeof b === 'number') setBalance(b);
      } else {
        setState('error');
        setMsg(`${errorMessage(err)} You weren’t charged.`);
      }
    }
  };

  const apply = (v: FillVariant, i: number) => {
    change(applyFillVariant(template, doc, v.values));
    setApplied(i);
  };

  if (state === 'unavailable')
    return <Hint>AI generation isn’t set up on this server. Fill in your thumbnail in the Fields panel instead.</Hint>;

  return (
    <div className="flex flex-col gap-3">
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
                {capitalize(t)}
              </option>
            ))}
          </SelectBox>
        </div>
        {hasColors && (
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-bone-2">
            <input type="checkbox" checked={pickColors} onChange={(e) => setPickColors(e.target.checked)} className="accent-acid" data-testid="ai-pick-colors" />
            Pick colors too (turn off to keep your brand colors)
          </label>
        )}
        <Btn type="submit" variant="bone" disabled={state === 'busy' || topic.trim().length < 3} data-testid="ai-generate">
          {state === 'busy' && <Spinner />} {state === 'busy' ? 'Designing…' : `Generate thumbnail · ${cost} credits`}
        </Btn>
        {signedIn && balance !== null && (
          <div className="flex items-center justify-between text-[12px] text-mute" data-testid="ai-balance">
            <span>
              You have <span className="tabular-nums text-bone-2">{balance.toLocaleString('en-US')}</span> credits
            </span>
            <Link href="/credits" target="_blank" className="text-bone-2 underline underline-offset-2 hover:text-bone">
              Buy credits
            </Link>
          </div>
        )}
      </form>
      {state === 'error' && <p className="text-[12px] text-danger">{msg}</p>}
      {state === 'broke' && (
        <div className="rounded-[6px] bg-ink-3 p-3 text-[12px] leading-snug text-bone-2" role="alert" data-testid="ai-no-credits">
          <p>{msg}</p>
          <Link href="/credits" target="_blank" className="mt-2 inline-flex h-7 items-center rounded-[5px] bg-acid px-2.5 text-[12px] font-semibold text-acid-ink hover:bg-acid-2">
            Buy credits
          </Link>
        </div>
      )}
      {variants.map((v, i) => {
        const title = (titleKey && v.values[titleKey]) || Object.entries(v.values).find(([k]) => fieldType.get(k) === 'text' || fieldType.get(k) === 'longtext')?.[1] || '';
        const colors = Object.entries(v.values).filter(([k]) => fieldType.get(k) === 'color');
        const extras = Object.entries(v.values).filter(([k, val]) => k !== titleKey && fieldType.get(k) !== 'color' && val !== title);
        return (
          <div key={i} className="rounded-[6px] bg-ink-3 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="text-[15px] font-semibold leading-snug">{title}</div>
              {colors.length > 0 && (
                <div className="mt-1 flex shrink-0 gap-1">
                  {colors.map(([k, p]) => (
                    <span key={k} className="size-3 rounded-[3px] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]" style={{ background: p }} title={`${fieldLabel.get(k) ?? k}: ${p}`} />
                  ))}
                </div>
              )}
            </div>
            <p className="mt-1.5 text-[12px] leading-snug text-bone-2">{v.hook}</p>
            {extras.length > 0 && (
              <p className="mt-1 text-[12px] leading-snug text-mute">
                {extras.map(([k, val]) => `${fieldLabel.get(k) ?? k}: ${val}`).join(' · ')}
              </p>
            )}
            <div className="mt-2.5 flex gap-1.5">
              <Btn className="h-7" variant={applied === i ? 'ghost' : undefined} onClick={() => apply(v, i)} data-testid="apply-variant">
                {applied === i ? 'Applied' : 'Use this design'}
              </Btn>
              {titleKey && v.values[titleKey] && (
                <Btn variant="ghost" className="h-7" onClick={() => change(setFieldValue(template, doc, titleKey, v.values[titleKey]))} data-testid="apply-title">
                  Title only
                </Btn>
              )}
            </div>
          </div>
        );
      })}
      <Hint>Every run gives 3 designs that fill the whole template — texts, colors and styles. It won’t make up numbers about your channel, and you can edit anything after. If a run fails, the credits come back.</Hint>
    </div>
  );
}

/* ------------------------------------------------------------------ OBS URL */

export function ObsUrl({ kind, ensureSaved, projectName, signedIn, onNeedSignIn, size, guide }: { kind: 'overlay' | 'screen'; ensureSaved: () => Promise<string | null>; projectName: string; signedIn: boolean; onNeedSignIn: () => void; size?: { w: number; h: number }; guide?: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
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
      setState('error');
      setMsg(errorMessage(e));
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
          <Hint>
            In OBS, add a Browser source, paste this URL and set the size to {size ? `${size.w} × ${size.h}` : kind === 'overlay' ? '1920 × 1080' : 'your canvas size'}. Changes you make here show up in OBS.
          </Hint>
          {sourceId && (
            <Link href={`/studio/widgets/${sourceId}`} className="self-start text-[13px] text-bone-2 underline underline-offset-2 hover:text-bone">
              Manage this source
            </Link>
          )}
        </>
      ) : (
        <Btn onClick={go} disabled={state === 'busy'} data-testid="get-obs-url">
          {state === 'busy' ? <Spinner /> : <Icon name="link" size={14} />} Get OBS URL
        </Btn>
      )}
      {state === 'error' && <p className="text-[12px] text-danger">{msg}</p>}
      <Link href={guide ? `/guides/${guide}` : kind === 'overlay' ? '/guides/obs-overlay' : '/guides/obs-stream-screens'} className="self-start text-[13px] text-bone-2 underline underline-offset-2 hover:text-bone">
        How to add it to OBS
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
  return <div className={cn('relative overflow-hidden rounded-md', className)} style={{ aspectRatio: '16 / 9', background: `linear-gradient(135deg, hsl(${hues[0]} ${hues[1]}% ${hues[2]}%), hsl(${hues[0] + 40} ${hues[1]}% ${hues[2] + 12}%))` }}><span className="absolute bottom-1 right-1 rounded-[3px] bg-black/80 px-1 text-[10px] font-medium text-white">{8 + seed}:{String(10 + seed * 7).slice(0, 2)}</span></div>;
}

export function RealSizesModal({ template, doc, brand, onClose, channel }: { template: Template; doc: ProjectDocument; brand: BrandProfile | null; onClose: () => void; channel: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const Thumb = ({ w, duration = '12:47' }: { w: number; duration?: string }) => (
    <div className="relative shrink-0 overflow-hidden rounded-md bg-ink-3" style={{ width: w, aspectRatio: '16 / 9' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="Your thumbnail" className="h-full w-full object-cover" />}
      <span className="absolute bottom-1 right-1 rounded-[3px] bg-black/85 px-1 text-[11px] font-medium text-white">{duration}</span>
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
            <Label>Home page grid, 360 × 202</Label>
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
            <Label>Search results, 246 × 138</Label>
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
            <Label>Up next sidebar, 168 × 94</Label>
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
            <Label>Phone feed, full width</Label>
            <div className="mt-3 w-[300px] overflow-hidden rounded-[22px] border-4 border-[#222] bg-[#0f0f0f] pb-3">
              <div className="h-5" />
              <div className="relative w-full" style={{ aspectRatio: '16 / 9' }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {src && <img src={src} alt="Your thumbnail on mobile" className="h-full w-full object-cover" />}
                <span className="absolute bottom-1 right-1 rounded-[3px] bg-black/85 px-1 text-[11px] font-medium text-white">12:47</span>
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
      <p className="px-6 py-3 text-[12px] text-mute">A generic feed mockup with made-up titles. The video length badge covers the bottom-right corner, so keep key text out of it.</p>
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
    <Modal title="Matching set" onClose={onClose} wide>
      <div className="grid gap-x-3 gap-y-4 px-5 pb-4 sm:grid-cols-2 lg:grid-cols-3">
        {options.map((o) => (
          <button key={o.value} type="button" aria-pressed={o.value === current} onClick={() => change(setFieldValue(template, doc, field.key, o.value))} className={cn('group flex flex-col gap-2 rounded-[8px] p-2 text-left transition-colors', o.value === current ? 'bg-ink-4' : 'hover:bg-ink-3')} data-screen={o.value}>
            <ArtboardPreview template={template} doc={doc} brand={brand} resolve={{ forceFields: screenForceFields(field, o.value) }} width={420} watermark={!entitled} className="rounded-[6px]" />
            <div className="flex items-center justify-between px-0.5">
              <span className="text-[13px] font-medium text-bone">{sentenceCase(o.label)}</span>
              <span className="text-[12px] text-mute">
                {progress[o.value] === 'busy' && <Spinner className="text-bone-2" />}
                {progress[o.value] === 'done' && <span className="text-ok">Downloaded</span>}
                {progress[o.value] === 'error' && <span className="text-danger">Failed</span>}
                {o.value === current && !progress[o.value] && 'Editing'}
              </span>
            </div>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
        <p className="text-[13px] text-mute">
          All screens share your fields and brand. Click a screen to edit it. Export downloads each one as a PNG.{error && <span className="ml-2 text-danger">{error}</span>}
        </p>
        <Btn variant="primary" onClick={exportAll} disabled={exporting} data-testid="export-set">
          {exporting ? <Spinner /> : <Icon name="download" size={14} />} {signedIn ? `Export ${options.length} PNGs` : 'Sign in to export'}
        </Btn>
      </div>
    </Modal>
  );
}
