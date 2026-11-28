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
      <h1 className="display text-[40px] sm:text-[52px]">Cart</h1>
      <div className="mt-8">
        <CartView catalog={catalog} suggestions={suggestions} canceled={sp.canceled === '1'} />
      </div>
    </Container>
  );
}
