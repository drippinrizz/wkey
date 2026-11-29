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

/** One product on the runway: the AI widget box, or a theme led by its gamertag-first stream screen. */
type Slide = { kind: 'ai' } | { kind: 'theme'; set: HeroSet; templateId: string };

function slideName(s: Slide) {
  return s.kind === 'ai' ? 'Chat Questions AI' : s.set.name;
}

function formatPrice(p: { priceCents: number } | null) {
  if (!p) return null;
  return p.priceCents === 0 ? 'Free' : `$${(p.priceCents / 100).toFixed(p.priceCents % 100 ? 2 : 0)}`;
}

/** The caption riding under each product: kicker + name on the left, the buy CTA on the right. */
function SlideCaption({ kicker, title, sub, cta, ctaHref, secondary, secondaryHref }: { kicker: string; title: string; sub: string; cta: string; ctaHref: string; secondary: string; secondaryHref: string }) {
  return (
    <div className="mx-auto mt-6 flex w-full max-w-[820px] flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        <div className="text-[13px] font-bold uppercase tracking-[0.08em]">{kicker}</div>
        <h2 className="mt-1 text-[26px] font-extrabold leading-none tracking-[-0.02em] sm:text-[32px]">{title}</h2>
        <p className="mt-1.5 max-w-[48ch] text-[14px] font-medium text-[#111110]/70 sm:text-[15px]">{sub}</p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-1">
        <Link href={ctaHref} className="inline-flex h-11 items-center rounded-full bg-[#111110] px-6 text-[15px] font-semibold text-acid hover:bg-black">
          {cta}
        </Link>
        <Link href={secondaryHref} className="text-[14px] font-semibold underline underline-offset-4 hover:no-underline">
          {secondary}
        </Link>
      </div>
    </div>
  );
}

function SlideView({
  slide,
  tpl,
  brand,
  aiProduct,
}: {
  slide: Slide;
  tpl: Template | null;
  brand: Parameters<typeof LiveArtboard>[0]['brand'];
  aiProduct: { slug: string; priceCents: number } | null;
}) {
  if (slide.kind === 'ai') {
    const price = formatPrice(aiProduct);
    return (
      <div>
        <div className="flex h-[230px] items-center justify-center sm:h-[400px] lg:h-[440px]">
          <div className="origin-center scale-[0.62] sm:scale-90 lg:scale-100">
            <ProductBox3D />
          </div>
        </div>
        <SlideCaption
          kicker="New · AI widget"
          title="Chat Questions"
          sub="AI asks your chat a fresh question every few seconds, written live on the topic you pick. One OBS browser source."
          cta={`Get the widget${price ? ` · ${price}` : ''}`}
          ctaHref={aiProduct ? `/products/${aiProduct.slug}` : '/shop/widgets'}
          secondary="Try it in the studio"
          secondaryHref={tpl ? `/studio/new?template=${encodeURIComponent(tpl.id)}` : '/studio/new'}
        />
      </div>
    );
  }
  if (!tpl) return null;
  return (
    <div>
      <div className="flex h-[230px] items-center justify-center sm:h-[400px] lg:h-[440px]">
        <div className="w-full max-w-[640px] lg:max-w-[760px]">
          <LiveArtboard
            template={tpl}
            brand={brand}
            label={`${tpl.name} stream screen with your gamertag, live preview`}
            className="rounded-[10px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]"
          />
        </div>
      </div>
      <SlideCaption
        kicker={`Theme · ${slide.set.name}`}
        title={tpl.name}
        sub="Stream screens, thumbnails, overlays and end cards in one matching set — your gamertag front and center."
        cta="Shop the set"
        ctaHref={`/styles/${slide.set.style}`}
        secondary="Edit in the studio"
        secondaryHref={`/studio/new?template=${encodeURIComponent(tpl.id)}`}
      />
    </div>
  );
}

/** One full crossing of the stage (ms): fast in → slow center drift → fast exit left. */
const SLIDE_MS = 7000;
/** Where the exit leg begins (84% of the run) — manual jumps snap the outgoing product here. */
const EXIT_START_MS = 5880;
/** When the next product launches: once the outgoing one is well out the left door, so the two
 *  only ever share the stage at opposite edges and never overlap. */
const HANDOFF_MS = 6460;

