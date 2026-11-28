import { requireAdminPage } from '@/server/auth';
import { listAdminCategories } from '@/server/admin/categories';
import { PageHeader } from '@/components/admin/ui';
import { CategoryManager } from '@/components/admin/category-manager';

export const metadata = { title: 'Categories' };

export default async function CategoriesPage() {
  await requireAdminPage();
  const categories = await listAdminCategories();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Categories">
        Storefront sections and their landing pages at <code className="font-mono text-[13px]">/shop/&lt;slug&gt;</code>. The products column shows published out of total.
      </PageHeader>
      <CategoryManager categories={categories} />
    </div>
  );
}
