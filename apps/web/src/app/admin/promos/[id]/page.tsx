import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getPromo, promoOrders } from '@/server/admin/promos';
import { productOptions } from '@/server/admin/products';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, StatGrid, Stat, linkCls } from '@/components/admin/ui';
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
        eyebrow="[ 08 ] Catalog / Promo codes"
        title={
          <span className="flex items-center gap-3 font-mono tracking-[0.04em]">
            {promo.code} <Pill status={promo.state} />
          </span>
        }
      >
        <Link href="/admin/promos" className="hover:text-acid">
          ← All codes
        </Link>
        <span className="mx-2 text-mute-2">·</span>
        {promo.description || 'No note'}
      </PageHeader>
      <StatGrid cols={4}>
        <Stat label="Redemptions" value={`${num(promo.redemptions)} / ${promo.maxRedemptions ?? '∞'}`} />
        <Stat label="Paid orders" value={num(promo.orders)} />
        <Stat label="Revenue attributed" value={money(promo.revenueCents)} tone="acid" />
        <Stat label="Discount given" value={money(promo.discountCents)} />
      </StatGrid>
      <div className="grid gap-5 xl:grid-cols-[1fr_420px]">
        <Section title="Orders using this code" meta={`${orders.length} (all statuses)`} bodyClass="p-0">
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
                  <Td mono>
                    <Link href={`/admin/orders/${o.id}`} className={linkCls}>
                      {shortId(o.id)}
                    </Link>
                  </Td>
                  <Td className="text-bone-2">{o.email ?? '—'}</Td>
                  <Td>
                    <Pill status={o.status} />
                  </Td>
                  <Td align="right" mono>{money(o.subtotal_cents)}</Td>
                  <Td align="right" mono className="text-mute">−{money(o.discount_cents)}</Td>
                  <Td align="right" mono>{money(o.total_cents)}</Td>
                  <Td align="right" mono className="text-mute">{dt(o.created_at)}</Td>
                </Tr>
              ))}
              {!orders.length && <EmptyRow cols={7}>Not used yet</EmptyRow>}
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