/**
 * Homepage hero: the brand as a full-bleed acid field, the wordmark edge to edge with the W as a real
 * keycap, and a product runway underneath — one product at a time crosses the stage (the AI widget box
 * first, then each theme), personalised live with the channel name you type.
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

  const slides = useMemo<Slide[]>(() => {
    const out: Slide[] = [];
    if (ai) out.push({ kind: 'ai' });
    for (const s of sets) {
      const templateId = s.nameFirst ?? s.screen;
      if (templateId) out.push({ kind: 'theme', set: s, templateId });
    }
    return out;
  }, [ai, sets]);

  const [tpls, setTpls] = useState<Record<string, Template>>(() => Object.fromEntries(initial.map((t) => [t.id, t])));
  const tplsRef = useRef(tpls);
  tplsRef.current = tpls;

  // the runway: the last launch is the product on stage; the one before it is still finishing its exit
  const [launches, setLaunches] = useState<{ key: number; idx: number }[]>([{ key: 0, idx: 0 }]);
  const launchEls = useRef(new Map<number, HTMLDivElement>());
  const pendingJumpRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keyRef = useRef(0);
  const idxRef = useRef(0);
  const [reduced, setReduced] = useState(false);
  const reducedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const holdsRef = useRef(0);
  const timerRef = useRef<{ id: ReturnType<typeof setTimeout> | null; startedAt: number; remaining: number }>({ id: null, startedAt: 0, remaining: 0 });

  const brand = useMemo(() => {
    const h = sanitizeHandle(handle);
    return h ? BrandProfileSchema.parse({ name: h, handle: h, socials: { twitch: h, youtube: `@${h}`, tiktok: `@${h}` } }) : null;
  }, [handle]);

  const ensure = (id: string) => {
    if (tplsRef.current[id]) return;
    void fetchTemplate(id).then((t) => {
      if (t) setTpls((m) => (m[id] ? m : { ...m, [id]: t }));
    });
  };

  const isReady = (i: number) => {
    const s = slides[i];
    return s ? (s.kind === 'ai' ? true : Boolean(tplsRef.current[s.templateId])) : false;
  };

  const clearTimer = () => {
    if (timerRef.current.id) clearTimeout(timerRef.current.id);
    timerRef.current.id = null;
  };

  function schedule(ms: number) {
    clearTimer();
    timerRef.current = { id: setTimeout(fire, ms), startedAt: Date.now(), remaining: ms };
  }

  function launch(i: number) {
    idxRef.current = i;
    keyRef.current += 1;
    const entry = { key: keyRef.current, idx: i };
    setLaunches((ls) => [...ls, entry].slice(reducedRef.current ? -1 : -2));
    if (!reducedRef.current && slides.length > 1 && holdsRef.current === 0) schedule(HANDOFF_MS);
  }

  function fire() {
    // Anchor the handoff to the outgoing animation's own clock, not wall time: heavy canvas
    // mounts can start a run late, and launching against a late runner puts two products on
    // stage at once. If it is not at the handoff point yet, wait out the difference.
    const el = launchEls.current.get(keyRef.current);
    const run = el?.getAnimations().find((a) => (a as CSSAnimation).animationName === 'wkey-stage-run');
    if (run && typeof run.currentTime === 'number' && run.currentTime < HANDOFF_MS - 40) {
      schedule(HANDOFF_MS - run.currentTime);
      return;
    }
    const n = slides.length;
    for (let step = 1; step <= n; step++) {
      const i = (idxRef.current + step) % n;
      if (i !== idxRef.current && isReady(i)) {
        launch(i);
        return;
      }
    }
    schedule(800); // the next product is still loading; try again shortly
  }

  /** Hover or typing holds the stage; the run resumes where it left off when every hold is released. */
  const hold = () => {
    holdsRef.current += 1;
    if (holdsRef.current !== 1) return;
    setPaused(true);
    const t = timerRef.current;
    if (t.id) t.remaining = Math.max(0, t.remaining - (Date.now() - t.startedAt));
    clearTimer();
  };
  const release = () => {
    holdsRef.current = Math.max(0, holdsRef.current - 1);
    if (holdsRef.current !== 0) return;
    setPaused(false);
    if (!reducedRef.current && slides.length > 1) schedule(Math.max(timerRef.current.remaining, 300));
  };

  const goTo = (i: number) => {
    if (i === idxRef.current || !slides[i]) return;
    const s = slides[i];
    if (s.kind === 'theme' && !tplsRef.current[s.templateId]) {
      void fetchTemplate(s.templateId).then((t) => {
        if (!t) return;
        setTpls((m) => (m[s.templateId] ? m : { ...m, [s.templateId]: t }));
        if (idxRef.current !== i) goTo(i);
      });
      return;
    }
    if (reducedRef.current) {
      launch(i);
      return;
    }
    // throw the product on stage straight into its exit, then send the chosen one in behind it
    // once it is clear of the stage — the two never overlap
    clearTimer();
    if (pendingJumpRef.current) clearTimeout(pendingJumpRef.current);
    const el = launchEls.current.get(keyRef.current);
    const run = el?.getAnimations().find((a) => (a as CSSAnimation).animationName === 'wkey-stage-run');
    if (run && typeof run.currentTime === 'number' && run.currentTime < EXIT_START_MS) run.currentTime = EXIT_START_MS;
    pendingJumpRef.current = setTimeout(() => launch(i), HANDOFF_MS - EXIT_START_MS);
  };

  // Auto-run the runway (frozen entirely under prefers-reduced-motion; dots still switch products).
  useEffect(() => {
    const r = prefersReducedMotion();
    reducedRef.current = r;
    setReduced(r);
    if (r) {
      setLaunches((ls) => ls.slice(-1));
      return;
    }
    if (slides.length > 1) schedule(HANDOFF_MS);
    return () => {
      clearTimer();
      if (pendingJumpRef.current) clearTimeout(pendingJumpRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides.length]);

  // Keep the next two products warm so the handoff never shows an empty stage.
  const currentIdx = launches[launches.length - 1]?.idx ?? 0;
  useEffect(() => {
    for (const step of [1, 2]) {
      const s = slides[(currentIdx + step) % slides.length];
      if (s && s.kind === 'theme') ensure(s.templateId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, slides]);

  const current = slides[currentIdx];

  return (
    <section className="relative overflow-hidden bg-acid text-[#111110] selection:bg-[#111110] selection:text-acid">
      <DripLines tone="acid" className="absolute inset-0" />
      <div className="relative z-10 mx-auto w-full max-w-[1400px] px-4 pb-14 pt-8 sm:px-6 lg:px-10 lg:pb-20 lg:pt-10">
        <h1 className="sr-only">WKeyClub: stream overlays, screens and thumbnails you edit in your browser</h1>
        <Wordmark />

        <div className="mt-8 grid gap-8 border-t-2 border-[#111110] pt-6 lg:mt-10 lg:grid-cols-12 lg:gap-10">
          <p className="text-[19px] font-medium leading-snug lg:col-span-6 xl:text-[21px]">
            Stream overlays, screens and thumbnails for Twitch, YouTube and Kick. Type your channel name — every product on the stage renders with it, live.
          </p>
          <div className="flex lg:col-span-6 lg:justify-end">
            <label className="block w-full sm:max-w-[18rem]">
              <span className="text-[13px] font-semibold">Channel name</span>
              <span className="mt-1.5 flex h-12 items-center border-b-2 border-[#111110]">
                <span className="text-[20px] font-semibold">@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(sanitizeHandle(e.target.value))}
                  onFocus={hold}
                  onBlur={release}
                  placeholder="yourname"
                  spellCheck={false}
                  autoComplete="off"
                  autoCapitalize="off"
                  maxLength={24}
                  className="h-full w-full bg-transparent pl-1 text-[20px] font-semibold text-[#111110] outline-none placeholder:text-[#111110]/35"
                />
              </span>
            </label>
          </div>
        </div>

        {slides.length > 0 && (
          <div className="mt-8 lg:mt-10">
            {/* the product runway: each product crosses the stage alone, right to left */}
            <div
              className="wkey-stage grid"
              data-paused={paused || undefined}
              onMouseEnter={hold}
              onMouseLeave={release}
              aria-roledescription="carousel"
              aria-label="Featured products"
            >
              {launches.map((l, i) => {
                const active = i === launches.length - 1;
                const s = slides[l.idx];
                if (!s) return null;
                return (
                  <div
                    key={l.key}
                    ref={(el) => {
                      if (el) launchEls.current.set(l.key, el);
                      else launchEls.current.delete(l.key);
                    }}
                    className={cn(!reduced && 'wkey-stage-run')}
                    style={{ gridArea: '1 / 1' }}
                    aria-hidden={!active}
                    {...(active ? {} : { inert: true })}
                  >
                    <SlideView slide={s} tpl={s.kind === 'theme' ? (tpls[s.templateId] ?? null) : (ai ?? null)} brand={brand} aiProduct={aiProduct} />
                  </div>
                );
              })}
            </div>

            {slides.length > 1 && (
              <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Pick a product">
                  {slides.map((s, i) => (
                    <button
                      key={s.kind === 'ai' ? 'ai' : s.set.style}
                      type="button"
                      aria-label={`Show ${slideName(s)}`}
                      aria-current={i === currentIdx}
                      title={slideName(s)}
                      onClick={() => goTo(i)}
                      className={cn('grid size-9 place-items-center rounded-full transition-shadow', i === currentIdx ? 'ring-2 ring-[#111110]' : 'hover:ring-1 hover:ring-[#111110]/50')}
                    >
                      {s.kind === 'ai' ? (
                        <span className="grid size-6 place-items-center rounded-full bg-[#111110] text-[9px] font-extrabold text-acid">AI</span>
                      ) : (
                        <span className="size-6 rounded-full ring-1 ring-black/15" style={{ background: `linear-gradient(135deg, ${s.set.base} 0 50%, ${s.set.accent} 50% 100%)` }} />
                      )}
                    </button>
                  ))}
                </div>
                {current && (
                  <div className="text-[13px] font-semibold tabular-nums">
                    {String(currentIdx + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')} <span className="font-normal">· {slideName(current)}</span>
                  </div>
                )}
              </div>
            )}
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
