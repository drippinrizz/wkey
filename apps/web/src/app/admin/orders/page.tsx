import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { ORDER_PROVIDERS, ORDER_STATUSES, ORDERS_PAGE_SIZE, listOrders } from '@/server/admin/orders';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, FilterBar, FilterSelect, FilterInput, linkCls } from '@/components/admin/ui';
import { dt, money, num, shortId } from '@/components/admin/format';

export const metadata = { title: 'Orders' };

type SP = Promise<{ status?: string; provider?: string; from?: string; to?: string; q?: string; page?: string }>;

export default async function OrdersPage({ searchParams }: { searchParams: SP }) {
  await requireAdminPage();
  const sp = await searchParams;
  const status = (ORDER_STATUSES as readonly string[]).includes(sp.status ?? '') ? sp.status : undefined;
  const provider = (ORDER_PROVIDERS as readonly string[]).includes(sp.provider ?? '') ? sp.provider : undefined;
  const page = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const { rows, total, sumCents } = await listOrders({ status, provider, from: sp.from, to: sp.to, q: sp.q?.slice(0, 120), page });
  const pages = Math.max(1, Math.ceil(total / ORDERS_PAGE_SIZE));
  const filtered = !!(status || provider || sp.from || sp.to || sp.q);
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ status, provider, from: sp.from, to: sp.to, q: sp.q })) if (v) u.set(k, v);
    u.set('page', String(p));
    return `/admin/orders?${u}`;
  };
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="[ 02 ] Business" title="Orders">
        {num(total)} order{total === 1 ? '' : 's'}
        {filtered ? ' match' : ''} · {money(sumCents)} paid revenue in view
      </PageHeader>
      <FilterBar action="/admin/orders" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="email, order id, pi_… / cs_…" className="w-64" />
        <FilterSelect name="status" label="Status" value={status} options={ORDER_STATUSES.map((s) => ({ value: s, label: s }))} />
        <FilterSelect name="provider" label="Provider" value={provider} options={ORDER_PROVIDERS.map((s) => ({ value: s, label: s }))} />
        <FilterInput name="from" label="From" type="date" value={sp.from} className="w-36" />
        <FilterInput name="to" label="To" type="date" value={sp.to} className="w-36" />
      </FilterBar>
      <Section title="Orders" meta={`page ${page} / ${pages}`} bodyClass="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Order</Th>
              <Th>Customer</Th>
              <Th>Items</Th>
              <Th>Status</Th>
              <Th>Provider</Th>
              <Th align="right">Total</Th>
              <Th align="right">Created</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => (
              <Tr key={o.id}>
                <Td mono>
                  <Link href={`/admin/orders/${o.id}`} className={linkCls}>
                    {shortId(o.id)}
                  </Link>
                </Td>
                <Td className="max-w-[220px] truncate">
                  <Link href={`/admin/customers/${o.userId}`} className="text-bone-2 hover:text-acid">
                    {o.email ?? o.userId}
                  </Link>
                </Td>
                <Td className="max-w-[280px]">
                  <div className="truncate text-bone-2" title={o.itemNames.join(', ')}>
                    {o.itemNames[0] ?? '—'}
                    {o.items > 1 && <span className="ml-1 font-mono text-[11px] text-mute">+{o.items - 1}</span>}
                  </div>
                </Td>
                <Td>
                  <div className="flex items-center gap-1.5">
                    <Pill status={o.status} />
                    {o.status === 'paid' && !o.fulfilledAt && <span className="font-mono text-[10px] text-signal">unfulfilled</span>}
                  </div>
                </Td>
                <Td>
                  <Tag>{o.provider}</Tag>
                </Td>
                <Td align="right" mono>
                  {o.totalCents === 0 ? <span className="text-acid">FREE</span> : money(o.totalCents)}
                  {o.promoCode && <div className="text-[10px] text-mute">{o.promoCode} −{money(o.discountCents)}</div>}
                </Td>
                <Td align="right" mono className="text-mute">
                  {dt(o.createdAt)}
                </Td>
              </Tr>
            ))}
            {!rows.length && <EmptyRow cols={7}>{filtered ? 'No orders match these filters' : 'No orders yet'}</EmptyRow>}
          </tbody>
        </Table>
        {pages > 1 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-2.5 font-mono text-[11px]">
            {page > 1 ? (
              <Link href={qs(page - 1)} className="text-bone-2 hover:text-acid">
                ← Newer
              </Link>
            ) : (
              <span />
            )}
            <span className="text-mute">
              {(page - 1) * ORDERS_PAGE_SIZE + 1}–{Math.min(total, page * ORDERS_PAGE_SIZE)} of {num(total)}
            </span>
            {page < pages ? (
              <Link href={qs(page + 1)} className="text-bone-2 hover:text-acid">
                Older →
              </Link>
            ) : (
              <span />
            )}
          </div>
        )}
      </Section>
    </div>
  );
}
