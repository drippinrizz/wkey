import Link from 'next/link';
import { Container } from '@/components/ui/primitives';

export function NotFoundContent() {
  return (
    <Container className="py-24 text-center">
      <p className="display text-[72px] leading-none">404</p>
      <h1 className="mt-4 text-2xl font-bold">That page is gone</h1>
      <p className="mx-auto mt-3 max-w-md text-bone-2">
        The whole site is one product now: a lil AI co-host that lives on your stream and talks with your chat.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/buddy" className="inline-flex h-11 items-center rounded-[8px] bg-acid px-5 text-[15px] font-bold text-acid-ink hover:bg-acid-2">
          Make your buddy
        </Link>
        <Link href="/" className="inline-flex h-11 items-center rounded-[8px] bg-ink-3 px-5 text-[15px] font-semibold text-bone hover:bg-ink-4">
          Home
        </Link>
      </div>
    </Container>
  );
}
