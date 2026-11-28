'use client';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BrandProfileSchema, type Template } from '@wkey/templates';
import { cn } from '@/lib/cn';
import { LiveArtboard } from './live-artboard';
import { Keycap3D } from '@/components/brand/keycap-3d';
import { DripLines } from '@/components/brand/drip-lines';
import type { HeroSet } from './hero-data';

function sanitizeHandle(input: string) {
  return input.replace(/^@+/, '').replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 24);
}

const cache = new Map<string, Template>();
async function fetchTemplate(id: string): Promise<Template | null> {
  if (cache.has(id)) return cache.get(id)!;
  try {
    const res = await fetch(`/api/templates/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const t = ((await res.json()) as { template: Template }).template;
    cache.set(id, t);
    return t;
  } catch {
    return null;
  }
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** "W" keycap + KEYCLUB, scaled so the wordmark runs edge to edge. */
function Wordmark() {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [size, setSize] = useState<number | null>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;
    const fit = () => {
      // measure at 100px: text width + the 3D keycap box (1.3em wide)
      text.style.fontSize = '100px';
      const natural = text.getBoundingClientRect().width + 100 * 1.3;
      setSize(Math.floor((box.clientWidth / natural) * 100 * 0.995));
      text.style.fontSize = '';
    };
    fit();
    document.fonts?.ready.then(fit);
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  return (
    <div ref={boxRef} aria-hidden className="w-full">
      <div className="flex items-end leading-[0.8]" style={{ fontSize: size ? `${size}px` : '15vw', visibility: size ? 'visible' : 'hidden' }}>
        <Keycap3D fallback="/brand/keycap.webp" shadow pressOnW className="-mb-[0.14em] -ml-[0.06em] -mr-[0.04em] h-[1.3em] w-[1.34em] shrink-0" label="W keycap. Drag to spin it, click or press W to push it." />
        <span ref={textRef} className="whitespace-nowrap font-extrabold tracking-[-0.055em]">
          KEYCLUB
        </span>
      </div>
    </div>
  );
}

type ShownSet = { set: HeroSet; screen: Template; thumb: Template; card: Template; nameFirst: Template | null };

/** The style's gamertag-first stream screen: the viewer's gamertag is the whole design, live as they type. */
function NameFirstScreen({ template, brand }: { template: Template; brand: Parameters<typeof LiveArtboard>[0]['brand'] }) {
  return <LiveArtboard template={template} brand={brand} label={`${template.name} stream screen with your gamertag, live preview`} className="rounded-[10px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]" />;
}

/** The topics the AI writes on, shown as example chips so the box's range is obvious at a glance. */
const AI_TOPICS = ['Icebreakers', 'Would you rather', 'Gaming', 'This or that', 'Hot takes'];

/** Box geometry (px): front face W×H, D deep. The faces are placed in 3D from these. */
const BOX = { w: 232, h: 312, d: 72 };

/**
 * The AI chat-questions widget rendered as a 3D boxed-software product (like a VST / sample-pack box):
 * a dark standing box with a branded front and a visible spine, turning gently, with a ground shadow.
 */
function ProductBox3D() {
  const { w, h, d } = BOX;
  const face = 'wkey-box-face';
  return (
    <div className="wkey-box-scene mx-auto w-full max-w-[280px]" aria-hidden>
      <div className="relative" style={{ height: h + 40 }}>
        <div className="wkey-box absolute left-1/2 top-1" style={{ width: w, height: h, marginLeft: -w / 2 }}>
          {/* front face: the product art */}
          <div
            className={face}
            style={{
              width: w,
              height: h,
              transform: `translateZ(${d / 2}px)`,
              background: 'linear-gradient(150deg, #1b1b1e 0%, #0b0b0c 55%, #000 100%)',
              borderRadius: 6,
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08), inset -14px 0 28px rgba(0,0,0,0.5)',
            }}
          >
            {/* gloss sweep */}
            <div className="pointer-events-none absolute inset-0" style={{ background: 'linear-gradient(118deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0) 30%)' }} />
            <div className="flex h-full flex-col p-5 text-bone">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-extrabold tracking-[-0.03em] text-bone">wkey<span className="text-acid">club</span></span>
                <span className="rounded-full bg-acid px-2 py-[2px] text-[10px] font-bold uppercase tracking-[0.1em] text-[#111110]">AI</span>
              </div>
              {/* center mark: acid disc with a chat-question glyph */}
              <div className="flex flex-1 items-center justify-center">
                <div className="grid size-[120px] place-items-center rounded-full bg-acid shadow-[0_14px_30px_-8px_rgba(198,255,61,0.5)]">
                  <span className="display text-[84px] leading-none text-[#111110]">?</span>
                </div>
              </div>
              <div>
                <div className="text-[26px] font-extrabold uppercase leading-[0.95] tracking-[-0.02em]">Chat<br />Questions</div>
                <div className="mt-2 text-[12px] font-medium text-bone-2">AI asks your chat, live on stream</div>
              </div>
            </div>
          </div>
          {/* right spine */}
          <div
            className={face}
            style={{
              width: d,
              height: h,
              left: (w - d) / 2,
              transform: `rotateY(90deg) translateZ(${w / 2}px)`,
              background: 'linear-gradient(#17171a, #050506)',
              borderRadius: 6,
            }}
          >
            <div className="flex h-full items-center justify-center">
              <span className="whitespace-nowrap text-[13px] font-extrabold uppercase tracking-[0.2em] text-bone-2" style={{ transform: 'rotate(90deg)' }}>
                Chat Questions
              </span>
            </div>
          </div>
          {/* top */}
          <div
            className={face}
            style={{
              width: w,
              height: d,
              top: (h - d) / 2,
              transform: `rotateX(90deg) translateZ(${h / 2}px)`,
              background: 'linear-gradient(#242428, #141417)',
              borderRadius: 6,
            }}
          />
        </div>
        <div className="wkey-box-shadow" />
      </div>
    </div>
  );
}

/**
 * Featured product: the AI chat-questions widget presented as a 3D software box, with the headline,
 * example topics and buy CTA beside it.
 */
function AiWidgetBox({ template, product }: { template: Template; product: { slug: string; priceCents: number } | null; brand: Parameters<typeof LiveArtboard>[0]['brand'] }) {
  const price = product ? (product.priceCents === 0 ? 'Free' : `$${(product.priceCents / 100).toFixed(product.priceCents % 100 ? 2 : 0)}`) : null;
  return (
    <div className="flex h-full flex-col rounded-[16px] border-2 border-[#111110] bg-[#111110] p-5 text-bone shadow-[0_40px_80px_-30px_rgba(20,30,0,0.8)] sm:p-6">
      <div className="flex items-center justify-between">
        <span className="inline-block rounded-full bg-acid px-3 py-1 text-[12px] font-bold uppercase tracking-[0.08em] text-[#111110]">New · AI</span>
        {price && <span className="text-[16px] font-bold text-bone">{price}</span>}
      </div>
      <div className="py-6">
        <ProductBox3D />
      </div>
      <h2 className="text-[24px] font-extrabold leading-[1.02] tracking-[-0.02em] text-bone">AI asks your chat a question every few seconds</h2>
      <p className="mt-2.5 text-[14px] font-medium leading-snug text-bone-2">
        Fresh questions written live on the topic you pick, in a design that matches your stream. One OBS browser source.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {AI_TOPICS.map((t) => (
          <span key={t} className="rounded-full border border-white/15 px-2.5 py-1 text-[12px] font-semibold text-bone-2">
            {t}
          </span>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 pt-5">
        <Link
          href={product ? `/products/${product.slug}` : '/shop/widgets'}
          className="inline-flex h-11 items-center rounded-full bg-acid px-6 text-[15px] font-bold text-[#111110] hover:bg-[#d4ff5e]"
        >
          Get the widget{price ? ` · ${price}` : ''}
        </Link>
        <Link href={`/studio/new?template=${encodeURIComponent(template.id)}`} className="text-[14px] font-semibold text-bone underline underline-offset-4 hover:no-underline">
          Try it in the studio
        </Link>
      </div>
    </div>
  );
}

/** The three live previews for one style (stream screen, thumbnail, Shorts end card). */
function PreviewSet({ data, brand }: { data: ShownSet; brand: Parameters<typeof LiveArtboard>[0]['brand'] }) {
  const cardArtboard = data.card.artboards.find((a) => a.id === 'vertical')?.id ?? data.card.artboards.find((a) => a.height > a.width)?.id;
  return (
    <div className="grid grid-cols-12 items-end gap-4 sm:gap-6">
      <figure className="col-span-12 sm:col-span-6">
        <LiveArtboard template={data.screen} brand={brand} label={`${data.screen.name}, live preview`} className="rounded-[10px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]" />
        <figcaption className="mt-2.5 flex justify-between text-[14px] font-medium">
          <span>Starting Soon screen</span>
          <Link href={`/studio/new?template=${encodeURIComponent(data.screen.id)}`} className="underline underline-offset-4 hover:no-underline">
            Edit
          </Link>
        </figcaption>
      </figure>
      <figure className="col-span-8 sm:col-span-4">
        <LiveArtboard template={data.thumb} brand={brand} label={`${data.thumb.name}, live preview`} className="rounded-[10px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]" />
        <figcaption className="mt-2.5 flex justify-between text-[14px] font-medium">
          <span>YouTube thumbnail</span>
          <Link href={`/studio/new?template=${encodeURIComponent(data.thumb.id)}`} className="underline underline-offset-4 hover:no-underline">
            Edit
          </Link>
        </figcaption>
      </figure>
      {cardArtboard && (
        <figure className="col-span-4 sm:col-span-2">
          <div className="rounded-[18px] bg-[#111110] p-[4px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]">
            <LiveArtboard template={data.card} artboardId={cardArtboard} brand={brand} label={`${data.card.name}, live preview`} className="rounded-[14px]" />
          </div>
          <figcaption className="mt-2.5 text-[14px] font-medium">Shorts end card</figcaption>
        </figure>
      )}
    </div>
  );
}

/**
 * Homepage hero: the brand as a full-bleed acid field, the wordmark edge to edge with the W as a real
 * keycap, and a live set (stream screen, thumbnail, Shorts end card) underneath that re-renders as you
 * type your channel name or switch style.
 */
export function Hero({
  sets,
  initial,
  ai = null,
  aiProduct = null,
}: {
  sets: HeroSet[];
  initial: Template[];
  /** the AI chat-questions widget template for the featured product box */
  ai?: Template | null;
  aiProduct?: { slug: string; priceCents: number } | null;
}) {
  for (const t of initial) cache.set(t.id, t);
  const [handle, setHandle] = useState('');
  const [active, setActive] = useState(0);
  // the preview auto-cycles through the styles until the viewer takes over (picks a style or types)
  const [paused, setPaused] = useState(false);
  const hoverRef = useRef(false);
  const [shown, setShown] = useState<ShownSet | null>(() => {
    const s = sets[0];
    const get = (id?: string) => initial.find((t) => t.id === id);
    const screen = get(s?.screen), thumb = get(s?.thumb), card = get(s?.card);
    return s && screen && thumb && card ? { set: s, screen, thumb, card, nameFirst: get(s.nameFirst) ?? null } : null;
  });
  // the set leaving the stage, kept briefly so the new one can cross-fade over it
  const [outgoing, setOutgoing] = useState<ShownSet | null>(null);
  const shownRef = useRef<ShownSet | null>(shown);

  const brand = useMemo(() => {
    const h = sanitizeHandle(handle);
    return h ? BrandProfileSchema.parse({ name: h, handle: h, socials: { twitch: h, youtube: `@${h}`, tiktok: `@${h}` } }) : null;
  }, [handle]);

  useEffect(() => {
    const s = sets[active];
    if (!s || shown?.set.style === s.style) return;
    let cancelled = false;
    Promise.all([fetchTemplate(s.screen), fetchTemplate(s.thumb), fetchTemplate(s.card), s.nameFirst ? fetchTemplate(s.nameFirst) : Promise.resolve(null)]).then(
      ([screen, thumb, card, nameFirst]) => {
        if (!cancelled && screen && thumb && card) setShown({ set: s, screen, thumb, card, nameFirst });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [active, sets, shown?.set.style]);

  // When the shown style changes, keep the previous set around for one cross-fade (skipped if reduced motion).
  useEffect(() => {
    const prev = shownRef.current;
    shownRef.current = shown;
    if (!shown || !prev || prev.set.style === shown.set.style || prefersReducedMotion()) return;
    setOutgoing(prev);
    const id = setTimeout(() => setOutgoing(null), 640);
    return () => clearTimeout(id);
  }, [shown]);

  // Carousel: rotate through the styles on a timer until the viewer takes over or prefers reduced motion.
  useEffect(() => {
    if (paused || sets.length <= 1) return;
    if (prefersReducedMotion()) return;
    const id = setInterval(() => {
      if (!hoverRef.current && document.visibilityState === 'visible') setActive((a) => (a + 1) % sets.length);
    }, 4000);
    return () => clearInterval(id);
  }, [paused, sets.length]);

  return (
    <section className="relative overflow-hidden bg-acid text-[#111110] selection:bg-[#111110] selection:text-acid">
      <DripLines tone="acid" className="absolute inset-0" />
      <div className="relative z-10 mx-auto w-full max-w-[1400px] px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <h1 className="sr-only">WKeyClub: stream overlays, screens and thumbnails you edit in your browser</h1>
        <Wordmark />

        <div className="mt-8 grid gap-8 border-t-2 border-[#111110] pt-6 lg:mt-10 lg:grid-cols-12 lg:gap-10">
          <p className="text-[19px] font-medium leading-snug lg:col-span-5 xl:text-[21px]">
            Stream overlays, screens and thumbnails for Twitch, YouTube and Kick. Type your channel name and pick a style to see your set.
          </p>

          <div className="flex flex-col gap-5 sm:flex-row sm:items-end lg:col-span-7 lg:justify-end">
            <label className="block w-full sm:max-w-[18rem]">
              <span className="text-[13px] font-semibold">Channel name</span>
              <span className="mt-1.5 flex h-12 items-center border-b-2 border-[#111110]">
                <span className="text-[20px] font-semibold">@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                  onFocus={() => setPaused(true)}
                  placeholder="yourname"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  maxLength={24}
                  className="h-full w-full bg-transparent pl-1 text-[20px] font-semibold text-[#111110] outline-none placeholder:text-[#111110]/35"
                />
              </span>
            </label>
            {sets.length > 1 && (
              <div>
                <div className="text-[13px] font-semibold">
                  Style <span className="font-normal">· {sets[active]?.name}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Style">
                  {sets.map((s, i) => (
                    <button
                      key={s.style}
                      type="button"
                      role="radio"
                      aria-checked={i === active}
                      aria-label={s.name}
                      title={s.name}
                      onClick={() => {
                        setActive(i);
                        setPaused(true);
                      }}
                      className={cn('grid size-9 place-items-center rounded-full transition-shadow', i === active ? 'ring-2 ring-[#111110]' : 'hover:ring-1 hover:ring-[#111110]/50')}
                    >
                      <span className="size-6 rounded-full ring-1 ring-black/15" style={{ background: `linear-gradient(135deg, ${s.base} 0 50%, ${s.accent} 50% 100%)` }} />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {shown && (
          <div
            className="mt-10 lg:mt-12"
            onMouseEnter={() => (hoverRef.current = true)}
            onMouseLeave={() => (hoverRef.current = false)}
          >
            {/* the product collection: the AI product first, then the current theme led by its gamertag-first screen */}
            <div className="mb-10 grid gap-6 lg:grid-cols-12 lg:gap-8">
              {ai && (
                <div className="lg:col-span-4">
                  <AiWidgetBox template={ai} product={aiProduct} brand={brand} />
                </div>
              )}
              {shown.nameFirst && (
                <figure className={cn('flex flex-col', ai ? 'lg:col-span-8' : 'lg:col-span-12')}>
                  <div className="mb-3 text-[13px] font-bold uppercase tracking-[0.08em]">
                    Your gamertag, front and center <span className="font-normal normal-case tracking-normal">· {shown.set.name}</span>
                  </div>
                  <div className="grid">
                    {outgoing?.nameFirst && outgoing.set.style !== shown.set.style && (
                      <div key={`nout-${outgoing.set.style}`} className="wkey-hero-set-exit" style={{ gridArea: '1 / 1' }}>
                        <NameFirstScreen template={outgoing.nameFirst} brand={brand} />
                      </div>
                    )}
                    <div key={`n-${shown.set.style}`} className="wkey-hero-set-enter" style={{ gridArea: '1 / 1' }}>
                      <NameFirstScreen template={shown.nameFirst} brand={brand} />
                    </div>
                  </div>
                  <figcaption className="mt-2.5 flex justify-between text-[15px] font-medium">
                    <span>
                      {shown.nameFirst.name} <span className="text-[#111110]/60">· stream screens with your name as the headline</span>
                    </span>
                    <Link href={`/studio/new?template=${encodeURIComponent(shown.nameFirst.id)}`} className="shrink-0 pl-3 underline underline-offset-4 hover:no-underline">
                      Edit
                    </Link>
                  </figcaption>
                </figure>
              )}
            </div>

            <div className="mb-3 text-[13px] font-bold uppercase tracking-[0.08em]">
              The full {shown.set.name.toLowerCase()} set
            </div>
            {/* slow cinematic leftward drift wraps the screen / thumbnail / end-card stage */}
            <div className="wkey-hero-drift grid">
              {/* previous set fades out underneath while the new one is pulled into place over it */}
              {outgoing && outgoing.set.style !== shown.set.style && (
                <div key={`out-${outgoing.set.style}`} className="wkey-hero-set-exit" style={{ gridArea: '1 / 1' }}>
                  <PreviewSet data={outgoing} brand={brand} />
                </div>
              )}
              <div key={shown.set.style} className="wkey-hero-set-enter" style={{ gridArea: '1 / 1' }}>
                <PreviewSet data={shown} brand={brand} />
              </div>
            </div>
          </div>
        )}

        <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-4">
          <Link href="/shop" className="inline-flex h-12 items-center rounded-full bg-[#111110] px-7 text-[15px] font-semibold text-acid hover:bg-black">
            Shop all templates
          </Link>
          <Link href="/tools" className="text-[15px] font-semibold underline underline-offset-4 hover:no-underline">
            Use the free tools
          </Link>
          <span className="text-[14px] text-[#111110]/70">Ten templates are free. Works with OBS Studio and Streamlabs.</span>
        </div>
      </div>
    </section>
  );
}
