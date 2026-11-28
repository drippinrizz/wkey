import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { requireUserPage } from '@/server/auth';
import { getBrand } from '@/server/brand';
import { HttpError } from '@/server/http';
import { getOwnedKit } from '@/server/media-kits';
import { KitBuilder } from '@/components/media-kit/kit-builder';

export const metadata: Metadata = { title: 'Media kit builder', robots: { index: false } };

const ASSET = /^asset:\/\/[0-9a-f-]{36}$/i;

export default async function KitBuilderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUserPage(`/studio/media-kit/${id}`);
  const kit = await getOwnedKit(user.id, id).catch((err) => {
    if (err instanceof HttpError && err.status === 404) return null;
    throw err;
  });
  if (!kit) notFound();
  const brand = await getBrand(user.id);
  return (
    <KitBuilder
      initial={{ id: kit.id, slug: kit.slug, published: kit.published, data: kit.data, updatedAt: kit.updatedAt, imageUrl: kit.imageUrl, publicUrl: kit.publicUrl }}
      brand={{ colors: brand.colors, fonts: brand.fonts }}
      brandImages={{ avatar: ASSET.test(brand.avatarUrl) ? brand.avatarUrl : '', logo: ASSET.test(brand.logoUrl) ? brand.logoUrl : '' }}
    />
  );
}
