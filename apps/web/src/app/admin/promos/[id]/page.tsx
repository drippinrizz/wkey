import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getPromo, promoOrders } from '@/server/admin/promos';
import { productOptions } from '@/server/admin/products';
import { None, PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, StatGrid, Stat, linkCls } from '@/components/admin/ui';
import { PromoForm } from '@/components/admin/promo-form';
import { dt, money, num, shortId } from '@/components/admin/format';

export const metadata = { title: 'Promo code' };

export default async function PromoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [promo, orders, products] = await Promise.all([getPromo(id), promoOrders(id), productOptions()]);
  if (!promo) notFound();
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ href: '/admin/promos', label: 'All promo codes' }}
        title={
          <span className="flex items-center gap-3">
            <span className="font-mono text-[22px] font-semibold">{promo.code}</span> <Pill status={promo.state} />
          </span>
        }
      >
        {promo.description || 'No internal note'}
      </PageHeader>
      <StatGrid cols={4}>
        <Stat label="Redemptions" value={num(promo.redemptions)} hint={promo.maxRedemptions ? `Limit: ${num(promo.maxRedemptions)}` : 'No limit'} />
        <Stat label="Paid orders" value={num(promo.orders)} />
        <Stat label="Revenue from these orders" value={money(promo.revenueCents)} />
        <Stat label="Discount given" value={money(promo.discountCents)} />
      </StatGrid>
      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <Section title="Orders that used this code" meta={`${orders.length}, any status`} bodyClass="p-0 pt-1">
          <Table>
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th>Status</Th>
                <Th align="right">Subtotal</Th>
                <Th align="right">Discount</Th>
                <Th align="right">Total</Th>
                <Th align="right">Created</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <Tr key={o.id}>
                  <Td code>
                    <Link href={`/admin/orders/${o.id}`} className={linkCls}>
                      {shortId(o.id)}
                    </Link>
                  </Td>
                  <Td className="text-bone-2">{o.email ?? <None />}</Td>
                  <Td>
                    <Pill status={o.status} />
                  </Td>
                  <Td align="right" num>{money(o.subtotal_cents)}</Td>
                  <Td align="right" num className="text-mute">−{money(o.discount_cents)}</Td>
                  <Td align="right" num>{money(o.total_cents)}</Td>
                  <Td align="right" num className="whitespace-nowrap text-mute">{dt(o.created_at)}</Td>
                </Tr>
              ))}
              {!orders.length && <EmptyRow cols={7}>No orders have used this code yet</EmptyRow>}
            </tbody>
          </Table>
        </Section>
        <Section title="Edit code">
          <PromoForm
            initial={{
              id: promo.id,
              code: promo.code,
              description: promo.description,
              kind: promo.kind,
              amount: promo.amount,
              minSubtotalCents: promo.minSubtotalCents,
              maxRedemptions: promo.maxRedemptions,
              perUserLimit: promo.perUserLimit,
              productIds: promo.productIds,
              startsAt: promo.startsAt,
              endsAt: promo.endsAt,
              active: promo.active,
            }}
            products={products}
          />
        </Section>
      </div>
    </div>
  );
}
