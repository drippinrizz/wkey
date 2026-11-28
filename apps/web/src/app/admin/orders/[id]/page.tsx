import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getOrderDetail, stripeDashboardUrl } from '@/server/admin/orders';
import { serverEnv } from '@/lib/env';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, KV, None, linkCls } from '@/components/admin/ui';
import { OrderActions, EntitlementToggle } from '@/components/admin/order-actions';
import { Notice } from '@/components/admin/fields';
import { dt, money, shortId } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Order' };

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const d = await getOrderDetail(id);
  if (!d) notFound();
  const o = d.order;
  const live = !!serverEnv().stripeSecretKey?.startsWith('sk_live_');
  const timeline: { label: string; at: Date | null }[] = [
    { label: 'Created', at: o.createdAt },
    { label: 'Paid', at: o.paidAt },
    { label: 'Fulfilled', at: o.fulfilledAt },
    ...(o.refundedAt ? [{ label: 'Refunded', at: o.refundedAt }] : []),
  ];
  const attribution = Object.entries(o.attribution ?? {});

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ href: '/admin/orders', label: 'All orders' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              Order <span className="font-mono text-[22px] font-semibold">{shortId(o.id)}</span>
            </span>
            <Pill status={o.status} />
            <span className="text-lg font-semibold tabular-nums text-bone-2">{money(o.totalCents)}</span>
          </span>
        }
      >
        <span className="font-mono text-[12px] text-mute">{o.id}</span>
      </PageHeader>

      {d.needsFulfillment && (
        <Notice tone="error">
          {o.status === 'paid' && !o.fulfilledAt
            ? 'This order is paid but not fulfilled.'
            : `${d.missingEntitlements} purchased product${d.missingEntitlements === 1 ? ' has' : 's have'} no active entitlement.`}{' '}
          The customer may not have access. Run fulfilment from Actions.
        </Notice>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Items" bodyClass="p-0 pt-1">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th align="right">Unit price</Th>
                  <Th align="right">Discount</Th>
                  <Th align="right">Total</Th>
                </tr>
              </thead>
              <tbody>
                {d.items.map((i) => (
                  <Tr key={i.id}>
                    <Td>
                      <Link href={`/admin/products/${i.productId}`} className={linkCls}>
                        {i.name}
                      </Link>
                      {i.kind && <Tag className="ml-2">{i.kind}</Tag>}
                    </Td>
                    <Td align="right" num>
                      {money(i.unitPriceCents)}
                    </Td>
                    <Td align="right" num className="text-mute">
                      {i.discountCents ? `−${money(i.discountCents)}` : <None />}
                    </Td>
                    <Td align="right" num>
                      {money(i.totalCents)}
                    </Td>
                  </Tr>
                ))}
                {!d.items.length && <EmptyRow cols={4}>No items</EmptyRow>}
              </tbody>
              <tfoot className="text-[13px] tabular-nums">
                <tr>
                  <td colSpan={3} className="px-4 py-1.5 pt-3 text-right text-mute">
                    Subtotal
                  </td>
                  <td className="px-4 py-1.5 pt-3 text-right">{money(o.subtotalCents)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-4 py-1.5 text-right text-mute">
                    Discount
                    {o.promo && (
                      <>
                        {' '}
                        with{' '}
                        <Link href={`/admin/promos/${o.promo.id}`} className="font-mono text-[12px] text-bone-2 underline decoration-line-2 underline-offset-2 hover:decoration-bone">
                          {o.promo.code}
                        </Link>{' '}
                        ({o.promo.kind === 'percent' ? `${o.promo.amount}%` : money(o.promo.amount)})
                      </>
                    )}
                  </td>
                  <td className="px-4 py-1.5 text-right text-mute">−{money(o.discountCents)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-4 py-1.5 pb-3 text-right text-bone">
                    Total ({o.currency.toUpperCase()})
                  </td>
                  <td className="px-4 py-1.5 pb-3 text-right font-semibold text-bone">{money(o.totalCents)}</td>
                </tr>
              </tfoot>
            </Table>
          </Section>

          <Section title="Entitlements" meta="This customer's access to the products in this order" bodyClass="p-0 pt-1">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Source</Th>
                  <Th>State</Th>
                  <Th align="right">Granted</Th>
                  <Th align="right">
                    <span className="sr-only">Action</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {d.entitlements.map((e) => (
                  <Tr key={e.id}>
                    <Td>
                      {e.productName}
                      {e.viaBundle && <span className="ml-2 text-[12px] text-mute">Through a bundle</span>}
                      {e.orderId && e.orderId !== o.id && <span className="ml-2 text-[12px] text-mute">From another order</span>}
                    </Td>
                    <Td>
                      <Tag>{e.source}</Tag>
                    </Td>
                    <Td>{e.revokedAt ? <Pill status="revoked">Revoked {dt(e.revokedAt)}</Pill> : <Pill status="active" />}</Td>
                    <Td align="right" num className="whitespace-nowrap text-mute">
                      {dt(e.createdAt)}
                    </Td>
                    <Td align="right">
                      <EntitlementToggle id={e.id} revoked={!!e.revokedAt} />
                    </Td>
                  </Tr>
                ))}
                {!d.entitlements.length && <EmptyRow cols={5}>No entitlements granted for this order</EmptyRow>}
              </tbody>
            </Table>
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Actions">
            <OrderActions orderId={o.id} status={o.status} needsFulfillment={d.needsFulfillment} missing={d.missingEntitlements} />
            <p className="mt-3 text-[13px] leading-relaxed text-mute">
              Refunds only move money in the Stripe dashboard. &quot;Mark refunded&quot; updates WKeyClub and removes the access this order granted. Manual grants are kept.
            </p>
          </Section>
          <Section title="Timeline">
            <ol className="flex flex-col gap-2.5">
              {timeline.map((t) => (
                <li key={t.label} className="flex items-center gap-3 text-[13px]">
                  <span className={cn('size-2 shrink-0 rounded-full', t.at ? 'bg-bone-2' : 'border border-line-2')} />
                  <span className="w-20 text-mute">{t.label}</span>
                  <span className={cn('tabular-nums', t.at ? 'text-bone' : 'text-mute-2')}>{t.at ? dt(t.at) : 'Not yet'}</span>
                </li>
              ))}
              {d.paymentEvents.map((e) => (
                <li key={e.id} className="flex items-center gap-3 text-[13px]">
                  <span className={cn('size-2 shrink-0 rounded-full', e.error ? 'bg-danger' : 'bg-mute')} />
                  <span className="w-20 text-mute">Webhook</span>
                  <span className="min-w-0 truncate text-bone-2" title={e.error ?? e.id}>
                    <span className="font-mono text-[12px]">{e.type}</span>, <span className="tabular-nums">{dt(e.receivedAt)}</span>
                    {e.error && <span className="text-danger">. {e.error}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Section>
          <Section title="Payment">
            <KV
              items={[
                [
                  'Customer',
                  d.customer ? (
                    <Link key="c" href={`/admin/customers/${d.customer.id}`} className={linkCls}>
                      {d.customer.email ?? d.customer.id}
                    </Link>
                  ) : (
                    (o.email ?? 'Unknown')
                  ),
                ],
                ['Provider', <Tag key="p">{o.provider}</Tag>],
                [
                  'Payment intent',
                  o.stripePaymentIntentId ? (
                    <a
                      key="pi"
                      href={stripeDashboardUrl(o.stripePaymentIntentId, live)}
                      target="_blank"
                      rel="noreferrer noopener"
                      className={cn(linkCls, 'font-mono text-[12px]')}
                      title="Open in the Stripe dashboard"
                    >
                      {o.stripePaymentIntentId}
                    </a>
                  ) : (
                    'None'
                  ),
                ],
                [
                  'Checkout session',
                  o.stripeCheckoutSessionId ? (
                    <span key="cs" className="break-all font-mono text-[12px]">
                      {o.stripeCheckoutSessionId}
                    </span>
                  ) : (
                    'None'
                  ),
                ],
                [
                  'Attribution',
                  attribution.length ? (
                    <span key="a" className="font-mono text-[12px]">
                      {attribution.map(([k, v]) => `${k}=${String(v)}`).join('  ')}
                    </span>
                  ) : (
                    'None'
                  ),
                ],
              ]}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}
