import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getLibrary } from '@/server/commerce/library';
import { Container, EmptyState, Eyebrow } from '@/components/ui/primitives';
import { ButtonLink, buttonClass } from '@/components/ui/button';
import { ExportTile, OwnedProductCard, TemplateTile } from '@/components/account/library-blocks';

export const metadata: Metadata = { title: 'Library', robots: { index: false } };
export const dynamic = 'force-dynamic';

const SHORTCUTS = [
  { href: '/projects', label: 'Saved projects', hint: 'Pick up where you left off' },
  { href: '/studio/widgets', label: 'OBS widgets', hint: 'Countdowns, goals, tickers' },
  { href: '/brand', label: 'Brand Vault', hint: 'Colors, fonts, socials' },
  { href: '/account', label: 'Orders', hint: 'Receipts & history' },
];

function SectionTitle({ index, title, count, action }: { index: string; title: string; count?: number; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <div>
        <Eyebrow index={index}>{title}</Eyebrow>
        <h2 className="display mt-3 text-4xl sm:text-5xl">
          {title}
          {count != null && <span className="ml-3 align-top font-mono text-sm tracking-normal text-mute">{String(count).padStart(2, '0')}</span>}
        </h2>
      </div>
      {action}
    </div>
  );
}

export default async function LibraryPage() {
  const user = await requireUserPage('/library');
  const lib = await getLibrary(user.id);
  const empty = lib.items.length === 0;

  return (
    <Container className="py-12 sm:py-16">
      <header className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <Eyebrow index="LIB">{user.displayName || user.email}</Eyebrow>
          <h1 className="display mt-5 text-6xl sm:text-8xl">
            Your <span className="text-acid">library.</span>
          </h1>
          <p className="mt-5 max-w-xl text-bone-2">Everything you own lives here: open any template in the studio, grab your files and re-download exports. Purchases never expire.</p>
        </div>
        <nav aria-label="Library shortcuts" className="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-4 lg:w-[620px]">
          {SHORTCUTS.map((s) => (
            <Link key={s.href} href={s.href} className="group bg-ink-2 p-4 transition-colors hover:bg-ink-3">
              <div className="font-mono text-[12px] uppercase tracking-[0.14em] text-bone group-hover:text-acid">{s.label} →</div>
              <div className="mt-2 text-xs text-mute">{s.hint}</div>
            </Link>
          ))}
        </nav>
      </header>

      {empty ? (
        <div className="mt-14">
          <EmptyState
            title="Nothing in here yet."
            body={
              <>
                Start free: every tool works without buying anything, and{lib.freeTemplates > 1 ? ` ${lib.freeTemplates} free templates are` : lib.freeTemplates === 1 ? ' a free template is' : ' free templates are'} yours to customize and export. Anything you claim or buy shows up here.
              </>
            }
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <ButtonLink href="/tools">Open the free tools</ButtonLink>
                <ButtonLink href="/shop?price=free" variant="secondary">
                  Claim free templates
                </ButtonLink>
              </div>
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-16" aria-labelledby="owned">
            <SectionTitle index="01" title="Owned" count={lib.items.length} action={<ButtonLink href="/shop" variant="ghost" size="sm">Shop more →</ButtonLink>} />
            <div id="owned" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {lib.items.map((it) => (
                <OwnedProductCard key={it.product.id} item={it} />
              ))}
            </div>
          </section>

          <section className="mt-20" aria-labelledby="templates">
            <SectionTitle
              index="02"
              title="Unlocked templates"
              count={lib.templates.length}
              action={
                lib.freeTemplates > 0 ? (
                  <Link href="/shop?price=free" className="font-mono text-[12px] uppercase tracking-[0.14em] text-mute hover:text-acid">
                    + {lib.freeTemplates} free for everyone →
                  </Link>
                ) : undefined
              }
            />
            {lib.templates.length ? (
              <div id="templates" className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
                {lib.templates.map((t) => (
                  <TemplateTile key={t.id} t={t} />
                ))}
              </div>
            ) : (
              <p id="templates" className="mt-6 text-sm text-mute">
                Your products don&apos;t include premium templates — they&apos;re files and widgets. Free templates are always available in the studio.
              </p>
            )}
          </section>
        </>
      )}

      <section className="mt-20" aria-labelledby="exports">
        <SectionTitle index={empty ? '01' : '03'} title="Recent exports" count={lib.exports.length} action={<ButtonLink href="/projects" variant="ghost" size="sm">All projects →</ButtonLink>} />
        {lib.exports.length ? (
          <div id="exports" className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {lib.exports.map((e) => (
              <ExportTile key={e.id} e={e} />
            ))}
          </div>
        ) : (
          <div id="exports" className="mt-6 flex flex-col items-start gap-4 rounded-sm border border-dashed border-line-2 p-6 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-mute">Exports from the studio land here for quick re-download. Links are private and refresh every visit.</p>
            <Link href="/tools/thumbnail-maker" className={buttonClass('secondary', 'sm')}>
              Make a thumbnail
            </Link>
          </div>
        )}
      </section>
    </Container>
  );
}
