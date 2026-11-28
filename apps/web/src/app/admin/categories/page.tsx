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
      <PageHeader eyebrow="[ 07 ] Catalog" title="Categories">
        Storefront sections and their SEO landing pages (/shop/&lt;slug&gt;). Published / total products per category.
      </PageHeader>
      <CategoryManager categories={categories} />
    </div>
  );
}
