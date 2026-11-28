import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import {
  COMMERCE_FUNNEL, TOOL_FUNNEL, aiCost, attention, dailyRevenue, generatorUsage, orderedFunnel, pctChange, renderHealth, revenueWindows, topProducts,
} from '@/server/admin/metrics';
import { PageHeader, Section, Stat, StatGrid, Table, Th, Td, Tr, EmptyRow, linkCls } from '@/components/admin/ui';
import { DailyBars, FunnelBars, Meter, RankBars, StackedDailyBars, seriesColors } from '@/components/admin/charts';
import { microsToUsd, money, ms, num, pct, shortDay } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Overview' };

const FUNNEL_LABELS: Record<string, string> = {
  view_product: 'View product',
  add_to_cart: 'Add to cart',
  begin_checkout: 'Checkout',
  purchase: 'Purchase',
  open_tool: 'Open tool',
  project_saved: 'Saved',
  export_requested: 'Export req.',
  export_succeeded: 'Exported',
};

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

  const todos = [
    todo.unfulfilledPaid && { href: '/admin/orders?status=paid', text: `${todo.unfulfilledPaid} paid order${todo.unfulfilledPaid > 1 ? 's' : ''} not fulfilled`, warn: true },
    todo.failedJobs24h && { href: '/admin/exports?status=failed', text: `${todo.failedJobs24h} export failure${todo.failedJobs24h > 1 ? 's' : ''} in 24h`, warn: true },
    health.stuck && { href: '/admin/exports?status=running', text: `${health.stuck} job${health.stuck > 1 ? 's' : ''} stuck running > 10 min`, warn: true },
    todo.pendingOld && { href: '/admin/orders?status=pending', text: `${todo.pendingOld} abandoned checkout${todo.pendingOld > 1 ? 's' : ''} (pending > 1d)`, warn: false },
    todo.draftProducts && { href: '/admin/products?status=draft', text: `${todo.draftProducts} draft product${todo.draftProducts > 1 ? 's' : ''}`, warn: false },
    todo.draftTemplates && { href: '/admin/templates?status=draft', text: `${todo.draftTemplates} draft template${todo.draftTemplates > 1 ? 's' : ''}`, warn: false },
  ].filter(Boolean) as { href: string; text: string; warn: boolean }[];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="[ 01 ] Control room" title="Overview" actions={<span className="font-mono text-[11px] text-mute">All times UTC · live</span>}>
        Revenue, funnels, rendering and AI spend — at a glance.
      </PageHeader>

      {todos.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Needs attention">
          {todos.map((t) => (
            <Link key={t.href} href={t.href} className={cn('flex h-8 items-center gap-2 rounded-xs border px-3 font-mono text-[11px] transition-colors', t.warn ? 'border-signal/50 text-signal hover:bg-signal/10' : 'border-line-2 text-bone-2 hover:border-bone')}>
              <span className={cn('size-1.5 rounded-full', t.warn ? 'bg-signal' : 'bg-mute')} />
              {t.text}
              <span aria-hidden>→</span>
            </Link>
          ))}
        </div>
      )}

      <StatGrid cols={4}>
        <Stat label="Revenue · today" value={money(w('today').revenueCents)} delta={pctChange(w('today').revenueCents, w('today_prev').revenueCents)} deltaLabel="vs yday same time" tone="acid" />
        <Stat label="Revenue · 7d" value={money(w('d7').revenueCents)} delta={pctChange(w('d7').revenueCents, w('d7_prev').revenueCents)} deltaLabel="vs prev 7d" />
        <Stat label="Revenue · 30d" value={money(w('d30').revenueCents)} delta={pctChange(w('d30').revenueCents, w('d30_prev').revenueCents)} deltaLabel="vs prev 30d" />
        <Stat label="AOV · 30d" value={money(w('d30').aovCents)} delta={pctChange(w('d30').aovCents, w('d30_prev').aovCents)} deltaLabel="vs prev 30d" />
        <Stat label="Paid orders · 30d" value={num(w('d30').paidOrders)} delta={pctChange(w('d30').paidOrders, w('d30_prev').paidOrders)} hint={`${num(w('d7').paidOrders)} in 7d`} href="/admin/orders" />
        <Stat label="Free claims · 30d" value={num(w('d30').freeClaims)} delta={pctChange(w('d30').freeClaims, w('d30_prev').freeClaims)} hint={`${pct(w('d30').paidOrders + w('d30').freeClaims ? w('d30').paidOrders / (w('d30').paidOrders + w('d30').freeClaims) : null, 0)} paid`} />
        <Stat label="Refunds · 30d" value={money(w('d30').refundedCents)} hint={`${num(w('d30').refunds)} order${w('d30').refunds === 1 ? '' : 's'}`} tone={w('d30').refunds ? 'signal' : 'default'} href="/admin/orders?status=refunded" />
        <Stat label="New signups · 7d" value={num(w('d7').signups)} delta={pctChange(w('d7').signups, w('d7_prev').signups)} hint={`${num(signups30)} in 30d`} href="/admin/customers" />
      </StatGrid>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Daily revenue" meta={`30d · ${money(total30)}`}>
          <DailyBars
            label="Daily revenue, last 30 days"
            data={daily.map((d) => ({ day: d.day, value: d.revenueCents, tooltip: `${shortDay(d.day)} · ${money(d.revenueCents)} · ${d.orders} paid order${d.orders === 1 ? '' : 's'}` }))}
            format={(v) => money(v, { compact: true })}
            height={180}
          />
        </Section>
        <Section title="Top products" meta="30d by revenue" actions={<Link href="/admin/analytics" className="label hover:text-acid">Conversion →</Link>}>
          <RankBars
            rows={top.map((p) => ({ key: p.productId, label: <Link href={`/admin/products/${p.productId}`} className="hover:text-acid">{p.name}</Link>, value: p.revenueCents, sub: `${p.units}×` }))}
            format={(v) => money(v)}
            empty="No paid orders in the last 30 days"
          />
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Conversion funnel" meta="30d · unique visitors · ordered">
          <FunnelBars steps={f.steps} biggestLeak={f.biggestLeak} labels={FUNNEL_LABELS} />
          <p className="mt-4 border-t border-line pt-3 font-mono text-[11px] leading-relaxed text-mute">
            {leak ? (
              <>
                Biggest leak: <span className="text-signal">{FUNNEL_LABELS[leak.name]}</span> — {num(f.steps[f.biggestLeak! - 1].count - leak.count)} visitors lost (
                {pct(1 - leak.stepRate, 0)} drop). Overall view → purchase {pct(f.steps[f.steps.length - 1].overallRate)}.
              </>
            ) : (
              'No product views tracked yet. Storefront events (view_product → add_to_cart → begin_checkout → purchase) appear here.'
            )}
          </p>
        </Section>
        <Section title="Tool funnel" meta="30d · per tool · props.tool">
          <Table>
            <thead>
              <tr>
                <Th>Tool</Th>
                {TOOL_FUNNEL.map((s) => (
                  <Th key={s} align="right">{FUNNEL_LABELS[s]}</Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {toolFunnels.map((tf) => (
                <Tr key={tf.group}>
                  <Td mono className="text-bone">{tf.group}</Td>
                  {tf.steps.map((s, i) => (
                    <Td key={s.name} align="right" mono className={cn(i === tf.biggestLeak && 'text-signal')}>
                      {num(s.count)}
                      {i > 0 && <span className={cn('ml-1.5 text-[10px]', i === tf.biggestLeak ? 'text-signal' : 'text-mute')}>{pct(s.stepRate, 0)}</span>}
                    </Td>
                  ))}
                </Tr>
              ))}
              {!toolFunnels.length && <EmptyRow cols={5}>No studio activity tracked yet</EmptyRow>}
            </tbody>
          </Table>
          {toolFunnels.length > 0 && <p className="mt-3 font-mono text-[10px] text-mute-2">% = step conversion · orange = biggest drop for that tool</p>}
        </Section>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Section title="Generator usage" meta="exports / day · 14d">
          <StackedDailyBars label="Exports per day by tool" days={usage.days.map((d) => ({ day: d.day, byKey: d.byTool }))} keys={usage.tools} colors={usageColors} />
        </Section>
        <Section title="Rendering health" meta="export jobs" actions={<Link href="/admin/exports" className="label hover:text-acid">Jobs →</Link>}>
          <div className="grid grid-cols-2 gap-x-5 gap-y-4">
            <div className="col-span-2">
              <div className="flex items-baseline justify-between">
                <span className="label">Success rate · 7d</span>
                <span className={cn('font-mono text-xl font-bold tabular-nums', health.successRate7d !== null && health.successRate7d < 0.95 ? 'text-signal' : 'text-acid')}>{pct(health.successRate7d)}</span>
              </div>
              <div className="mt-2">
                <Meter value={health.successRate7d} />
              </div>
              <div className="mt-1.5 font-mono text-[11px] text-mute">
                {num(health.succeeded7d)} ok · {num(health.failed7d)} failed
              </div>
            </div>
            <Mini label="Failures · 24h" value={num(health.failed24h)} warn={health.failed24h > 0} sub={`of ${num(health.total24h)} jobs`} />
            <Mini label="Queue" value={num(health.queued + health.running)} sub={`${health.queued} queued · ${health.running} running`} warn={health.stuck > 0} />
            <Mini label="p50 render" value={ms(health.p50Ms)} />
            <Mini label="p95 render" value={ms(health.p95Ms)} warn={(health.p95Ms ?? 0) > 10_000} />
            <Mini label="Output · 7d" value={`${num(health.megapixels7d, 0)} MP`} sub="megapixels rendered" />
            <Mini label="Top failure" value={health.topFailure ? `${health.topFailure.count}×` : '—'} sub={health.topFailure?.error ?? 'none'} warn={!!health.topFailure} />
          </div>
        </Section>
      </div>

      <Section title="AI cost" meta="ai_usage · Claude thumbnail concepts" actions={<Link href="/admin/exports#ai" className="label hover:text-acid">Usage →</Link>}>
        <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
          <div className="grid grid-cols-2 gap-4">
            <Mini label="Cost · 7d" value={microsToUsd(ai.cost7dMicros)} sub={`${num(ai.requests7d)} requests`} />
            <Mini label="Cost · 30d" value={microsToUsd(ai.cost30dMicros)} sub={`${num(ai.requests30d)} requests`} />
            <Mini label="Per request · 30d" value={ai.requests30d ? microsToUsd(ai.cost30dMicros / ai.requests30d) : '—'} />
            <Mini label="Projected · month" value={microsToUsd((ai.cost7dMicros / 7) * 30)} sub="from 7d run-rate" />
          </div>
          <div>
            <div className="label mb-2">Top users · 30d</div>
            <RankBars
              rows={ai.topUsers.map((u) => ({
                key: u.userId ?? 'anon',
                label: u.userId ? <Link href={`/admin/customers/${u.userId}`} className={linkCls}>{u.email ?? u.userId}</Link> : 'anonymous',
                value: u.costMicros,
                sub: `${u.requests} req`,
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

function Mini({ label, value, sub, warn }: { label: string; value: string; sub?: string; warn?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="label">{label}</div>
      <div className={cn('mt-1.5 font-mono text-lg font-bold tabular-nums', warn ? 'text-signal' : 'text-bone')}>{value}</div>
      {sub && <div className="mt-0.5 truncate font-mono text-[11px] text-mute" title={sub}>{sub}</div>}
    </div>
  );
}
