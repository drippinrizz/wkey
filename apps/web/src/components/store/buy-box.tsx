'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { cart, useCart } from '@/lib/cart';
import { track } from '@/lib/track';
import { buttonClass } from '@/components/ui/button';

type ClaimState = 'idle' | 'busy' | 'done' | 'error';

/** Purchase actions for a product: add to cart / get it free / owned, plus "Try it in the editor". */
export function BuyBox({ slug, name, priceCents, owned, studioHref }: { slug: string; name: string; priceCents: number; owned: boolean; studioHref: string | null }) {
  const router = useRouter();
  const lines = useCart();
  const inCart = lines.some((l) => l.slug === slug);
  const [claim, setClaim] = useState<ClaimState>('idle');
  const [message, setMessage] = useState('');
  const free = priceCents === 0;

  async function onClaim() {
    setClaim('busy');
    setMessage('');
    try {
      const res = await fetch('/api/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug }) });
      if (res.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/products/${slug}`)}`);
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message || 'Could not add this to your library. Try again.');
      }
      setClaim('done');
      router.refresh();
    } catch (e) {
      setClaim('error');
      setMessage(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    }
  }

  function onAdd() {
    cart.add(slug);
    track('add_to_cart', { slug, priceCents });
  }

  const studio = studioHref ? (
    <Link href={studioHref} className={buttonClass('secondary', 'lg', 'w-full')}>
      {owned || claim === 'done' ? 'Open in the editor' : 'Try it in the editor'}
    </Link>
  ) : null;

  if (owned || claim === 'done') {
    return (
      <div className="space-y-3">
        <p className="text-[15px] text-bone">{claim === 'done' ? `${name} is now in your library.` : 'You own this. It’s in your library.'}</p>
        <Link href="/library" className={buttonClass('primary', 'lg', 'w-full')}>
          Go to your library
        </Link>
        {studio}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {free ? (
        <button type="button" onClick={onClaim} disabled={claim === 'busy'} className={buttonClass('primary', 'lg', 'w-full')}>
          {claim === 'busy' ? 'Adding to your library…' : 'Get it free'}
        </button>
      ) : inCart ? (
        <>
          <Link href="/cart" className={buttonClass('primary', 'lg', 'w-full')}>
            Go to cart
          </Link>
          <p className="text-center text-[13px] text-mute">This is in your cart.</p>
        </>
      ) : (
        <button type="button" onClick={onAdd} className={buttonClass('primary', 'lg', 'w-full')}>
          Add to cart
        </button>
      )}
      {studio}
      {message && (
        <p role="alert" className="text-[14px] text-danger">
          {message}
        </p>
      )}
    </div>
  );
}

export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    track('view_product', { slug });
  }, [slug]);
  return null;
}
