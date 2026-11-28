import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Container } from '@/components/ui/primitives';
import { requireUserPage } from '@/server/auth';
import { getSeller } from '@/server/market/sellers';
import { ListingEditor } from '@/components/market/listing-editor';

export const metadata: Metadata = { title: 'New listing', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function NewListingPage() {
  const user = await requireUserPage('/sell/new');
  const seller = await getSeller(user.id);
  if (!seller) redirect('/sell');

  return (
    <Container className="max-w-3xl pb-16 pt-10 sm:pt-14">
      <h1 className="display text-[36px]">New listing</h1>
      <p className="mt-2 text-[15px] text-mute">Save the details first — then you can add files and previews.</p>
      <div className="mt-8">
        <ListingEditor listing={null} isNew />
      </div>
    </Container>
  );
}
