import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { MerchBag, MerchPicker } from '@/components/merch/picker';
import { merchProduct } from '@/server/merch';
import { pageMetadata, clampDescription, productJsonLd, breadcrumbJsonLd } from '@/lib/seo';
import { JsonLdScript } from '@/components/store/bits';

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await merchProduct(slug);
  if (!p) return {};
  const img = p.images[0];
  return pageMetadata({
    title: p.name,
    description: clampDescription(plain(p.description)),
    path: `/merch/${p.slug}`,
    image: img ? { url: img.url, width: img.width, height: img.height, alt: p.name } : null,
  });
}

export default async function MerchProductPage({ params }: Props) {
  const { slug } = await params;
  const p = await merchProduct(slug);
  if (!p) notFound();

  return (
    <Container className="pb-16 pt-8">
      <JsonLdScript
        data={[
          productJsonLd({
            name: p.name,
            slug: p.slug,
            path: `/merch/${p.slug}`,
            description: plain(p.description) || p.name,
            priceCents: Math.round(p.priceFrom * 100),
            currency: p.currency,
            images: p.images.map((i) => i.url),
            category: 'Apparel',
          }),
          breadcrumbJsonLd([
            { name: 'Home', path: '/' },
            { name: 'Merch', path: '/merch' },
            { name: p.name, path: `/merch/${p.slug}` },
          ]),
        ]}
      />
      <Link href="/merch" className="text-[14px] text-bone-2 hover:text-bone">
        Merch
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          {p.images.slice(0, 6).map((img, i) => (
            <div key={img.url} className={i === 0 ? 'overflow-hidden rounded-[6px] bg-ink-2 sm:col-span-2' : 'overflow-hidden rounded-[6px] bg-ink-2'}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={i === 0 ? p.name : ''} className="aspect-[3/4] size-full object-cover" loading={i === 0 ? 'eager' : 'lazy'} />
            </div>
          ))}
        </div>
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <h1 className="text-[32px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[40px]">{p.name}</h1>
            {p.description && <p className="mt-3 max-w-prose text-bone-2">{plain(p.description)}</p>}
            <div className="mt-8">
              <MerchPicker product={p} />
            </div>
            <div className="mt-10">
              <MerchBag />
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}
