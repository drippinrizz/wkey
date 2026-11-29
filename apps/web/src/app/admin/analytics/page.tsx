import { requireAdminPage } from '@/server/auth';
import { eventNames, eventsByDay, recentEvents, topPaths } from '@/server/admin/explorer';
import { None, PageHeader, Section, Table, Th, Td, Tr, EmptyRow, FilterBar, FilterSelect } from '@/components/admin/ui';
import { RankBars, StackedDailyBars, seriesColors } from '@/components/admin/charts';
import { dt, num } from '@/components/admin/format';

export const metadata = { title: 'Analytics' };

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const [byDay, paths, names] = await Promise.all([eventsByDay(14), topPaths(14), eventNames()]);
  const event = names.includes(sp.event ?? '') ? sp.event : undefined;
  const recent = await recentEvents(50, event);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Analytics">First-party events only. Page views, signups, buddies made and quips said.</PageHeader>

      <Section title="Events per day" meta="14 days">
        <StackedDailyBars days={byDay.days.map((d) => ({ day: d.day, byKey: d.byName }))} keys={byDay.names} label="Events per day" colors={seriesColors(byDay.names)} />
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Top pages" meta="14 days">
          <RankBars rows={paths.map((p) => ({ key: p.path, label: p.path, value: p.views, sub: `${num(p.visitors)} visitors` }))} format={(v) => num(v)} empty="No page views yet" />
        </Section>
        <Section
          title="Recent events"
          meta="Latest 50"
          actions={
            <FilterBar action="/admin/analytics" reset={!!event}>
              <FilterSelect name="event" label="Event" value={event} options={names.map((n) => ({ value: n, label: n }))} />
            </FilterBar>
          }
          bodyClass="p-0 pt-1"
        >
          <Table>
            <thead>
              <tr>
                <Th>Event</Th>
                <Th>Path</Th>
                <Th>Who</Th>
                <Th align="right">When</Th>
              </tr>
            </thead>
            <tbody>
              {recent.map((e) => (
                <Tr key={e.id}>
                  <Td>{e.name}</Td>
                  <Td className="max-w-[200px] truncate font-mono text-[12px]">{e.path ?? <None />}</Td>
                  <Td className="max-w-[200px] truncate text-[12px]">{e.email ?? e.anon_id ?? <None />}</Td>
                  <Td align="right" num className="whitespace-nowrap text-mute">
                    {dt(e.created_at)}
                  </Td>
                </Tr>
              ))}
              {!recent.length && <EmptyRow cols={4}>No events yet</EmptyRow>}
            </tbody>
          </Table>
        </Section>
      </div>
    </div>
  );
}
