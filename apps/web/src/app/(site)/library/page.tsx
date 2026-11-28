import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { getLibrary } from '@/server/commerce/library';
import { Container, EmptyState } from '@/components/ui/primitives';
import { ButtonLink, buttonClass } from '@/components/ui/button';
import { ExportTile, OwnedProductCard, TemplateTile } from '@/components/account/library-blocks';

export const metadata: Metadata = { title: 'Library', robots: { index: false } };
export const dynamic = 'force-dynamic';

const SHORTCUTS = [
  { href: '/projects', label: 'Saved projects' },
  { href: '/studio/widgets', label: 'OBS widgets' },
  { href: '/brand', label: 'Brand vault' },
  { href: '/account', label: 'Order history' },
];

function SectionTitle({ id, title, meta, action }: { id: string; title: string; meta?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div>
        <h2 id={id} className="display text-2xl">
          {title}
        </h2>
        {meta && <p className="mt-1.5 text-[14px] text-mute">{meta}</p>}
      </div>
      {action}
    </div>
  );
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default async function LibraryPage() {
  const user = await requireUserPage('/library');
  const lib = await getLibrary(user.id);
  const empty = lib.items.length === 0;
  const freeLine =
    lib.freeTemplates > 0 ? `${plural(lib.freeTemplates, 'free template')} ${lib.freeTemplates === 1 ? 'is' : 'are'} also open to everyone in the editor.` : undefined;

  return (
    <Container className="py-10 sm:py-14">
      <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="display text-[32px] sm:text-[40px]">Your library</h1>
          <p className="mt-3 text-[16px] text-bone-2">
            Everything you&apos;ve claimed or bought. Open a template to customize it, or download the files. Purchases don&apos;t expire.
          </p>
        </div>
        <nav aria-label="Library shortcuts" className="flex flex-wrap gap-x-6 gap-y-2">
          {SHORTCUTS.map((s) => (
            <Link key={s.href} href={s.href} className="text-[14px] font-medium text-bone-2 hover:text-bone hover:underline hover:underline-offset-4">
              {s.label}
            </Link>
          ))}
        </nav>
      </header>

      {empty ? (
        <div className="mt-10">
          <EmptyState
            title="You don't own anything yet"
            body={
              <>
                Templates you claim or buy show up here. The tools work without buying anything
                {lib.freeTemplates > 0 ? `, and ${plural(lib.freeTemplates, 'template')} ${lib.freeTemplates === 1 ? 'is' : 'are'} free to keep` : ''}.
              </>
            }
            action={
              <div className="mt-2 flex flex-wrap gap-3">
                <ButtonLink href="/shop?price=free">Browse free templates</ButtonLink>
                <ButtonLink href="/tools" variant="secondary">
                  Open the tools
                </ButtonLink>
              </div>
            }
          />
        </div>
      ) : (
        <>
          <section className="mt-12" aria-labelledby="owned">
            <SectionTitle
              id="owned"
              title="Products you own"
              meta={plural(lib.items.length, 'product')}
              action={
                <Link href="/shop" className="text-[14px] font-medium text-bone-2 hover:text-bone">
                  Shop for more
                </Link>
              }
            />
            <div className="mt-6 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {lib.items.map((it) => (
                <OwnedProductCard key={it.product.id} item={it} />
              ))}
            </div>
          </section>

          <section className="mt-16" aria-labelledby="templates">
            <SectionTitle
              id="templates"
              title="Templates you can customize"
              meta={lib.templates.length ? `${plural(lib.templates.length, 'template')} from your products. ${freeLine ?? ''}` : freeLine}
              action={
                lib.freeTemplates > 0 ? (
                  <Link href="/shop?price=free" className="text-[14px] font-medium text-bone-2 hover:text-bone">
                    See free templates
                  </Link>
                ) : undefined
              }
            />
            {lib.templates.length ? (
              <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 xl:grid-cols-5">
                {lib.templates.map((t) => (
                  <TemplateTile key={t.id} t={t} />
                ))}
              </div>
            ) : (
              <p className="mt-4 max-w-xl text-[14px] text-bone-2">Your products don&apos;t include editable templates. They come as downloadable files and widgets.</p>
            )}
          </section>
        </>
      )}

      <section className="mt-16" aria-labelledby="exports">
        <SectionTitle
          id="exports"
          title="Recent exports"
          meta={lib.exports.length ? 'Download links are private and are made fresh each time you open this page.' : undefined}
          action={
            <Link href="/projects" className="text-[14px] font-medium text-bone-2 hover:text-bone">
              All saved projects
            </Link>
          }
        />
        {lib.exports.length ? (
          <div className="mt-6 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {lib.exports.map((e) => (
              <ExportTile key={e.id} e={e} />
            ))}
          </div>
        ) : (
          <div className="mt-5 flex flex-col items-start gap-4 rounded-[8px] bg-ink-2 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[14px] text-bone-2">Images you export from the editor show up here, so you can download them again later.</p>
            <Link href="/tools/thumbnail-maker" className={buttonClass('secondary', 'sm', 'shrink-0')}>
              Make a thumbnail
            </Link>
          </div>
        )}
      </section>
    </Container>
  );
}
