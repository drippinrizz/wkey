import type { Metadata } from 'next';
import Link from 'next/link';
import { FONTS } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs, ArrowUpRight } from '@/components/store/bits';
import { LICENSE_SECTIONS, LICENSE_SUMMARY, LICENSE_UPDATED } from '@/content/licensing';

export const metadata: Metadata = pageMetadata({
  title: 'Licensing — What You Can Do With Our Templates',
  description:
    'Plain-English license terms for WKeyClub overlays, templates and kits: Standard license for your own (monetized) channels, Extended license for client work, free templates, fonts and refunds.',
  path: '/licensing',
});

function fontSlug(family: string) {
  return family.toLowerCase().replace(/\s+/g, '-');
}

export default function LicensingPage() {
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Licensing', path: '/licensing' },
  ];
  return (
    <Container className="pt-10 sm:pt-14">
      <JsonLdScript data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs items={crumbs} />
      <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <div className="label flex items-center gap-3">
            <span className="text-acid">[ License ]</span> Updated{' '}
            {new Date(`${LICENSE_UPDATED}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}
          </div>
          <h1 className="display mt-5 text-[clamp(4rem,13vw,11rem)]">
            Use it.
            <br />
            <span className="text-acid">Make money.</span>
          </h1>
        </div>
        <p className="text-lg leading-relaxed text-bone-2 lg:col-span-4">
          The short version: everything you buy or download here can go on your own channels — monetized included — forever. Just don’t resell the templates themselves.
        </p>
      </div>

      {/* summary cards */}
      <div className="mt-16 grid gap-4 md:grid-cols-2">
        {(['standard', 'extended'] as const).map((k) => {
          const l = LICENSE_SUMMARY[k];
          return (
            <a key={k} href={`#${k}`} className="group rounded-xs border border-line p-6 transition-colors hover:border-line-2 hover:bg-ink-2 sm:p-8">
              <div className="label">{k === 'standard' ? 'Included with every product' : 'Marked on the product page'}</div>
              <div className="display mt-4 text-4xl group-hover:text-acid sm:text-5xl">{l.name}</div>
              <p className="mt-3 text-bone-2">{l.oneLiner}</p>
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <ul className="space-y-2 text-sm">
                  {l.can.map((c) => (
                    <li key={c} className="flex gap-2 text-bone">
                      <span className="text-acid" aria-hidden>
                        ✓
                      </span>
                      {c}
                    </li>
                  ))}
                </ul>
                <ul className="space-y-2 text-sm">
                  {l.cannot.map((c) => (
                    <li key={c} className="flex gap-2 text-mute">
                      <span className="text-signal" aria-hidden>
                        ✕
                      </span>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            </a>
          );
        })}
      </div>

      <div className="mt-24 grid gap-12 lg:grid-cols-12">
        <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24">
            <div className="label mb-3">On this page</div>
            <ol className="space-y-2 text-sm">
              {LICENSE_SECTIONS.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex gap-3 text-mute hover:text-acid">
                    <span className="font-mono text-[11px] text-mute-2">{String(i + 1).padStart(2, '0')}</span>
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>
        <div className="space-y-16 lg:col-span-9">
          {LICENSE_SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 border-t border-line pt-6">
              <div className="label flex items-center gap-3">
                <span className="text-acid">[ {String(i + 1).padStart(2, '0')} ]</span>
              </div>
              <h2 className="display mt-3 text-4xl sm:text-5xl">{s.title}</h2>
              <div className="prose-wk mt-4 max-w-3xl">
                {s.intro && <p>{s.intro}</p>}
                {s.body?.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {(s.can || s.cannot) && (
                <div className="mt-6 grid max-w-4xl gap-6 md:grid-cols-2">
                  {s.can && (
                    <div className="rounded-xs border border-line p-5">
                      <div className="label text-acid">You can</div>
                      <ul className="mt-4 space-y-3 text-[15px] text-bone-2">
                        {s.can.map((c) => (
                          <li key={c} className="flex gap-3">
                            <span className="text-acid" aria-hidden>
                              ✓
                            </span>
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {s.cannot && (
                    <div className="rounded-xs border border-line p-5">
                      <div className="label text-signal">You can’t</div>
                      <ul className="mt-4 space-y-3 text-[15px] text-bone-2">
                        {s.cannot.map((c) => (
                          <li key={c} className="flex gap-3">
                            <span className="text-signal" aria-hidden>
                              ✕
                            </span>
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
              {s.id === 'fonts' && (
                <ul className="mt-6 flex max-w-3xl flex-wrap gap-2">
                  {FONTS.map((f) => (
                    <li key={f.family}>
                      <a
                        href={`/fonts/licenses/${fontSlug(f.family)}.txt`}
                        className="inline-flex h-8 items-center gap-1.5 rounded-xs border border-line px-2.5 text-sm text-bone-2 hover:border-acid hover:text-acid"
                      >
                        {f.family} <span className="font-mono text-[10px] text-mute-2">OFL</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {s.id === 'refunds' && (
                <p className="mt-6 text-sm text-mute">
                  Something wrong with a file? Email{' '}
                  <a href="mailto:support@wkeyclub.com" className="text-bone underline underline-offset-4 hover:text-acid">
                    support@wkeyclub.com
                  </a>{' '}
                  with your order number, or open the order from your{' '}
                  <Link href="/account" className="text-bone underline underline-offset-4 hover:text-acid">
                    account
                  </Link>
                  .
                </p>
              )}
            </section>
          ))}

          <p className="rounded-xs border border-dashed border-line-2 p-5 text-sm text-mute">
            This page explains our license in plain English and is not legal advice. If anything here is unclear for your situation, ask us before you use a product — or talk to a lawyer for advice
            about your specific case.{' '}
            <Link href="/guides" className="inline-flex items-center gap-1 text-bone hover:text-acid">
              Support <ArrowUpRight className="size-3" />
            </Link>
          </p>
        </div>
      </div>
    </Container>
  );
}
