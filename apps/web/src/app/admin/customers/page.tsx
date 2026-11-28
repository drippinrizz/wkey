import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { searchCustomers } from '@/server/admin/customers';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, FilterBar, FilterInput, FilterSelect } from '@/components/admin/ui';
import { ago, money, num, ymd } from '@/components/admin/format';

export const metadata = { title: 'Customers' };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const role = sp.role === 'admin' || sp.role === 'customer' ? sp.role : undefined;
  const rows = await searchCustomers({ q: sp.q?.slice(0, 200), role, limit: 200 });
  const filtered = !!(sp.q || role);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="[ 03 ] Business" title="Customers">
        Sorted by lifetime spend. Search by email, name or user id.
      </PageHeader>
      <FilterBar action="/admin/customers" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="email or name" className="w-72" />
        <FilterSelect name="role" label="Role" value={role} options={[{ value: 'customer', label: 'customer' }, { value: 'admin', label: 'admin' }]} />
      </FilterBar>
      <Section title="Customers" meta={`${rows.length} shown${rows.length === 200 ? ' (limit)' : ''}`} bodyClass="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Customer</Th>
              <Th>Role</Th>
              <Th align="right">Orders</Th>
              <Th align="right">Spent</Th>
              <Th align="right">Owns</Th>
              <Th align="right">Projects</Th>
              <Th align="right">Last order</Th>
              <Th align="right">Joined</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <Tr key={c.id}>
                <Td className="max-w-[300px]">
                  <Link href={`/admin/customers/${c.id}`} className="block truncate text-bone hover:text-acid">
                    {c.email ?? c.id}
                  </Link>
                  {c.displayName && <div className="truncate text-[11px] text-mute">{c.displayName}</div>}
                </Td>
                <Td>
                  <Pill status={c.role} />
                </Td>
                <Td align="right" mono>{num(c.orders)}</Td>
                <Td align="right" mono className={c.spentCents ? 'text-bone' : 'text-mute'}>{money(c.spentCents)}</Td>
                <Td align="right" mono>{num(c.entitlements)}</Td>
                <Td align="right" mono>{num(c.projects)}</Td>
                <Td align="right" mono className="text-mute">{c.lastOrderAt ? ago(c.lastOrderAt) : '—'}</Td>
                <Td align="right" mono className="text-mute">{ymd(c.createdAt)}</Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow cols={8}>{filtered ? 'No customers match' : 'No customers yet'}</EmptyRow>}
          </tbody>
        </Table>
      </Section>
    </div>
  );
}
