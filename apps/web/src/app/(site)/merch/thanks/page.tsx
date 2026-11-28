import Link from 'next/link';
import type { Metadata } from 'next';
import { Container } from '@/components/ui/primitives';
import { ClearBag } from '@/components/merch/clear-bag';

export const metadata: Metadata = { title: 'Order received', robots: { index: false } };

export default function MerchThanks() {
  return (
    <Container className="pb-24 pt-16">
      <ClearBag />
      <h1 className="text-[40px] font-extrabold leading-none tracking-[-0.035em]">Order received</h1>
      <p className="mt-4 max-w-xl text-bone-2">
        Thanks. Your receipt is on its way by email. Each piece is made to order, so it usually ships in 3 to 7 business days, and you get tracking by
        email when it does.
      </p>
      <Link href="/merch" className="mt-8 inline-block text-[15px] font-semibold underline underline-offset-4 hover:no-underline">
        Back to merch
      </Link>
    </Container>
  );
}
