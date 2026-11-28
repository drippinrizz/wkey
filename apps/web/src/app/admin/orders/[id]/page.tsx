import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getOrderDetail, stripeDashboardUrl } from '@/server/admin/orders';
import { serverEnv } from '@/lib/env';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, KV, linkCls } from '@/components/admin/ui';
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
  const timeline: { label: string; at: Date | null; tone: 'acid' | 'signal' | 'mute' }[] = [
    { label: 'Created', at: o.createdAt, tone: 'mute' },
    { label: 'Paid', at: o.paidAt, tone: 'acid' },
    { label: 'Fulfilled', at: o.fulfilledAt, tone: 'acid' },
    ...(o.refundedAt ? [{ label: 'Refunded', at: o.refundedAt, tone: 'signal' as const }] : []),
  ];
  const attribution = Object.entries(o.attribution ?? {});

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="[ 02 ] Business / Orders"
        title={
          <span className="flex items-center gap-3">
            <span className="font-mono">#{shortId(o.id)}</span> <Pill status={o.status} /> <span className="font-mono text-lg text-bone-2">{money(o.totalCents)}</span>
          </span>
        }
      >
        <Link href="/admin/orders" className="hover:text-acid">
          ← All orders
        </Link>
        <span className="mx-2 text-mute-2">·</span>
        <span className="font-mono text-[12px]">{o.id}</span>
      </PageHeader>

      {d.needsFulfillment && (
        <Notice tone="error">
          {o.status === 'paid' && !o.fulfilledAt ? 'Paid but not fulfilled' : `${d.missingEntitlements} purchased product(s) have no active entitlement`} — the customer may not have access. Re-run fulfilment below.
        </Notice>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Items" bodyClass="p-0">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th align="right">Unit</Th>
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
                      {i.kind && <Tag className="ml-2">{i.kind.replace('_', ' ')}</Tag>}
                    </Td>
                    <Td align="right" mono>{money(i.unitPriceCents)}</Td>
                    <Td align="right" mono className="text-mute">{i.discountCents ? `−${money(i.discountCents)}` : '—'}</Td>
                    <Td align="right" mono>{money(i.totalCents)}</Td>
                  </Tr>
                ))}
                {!d.items.length && <EmptyRow cols={4}>No items</EmptyRow>}
              </tbody>
              <tfoot className="font-mono text-[12px]">
                <tr>
                  <td colSpan={3} className="px-4 py-1.5 pt-3 text-right text-mute">Subtotal</td>
                  <td className="px-4 py-1.5 pt-3 text-right">{money(o.subtotalCents)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-4 py-1.5 text-right text-mute">
                    Discount{o.promo && (
                      <>
                        {' '}·{' '}
                        <Link href={`/admin/promos/${o.promo.id}`} className="text-bone-2 hover:text-acid">
                          {o.promo.code}
                        </Link>{' '}
                        ({o.promo.kind === 'percent' ? `${o.promo.amount}%` : money(o.promo.amount)})
                      </>
                    )}
                  </td>
                  <td className="px-4 py-1.5 text-right text-mute">−{money(o.discountCents)}</td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-4 py-1.5 pb-3 text-right text-bone">Total ({o.currency.toUpperCase()})</td>
                  <td className="px-4 py-1.5 pb-3 text-right font-bold text-bone">{money(o.totalCents)}</td>
                </tr>
              </tfoot>
            </Table>
          </Section>

          <Section title="Entitlements" meta="this customer · these products" bodyClass="p-0">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Source</Th>
                  <Th>State</Th>
                  <Th align="right">Granted</Th>
                  <Th align="right"> </Th>
                </tr>
              </thead>
              <tbody>
                {d.entitlements.map((e) => (
                  <Tr key={e.id}>
                    <Td>
                      {e.productName}
                      {e.viaBundle && <span className="ml-2 font-mono text-[10px] text-mute">via bundle</span>}
                      {e.orderId && e.orderId !== o.id && <span className="ml-2 font-mono text-[10px] text-mute">other order</span>}
                    </Td>
                    <Td>
                      <Tag>{e.source}</Tag>
                    </Td>
                    <Td>{e.revokedAt ? <Pill status="revoked">revoked {dt(e.revokedAt)}</Pill> : <Pill status="active" />}</Td>
                    <Td align="right" mono className="text-mute">{dt(e.createdAt)}</Td>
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
            <p className="mt-3 text-[11px] leading-relaxed text-mute">
              Refunds move money only in the Stripe dashboard; &quot;Mark refunded&quot; updates WKeyClub and revokes the access this order granted (manual grants are kept).
            </p>
          </Section>
          <Section title="Timeline">
            <ol className="flex flex-col gap-3">
              {timeline.map((t) => (
                <li key={t.label} className="flex items-center gap-3">
                  <span className={cn('size-2 rounded-full', !t.at ? 'border border-line-2' : t.tone === 'acid' ? 'bg-acid' : t.tone === 'signal' ? 'bg-signal' : 'bg-bone-2')} />
                  <span className="label w-20">{t.label}</span>
                  <span className={cn('font-mono text-[12px]', t.at ? 'text-bone' : 'text-mute-2')}>{t.at ? dt(t.at) : '—'}</span>
                </li>
              ))}
              {d.paymentEvents.map((e) => (
                <li key={e.id} className="flex items-center gap-3">
                  <span className={cn('size-2 rounded-full', e.error ? 'bg-signal' : 'bg-cobalt')} />
                  <span className="label w-20">Webhook</span>
                  <span className="min-w-0 truncate font-mono text-[12px] text-bone-2" title={e.error ?? e.id}>
                    {e.type} · {dt(e.receivedAt)}
                    {e.error && <span className="text-signal"> · {e.error}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </Section>
          <Section title="Payment">
            <KV
              items={[
                ['Customer', d.customer ? <Link key="c" href={`/admin/customers/${d.customer.id}`} className={linkCls}>{d.customer.email ?? d.customer.id}</Link> : o.email ?? '—'],
                ['Provider', <Tag key="p">{o.provider}</Tag>],
                [
                  'Payment intent',
                  o.stripePaymentIntentId ? (
                    <a key="pi" href={stripeDashboardUrl(o.stripePaymentIntentId, live)} target="_blank" rel="noreferrer noopener" className={cn(linkCls, 'font-mono text-[12px]')}>
                      {o.stripePaymentIntentId} ↗
                    </a>
                  ) : (
                    '—'
                  ),
                ],
                ['Checkout session', <span key="cs" className="break-all font-mono text-[12px]">{o.stripeCheckoutSessionId ?? '—'}</span>],
                ['Attribution', attribution.length ? <span key="a" className="font-mono text-[12px]">{attribution.map(([k, v]) => `${k}=${String(v)}`).join(' · ')}</span> : '—'],
              ]}
            />
          </Section>
        </div>
      </div>
    </div>
  );
}
