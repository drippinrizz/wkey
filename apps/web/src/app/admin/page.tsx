import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import {
  COMMERCE_FUNNEL, TOOL_FUNNEL, aiCost, attention, dailyRevenue, generatorUsage, orderedFunnel, pctChange, renderHealth, revenueWindows, topProducts,
} from '@/server/admin/metrics';
import { HeaderLink, PageHeader, Section, Stat, StatGrid, Table, Th, Td, Tr, EmptyRow, linkCls } from '@/components/admin/ui';
import { DailyBars, FunnelBars, Meter, RankBars, StackedDailyBars, seriesColors } from '@/components/admin/charts';
import { microsToUsd, money, ms, num, pct, shortDay } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Overview' };

const FUNNEL_LABELS: Record<string, string> = {
  view_product: 'Viewed product',
  add_to_cart: 'Added to cart',
  begin_checkout: 'Began checkout',
  purchase: 'Purchased',
  open_tool: 'Opened tool',
  project_saved: 'Saved project',
  export_requested: 'Requested export',
  export_succeeded: 'Exported',
};

const s = (n: number) => (n === 1 ? '' : 's');

export default async function AdminOverview() {
  await requireAdminPage();
  const [win, daily, top, funnel, toolFunnels, usage, health, ai, todo] = await Promise.all([
    revenueWindows(),
    dailyRevenue(30),
    topProducts(30, 8),
    orderedFunnel(COMMERCE_FUNNEL, { days: 30 }),
    orderedFunnel(TOOL_FUNNEL, { days: 30, byTool: true }),
    generatorUsage(14),
    renderHealth(),
    aiCost(),
    attention(),
  ]);
  const w = (k: string) => win[k];
  const f = funnel[0];
  const leak = f.biggestLeak !== null && f.steps[0].count > 0 ? f.steps[f.biggestLeak] : null;
  const total30 = daily.reduce((a, d) => a + d.revenueCents, 0);
  const signups30 = daily.reduce((a, d) => a + d.signups, 0);
  const usageColors = seriesColors(usage.tools);
  const orders30 = w('d30').paidOrders + w('d30').freeClaims;

  const todos = [
    todo.unfulfilledPaid && { href: '/admin/orders?status=paid', text: `${todo.unfulfilledPaid} paid order${s(todo.unfulfilledPaid)} not fulfilled`, warn: true },
    todo.failedJobs24h && { href: '/admin/exports?status=failed', text: `${todo.failedJobs24h} export${s(todo.failedJobs24h)} failed in the last 24 hours`, warn: true },
    health.stuck && { href: '/admin/exports?status=running', text: `${health.stuck} job${s(health.stuck)} running for more than 10 minutes`, warn: true },
    todo.pendingOld && { href: '/admin/orders?status=pending', text: `${todo.pendingOld} checkout${s(todo.pendingOld)} pending for more than a day`, warn: false },
    todo.draftProducts && { href: '/admin/products?status=draft', text: `${todo.draftProducts} draft product${s(todo.draftProducts)}`, warn: false },
    todo.draftTemplates && { href: '/admin/templates?status=draft', text: `${todo.draftTemplates} draft template${s(todo.draftTemplates)}`, warn: false },
  ].filter(Boolean) as { href: string; text: string; warn: boolean }[];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Overview">Revenue, conversion, export jobs and AI spend. All times are UTC.</PageHeader>

      {todos.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Needs attention">
          {todos.map((t) => (
            <li key={t.href}>
              <Link
                href={t.href}
                className={cn('flex h-8 items-center rounded-[6px] bg-ink-2 px-3 text-[13px] font-medium transition-colors hover:bg-ink-3', t.warn ? 'text-warn' : 'text-bone-2')}
              >
                {t.text}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <StatGrid cols={4}>
        <Stat label="Revenue today" value={money(w('today').revenueCents)} delta={pctChange(w('today').revenueCents, w('today_prev').revenueCents)} deltaLabel="vs. yesterday at this time" />
        <Stat label="Revenue, 7 days" value={money(w('d7').revenueCents)} delta={pctChange(w('d7').revenueCents, w('d7_prev').revenueCents)} deltaLabel="vs. previous 7 days" />
        <Stat label="Revenue, 30 days" value={money(w('d30').revenueCents)} delta={pctChange(w('d30').revenueCents, w('d30_prev').revenueCents)} deltaLabel="vs. previous 30 days" />
        <Stat label="Average order, 30 days" value={money(w('d30').aovCents)} delta={pctChange(w('d30').aovCents, w('d30_prev').aovCents)} deltaLabel="vs. previous 30 days" />
        <Stat label="Paid orders, 30 days" value={num(w('d30').paidOrders)} delta={pctChange(w('d30').paidOrders, w('d30_prev').paidOrders)} deltaLabel="vs. previous 30 days" hint={`${num(w('d7').paidOrders)} in the last 7 days`} href="/admin/orders" />
        <Stat
          label="Free claims, 30 days"
          value={num(w('d30').freeClaims)}
          delta={pctChange(w('d30').freeClaims, w('d30_prev').freeClaims)}
          deltaLabel="vs. previous 30 days"
          hint={orders30 ? `${pct(w('d30').paidOrders / orders30, 0)} of orders were paid` : undefined}
        />
        <Stat label="Refunds, 30 days" value={money(w('d30').refundedCents)} hint={`${num(w('d30').refunds)} order${s(w('d30').refunds)}`} tone={w('d30').refunds ? 'warn' : 'default'} href="/admin/orders?status=refunded" />
        <Stat label="Sign-ups, 7 days" value={num(w('d7').signups)} delta={pctChange(w('d7').signups, w('d7_prev').signups)} deltaLabel="vs. previous 7 days" hint={`${num(signups30)} in 30 days`} href="/admin/customers" />
      </StatGrid>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Revenue per day" meta={`Last 30 days, ${money(total30)} in total`}>
          <DailyBars
            label="Revenue per day, last 30 days"
            data={daily.map((d) => ({ day: d.day, value: d.revenueCents, tooltip: `${shortDay(d.day)}: ${money(d.revenueCents)}, ${d.orders} paid order${s(d.orders)}` }))}
            format={(v) => money(v, { compact: true })}
            height={180}
          />
        </Section>
        <Section title="Top products" meta="Last 30 days, by revenue" actions={<HeaderLink href="/admin/analytics">See conversion</HeaderLink>}>
          <RankBars
            rows={top.map((p) => ({ key: p.productId, label: <Link href={`/admin/products/${p.productId}`} className="hover:text-bone hover:underline hover:underline-offset-2">{p.name}</Link>, value: p.revenueCents, sub: `${p.units} sold` }))}
            format={(v) => money(v)}
            empty="No paid orders in the last 30 days"
          />
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Store funnel" meta="Last 30 days, unique visitors, in order">
          <FunnelBars steps={f.steps} biggestLeak={f.biggestLeak} labels={FUNNEL_LABELS} />
          <p className="mt-4 border-t border-line pt-3 text-[13px] leading-relaxed text-bone-2">
            {leak ? (
              <>
                The biggest drop is at <span className="font-semibold text-warn">{FUNNEL_LABELS[leak.name]}</span>: {num(f.steps[f.biggestLeak! - 1].count - leak.count)} visitors lost ({pct(1 - leak.stepRate, 0)}). Overall,{' '}
                {pct(f.steps[f.steps.length - 1].overallRate)} of product viewers bought something.
              </>
            ) : (
              <>
                No product views tracked yet. The storefront events <code className="font-mono text-[12px]">view_product</code>, <code className="font-mono text-[12px]">add_to_cart</code>,{' '}
                <code className="font-mono text-[12px]">begin_checkout</code> and <code className="font-mono text-[12px]">purchase</code> appear here.
              </>
            )}
          </p>
        </Section>
        <Section title="Tool funnel" meta="Last 30 days, per tool">
          <Table>
            <thead>
              <tr>
                <Th>Tool</Th>
                {TOOL_FUNNEL.map((st) => (
                  <Th key={st} align="right">
                    {FUNNEL_LABELS[st]}
                  </Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {toolFunnels.map((tf) => (
                <Tr key={tf.group}>
                  <Td code className="text-bone">
                    {tf.group}
                  </Td>
                  {tf.steps.map((st, i) => (
                    <Td key={st.name} align="right" num className={cn(i === tf.biggestLeak && 'text-warn')}>
                      {num(st.count)}
                      {i > 0 && <span className={cn('ml-1.5 text-[12px]', i === tf.biggestLeak ? 'text-warn' : 'text-mute')}>{pct(st.stepRate, 0)}</span>}
                    </Td>
                  ))}
                </Tr>
              ))}
              {!toolFunnels.length && <EmptyRow cols={5}>No editor activity tracked yet</EmptyRow>}
            </tbody>
          </Table>
          {toolFunnels.length > 0 && <p className="mt-3 text-[12px] text-mute">Percentages are conversion from the previous step. Each tool&apos;s biggest drop is highlighted.</p>}
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Exports per day by tool" meta="Last 14 days">
          <StackedDailyBars label="Exports per day by tool" days={usage.days.map((d) => ({ day: d.day, byKey: d.byTool }))} keys={usage.tools} colors={usageColors} />
        </Section>
        <Section title="Export jobs" actions={<HeaderLink href="/admin/exports">All jobs</HeaderLink>}>
          <div className="grid grid-cols-2 gap-x-5 gap-y-4">
            <div className="col-span-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] text-mute">Success rate, 7 days</span>
                <span className={cn('text-xl font-semibold tabular-nums', health.successRate7d !== null && health.successRate7d < 0.95 ? 'text-danger' : 'text-bone')}>{pct(health.successRate7d)}</span>
              </div>
              <div className="mt-2">
                <Meter value={health.successRate7d} />
              </div>
              <div className="mt-1.5 text-[12px] tabular-nums text-mute">
                {num(health.succeeded7d)} succeeded, {num(health.failed7d)} failed
              </div>
            </div>
            <Mini label="Failed, last 24 hours" value={num(health.failed24h)} tone={health.failed24h > 0 ? 'danger' : undefined} sub={`of ${num(health.total24h)} jobs`} />
            <Mini label="In the queue" value={num(health.queued + health.running)} sub={`${health.queued} queued, ${health.running} running`} tone={health.stuck > 0 ? 'danger' : undefined} />
            <Mini label="Median render time" value={ms(health.p50Ms)} />
            <Mini label="95th percentile" value={ms(health.p95Ms)} tone={(health.p95Ms ?? 0) > 10_000 ? 'warn' : undefined} />
            <Mini label="Output, 7 days" value={`${num(health.megapixels7d, 0)} MP`} sub="Megapixels rendered" />
            <Mini label="Most common failure" value={health.topFailure ? `${health.topFailure.count} times` : 'None'} sub={health.topFailure?.error} tone={health.topFailure ? 'danger' : undefined} />
          </div>
        </Section>
      </div>

      <Section title="AI cost" meta="Claude thumbnail concepts" actions={<HeaderLink href="/admin/exports#ai">All usage</HeaderLink>}>
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="grid grid-cols-2 gap-4">
            <Mini label="Cost, 7 days" value={microsToUsd(ai.cost7dMicros)} sub={`${num(ai.requests7d)} requests`} />
            <Mini label="Cost, 30 days" value={microsToUsd(ai.cost30dMicros)} sub={`${num(ai.requests30d)} requests`} />
            <Mini label="Per request, 30 days" value={ai.requests30d ? microsToUsd(ai.cost30dMicros / ai.requests30d) : 'None'} />
            <Mini label="Projected this month" value={microsToUsd((ai.cost7dMicros / 7) * 30)} sub="From the 7-day rate" />
          </div>
          <div>
            <h3 className="mb-2 text-[13px] font-medium text-bone-2">Top users, 30 days</h3>
            <RankBars
              rows={ai.topUsers.map((u) => ({
                key: u.userId ?? 'anon',
                label: u.userId ? (
                  <Link href={`/admin/customers/${u.userId}`} className={linkCls}>
                    {u.email ?? u.userId}
                  </Link>
                ) : (
                  'Signed out'
                ),
                value: u.costMicros,
                sub: `${u.requests} requests`,
              }))}
              format={microsToUsd}
              color="#9887ef"
              empty="No AI usage yet"
            />
          </div>
        </div>
      </Section>
    </div>
  );
}

function Mini({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'warn' | 'danger' }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] text-mute">{label}</div>
      <div className={cn('mt-1 text-lg font-semibold tabular-nums', tone === 'danger' ? 'text-danger' : tone === 'warn' ? 'text-warn' : 'text-bone')}>{value}</div>
      {sub && (
        <div className="mt-0.5 truncate text-[12px] text-mute" title={sub}>
          {sub}
        </div>
      )}
    </div>
  );
}
