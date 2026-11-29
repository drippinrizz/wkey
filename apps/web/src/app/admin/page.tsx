import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { aiCost, attention, buddyStats, dailyPulse, pctChange, revenueWindows } from '@/server/admin/metrics';
import { HeaderLink, PageHeader, Section, Stat, StatGrid, linkCls } from '@/components/admin/ui';
import { DailyBars, RankBars, Sparkline } from '@/components/admin/charts';
import { microsToUsd, money, num } from '@/components/admin/format';

export const metadata = { title: 'Overview' };

export default async function AdminOverview() {
  await requireAdminPage();
  const [rev, pulse, buddies, ai, attn] = await Promise.all([revenueWindows(), dailyPulse(30), buddyStats(), aiCost(), attention().catch(() => null)]);
  const w = (k: string) => rev[k] ?? { revenueCents: 0, creditCents: 0, merchCents: 0, creditPacks: 0, signups: 0 };
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Overview">The buddy business at a glance. Revenue is paid credit packs plus merch.</PageHeader>

      {attn && (attn.webhookErrors24h > 0 || attn.merchPendingOld > 0) && (
        <div className="rounded-[8px] bg-danger/10 px-4 py-3 text-[14px] text-danger">
          {attn.webhookErrors24h > 0 && <span>{attn.webhookErrors24h} payment webhook error(s) in 24 h. </span>}
          {attn.merchPendingOld > 0 && <span>{attn.merchPendingOld} paid merch order(s) not forwarded to fulfilment.</span>}
        </div>
      )}

      <StatGrid cols={4}>
        <Stat label="Revenue today" value={money(w('today').revenueCents)} delta={pctChange(w('today').revenueCents, w('today_prev').revenueCents)} deltaLabel="vs yesterday" />
        <Stat label="Revenue, 7 days" value={money(w('d7').revenueCents)} delta={pctChange(w('d7').revenueCents, w('d7_prev').revenueCents)} deltaLabel="vs previous 7" hint={`${money(w('d7').creditCents)} credits · ${money(w('d7').merchCents)} merch`} />
        <Stat label="Signups, 7 days" value={num(w('d7').signups)} delta={pctChange(w('d7').signups, w('d7_prev').signups)} deltaLabel="vs previous 7" />
        <Stat label="AI cost, 7 days" value={microsToUsd(ai.cost7dMicros)} hint={`${num(ai.requests7d)} requests`} />
      </StatGrid>

      <Section title="Buddies" meta="The product">
        <StatGrid cols={5} className="mb-4">
          <Stat label="Buddies made" value={num(buddies.buddies)} hint={`${num(buddies.enabled)} enabled`} />
          <Stat label="Watching a chat" value={num(buddies.withChannel)} />
          <Stat label="Live in OBS now" value={num(buddies.liveNow)} />
          <Stat label="Loaded this week" value={num(buddies.loaded7d)} />
          <Stat label="Quips, 24 h" value={num(buddies.quips24h)} hint={`${num(buddies.quips7d)} this week from ${num(buddies.talkers7d)} buddies`} />
        </StatGrid>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <div className="mb-1 text-[13px] text-mute">Revenue per day, 30 days</div>
            <DailyBars data={pulse.map((p) => ({ day: p.day, value: p.revenueCents }))} format={(v) => money(v)} label="Revenue per day" />
          </div>
          <div>
            <div className="mb-1 text-[13px] text-mute">Quips per day, 30 days</div>
            <DailyBars data={pulse.map((p) => ({ day: p.day, value: p.quips }))} format={(v) => num(v)} label="Quips per day" />
          </div>
        </div>
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Signups" meta="30 days" actions={<HeaderLink href="/admin/customers">Customers</HeaderLink>}>
          <Sparkline values={pulse.map((p) => p.signups)} label="Signups per day" height={48} />
          <p className="mt-2 text-[13px] text-mute">{num(w('d30').signups)} in 30 days.</p>
        </Section>
        <Section title="Top AI spenders" meta="30 days">
          <RankBars
            rows={ai.topUsers.map((u) => ({
              key: u.userId ?? 'anon',
              label: u.userId ? (
                <Link href={`/admin/customers/${u.userId}`} className={linkCls}>
                  {u.email ?? u.userId}
                </Link>
              ) : (
                'anonymous'
              ),
              value: u.costMicros,
              sub: `${num(u.requests)} requests`,
            }))}
            format={(v) => microsToUsd(v)}
            empty="No AI usage yet"
          />
        </Section>
      </div>
    </div>
  );
}
