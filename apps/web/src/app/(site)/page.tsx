import Link from 'next/link';
import type { Metadata } from 'next';
import { STYLES, CATEGORIES } from '@wkey/templates';
import { Container, Marquee } from '@/components/ui/primitives';
import { ButtonLink } from '@/components/ui/button';
import { SITE } from '@/lib/site';
import { pageMetadata, organizationJsonLd, websiteJsonLd } from '@/lib/seo';
import { UtmCapture } from '@/components/store/utm-capture';
import { JsonLdScript, ArrowRight, ArrowUpRight } from '@/components/store/bits';
import { ProductCard, toCardProduct } from '@/components/store/product-card';
import { BrandHook } from '@/components/store/brand-hook';
import { heroTemplates, products, storeCategories } from '@/components/store/queries';
import { TOOL_BY_SLUG, FEATURED_TOOL_SLUGS } from '@/content/tools';
import { cn } from '@/lib/cn';
import { posterPalette } from '@/components/store/palette';

export const metadata: Metadata = pageMetadata({
  title: `${SITE.name} — Everything outside the game. Overlays, stream screens, thumbnails & brand kits`,
  absoluteTitle: true,
  description: SITE.description,
  path: '/',
});

export default async function Home() {
  const [hero, featured, all, categories] = await Promise.all([heroTemplates(), products({ featured: true, limit: 5 }), products({ limit: 500 }), storeCategories()]);
  const counts = new Map<string, number>();
  for (const p of all) if (p.categorySlug) counts.set(p.categorySlug, (counts.get(p.categorySlug) ?? 0) + 1);
  const freeCount = all.filter((p) => p.priceCents === 0).length;
  const drop = (featured.length ? featured : all).slice(0, 5).map(toCardProduct);
  const cats = categories.length ? categories : [];

  return (
    <>
      <JsonLdScript data={[organizationJsonLd(), websiteJsonLd()]} />
      <UtmCapture />

      {/* ───────────── HERO ───────────── */}
      <section className="grain relative overflow-hidden border-b border-line">
        <div className="grid-bg pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden />
        <Container className="relative pb-14 pt-10 sm:pt-14">
          <div className="label flex flex-wrap items-center justify-between gap-3">
            <span>
              <span className="text-acid">[ WKC ]</span> Creator supply — brand, screens, sponsors
            </span>
            <span className="hidden sm:inline">Overlays · Thumbnails · Widgets · Media kits</span>
          </div>
          <h1 className="display mt-8 text-[clamp(3.6rem,20.5vw,19rem)] leading-[0.84]">
            <span className="block animate-rise">Everything</span>
            <span className="block animate-rise [animation-delay:80ms]">
              outside <span className="text-transparent [-webkit-text-stroke:2px_var(--color-bone)]">the</span>
            </span>
            <span className="block animate-rise [animation-delay:160ms]">
              game<span className="text-acid">.</span>
            </span>
          </h1>
          <div className="mt-10 grid gap-10 border-t border-line pt-8 md:grid-cols-12">
            <p className="text-lg leading-relaxed text-bone-2 md:col-span-6 lg:col-span-5">
              Overlays, stream screens, thumbnails, widgets and media kits — designed like merch, customized in your browser, exported in seconds. The game is yours. Everything around it starts here.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row md:col-span-6 md:justify-end lg:col-span-7">
              <ButtonLink href="/shop" size="lg">
                Shop the drop <ArrowRight />
              </ButtonLink>
              <ButtonLink href="/tools" size="lg" variant="secondary">
                Free tools
              </ButtonLink>
            </div>
          </div>
          <dl className="mt-10 grid grid-cols-3 border-y border-line">
            {[
              ['10', 'Visual styles'],
              ['7', 'Free generators'],
              [freeCount ? String(freeCount).padStart(2, '0') : '1', freeCount ? 'Free downloads' : 'Brand Vault'],
            ].map(([n, l], i) => (
              <div key={l} className={cn('py-5', i > 0 && 'border-l border-line pl-4 sm:pl-6')}>
                <dt className="label">{l}</dt>
                <dd className="display mt-2 text-4xl sm:text-5xl">{n}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </section>

      {/* ───────────── LIVE HOOK ───────────── */}
      {hero.length > 0 && (
        <section className="border-b border-line py-20 sm:py-24" aria-labelledby="hook-title">
          <Container>
            <div className="label mb-10 flex items-center gap-3" id="hook-title">
              <span className="shrink-0 text-acid">[ 00 ]</span> Live preview — your brand, three templates
            </div>
            <BrandHook items={hero.map((h) => ({ id: h.id, name: h.name, kind: h.kind, template: h.template }))} />
          </Container>
        </section>
      )}

      <Marquee
        className="border-b border-line bg-ink-2 py-3.5 font-mono text-[12px] uppercase tracking-[0.18em] text-bone-2"
        items={['Starting soon', 'Be right back', 'Thumbnails that earn the click', 'OBS-ready', 'Twitch · Kick · YouTube', 'Media kits that get replies', 'Define once, generate everything']}
      />

      {/* ───────────── CATEGORIES ───────────── */}
      <section className="py-24" aria-labelledby="cats-title">
        <Container>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="label flex items-center gap-3">
                <span className="text-acid">[ 01 ]</span> The departments
              </div>
              <h2 id="cats-title" className="display mt-4 text-6xl sm:text-7xl lg:text-8xl">
                Shop by
                <br />
                what you need
              </h2>
            </div>
            <Link href="/shop" className="label flex items-center gap-2 text-bone hover:text-acid">
              All products {all.length > 0 && <span className="text-mute">({all.length})</span>} <ArrowRight />
            </Link>
          </div>
          <ol className="mt-14 border-t border-line">
            {cats.map((c, i) => {
              const builtin = CATEGORIES.find((x) => x.slug === c.slug);
              const n = counts.get(c.slug) ?? 0;
              return (
                <li key={c.slug}>
                  <Link href={`/shop/${c.slug}`} className="group grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-line py-6 transition-colors hover:bg-ink-2 sm:gap-8 sm:py-8">
                    <span className="label w-10 pl-1 text-mute-2 transition-colors group-hover:text-acid sm:w-16 sm:pl-3">{String(i + 1).padStart(2, '0')}</span>
                    <span className="min-w-0">
                      <span className="display block text-4xl transition-[color,transform] duration-300 group-hover:translate-x-2 group-hover:text-acid sm:text-6xl lg:text-7xl">{c.name}</span>
                      <span className="mt-2 block max-w-2xl text-sm text-mute sm:text-base">{c.tagline || builtin?.tagline}</span>
                    </span>
                    <span className="flex items-center gap-4 pr-1 sm:pr-3">
                      <span className="label hidden sm:block">{n ? `${n} item${n === 1 ? '' : 's'}` : 'Explore'}</span>
                      <span className="grid size-10 place-items-center rounded-full border border-line-2 transition-colors group-hover:border-acid group-hover:bg-acid group-hover:text-acid-ink sm:size-12">
                        <ArrowRight />
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </Container>
      </section>

      {/* ───────────── THE DROP ───────────── */}
      {drop.length > 0 && (
        <section className="border-t border-line py-24" aria-labelledby="drop-title">
          <Container>
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="label flex items-center gap-3">
                  <span className="text-acid">[ 02 ]</span> Featured
                </div>
                <h2 id="drop-title" className="display mt-4 text-6xl sm:text-7xl lg:text-8xl">
                  The drop
                </h2>
              </div>
              <p className="max-w-sm text-sm text-mute">Original packs, made in-house. Every one opens in the studio for free — buy only what you want to export clean.</p>
            </div>
            <div className="mt-12 grid gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
              {drop.map((p, i) => (
                <div key={p.slug} className={cn(i === 0 && 'flex sm:col-span-2 lg:row-span-2 [&>a]:w-full')}>
                  <ProductCard product={p} index={i} large={i === 0} preload={i === 0} />
                </div>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* ───────────── FREE TOOLS (acid band) ───────────── */}
      <section className="bg-acid py-20 text-acid-ink sm:py-24" aria-labelledby="tools-title">
        <Container>
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.14em]">[ 03 ] Free tools — no card, no trial</div>
              <h2 id="tools-title" className="display mt-4 text-6xl sm:text-7xl lg:text-8xl">
                Make it
                <br />
                right now
              </h2>
            </div>
            <p className="max-w-sm text-[15px] leading-relaxed">Six generators in the browser. Free templates export clean, forever. Premium styles are free to try with your own name on them.</p>
          </div>
          <ul className="mt-12 grid border-l border-t border-ink/25 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURED_TOOL_SLUGS.map((slug, i) => {
              const t = TOOL_BY_SLUG[slug];
              return (
                <li key={slug} className="border-b border-r border-ink/25">
                  <Link href={`/tools/${t.slug}`} className="group flex h-full min-h-40 flex-col sm:min-h-52 justify-between gap-8 p-6 transition-colors hover:bg-ink hover:text-bone">
                    <div className="flex items-start justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
                      <span>{String(i + 1).padStart(2, '0')}</span>
                      <ArrowUpRight className="size-5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-acid" />
                    </div>
                    <div>
                      <div className="display text-4xl sm:text-5xl">{t.name}</div>
                      <div className="mt-2 text-sm opacity-75">{t.makes}</div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Container>
      </section>

      {/* ───────────── STYLES ───────────── */}
      <section className="py-24" aria-labelledby="styles-title">
        <Container>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <div className="label flex items-center gap-3">
                <span className="text-acid">[ 04 ]</span> Style index
              </div>
              <h2 id="styles-title" className="display mt-4 text-6xl sm:text-7xl lg:text-8xl">
                Ten styles.
                <br />
                <span className="text-mute-2">Zero clip art.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm text-mute">Every product belongs to one design language, so a thumbnail, an overlay and a media kit from the same style read as one brand.</p>
          </div>
          <ul className="mt-12 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-3 lg:grid-cols-5">
            {STYLES.map((s, i) => (
              <li key={s.key} className="bg-ink">
                <Link href={`/styles/${s.key}`} className="group block p-4 sm:p-5">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-xs" style={{ background: s.swatch[0] }}>
                    <div className="absolute inset-x-0 bottom-0 h-1/3 transition-[height] duration-300 group-hover:h-1/2" style={{ background: s.swatch[1] }} />
                    <div className="absolute bottom-0 right-0 h-1/3 w-1/3 transition-[height] duration-300 group-hover:h-1/2" style={{ background: s.swatch[2] }} />
                    <span className="absolute left-3 top-3 font-mono text-[10px] uppercase tracking-[0.14em]" style={{ color: posterPalette(s.swatch).muted }}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-2">
                    <span className="display text-2xl transition-colors group-hover:text-acid">{s.name}</span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-snug text-mute">{s.blurb}</p>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      {/* ───────────── BRAND VAULT ───────────── */}
      <section className="border-y border-line bg-ink-2 py-24" aria-labelledby="vault-title">
        <Container className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="label flex items-center gap-3">
              <span className="text-acid">[ 05 ]</span> Brand Vault
            </div>
            <h2 id="vault-title" className="display mt-4 text-6xl sm:text-7xl">
              Define once.
              <br />
              <span className="text-acid">Generate everything.</span>
            </h2>
            <p className="mt-6 max-w-md text-bone-2">
              Your Brand Vault holds the things that make your channel yours. Every generator on WKeyClub reads from it, so the thumbnail you make tonight matches the overlay you made last month — and
              changing your color updates both.
            </p>
            <ol className="mt-10 space-y-5">
              {[
                ['Save your brand', 'Handle, colors, fonts, logo, socials and schedule.'],
                ['Open any template', 'It arrives already wearing your brand.'],
                ['Override anything', 'Per-project edits win; turn brand sync off whenever you like.'],
              ].map(([t, b], i) => (
                <li key={t} className="flex gap-5">
                  <span className="label mt-1 text-acid">{String(i + 1).padStart(2, '0')}</span>
                  <div>
                    <div className="font-semibold">{t}</div>
                    <div className="text-sm text-mute">{b}</div>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-10">
              <ButtonLink href="/brand" variant="bone">
                Set up your Brand Vault
              </ButtonLink>
            </div>
          </div>
          <div className="lg:col-span-7">
            <VaultDiagram />
          </div>
        </Container>
      </section>

      {/* ───────────── CHATCLIPTHAT ───────────── */}
      <section className="py-24" aria-labelledby="ccl-title">
        <Container>
          <div className="grid overflow-hidden rounded-xs border border-line lg:grid-cols-2">
            <div className="relative bg-bone p-8 text-ink sm:p-12">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink/60">[ 06 ] Sister product</div>
              <h2 id="ccl-title" className="display mt-5 text-5xl sm:text-7xl">
                Clips live at
                <br />
                {SITE.sister.name}.
              </h2>
              <p className="mt-6 max-w-md text-ink/75">
                {SITE.sister.name} watches your VODs and chat to find the moments worth posting, then cuts and captions them. WKeyClub makes those clips look like your channel — thumbnails, closing
                cards and the brand that ties them together.
              </p>
              <a
                href={SITE.sister.url}
                rel="noopener"
                className="mt-8 inline-flex h-12 items-center gap-2 rounded-xs bg-ink px-5 font-mono text-[12px] uppercase tracking-[0.12em] text-bone hover:bg-signal hover:text-ink"
              >
                Visit {SITE.sister.name} <ArrowUpRight />
              </a>
            </div>
            <div className="grid content-between gap-10 p-8 sm:p-12">
              <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-6 font-mono text-[12px] uppercase tracking-[0.12em]">
                <span className="text-mute">Find it</span>
                <span className="text-bone">{SITE.sister.name} spots the clip in chat</span>
                <span className="text-mute">Cut it</span>
                <span className="text-bone">Vertical edit, captions, hook</span>
                <span className="text-mute">Brand it</span>
                <span className="text-acid">WKeyClub closing card + thumbnail</span>
                <span className="text-mute">Ship it</span>
                <span className="text-bone">Shorts · TikTok · Reels · X</span>
              </div>
              <Link href="/tools/closing-cards" className="label flex items-center gap-2 text-bone hover:text-acid">
                Make a closing card for your clips <ArrowRight />
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* ───────────── CLOSER ───────────── */}
      <section className="border-t border-line pt-24" aria-label="Get started">
        <Container className="flex flex-col items-start gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="display text-[clamp(3rem,9vw,8.5rem)] leading-[0.86]">
            Your stream,
            <br />
            <span className="text-mute-2">but it looks</span>
            <br />
            paid-for<span className="text-acid">.</span>
          </h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/shop?price=free" size="lg">
              Grab the free stuff
            </ButtonLink>
            <ButtonLink href="/guides" size="lg" variant="secondary">
              OBS guides
            </ButtonLink>
          </div>
        </Container>
      </section>
    </>
  );
}

function VaultDiagram() {
  const inputs = [
    ['Handle', '@yourhandle'],
    ['Colors', '#C6FF3D · #F2F2EE · #FF4D2E'],
    ['Fonts', 'Anton / Inter Tight'],
    ['Socials', 'Twitch · YouTube · Kick · X'],
    ['Schedule', 'Mon / Wed / Fri — 7PM'],
  ];
  const outputs = ['Thumbnails', 'Stream screens', 'Closing cards', 'Overlays', 'Widgets', 'Media kit'];
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
      <div className="rounded-xs border border-line-2 bg-ink">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <span className="label text-bone">brand_vault.json</span>
          <span className="size-2 animate-blink rounded-full bg-acid" aria-hidden />
        </div>
        <dl className="divide-y divide-line">
          {inputs.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <dt className="label">{k}</dt>
              <dd className="truncate font-mono text-[12px] text-bone">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="flex items-center justify-center py-2 sm:flex-col sm:px-2" aria-hidden>
        <span className="hidden h-24 w-px bg-line-2 sm:block" />
        <span className="grid size-10 place-items-center rounded-full border border-acid text-acid">
          <ArrowRight className="rotate-90 sm:rotate-0" />
        </span>
        <span className="hidden h-24 w-px bg-line-2 sm:block" />
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-1">
        {outputs.map((o, i) => (
          <li key={o} className="flex items-center justify-between rounded-xs border border-line px-4 py-3 transition-colors hover:border-acid">
            <span className="text-sm font-semibold">{o}</span>
            <span className="label text-mute-2">{String(i + 1).padStart(2, '0')}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
