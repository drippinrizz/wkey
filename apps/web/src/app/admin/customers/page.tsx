import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { searchCustomers } from '@/server/admin/customers';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, FilterBar, FilterInput, FilterSelect, None } from '@/components/admin/ui';
import { ago, money, num, ymd } from '@/components/admin/format';

export const metadata = { title: 'Customers' };

const LIMIT = 200;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const role = sp.role === 'admin' || sp.role === 'customer' ? sp.role : undefined;
  const rows = await searchCustomers({ q: sp.q?.slice(0, 200), role, limit: LIMIT });
  const filtered = !!(sp.q || role);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Customers">Sorted by lifetime spend. Search by email, name or user id.</PageHeader>
      <FilterBar action="/admin/customers" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="Email or name" className="w-72" />
        <FilterSelect
          name="role"
          label="Role"
          value={role}
          options={[
            { value: 'customer', label: 'Customer' },
            { value: 'admin', label: 'Admin' },
          ]}
        />
      </FilterBar>
      <Section meta={rows.length === LIMIT ? `Showing the first ${LIMIT}` : `${rows.length} shown`} bodyClass="p-0 pt-1">
        <Table>
          <thead>
            <tr>
              <Th>Customer</Th>
              <Th>Role</Th>
              <Th align="right">Orders</Th>
              <Th align="right">Spent</Th>
              <Th align="right">Products owned</Th>
              <Th align="right">Projects</Th>
              <Th align="right">Last order</Th>
              <Th align="right">Joined</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <Tr key={c.id}>
                <Td className="max-w-[300px]">
                  <Link href={`/admin/customers/${c.id}`} className="block truncate text-bone hover:underline hover:underline-offset-2">
                    {c.email ?? c.id}
                  </Link>
                  {c.displayName && <div className="truncate text-[12px] text-mute">{c.displayName}</div>}
                </Td>
                <Td>
                  <Pill status={c.role} />
                </Td>
                <Td align="right" num>
                  {num(c.orders)}
                </Td>
                <Td align="right" num className={c.spentCents ? 'text-bone' : 'text-mute'}>
                  {money(c.spentCents)}
                </Td>
                <Td align="right" num>
                  {num(c.entitlements)}
                </Td>
                <Td align="right" num>
                  {num(c.projects)}
                </Td>
                <Td align="right" num className="text-mute">
                  {c.lastOrderAt ? ago(c.lastOrderAt) : <None />}
                </Td>
                <Td align="right" num className="text-mute">
                  {ymd(c.createdAt)}
                </Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow cols={8}>{filtered ? 'No customers match' : 'No customers yet'}</EmptyRow>}
          </tbody>
        </Table>
      </Section>
    </div>
  );
}
