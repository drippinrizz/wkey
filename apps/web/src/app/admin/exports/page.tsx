import Link from 'next/link';
import { requireAdminPage } from '@/server/auth';
import { JOB_STATUSES, aiDailyCost, failureGroups, listAiUsage, listExportJobs } from '@/server/admin/jobs';
import { aiCost, renderHealth } from '@/server/admin/metrics';
import { PageHeader, Section, Stat, StatGrid, Table, Th, Td, Tr, EmptyRow, Pill, Tag, FilterBar, FilterSelect, FilterInput, linkCls } from '@/components/admin/ui';
import { DailyBars } from '@/components/admin/charts';
import { RequeueButton } from '@/components/admin/job-actions';
import { dt, megapixels, microsToUsd, ms, num, pct, shortDay, shortId } from '@/components/admin/format';
import { cn } from '@/lib/cn';

export const metadata = { title: 'Rendering & AI' };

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
      <PageHeader eyebrow="[ 09 ] Ops" title="Rendering & AI">
        Server export jobs (render worker) and Claude usage — cost and failure control.
      </PageHeader>

      <StatGrid cols={6}>
        <Stat label="Success · 7d" value={pct(health.successRate7d)} tone={health.successRate7d !== null && health.successRate7d < 0.95 ? 'signal' : 'acid'} hint={`${num(health.succeeded7d + health.failed7d)} finished`} />
        <Stat label="Failures · 24h" value={num(health.failed24h)} tone={health.failed24h ? 'signal' : 'default'} href="/admin/exports?status=failed" />
        <Stat label="Queue" value={num(health.queued + health.running)} hint={health.stuck ? `${health.stuck} stuck` : `${health.running} running`} tone={health.stuck ? 'signal' : 'default'} href="/admin/exports?status=queued" />
        <Stat label="p50 · p95" value={`${ms(health.p50Ms)}`} hint={`p95 ${ms(health.p95Ms)}`} />
        <Stat label="AI · 30d" value={microsToUsd(ai.cost30dMicros)} hint={`${num(ai.requests30d)} requests`} />
        <Stat label="AI · 7d" value={microsToUsd(ai.cost7dMicros)} hint={`${num(ai.requests7d)} requests`} />
      </StatGrid>

      <Section title="Failure reasons" meta="7d · grouped (numbers/ids normalized)" bodyClass="p-0">
        <Table>
          <thead>
            <tr>
              <Th>Reason</Th>
              <Th align="right">Count</Th>
              <Th>Templates</Th>
              <Th align="right">Last seen</Th>
              <Th align="right">Sample</Th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <Tr key={g.reason}>
                <Td className="max-w-[420px]">
                  <span className="font-mono text-[12px] text-signal">{g.reason}</span>
                </Td>
                <Td align="right" mono>{num(g.count)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {g.templates.slice(0, 4).map((t) => (
                      <Link key={t} href={`/admin/exports?status=failed&template=${encodeURIComponent(t)}`}>
                        <Tag className="hover:text-acid">{t}</Tag>
                      </Link>
                    ))}
                    {g.templates.length > 4 && <span className="font-mono text-[10px] text-mute">+{g.templates.length - 4}</span>}
                  </div>
                </Td>
                <Td align="right" mono className="text-mute">{dt(g.lastAt)}</Td>
                <Td align="right" mono className="text-mute">{shortId(g.sampleJobId)}</Td>
              </Tr>
            ))}
            {!groups.length && <EmptyRow cols={5}>No failures in the last 7 days</EmptyRow>}
          </tbody>
        </Table>
      </Section>

      <FilterBar action="/admin/exports" reset={filtered}>
        <FilterInput name="q" label="Search" value={sp.q} placeholder="email, template, error" />
        <FilterSelect name="status" label="Status" value={status} options={JOB_STATUSES.map((s) => ({ value: s, label: s }))} />
        {sp.template && <input type="hidden" name="template" value={sp.template} />}
        {sp.template && <span className="h-9 font-mono text-[11px] leading-9 text-mute">template = {sp.template}</span>}
      </FilterBar>

      <Section title="Export jobs" meta={`${jobs.length} most recent${jobs.length === 200 ? ' (limit)' : ''}`} bodyClass="p-0">
        <div className="max-h-[640px] overflow-y-auto">
        <Table>
          <thead>
            <tr>
              <Th>Job</Th>
              <Th>Status</Th>
              <Th>User</Th>
              <Th>Template · artboard</Th>
              <Th align="right">Format</Th>
              <Th align="right">Render</Th>
              <Th align="right">Output</Th>
              <Th>Error</Th>
              <Th align="right">Created</Th>
              <Th align="right"> </Th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((j) => (
              <Tr key={j.id}>
                <Td mono className="text-mute">
                  {shortId(j.id)}
                  {j.attempts > 1 && <div className="text-[10px] text-warn">×{j.attempts}</div>}
                </Td>
                <Td>
                  <Pill status={j.status} />
                </Td>
                <Td className="max-w-[180px] truncate whitespace-nowrap">
                  <Link href={`/admin/customers/${j.userId}`} className="text-bone-2 hover:text-acid">
                    {j.email ?? shortId(j.userId)}
                  </Link>
                </Td>
                <Td className="max-w-[240px]">
                  <Link href={`/admin/templates/${j.templateId}`} className={cn(linkCls, 'block truncate font-mono text-[12px]')}>
                    {j.templateId}
                  </Link>
                  <div className="font-mono text-[10px] text-mute">{j.artboardId}</div>
                </Td>
                <Td align="right" mono className="whitespace-nowrap">
                  {j.format} <span className="text-mute">@{j.scale}x</span>
                </Td>
                <Td align="right" mono className={(j.renderMs ?? 0) > 10_000 ? 'text-signal' : ''}>{ms(j.renderMs)}</Td>
                <Td align="right" mono>{megapixels(j.outputPixels)}</Td>
                <Td className="max-w-[260px]">
                  {j.error ? (
                    <span className="block truncate font-mono text-[11px] text-signal" title={j.error}>
                      {j.error}
                    </span>
                  ) : (
                    <span className="text-mute-2">—</span>
                  )}
                </Td>
                <Td align="right" mono className="whitespace-nowrap text-mute">{dt(j.createdAt)}</Td>
                <Td align="right">{(j.status === 'failed' || j.status === 'canceled') && <RequeueButton id={j.id} />}</Td>
              </Tr>
            ))}
            {!jobs.length && <EmptyRow cols={10}>{filtered ? 'No jobs match' : 'No export jobs yet'}</EmptyRow>}
          </tbody>
        </Table>
        </div>
      </Section>

      <div id="ai" className="grid scroll-mt-20 gap-5 xl:grid-cols-[1fr_1.4fr]">
        <Section title="AI cost per day" meta="30d · ai_usage.cost_micros">
          <DailyBars
            label="AI cost per day"
            data={aiDaily.map((d) => ({ day: d.day, value: d.costMicros, tooltip: `${shortDay(d.day)} · ${microsToUsd(d.costMicros)} · ${d.requests} req` }))}
            format={(v) => microsToUsd(v)}
            color="#9887ef"
            height={150}
          />
          <div className="mt-4">
            <div className="label mb-2">By feature · model (30d)</div>
            <ul className="flex flex-col gap-1.5 font-mono text-[12px]">
              {ai.byFeature.map((f) => (
                <li key={`${f.feature}-${f.model}`} className="flex justify-between gap-3">
                  <span className="truncate text-bone-2">
                    {f.feature} <span className="text-mute">· {f.model}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {microsToUsd(f.costMicros)} <span className="text-mute">/ {num(f.requests)}</span>
                  </span>
                </li>
              ))}
              {!ai.byFeature.length && <li className="text-mute">No AI usage yet</li>}
            </ul>
          </div>
        </Section>
        <Section title="AI usage" meta="latest 100" bodyClass="p-0">
          <div className="max-h-[420px] overflow-y-auto">
            <Table>
              <thead>
                <tr>
                  <Th>User</Th>
                  <Th>Feature · model</Th>
                  <Th align="right">Tokens in / out</Th>
                  <Th align="right">Cost</Th>
                  <Th align="right">At</Th>
                </tr>
              </thead>
              <tbody>
                {aiRows.map((a) => (
                  <Tr key={a.id}>
                    <Td className="max-w-[200px] truncate">
                      {a.userId ? (
                        <Link href={`/admin/customers/${a.userId}`} className="text-bone-2 hover:text-acid">
                          {a.email ?? shortId(a.userId)}
                        </Link>
                      ) : (
                        <span className="text-mute">anonymous</span>
                      )}
                    </Td>
                    <Td mono className="text-[11px]">
                      {a.feature} <span className="text-mute">· {a.model}</span>
                    </Td>
                    <Td align="right" mono>
                      {num(a.inputTokens)} / {num(a.outputTokens)}
                    </Td>
                    <Td align="right" mono>{microsToUsd(a.costMicros)}</Td>
                    <Td align="right" mono className="text-mute">{dt(a.createdAt)}</Td>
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
