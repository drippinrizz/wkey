import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { listPromos } from '@/server/admin/promos';
import { productOptions } from '@/server/admin/products';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, StatGrid, Stat } from '@/components/admin/ui';
import { PromoActiveToggle, PromoForm } from '@/components/admin/promo-form';
import { money, num, ymd } from '@/components/admin/format';

export const metadata = { title: 'Promo codes' };

export default async function PromosPage() {
  await requireAdminPage();
  const [promos, products] = await Promise.all([listPromos(), productOptions()]);
  const live = promos.filter((p) => p.state === 'live').length;
  const revenue = promos.reduce((a, p) => a + p.revenueCents, 0);
  const discount = promos.reduce((a, p) => a + p.discountCents, 0);
  const orders = promos.reduce((a, p) => a + p.orders, 0);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Promo codes">
        Codes are checked at checkout. The figures below count paid orders that used each code.
      </PageHeader>
      <StatGrid cols={4}>
        <Stat label="Live codes" value={num(live)} hint={`${promos.length} total`} />
        <Stat label="Orders with a code" value={num(orders)} />
        <Stat label="Revenue from these orders" value={money(revenue)} />
        <Stat label="Discount given" value={money(discount)} />
      </StatGrid>
      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <Section title="All codes" bodyClass="p-0 pt-1">
          <Table>
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>State</Th>
                <Th align="right">Discount</Th>
                <Th align="right">Redeemed</Th>
                <Th align="right">Paid orders</Th>
                <Th align="center">Active</Th>
              </tr>
            </thead>
            <tbody>
              {promos.map((p) => (
                <Tr key={p.id}>
                  <Td>
                    <Link href={`/admin/promos/${p.id}`} className="font-mono text-[13px] font-semibold text-bone hover:underline hover:underline-offset-2">
                      {p.code}
                    </Link>
                    {p.description && <div className="max-w-[220px] truncate text-[12px] text-mute">{p.description}</div>}
                    {(p.startsAt || p.endsAt) && (
                      <div className="text-[12px] tabular-nums text-mute">
                        {p.startsAt ? `From ${ymd(p.startsAt)}` : 'From now'}, {p.endsAt ? `until ${ymd(p.endsAt)}` : 'no end date'}
                      </div>
                    )}
                  </Td>
                  <Td>
                    <Pill status={p.state} />
                  </Td>
                  <Td align="right" num>
                    {p.kind === 'percent' ? `${p.amount}% off` : `${money(p.amount)} off`}
                    <div className="text-[12px] text-mute">
                      {[p.minSubtotalCents ? `Minimum ${money(p.minSubtotalCents)}` : '', p.productIds?.length ? `${p.productIds.length} product${p.productIds.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ')}
                    </div>
                  </Td>
                  <Td align="right" num>
                    {num(p.redemptions)}
                    <span className="text-mute">{p.maxRedemptions ? ` of ${num(p.maxRedemptions)}` : ''}</span>
                  </Td>
                  <Td align="right" num>
                    {money(p.revenueCents)}
                    <div className="text-[12px] text-mute">{num(p.orders)} orders</div>
                  </Td>
                  <Td align="center">
                    <PromoActiveToggle id={p.id} active={p.active} />
                  </Td>
                </Tr>
              ))}
              {!promos.length && <EmptyRow cols={6}>No promo codes yet</EmptyRow>}
            </tbody>
          </Table>
        </Section>
        <Section title="New code">
          <PromoForm initial={null} products={products} />
        </Section>
      </div>
    </div>
  );
}
