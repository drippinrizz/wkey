import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getAdminProduct, productOptions } from '@/server/admin/products';
import { listAdminCategories } from '@/server/admin/categories';
import { templateOptions } from '@/server/admin/templates';
import { PageHeader, Pill } from '@/components/admin/ui';
import { ProductForm } from '@/components/admin/product-form';
import { Notice } from '@/components/admin/fields';
import { money, num } from '@/components/admin/format';

export const metadata = { title: 'Edit product' };

export default async function EditProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; duplicated?: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  const sp = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const [detail, cats, templates, products] = await Promise.all([getAdminProduct(id), listAdminCategories(), templateOptions(), productOptions()]);
  if (!detail) notFound();
  const p = detail.product;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ href: '/admin/products', label: 'All products' }}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 whitespace-normal">
            {p.name} <Pill status={p.status} />
          </span>
        }
      >
        <span className="tabular-nums">
          {num(detail.stats.units)} sold, {money(detail.stats.revenueCents)} lifetime revenue, {num(detail.stats.entitlements)} active owners.
        </span>
      </PageHeader>
      {sp.created && <Notice tone="ok">Product created as a {p.status}. Attach downloadable files below, then publish.</Notice>}
      {sp.duplicated && <Notice tone="ok">Duplicated as a draft. Templates and bundle items were copied, files were not. Change the name and slug before publishing.</Notice>}
      <ProductForm
        initial={{
          id: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          description: p.description,
          categoryId: p.categoryId,
          kind: p.kind,
          style: p.style,
          priceCents: p.priceCents,
          compareAtCents: p.compareAtCents,
          status: p.status,
          featured: p.featured,
          sort: p.sort,
          platforms: p.platforms,
          included: p.included,
          media: p.media,
          tool: p.tool,
          installGuide: p.installGuide,
          licenseType: p.licenseType,
          membershipIncluded: p.membershipIncluded,
          seoTitle: p.seoTitle,
          seoDescription: p.seoDescription,
          templateIds: p.templateIds,
          bundleProductIds: p.bundleProductIds,
          publishedAt: p.publishedAt,
        }}
        categories={cats.map((c) => ({ id: c.id, name: c.name }))}
        templates={templates}
        products={products}
        files={detail.files.map((f) => ({ id: f.id, filename: f.filename, mime: f.mime, bytes: f.bytes, version: f.version, createdAt: f.createdAt }))}
      />
    </div>
  );
}
