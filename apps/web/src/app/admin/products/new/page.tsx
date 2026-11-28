import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { listAdminCategories } from '@/server/admin/categories';
import { productOptions } from '@/server/admin/products';
import { templateOptions } from '@/server/admin/templates';
import { PageHeader } from '@/components/admin/ui';
import { ProductForm } from '@/components/admin/product-form';

export const metadata = { title: 'New product' };

export default async function NewProductPage() {
  await requireAdminPage();
  const [cats, templates, products] = await Promise.all([listAdminCategories(), templateOptions(), productOptions()]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="[ 05 ] Catalog / Products" title="New product">
        <Link href="/admin/products" className="hover:text-acid">
          ← All products
        </Link>
        <span className="mx-2 text-mute-2">·</span>Starts as a draft; files can be attached after the first save.
      </PageHeader>
      <ProductForm initial={null} categories={cats.map((c) => ({ id: c.id, name: c.name }))} templates={templates} products={products} />
    </div>
  );
}
