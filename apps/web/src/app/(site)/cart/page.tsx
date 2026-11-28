import type { Metadata } from 'next';
import { Container } from '@/components/ui/primitives';
import { CartView } from '@/components/store/cart-view';
import { toCardProduct, type CardProduct } from '@/components/store/product-card';
import { products } from '@/components/store/queries';

export const metadata: Metadata = { title: 'Cart', robots: { index: false, follow: true }, alternates: { canonical: '/cart' } };

export default async function CartPage({ searchParams }: { searchParams: Promise<{ canceled?: string }> }) {
  const sp = await searchParams;
  // display data (images, labels) for cart lines; prices always come from the server quote
  const all = await products({ limit: 500 });
  const catalog: Record<string, CardProduct> = Object.fromEntries(all.map((p) => [p.slug, toCardProduct(p)]));
  const suggestions = [...all.filter((p) => p.priceCents === 0), ...all.filter((p) => p.featured && p.priceCents > 0)].slice(0, 4).map(toCardProduct);
  return (
    <Container className="pb-8 pt-10 sm:pt-14">
      <div className="label flex items-center gap-3">
        <span className="text-acid">[ Cart ]</span> Checkout in one step
      </div>
      <h1 className="display mt-5 text-[clamp(4.5rem,14vw,10rem)]">Your cart</h1>
      <div className="mt-10">
        <CartView catalog={catalog} suggestions={suggestions} canceled={sp.canceled === '1'} />
      </div>
    </Container>
  );
}
