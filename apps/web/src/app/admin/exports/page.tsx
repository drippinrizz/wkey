import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { JOB_STATUSES, aiDailyCost, failureGroups, listAiUsage, listExportJobs } from '@/server/admin/jobs';
import { aiCost, renderHealth } from '@/server/admin/metrics';
import { None, PageHeader, Section, Stat, StatGrid, Table, Th, Td, Tr, EmptyRow, Pill, Tag, FilterBar, FilterSelect, FilterInput, linkCls } from '@/components/admin/ui';
import { DailyBars } from '@/components/admin/charts';
import { RequeueButton } from '@/components/admin/job-actions';
import { dt, humanize, megapixels, microsToUsd, ms, num, pct, shortDay, shortId } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Exports and AI' };

type SP = Promise<{ status?: string; q?: string; template?: string }>;

export default async function ExportsPage({ searchParams }: { searchParams: SP }) {
  await requireAdminPage();
  const sp = await searchParams;
  const status = (JOB_STATUSES as readonly string[]).includes(sp.status ?? '') ? sp.status : undefined;
  const [jobs, groups, health, ai, aiRows, aiDaily] = await Promise.all([
    listExportJobs({ status, q: sp.q?.slice(0, 100) || undefined, templateId: sp.template || undefined, limit: 200 }),
    failureGroups(7),
    renderHealth(),
    aiCost(),
    listAiUsage(100),
    aiDailyCost(30),
  ]);
  const filtered = !!(status || sp.q || sp.template);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Exports and AI usage">
        Export jobs run by the render worker, and Claude requests with their cost.
      </PageHeader>

      <StatGrid cols={6}>
        <Stat label="Success rate, 7 days" value={pct(health.successRate7d)} tone={health.successRate7d !== null && health.successRate7d < 0.95 ? 'danger' : 'default'} hint={`${num(health.succeeded7d + health.failed7d)} jobs finished`} />
        <Stat label="Failed, last 24 hours" value={num(health.failed24h)} tone={health.failed24h ? 'danger' : 'default'} href="/admin/exports?status=failed" />
        <Stat label="In the queue" value={num(health.queued + health.running)} hint={health.stuck ? `${health.stuck} stuck` : `${health.running} running`} tone={health.stuck ? 'danger' : 'default'} href="/admin/exports?status=queued" />
        <Stat label="Median render time" value={ms(health.p50Ms)} hint={`95th percentile: ${ms(health.p95Ms)}`} />
        <Stat label="AI cost, 30 days" value={microsToUsd(ai.cost30dMicros)} hint={`${num(ai.requests30d)} requests`} />
        <Stat label="AI cost, 7 days" value={microsToUsd(ai.cost7dMicros)} hint={`${num(ai.requests7d)} requests`} />
      </StatGrid>

      <Section title="Why exports failed" meta="Last 7 days. Messages that differ only by numbers or ids are grouped." bodyClass="p-0 pt-1">
        <Table>
          <thead>
            <tr>
              <Th>Reason</Th>
              <Th align="right">Count</Th>
              <Th>Templates</Th>
              <Th align="right">Last seen</Th>
              <Th align="right">Example job</Th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Tr key={g.reason}>
                <Td className="max-w-[420px]">
                  <span className="font-mono text-[12px] text-bone-2">{g.reason}</span>
                </Td>
                <Td align="right" num>{num(g.count)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {g.templates.slice(0, 4).map((t) => (
                      <Link key={t} href={`/admin/exports?status=failed&template=${encodeURIComponent(t)}`}>
                        <span className="inline-flex h-5 items-center rounded-[4px] bg-ink-3 px-1.5 font-mono text-[11px] text-bone-2 hover:text-bone">{t}</span>
                      </Link>
                    ))}
                    {g.templates.length > 4 && <span className="text-[12px] text-mute">and {g.templates.length - 4} more</span>}
                  </div>
                </Td>
                <Td align="right" num className="whitespace-nowrap text-mute">{dt(g.lastAt)}</Td>
                <Td align="right" code className="text-mute">{shortId(g.sampleJobId)}</Td>
              </Tr>
            ))}
            {!groups.length && <EmptyRow cols={5}>No failures in the last 7 days</EmptyRow>}
          </tbody>
        </Table>
      </Section>

      <FilterBar action="/admin/exports" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="Email, template or error" />
        <FilterSelect name="status" label="Status" value={status} options={JOB_STATUSES.map((s) => ({ value: s, label: humanize(s) }))} />
        {sp.template && <input type="hidden" name="template" value={sp.template} />}
        {sp.template && (
          <span className="h-9 text-[13px] leading-9 text-mute">
            Template: <span className="font-mono text-[12px] text-bone-2">{sp.template}</span>
          </span>
        )}
      </FilterBar>

      <Section title="Export jobs" meta={jobs.length === 200 ? 'Latest 200' : `${jobs.length} shown`} bodyClass="p-0 pt-1">
        <div className="max-h-[640px] overflow-y-auto">
        <Table>
          <thead>
            <tr>
              <Th>Job</Th>
              <Th>Status</Th>
              <Th>User</Th>
              <Th>Template and artboard</Th>
              <Th align="right">Format</Th>
              <Th align="right">Render</Th>
              <Th align="right">Output</Th>
              <Th>Error</Th>
              <Th align="right">Created</Th>
              <Th align="right">
                <span className="sr-only">Action</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <Tr key={j.id}>
                <Td code className="text-mute">
                  {shortId(j.id)}
                  {j.attempts > 1 && <div className="font-sans text-[12px] text-warn">{j.attempts} attempts</div>}
                </Td>
                <Td>
                  <Pill status={j.status} />
                </Td>
                <Td className="max-w-[180px] truncate whitespace-nowrap">
                  <Link href={`/admin/customers/${j.userId}`} className="text-bone-2 hover:text-bone hover:underline hover:underline-offset-2">
                    {j.email ?? shortId(j.userId)}
                  </Link>
                </Td>
                <Td className="max-w-[240px]">
                  <Link href={`/admin/templates/${j.templateId}`} className={cn(linkCls, 'block truncate font-mono text-[12px]')}>
                    {j.templateId}
                  </Link>
                  <div className="font-mono text-[11px] text-mute">{j.artboardId}</div>
                </Td>
                <Td align="right" code className="whitespace-nowrap">
                  {j.format} <span className="text-mute">@{j.scale}x</span>
                </Td>
                <Td align="right" num className={(j.renderMs ?? 0) > 10_000 ? 'text-warn' : ''}>{ms(j.renderMs)}</Td>
                <Td align="right" num>{megapixels(j.outputPixels)}</Td>
                <Td className="max-w-[260px]">
                  {j.error ? (
                    <span className="block truncate font-mono text-[11px] text-danger" title={j.error}>
                      {j.error}
                    </span>
                  ) : (
                    <None />
                  )}
                </Td>
                <Td align="right" num className="whitespace-nowrap text-mute">{dt(j.createdAt)}</Td>
                <Td align="right">{(j.status === 'failed' || j.status === 'canceled') && <RequeueButton id={j.id} />}</Td>
              </Tr>
            ))}
            {!jobs.length && <EmptyRow cols={10}>{filtered ? 'No jobs match' : 'No export jobs yet'}</EmptyRow>}
          </tbody>
        </Table>
        </div>
      </Section>

      <div id="ai" className="grid scroll-mt-20 gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Section title="AI cost per day" meta="Last 30 days">
          <DailyBars
            label="AI cost per day"
            data={aiDaily.map((d) => ({ day: d.day, value: d.costMicros, tooltip: `${shortDay(d.day)}: ${microsToUsd(d.costMicros)}, ${d.requests} requests` }))}
            format={(v) => microsToUsd(v)}
            color="#9887ef"
            height={150}
          />
          <div className="mt-4">
            <h3 className="mb-2 text-[13px] font-medium text-bone-2">By feature and model, last 30 days</h3>
            <ul className="flex flex-col gap-1.5 text-[13px]">
              {ai.byFeature.map((f) => (
                <li key={`${f.feature}-${f.model}`} className="flex justify-between gap-3">
                  <span className="truncate font-mono text-[12px] text-bone-2">
                    {f.feature} <span className="text-mute">{f.model}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {microsToUsd(f.costMicros)} <span className="text-mute">for {num(f.requests)} requests</span>
                  </span>
                </li>
              ))}
              {!ai.byFeature.length && <li className="text-mute">No AI usage yet</li>}
            </ul>
          </div>
        </Section>
        <Section title="AI requests" meta="Latest 100" bodyClass="p-0 pt-1">
          <div className="max-h-[420px] overflow-y-auto">
            <Table>
              <thead>
                <tr>
                  <Th>User</Th>
                  <Th>Feature and model</Th>
                  <Th align="right">Tokens in / out</Th>
                  <Th align="right">Cost</Th>
                  <Th align="right">Time</Th>
                </tr>
              </thead>
              <tbody>
                {aiRows.map((a) => (
                  <Tr key={a.id}>
                    <Td className="max-w-[200px] truncate">
                      {a.userId ? (
                        <Link href={`/admin/customers/${a.userId}`} className="text-bone-2 hover:text-bone hover:underline hover:underline-offset-2">
                          {a.email ?? shortId(a.userId)}
                        </Link>
                      ) : (
                        <span className="text-mute">Signed out</span>
                      )}
                    </Td>
                    <Td code>
                      {a.feature} <span className="text-mute">{a.model}</span>
                    </Td>
                    <Td align="right" num>
                      {num(a.inputTokens)} / {num(a.outputTokens)}
                    </Td>
                    <Td align="right" num>{microsToUsd(a.costMicros)}</Td>
                    <Td align="right" num className="whitespace-nowrap text-mute">{dt(a.createdAt)}</Td>
                  </Tr>
                ))}
                {!aiRows.length && <EmptyRow cols={5}>No AI usage yet</EmptyRow>}
              </tbody>
            </Table>
          </div>
        </Section>
      </div>
    </div>
  );
}
