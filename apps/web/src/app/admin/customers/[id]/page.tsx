import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAdminPage } from '@/server/auth';
import { getCustomer } from '@/server/admin/customers';
import { serverEnv } from '@/lib/env';
import { PageHeader, Section, Table, Th, Td, Tr, EmptyRow, Pill, Tag, StatGrid, Stat, KV, None } from '@/components/admin/ui';
import { RoleToggle } from '@/components/admin/customer-actions';
import { dt, humanize, microsToUsd, money, num, shortId, ymd } from '@/components/admin/format';

export const metadata = { title: 'Customer' };

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdminPage();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = await getCustomer(id);
  if (!c) notFound();
  const p = c.profile;
  const envAdmin = !!p.email && serverEnv().adminEmails.includes(p.email.toLowerCase());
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

      <StatGrid cols={5}>
        <Stat label="Lifetime spend" value={money(c.spentCents)} hint="credit packs" />
        <Stat label="Credit balance" value={num(c.credits.balance)} />
        <Stat label="Buddy" value={c.buddy ? c.buddy.name : 'None'} hint={c.buddy ? (c.buddy.enabled ? 'enabled' : 'disabled') : undefined} />
        <Stat label="Quips, 24 h" value={num(c.counts.quips24h)} />
        <Stat label="AI usage" value={microsToUsd(c.counts.aiCostMicros)} hint={`${num(c.counts.aiRequests)} requests`} />
      </StatGrid>

      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Credit purchases" bodyClass="p-0 pt-1">
            <Table>
              <thead>
                <tr>
                  <Th>Purchase</Th>
                  <Th>Pack</Th>
                  <Th>Status</Th>
                  <Th align="right">Credits</Th>
                  <Th align="right">Paid</Th>
                  <Th align="right">Created</Th>
                </tr>
              </thead>
              <tbody>
                {c.credits.purchases.map((o) => (
                  <Tr key={o.id}>
                    <Td code>{shortId(o.id)}</Td>
                    <Td>
                      <Tag>{o.pack}</Tag>
                    </Td>
                    <Td>
                      <Pill status={o.status} />
                    </Td>
                    <Td align="right" num>
                      {num(o.credits)}
                    </Td>
                    <Td align="right" num>
                      {money(o.priceCents)}
                    </Td>
                    <Td align="right" num className="whitespace-nowrap text-mute">
                      {dt(o.createdAt)}
                    </Td>
                  </Tr>
                ))}
                {!c.credits.purchases.length && <EmptyRow cols={6}>No credit purchases</EmptyRow>}
              </tbody>
            </Table>
          </Section>
          <Section title="Merch orders" meta="Matched by email" bodyClass="p-0 pt-1">
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Status</Th>
                  <Th align="right">Total</Th>
                  <Th align="right">Created</Th>
                </tr>
              </thead>
              <tbody>
                {c.merchOrders.map((o) => (
                  <Tr key={o.id}>
                    <Td code>{shortId(o.id)}</Td>
                    <Td>
                      <Pill status={o.status} />
                    </Td>
                    <Td align="right" num>
                      {money(o.totalCents)}
                    </Td>
                    <Td align="right" num className="whitespace-nowrap text-mute">
                      {dt(o.createdAt)}
                    </Td>
                  </Tr>
                ))}
                {!c.merchOrders.length && <EmptyRow cols={4}>No merch orders</EmptyRow>}
              </tbody>
            </Table>
          </Section>
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          <Section title="Their buddy">
            {c.buddy ? (
              <KV
                items={[
                  ['Name', c.buddy.name],
                  ['Personality', humanize(c.buddy.personality)],
                  ['Twitch channel', c.buddy.channel || <None key="ch" />],
                  ['AI quips', c.buddy.brain ? 'On' : 'Off'],
                  ['Last seen in OBS', c.buddy.lastSeenAt ? dt(c.buddy.lastSeenAt) : 'Never loaded'],
                  ['Created', dt(c.buddy.createdAt)],
                ]}
              />
            ) : (
              <p className="text-[13px] text-mute">No buddy yet.</p>
            )}
          </Section>
          <Section title="Role">
            <RoleToggle userId={p.id} role={p.role} isSelf={admin.id === p.id} envAdmin={envAdmin} />
          </Section>
          <Section title="Profile">
            <KV
              items={[
                [
                  'User id',
                  <span key="id" className="break-all font-mono text-[12px]">
                    {p.id}
                  </span>,
                ],
                ['Marketing email', p.marketingOptIn ? 'Opted in' : 'Not opted in'],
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
