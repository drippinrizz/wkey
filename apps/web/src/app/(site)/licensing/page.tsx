import type { Metadata } from 'next';
import Link from 'next/link';
import { FONTS } from '@wkey/templates';
import { Container } from '@/components/ui/primitives';
import { pageMetadata, breadcrumbJsonLd } from '@/lib/seo';
import { JsonLdScript, Breadcrumbs } from '@/components/store/bits';
import { LICENSE_SECTIONS, LICENSE_SUMMARY, LICENSE_UPDATED } from '@/content/licensing';

export const metadata: Metadata = pageMetadata({
  title: 'License: what you can do with WKeyClub templates',
  description:
    'License terms for WKeyClub overlays, templates and kits in plain English: the Standard license for your own channels (monetized included), the Extended license for client work, free templates, fonts and refunds.',
  path: '/licensing',
});

function fontSlug(family: string) {
  return family.toLowerCase().replace(/\s+/g, '-');
}

const listClass = 'mt-2 list-disc space-y-1.5 pl-5 text-[15px] text-bone-2 marker:text-mute-2';

export default function LicensingPage() {
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'License', path: '/licensing' },
  ];
  const updated = new Date(`${LICENSE_UPDATED}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return (
    <Container className="pt-8 sm:pt-10">
      <JsonLdScript data={breadcrumbJsonLd(crumbs)} />
      <Breadcrumbs items={crumbs} />
      <div className="mt-6 max-w-2xl">
        <h1 className="display text-[40px] sm:text-[52px]">License</h1>
        <p className="mt-4 text-[17px] text-bone-2">
          Anything you buy or download here can go on your own channels, including monetized ones, for as long as you like. You can’t resell or share the templates themselves.
        </p>
        <p className="mt-2 text-[14px] text-mute">
          Last updated <time dateTime={LICENSE_UPDATED}>{updated}</time>
        </p>
      </div>

      <div className="mt-10 grid max-w-5xl gap-4 md:grid-cols-2">
        {(['standard', 'extended'] as const).map((k) => {
          const l = LICENSE_SUMMARY[k];
          return (
            <div key={k} className="rounded-[8px] bg-ink-2 p-6">
              <h2 className="text-xl font-bold">
                <a href={`#${k}`} className="hover:underline hover:underline-offset-4">
                  {l.name}
                </a>
              </h2>
              <p className="mt-1 text-[14px] text-mute">{k === 'standard' ? 'Comes with every product.' : 'Only on products whose page says Extended license.'}</p>
              <p className="mt-3 text-bone-2">{l.oneLiner}</p>
              <div className="mt-4 grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-[14px] font-semibold">You can</h3>
                  <ul className={listClass}>
                    {l.can.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-[14px] font-semibold">You can’t</h3>
                  <ul className={listClass}>
                    {l.cannot.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-20 grid gap-12 lg:grid-cols-12">
        <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-24">
            <h2 className="text-[14px] font-semibold text-bone-2">On this page</h2>
            <ul className="mt-2 space-y-1.5 text-[14px]">
              {LICENSE_SECTIONS.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-mute hover:text-bone">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
        <div className="max-w-[72ch] space-y-14 lg:col-span-9">
          {LICENSE_SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="scroll-mt-24">
              <h2 className="display text-3xl">{s.title}</h2>
              <div className="prose-wk mt-3">
                {s.intro && <p>{s.intro}</p>}
                {s.body?.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
              {s.can && (
                <div className="mt-5">
                  <h3 className="font-semibold">You can</h3>
                  <ul className={listClass}>
                    {s.can.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {s.cannot && (
                <div className="mt-5">
                  <h3 className="font-semibold">You can’t</h3>
                  <ul className={listClass}>
                    {s.cannot.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {s.id === 'fonts' && (
                <p className="mt-5 text-[15px] text-bone-2">
                  License text for each font:{' '}
                  {FONTS.map((f, i) => (
                    <span key={f.family}>
                      {i > 0 && ', '}
                      <a href={`/fonts/licenses/${fontSlug(f.family)}.txt`} className="text-bone underline decoration-line-2 underline-offset-4 hover:decoration-bone">
                        {f.family}
                      </a>
                    </span>
                  ))}
                  . All are under the SIL Open Font License.
                </p>
              )}
              {s.id === 'refunds' && (
                <p className="mt-5 text-[15px] text-bone-2">
                  Something wrong with a file? Email{' '}
                  <a href="mailto:support@wkeyclub.com" className="text-bone underline decoration-line-2 underline-offset-4 hover:decoration-bone">
                    support@wkeyclub.com
                  </a>{' '}
                  with your order number, or open the order from your{' '}
                  <Link href="/account" className="text-bone underline decoration-line-2 underline-offset-4 hover:decoration-bone">
                    account
                  </Link>
                  .
                </p>
              )}
            </section>
          ))}

          <p className="border-t border-line pt-6 text-[14px] text-mute">
            This page explains our license in plain English and isn’t legal advice. If you’re unsure whether your use is covered, email{' '}
            <a href="mailto:support@wkeyclub.com" className="text-bone-2 underline decoration-line-2 underline-offset-4 hover:text-bone">
              support@wkeyclub.com
            </a>{' '}
            before you use a product, or ask a lawyer about your situation.
          </p>
        </div>
      </div>
    </Container>
  );
}
