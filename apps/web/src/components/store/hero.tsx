'use client';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BrandProfileSchema, type Template } from '@wkey/templates';
import { cn } from '@/lib/cn';
import { LiveArtboard } from './live-artboard';
import { Keycap3D } from '@/components/brand/keycap-3d';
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

/** One drip column: a bar hanging from the top with a rounded bead, and an optional detached droplet. */
function dripPath(x: number, w: number, len: number) {
  const r = w / 2;
  return `M${x} 0 h${w} v${len} a${r} ${r} 0 0 1 ${-w} 0 z`;
}

/**
 * Background art for the acid hero: slightly darker green striped "drips" hanging from the top.
 * Purely decorative, behind the content, and does not scale with the type so it stays a calm texture.
 */
function HeroDrips() {
  // x, width, length per drip within a 160-wide tile; mixed lengths read as hand-made drips
  const drips: [number, number, number, boolean][] = [
    [14, 26, 300, true],
    [60, 18, 150, false],
    [96, 30, 420, true],
    [138, 14, 230, false],
  ];
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full">
      <defs>
        {/* tall tile so the drips hang only from the top and never repeat down the page */}
        <pattern id="wkey-hero-drips" width="160" height="1600" patternUnits="userSpaceOnUse">
          <g fill="#9bd41a" fillOpacity={0.4}>
            {drips.map(([x, w, len, drop], i) => (
              <g key={i}>
                <path d={dripPath(x, w, len)} />
                {drop && <circle cx={x + w / 2} cy={len + w / 2 + 16} r={w * 0.34} />}
              </g>
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#wkey-hero-drips)" />
    </svg>
  );
}

/**
 * Homepage hero: the brand as a full-bleed acid field, the wordmark edge to edge with the W as a real
 * keycap, and a live set (stream screen, thumbnail, Shorts end card) underneath that re-renders as you
 * type your channel name or switch style.
 */
export function Hero({ sets, initial }: { sets: HeroSet[]; initial: Template[] }) {
  for (const t of initial) cache.set(t.id, t);
  const [handle, setHandle] = useState('');
  const [active, setActive] = useState(0);
  // the preview auto-cycles through the styles until the viewer takes over (picks a style or types)
  const [paused, setPaused] = useState(false);
  const hoverRef = useRef(false);
  const [shown, setShown] = useState<{ set: HeroSet; screen: Template; thumb: Template; card: Template } | null>(() => {
    const s = sets[0];
    const get = (id?: string) => initial.find((t) => t.id === id);
    const screen = get(s?.screen), thumb = get(s?.thumb), card = get(s?.card);
    return s && screen && thumb && card ? { set: s, screen, thumb, card } : null;
  });

  const brand = useMemo(() => {
    const h = sanitizeHandle(handle);
    return h ? BrandProfileSchema.parse({ name: h, handle: h, socials: { twitch: h, youtube: `@${h}`, tiktok: `@${h}` } }) : null;
  }, [handle]);

  useEffect(() => {
    const s = sets[active];
    if (!s || shown?.set.style === s.style) return;
    let cancelled = false;
    Promise.all([fetchTemplate(s.screen), fetchTemplate(s.thumb), fetchTemplate(s.card)]).then(([screen, thumb, card]) => {
      if (!cancelled && screen && thumb && card) setShown({ set: s, screen, thumb, card });
    });
    return () => {
      cancelled = true;
    };
  }, [active, sets, shown?.set.style]);

  // Carousel: rotate through the styles on a timer until the viewer takes over or prefers reduced motion.
  useEffect(() => {
    if (paused || sets.length <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      if (!hoverRef.current && document.visibilityState === 'visible') setActive((a) => (a + 1) % sets.length);
    }, 4000);
    return () => clearInterval(id);
  }, [paused, sets.length]);

  const cardArtboard = shown?.card.artboards.find((a) => a.id === 'vertical')?.id ?? shown?.card.artboards.find((a) => a.height > a.width)?.id;

  return (
    <section className="relative overflow-hidden bg-acid text-[#111110] selection:bg-[#111110] selection:text-acid">
      <HeroDrips />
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
            className="mt-10 grid grid-cols-12 items-end gap-4 sm:gap-6 lg:mt-12"
            onMouseEnter={() => (hoverRef.current = true)}
            onMouseLeave={() => (hoverRef.current = false)}
          >
            <figure className="col-span-12 sm:col-span-6">
              <LiveArtboard template={shown.screen} brand={brand} label={`${shown.screen.name}, live preview`} className="rounded-[10px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]" />
              <figcaption className="mt-2.5 flex justify-between text-[14px] font-medium">
                <span>Starting Soon screen</span>
                <Link href={`/studio/new?template=${encodeURIComponent(shown.screen.id)}`} className="underline underline-offset-4 hover:no-underline">
                  Edit
                </Link>
              </figcaption>
            </figure>
            <figure className="col-span-8 sm:col-span-4">
              <LiveArtboard template={shown.thumb} brand={brand} label={`${shown.thumb.name}, live preview`} className="rounded-[10px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]" />
              <figcaption className="mt-2.5 flex justify-between text-[14px] font-medium">
                <span>YouTube thumbnail</span>
                <Link href={`/studio/new?template=${encodeURIComponent(shown.thumb.id)}`} className="underline underline-offset-4 hover:no-underline">
                  Edit
                </Link>
              </figcaption>
            </figure>
            {cardArtboard && (
              <figure className="col-span-4 sm:col-span-2">
                <div className="rounded-[18px] bg-[#111110] p-[4px] shadow-[0_30px_60px_-25px_rgba(20,30,0,0.65)]">
                  <LiveArtboard template={shown.card} artboardId={cardArtboard} brand={brand} label={`${shown.card.name}, live preview`} className="rounded-[14px]" />
                </div>
                <figcaption className="mt-2.5 text-[14px] font-medium">Shorts end card</figcaption>
              </figure>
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
