import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/ui/primitives';
import { MerchBag } from '@/components/merch/picker';
import { merchEnabled, merchProducts } from '@/server/merch';
import { pageMetadata, breadcrumbJsonLd, itemListJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';
import { lookbook } from '@/lib/merch-lookbook';

export const revalidate = 300;

export const metadata: Metadata = pageMetadata({
  title: 'Merch',
  description:
    'WKeyClub hoodies: Hold W, Forward Only and No Reverse. Super heavyweight, oversized, made to order and shipped worldwide.',
  path: '/merch',
});

const money = (n: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: n % 1 ? 2 : 0,
  }).format(n);

export default async function MerchPage() {
  const enabled = merchEnabled();
  const products = await merchProducts();
  const showLookbook = !enabled || !products.length;
  const listing = products.length
    ? products.map((product) => {
        const colors = new Set(product.variants.map((v) => v.color?.name).filter(Boolean));
        return {
          slug: product.slug,
          name: product.name,
          image: product.images[0]?.url,
          detail: money(product.priceFrom) + (colors.size > 1 ? ` · ${colors.size} colors` : ''),
        };
      })
    : lookbook.map((piece) => ({
        slug: piece.slug,
        name: piece.name,
        image: `/merch/${piece.slug}.webp`,
        detail: piece.color,
      }));

  return (
    <Container className="pb-16 pt-12">
      <JsonLdScript
        data={[
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Merch', path: '/merch' },
          ]),
          itemListJsonLd(
            'WKeyClub merch',
            listing.map((p) => ({ name: p.name, path: `/merch/${p.slug}` })),
          ),
        ]}
      />
      <h1 className="text-[40px] font-extrabold leading-none tracking-[-0.035em] sm:text-[56px]">Merch</h1>
      <p className="mt-4 max-w-xl text-bone-2">
        {showLookbook
          ? 'The club’s heavyweight hoodie collection.'
          : 'Heavyweight hoodies, printed to order. Pick a size here and pay on the secure checkout page.'}
      </p>

      {enabled && (
        <div className="mt-8">
          <MerchBag />
        </div>
      )}

      <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {listing.map((piece) => (
          <Link key={piece.slug} href={`/merch/${piece.slug}`} className="group">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[6px] bg-ink-2">
              {piece.image && (
                <img
                  src={piece.image}
                  alt={piece.name}
                  loading="lazy"
                  className={showLookbook ? 'size-full bg-black object-contain' : 'size-full object-cover'}
                />
              )}
            </div>
            <h2 className="mt-3 font-semibold group-hover:underline group-hover:underline-offset-4">
              {piece.name}
            </h2>
            <p className="mt-0.5 text-[14px] text-bone-2">{piece.detail}</p>
          </Link>
        ))}
      </div>
    </Container>
  );
}
