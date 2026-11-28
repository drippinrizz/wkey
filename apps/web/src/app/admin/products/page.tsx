import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { listAdminProducts } from '@/server/admin/products';
import { listAdminCategories } from '@/server/admin/categories';
import { PRODUCT_KINDS, PRODUCT_STATUSES } from '@/server/admin/validation';
import { None, PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, FilterBar, FilterSelect, FilterInput } from '@/components/admin/ui';
import { ProductQuickControls } from '@/components/admin/product-quick';
import { buttonClass } from '@/components/ui/button';
import { money, num, ago, humanize } from '@/components/admin/format';

export const metadata = { title: 'Products' };

type SP = Promise<{ status?: string; category?: string; kind?: string; q?: string; featured?: string }>;

export default async function ProductsPage({ searchParams }: { searchParams: SP }) {
  await requireAdminPage();
  const sp = await searchParams;
  const status = (PRODUCT_STATUSES as readonly string[]).includes(sp.status ?? '') ? sp.status : undefined;
  const kind = (PRODUCT_KINDS as readonly string[]).includes(sp.kind ?? '') ? sp.kind : undefined;
  const [rows, cats] = await Promise.all([
    listAdminProducts({ status, kind, category: sp.category || undefined, q: sp.q?.slice(0, 100) || undefined, featured: sp.featured === '1' }),
    listAdminCategories(),
  ]);
  const filtered = !!(status || kind || sp.category || sp.q || sp.featured);
  const featured = rows.filter((r) => r.featured).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Products"
        actions={
          <Link href="/admin/products/new" className={buttonClass('primary', 'sm')}>
            New product
          </Link>
        }
      >
        {num(rows.length)} shown, {featured} featured. The store lists featured products first, then by lowest sort number.
      </PageHeader>

      <FilterBar action="/admin/products" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="Name, slug or tagline" />
        <FilterSelect name="status" label="Status" value={status} options={PRODUCT_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
        <FilterSelect name="category" label="Category" value={sp.category} options={[...cats.map((c) => ({ value: c.slug, label: c.name })), { value: 'none', label: 'No category' }]} />
        <FilterSelect name="kind" label="Kind" value={kind} options={PRODUCT_KINDS.map((k) => ({ value: k, label: humanize(k) }))} />
        <FilterSelect name="featured" label="Featured" value={sp.featured} options={[{ value: '1', label: 'Featured only' }]} />
      </FilterBar>

      <Section meta="Sales figures are for the last 30 days" bodyClass="p-0 pt-1">
        <Table>
          <thead>
            <tr>
              <Th>Product</Th>
              <Th>Status</Th>
              <Th>Kind</Th>
              <Th>Category</Th>
              <Th align="right">Price</Th>
              <Th align="right">Contents</Th>
              <Th align="right">Sales, 30 days</Th>
              <Th align="center">Featured and sort</Th>
              <Th align="right">Updated</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <Tr key={p.id}>
                <Td className="max-w-[300px]">
                  <Link href={`/admin/products/${p.id}`} className="block truncate font-medium text-bone hover:underline hover:underline-offset-2">
                    {p.name}
                  </Link>
                  <div className="truncate font-mono text-[12px] text-mute">/{p.slug}</div>
                </Td>
                <Td>
                  <Pill status={p.status} />
                </Td>
                <Td>
                  <Tag>{p.kind}</Tag>
                </Td>
                <Td className="text-bone-2">{p.categoryName ?? <None />}</Td>
                <Td align="right" num>
                  {p.priceCents === 0 ? <span className="text-bone-2">Free</span> : money(p.priceCents)}
                  {p.compareAtCents !== null && <div className="text-[12px] text-mute line-through">{money(p.compareAtCents)}</div>}
                </Td>
                <Td align="right" num className="whitespace-nowrap text-mute">
                  {p.kind === 'bundle' ? `${p.bundleItems} products` : `${p.templates} templates, ${p.files} files`}
                </Td>
                <Td align="right" num>
                  {p.units30d ? (
                    <>
                      {money(p.revenue30dCents)}
                      <div className="text-[12px] text-mute">{p.units30d} sold</div>
                    </>
                  ) : (
                    <None />
                  )}
                </Td>
                <Td align="center">
                  <ProductQuickControls id={p.id} featured={p.featured} sort={p.sort} />
                </Td>
                <Td align="right" num className="whitespace-nowrap text-mute">
                  {ago(p.updatedAt)}
                </Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow cols={9}>{filtered ? 'No products match these filters' : 'No products yet. Create the first one.'}</EmptyRow>}
          </tbody>
        </Table>
      </Section>
    </div>
  );
}
