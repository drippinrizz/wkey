import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Container } from '@/components/ui/primitives';
import { requireUserPage } from '@/server/auth';
import { getListing } from '@/server/market/listings';
import { ListingEditor, type ListingView } from '@/components/market/listing-editor';

export const metadata: Metadata = { title: 'Edit listing', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUserPage(`/sell/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  let view: ListingView;
  try {
    const l = await getListing(user.id, id);
    view = {
      product: {
        id: l.product.id,
        slug: l.product.slug,
        name: l.product.name,
        tagline: l.product.tagline,
        description: l.product.description,
        kind: l.product.kind,
        priceCents: l.product.priceCents,
        licenseType: l.product.licenseType,
        included: l.product.included,
        media: l.product.media.map((m) => ({ url: m.url, alt: m.alt ?? '', kind: m.kind })),
      },
      reviewStatus: l.reviewStatus,
      rejectionReason: l.rejectionReason,
      files: l.files,
    };
  } catch {
    notFound();
  }

  return (
    <Container className="max-w-3xl pb-16 pt-10 sm:pt-14">
      <Link href="/sell" className="text-[13px] font-medium text-mute hover:text-bone">
        ← Your store
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="display text-[36px]">{view.product.name}</h1>
        {view.reviewStatus === 'approved' && (
          <Link href={`/products/${view.product.slug}`} className="text-[14px] text-bone-2 underline decoration-line-2 underline-offset-4 hover:text-bone">
            View in the market
          </Link>
        )}
      </div>
      <div className="mt-8">
        <ListingEditor listing={view} />
      </div>
    </Container>
  );
}
