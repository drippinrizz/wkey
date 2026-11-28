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
      <PageHeader back={{ href: '/admin/products', label: 'All products' }} title="New product">
        New products start as drafts. You can attach files after the first save.
      </PageHeader>
      <ProductForm initial={null} categories={cats.map((c) => ({ id: c.id, name: c.name }))} templates={templates} products={products} />
    </div>
  );
}
