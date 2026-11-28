import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getCustomer } from '@/server/admin/customers';
import { productOptions } from '@/server/admin/products';
import { serverEnv } from '@/lib/env';
import { HeaderLink, PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, StatGrid, Stat, KV, None, linkCls } from '@/components/admin/ui';
import { GrantProduct, RoleToggle } from '@/components/admin/customer-actions';
import { EntitlementToggle } from '@/components/admin/order-actions';
import { dt, humanize, microsToUsd, money, num, shortId, ymd } from '@/components/admin/format';

export const metadata = { title: 'Customer' };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [c, products] = await Promise.all([getCustomer(id), productOptions()]);
  if (!c) notFound();
  const p = c.profile;
  const envAdmin = !!p.email && serverEnv().adminEmails.includes(p.email.toLowerCase());
  const activeOwned = c.entitlements.filter((e) => !e.revokedAt).map((e) => e.productId);
  const revoked = c.entitlements.length - activeOwned.length;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        back={{ href: '/admin/customers', label: 'All customers' }}
        title={
          <span className="flex items-center gap-3">
            <span className="truncate">{p.email ?? p.id}</span> <Pill status={p.role} />
          </span>
        }
      >
        {p.displayName ?? 'No display name'}. Joined {ymd(p.createdAt)}.
      </PageHeader>

      <StatGrid cols={6}>
        <Stat label="Lifetime spend" value={money(c.spentCents)} />
        <Stat label="Orders" value={num(c.orders.length)} />
        <Stat label="Products owned" value={num(activeOwned.length)} hint={revoked ? `${revoked} revoked` : undefined} />
        <Stat label="Projects" value={num(c.counts.projects)} hint={`${num(c.counts.assets)} uploaded assets`} />
        <Stat label="Exports" value={num(c.counts.exports)} hint={c.counts.exportsFailed ? `${c.counts.exportsFailed} failed` : undefined} tone={c.counts.exportsFailed ? 'danger' : 'default'} />
        <Stat label="AI usage" value={microsToUsd(c.counts.aiCostMicros)} hint={`${num(c.counts.aiRequests)} requests`} />
      </StatGrid>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Entitlements" meta="Products this customer can use" bodyClass="p-0 pt-1">
            <Table>
              <thead>
                <tr>
                  <Th>Product</Th>
                  <Th>Source</Th>
                  <Th>State</Th>
                  <Th>Order</Th>
                  <Th align="right">Granted</Th>
                  <Th align="right">
                    <span className="sr-only">Action</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {c.entitlements.map((e) => (
                  <Tr key={e.id}>
                    <Td>
                      <Link href={`/admin/products/${e.productId}`} className={linkCls}>
                        {e.productName}
                      </Link>
                    </Td>
                    <Td>
                      <Tag>{e.source}</Tag>
                    </Td>
                    <Td>{e.revokedAt ? <Pill status="revoked" /> : <Pill status="active" />}</Td>
                    <Td code>
                      {e.orderId ? (
                        <Link href={`/admin/orders/${e.orderId}`} className={linkCls}>
                          {shortId(e.orderId)}
                        </Link>
                      ) : (
                        <None />
                      )}
                    </Td>
                    <Td align="right" num className="whitespace-nowrap text-mute">
                      {dt(e.createdAt)}
                    </Td>
                    <Td align="right">
                      <EntitlementToggle id={e.id} revoked={!!e.revokedAt} />
                    </Td>
                  </Tr>
                ))}
                {!c.entitlements.length && <EmptyRow cols={6}>Doesn&apos;t own any products yet</EmptyRow>}
              </tbody>
            </Table>
          </Section>
          <Section title="Orders" bodyClass="p-0 pt-1" actions={p.email ? <HeaderLink href={`/admin/orders?q=${encodeURIComponent(p.email)}`}>Open in orders</HeaderLink> : undefined}>
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Status</Th>
                  <Th>Provider</Th>
                  <Th align="right">Items</Th>
                  <Th align="right">Total</Th>
                  <Th align="right">Created</Th>
                </tr>
              </thead>
              <tbody>
                {c.orders.map((o) => (
                  <Tr key={o.id}>
                    <Td code>
                      <Link href={`/admin/orders/${o.id}`} className={linkCls}>
                        {shortId(o.id)}
                      </Link>
                    </Td>
                    <Td>
                      <Pill status={o.status} />
                    </Td>
                    <Td>
                      <Tag>{o.provider}</Tag>
                    </Td>
                    <Td align="right" num>
                      {o.items}
                    </Td>
                    <Td align="right" num>
                      {money(o.totalCents)}
                    </Td>
                    <Td align="right" num className="whitespace-nowrap text-mute">
                      {dt(o.createdAt)}
                    </Td>
                  </Tr>
                ))}
                {!c.orders.length && <EmptyRow cols={6}>No orders</EmptyRow>}
              </tbody>
            </Table>
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Grant a product">
            <GrantProduct userId={p.id} products={products} owned={activeOwned} />
            <p className="mt-2 text-[13px] text-mute">For support, giveaways and sponsor deals. Granting a bundle also unlocks everything in it.</p>
          </Section>
          <Section title="Role">
            <RoleToggle userId={p.id} role={p.role} isSelf={admin.id === p.id} envAdmin={envAdmin} />
          </Section>
          <Section title="Profile" actions={p.email ? <HeaderLink href={`/admin/exports?q=${encodeURIComponent(p.email)}`}>Their export jobs</HeaderLink> : undefined}>
            <KV
              items={[
                [
                  'User id',
                  <span key="id" className="break-all font-mono text-[12px]">
                    {p.id}
                  </span>,
                ],
                ['Marketing email', p.marketingOptIn ? 'Opted in' : 'Not opted in'],
                ['Membership', c.membership ? `${humanize(c.membership.plan)}, ${c.membership.status}` : 'None'],
                ['OBS sources', num(c.counts.sources)],
                ['Media kits', num(c.counts.mediaKits)],
                [
                  'Linked ids',
                  Object.keys(p.externalIds).length ? (
                    <span key="x" className="font-mono text-[12px]">
                      {Object.entries(p.externalIds)
                        .map(([k, v]) => `${k}:${String(v)}`)
                        .join('  ')}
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
