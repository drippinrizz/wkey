import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { eventNames, eventsByDay, productConversion, recentEvents, topPaths } from '@/server/admin/explorer';
import { COMMERCE_FUNNEL, orderedFunnel } from '@/server/admin/metrics';
import { None, PageHeader, Section, Table, Th, Td, Tr, EmptyRow, FilterBar, FilterSelect, linkCls } from '@/components/admin/ui';
import { FunnelBars, RankBars, StackedDailyBars, seriesColors } from '@/components/admin/charts';
import { dt, money, num, pct } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Analytics' };

const RANGES = [7, 14, 30, 90];

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string; event?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const days = RANGES.includes(Number(sp.days)) ? Number(sp.days) : 14;
  const names = await eventNames();
  const event = sp.event && names.includes(sp.event) ? sp.event : undefined;
  const [byDay, paths, conversion, recent, funnel] = await Promise.all([
    eventsByDay(days),
    topPaths(days, 20),
    productConversion(days),
    recentEvents(40, event),
    orderedFunnel(COMMERCE_FUNNEL, { days }),
  ]);
  const colors = seriesColors(byDay.names);
  // leakage: products with above-median traffic and below-median view→purchase
  const withTraffic = conversion.filter((c) => c.visitors > 0);
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length ? s[Math.floor(s.length / 2)] : 0;
  };
  const medVisitors = median(withTraffic.map((c) => c.visitors));
  const medRate = median(withTraffic.map((c) => c.viewToPurchase ?? 0));
  const leaky = new Set(withTraffic.filter((c) => c.visitors >= medVisitors && (c.viewToPurchase ?? 0) < medRate).map((c) => c.productId));
  const totalEvents = Object.values(byDay.totals).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Analytics">
        First-party events from <code className="font-mono text-[13px]">analytics_events</code>. {num(totalEvents)} events in the last {days} days, grouped by UTC day.
      </PageHeader>
      <FilterBar action="/admin/analytics">
        <FilterSelect name="days" label="Period" allLabel="Last 14 days" value={String(days)} options={RANGES.filter((r) => r !== 14).map((r) => ({ value: String(r), label: `Last ${r} days` }))} />
        {event && <input type="hidden" name="event" value={event} />}
      </FilterBar>

      <Section title="Events per day by name" meta={`Last ${days} days, admin actions excluded`}>
        <StackedDailyBars label="Events per day, stacked by event name" days={byDay.days.map((d) => ({ day: d.day, byKey: d.byName }))} keys={byDay.names} colors={colors} height={200} />
      </Section>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Section title="Store funnel" meta={`Last ${days} days, unique visitors, in order`}>
          <FunnelBars steps={funnel[0].steps} biggestLeak={funnel[0].biggestLeak} />
        </Section>
        <Section title="Top pages" meta="From page_view events">
          <RankBars
            rows={paths.map((p) => ({ key: p.path, label: <span className="font-mono text-[12px]">{p.path}</span>, value: p.views, sub: `${num(p.visitors)} visitors` }))}
            format={(v) => num(v)}
            color="#338ced"
            empty="No page views tracked"
          />
        </Section>
      </div>

      <Section title="Product conversion" meta={`Last ${days} days. Views come from analytics, purchases from paid orders.`} bodyClass="p-0 pt-1">
        <Table>
          <thead>
            <tr>
              <Th>Product</Th>
              <Th align="right">Views</Th>
              <Th align="right">Visitors</Th>
              <Th align="right">Add to cart</Th>
              <Th align="right">Orders</Th>
              <Th align="right">View to cart</Th>
              <Th align="right">View to purchase</Th>
              <Th align="right">Lost visitors</Th>
              <Th align="right">Revenue</Th>
            </tr>
          </thead>
          <tbody>
            {conversion.map((c) => {
              const leak = leaky.has(c.productId);
              return (
                <Tr key={c.productId}>
                  <Td className="max-w-[260px]">
                    <Link href={`/admin/products/${c.productId}`} className={cn(linkCls, 'block truncate')}>
                      {c.name}
                    </Link>
                    <div className="text-[12px] tabular-nums text-mute">
                      {c.priceCents ? money(c.priceCents) : 'Free'}
                      {c.status !== 'published' && `, ${c.status}`}
                    </div>
                  </Td>
                  <Td align="right" num>{num(c.views)}</Td>
                  <Td align="right" num>{num(c.visitors)}</Td>
                  <Td align="right" num>{num(c.carts)}</Td>
                  <Td align="right" num>{num(c.orders)}</Td>
                  <Td align="right" num className="text-mute">{c.visitors ? pct(Math.min(1, c.carts / c.visitors), 0) : <None />}</Td>
                  <Td align="right" num className={leak ? 'text-warn' : 'text-bone'} title={leak ? 'Above-median traffic, below-median conversion' : undefined}>
                    {pct(c.viewToPurchase)}
                  </Td>
                  <Td align="right" num className={leak ? 'text-warn' : 'text-mute'}>{num(c.lostVisitors)}</Td>
                  <Td align="right" num>{money(c.revenueCents)}</Td>
                </Tr>
              );
            })}
            {!conversion.length && <EmptyRow cols={9}>No product views or purchases in range</EmptyRow>}
          </tbody>
        </Table>
        {leaky.size > 0 && (
          <p className="px-4 py-3 text-[13px] text-mute">
            Highlighted rows get at least the median traffic ({num(medVisitors)} visitors) but convert below the median view-to-purchase rate ({pct(medRate)}). Check the price, previews and copy.
          </p>
        )}
      </Section>

      <Section
        title="Raw events"
        meta="Latest 40"
        bodyClass="p-0 pt-1"
        actions={
          <form action="/admin/analytics" method="get" className="flex items-center gap-2">
            <input type="hidden" name="days" value={days} />
            <select name="event" defaultValue={event ?? ''} className="h-8 rounded-[6px] border border-line bg-ink-2 px-2 font-mono text-[12px] text-bone outline-none focus:border-bone-2" aria-label="Event name">
              <option value="">All events</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <button type="submit" className="h-8 rounded-[6px] bg-ink-3 px-3 text-[13px] font-semibold text-bone hover:bg-ink-4">
              Filter
            </button>
          </form>
        }
      >
        <div className="max-h-[420px] overflow-y-auto">
          <Table>
            <thead>
              <tr>
                <Th>Time</Th>
                <Th>Event</Th>
                <Th>Visitor</Th>
                <Th>Path</Th>
                <Th>Props</Th>
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => (
                <Tr key={e.id}>
                  <Td num className="whitespace-nowrap text-mute">{dt(e.created_at)}</Td>
                  <Td code>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full" style={{ background: colors[e.name] ?? '#5e5e5a' }} />
                      {e.name}
                    </span>
                  </Td>
                  <Td className="max-w-[180px] truncate text-[12px]">
                    {e.user_id ? (
                      <Link href={`/admin/customers/${e.user_id}`} className="text-bone-2 hover:text-bone hover:underline hover:underline-offset-2">
                        {e.email ?? e.user_id.slice(0, 8)}
                      </Link>
                    ) : e.anon_id ? (
                      <span className="font-mono text-mute">{e.anon_id.slice(0, 12)}</span>
                    ) : (
                      <None />
                    )}
                  </Td>
                  <Td code className="max-w-[180px] truncate text-mute">{e.path ?? <None />}</Td>
                  <Td code className="max-w-[360px] truncate text-mute" title={JSON.stringify(e.props)}>
                    {Object.keys(e.props ?? {}).length ? JSON.stringify(e.props) : <None />}
                  </Td>
                </Tr>
              ))}
              {!recent.length && <EmptyRow cols={5}>No events</EmptyRow>}
            </tbody>
          </Table>
        </div>
      </Section>
    </div>
  );
}
