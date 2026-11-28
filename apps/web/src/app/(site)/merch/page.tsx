import Link from 'next/link';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { MerchBag } from '@/components/merch/picker';
import { merchEnabled, merchProducts } from '@/server/merch';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { SITE } from '@/lib/site';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'Merch',
  description: 'WKeyClub hoodies: Hold W, Forward Only and No Reverse. Super heavyweight, oversized, made to order and shipped worldwide.',
  path: '/merch',
});

const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);

export default async function MerchPage() {
  // Until the Storefront token is set, send people to the hosted shop instead of an empty page.
  if (!merchEnabled()) redirect(SITE.merch.url);
  const products = await merchProducts();

  return (
    <Container className="pb-16 pt-12">
      <JsonLdScript
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Merch', path: '/merch' },
          ]),
          itemListJsonLd('WKeyClub merch', products.map((p) => ({ name: p.name, path: `/merch/${p.slug}` }))),
        ]}
      />
      <h1 className="text-[40px] font-extrabold leading-none tracking-[-0.035em] sm:text-[56px]">Merch</h1>
      <p className="mt-4 max-w-xl text-bone-2">Heavyweight hoodies, printed to order. Pick a size here and pay on the secure checkout page.</p>

      <div className="mt-8">
        <MerchBag />
      </div>

      {products.length ? (
        <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => {
            const img = p.images[0];
            const colors = new Set(p.variants.map((v) => v.color?.name).filter(Boolean));
            return (
              <Link key={p.id} href={`/merch/${p.slug}`} className="group">
                <div className="relative aspect-[3/4] overflow-hidden rounded-[6px] bg-ink-2">
                  {img && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={img.url} alt={p.name} className="size-full object-cover" loading="lazy" />
                  )}
                </div>
                <h2 className="mt-3 font-semibold group-hover:underline group-hover:underline-offset-4">{p.name}</h2>
                <p className="mt-0.5 text-[14px] text-bone-2">
                  {money(p.priceFrom)}
                  {colors.size > 1 ? ` · ${colors.size} colors` : ''}
                </p>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="mt-10 text-bone-2">
          The shop is restocking. Try again shortly, or browse it at{' '}
          <a href={SITE.merch.url} className="text-bone underline underline-offset-4">
            the hosted shop
          </a>
          .
        </p>
      )}
    </Container>
  );
}
