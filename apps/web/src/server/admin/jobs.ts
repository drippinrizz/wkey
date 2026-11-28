import 'server-only';
import { sql } from '@/server/db';
import { HttpError, notFound } from '@/server/http';

export const JOB_STATUSES = ['queued', 'running', 'succeeded', 'failed', 'canceled'] as const;

export interface ExportJobRow {
  id: string;
  status: string;
  userId: string;
  email: string | null;
  templateId: string;
  templateName: string | null;
  artboardId: string;
  format: string;
  scale: number;
  renderMs: number | null;
  outputPixels: number | null;
  error: string | null;
  attempts: number;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
}

export async function listExportJobs(f: { status?: string; q?: string; templateId?: string; limit?: number } = {}): Promise<ExportJobRow[]> {
  const like = f.q ? `%${f.q.trim().replace(/[%_\\]/g, (m) => '\\' + m)}%` : null;
  const rows = await sql<{
    id: string; status: string; user_id: string; email: string | null; template_id: string; name: string | null; artboard_id: string; format: string; scale: string;
    render_ms: number | null; output_pixels: string | null; error: string | null; attempts: number; created_at: Date; started_at: Date | null; finished_at: Date | null;
  }[]>`
    select ej.id, ej.status, ej.user_id, p.email, ej.template_id, t.name, ej.artboard_id, ej.format, ej.scale, ej.render_ms, ej.output_pixels, ej.error, ej.attempts,
      ej.created_at, ej.started_at, ej.finished_at
    from export_jobs ej left join profiles p on p.id = ej.user_id left join templates t on t.id = ej.template_id
    where true
      ${f.status ? sql`and ej.status = ${f.status}` : sql``}
      ${f.templateId ? sql`and ej.template_id = ${f.templateId}` : sql``}
      ${like ? sql`and (p.email ilike ${like} or ej.template_id ilike ${like} or ej.error ilike ${like})` : sql``}
    order by ej.created_at desc
    limit ${Math.min(f.limit ?? 200, 500)}`;
  return rows.map((r) => ({
    id: r.id,
    status: r.status,
    userId: r.user_id,
    email: r.email,
    templateId: r.template_id,
    templateName: r.name,
    artboardId: r.artboard_id,
    format: r.format,
    scale: Number(r.scale),
    renderMs: r.render_ms,
    outputPixels: r.output_pixels === null ? null : Number(r.output_pixels),
    error: r.error,
    attempts: r.attempts,
    createdAt: r.created_at,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
  }));
}

/** Normalize an error message so "timeout after 30123ms" and "timeout after 30544ms" group together. */
export function normalizeError(error: string | null): string {
  if (!error) return 'unknown error';
  return error
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '<id>')
    .replace(/\d+(\.\d+)?/g, 'N')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);
}

export interface FailureGroup {
  reason: string;
  count: number;
  lastAt: Date;
  templates: string[];
  sampleJobId: string;
}

export async function failureGroups(days = 7): Promise<FailureGroup[]> {
  const rows = await sql<{ id: string; error: string | null; template_id: string; created_at: Date }[]>`
    select id, error, template_id, created_at from export_jobs
    where status = 'failed' and created_at >= now() - make_interval(days => ${days})
    order by created_at desc limit 5000`;
  const groups = new Map<string, FailureGroup>();
  for (const r of rows) {
    const reason = normalizeError(r.error);
    const g = groups.get(reason);
    if (!g) groups.set(reason, { reason, count: 1, lastAt: r.created_at, templates: [r.template_id], sampleJobId: r.id });
    else {
      g.count++;
      if (!g.templates.includes(r.template_id)) g.templates.push(r.template_id);
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

export const MAX_ADMIN_REQUEUES = 10;

/** Put a failed/canceled job back on the queue for the render worker (attempts + 1). */
export async function requeueJob(id: string): Promise<{ id: string; attempts: number }> {
  const [job] = await sql<{ status: string; attempts: number }[]>`select status, attempts from export_jobs where id = ${id}`;
  if (!job) throw notFound('Export job');
  if (job.status !== 'failed' && job.status !== 'canceled') throw new HttpError(409, 'conflict', `Only failed or canceled jobs can be requeued (this one is ${job.status})`);
  if (job.attempts >= MAX_ADMIN_REQUEUES) throw new HttpError(409, 'conflict', `Job already attempted ${job.attempts} times — investigate the failure instead`);
  const [row] = await sql<{ id: string; attempts: number }[]>`
    update export_jobs set status = 'queued', attempts = attempts + 1, error = null, started_at = null, finished_at = null
    where id = ${id} and status in ('failed', 'canceled') returning id, attempts`;
  if (!row) throw new HttpError(409, 'conflict', 'Job changed while requeueing — refresh');
  return row;
}

export interface AiUsageRow {
  id: string;
  userId: string | null;
  email: string | null;
  feature: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costMicros: number;
  createdAt: Date;
}

export async function listAiUsage(limit = 100): Promise<AiUsageRow[]> {
  const rows = await sql<{ id: string; user_id: string | null; email: string | null; feature: string; model: string; input_tokens: number; output_tokens: number; cost_micros: string; created_at: Date }[]>`
    select a.id::text, a.user_id, p.email, a.feature, a.model, a.input_tokens, a.output_tokens, a.cost_micros, a.created_at
    from ai_usage a left join profiles p on p.id = a.user_id order by a.created_at desc limit ${limit}`;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    email: r.email,
    feature: r.feature,
    model: r.model,
    inputTokens: r.input_tokens,
    outputTokens: r.output_tokens,
    costMicros: Number(r.cost_micros),
    createdAt: r.created_at,
  }));
}

export async function aiDailyCost(days = 30): Promise<{ day: string; costMicros: number; requests: number }[]> {
  const rows = await sql<{ day: string; cost: string; n: number }[]>`
    with d as (
      select generate_series(date_trunc('day', now() at time zone 'utc') - make_interval(days => ${days - 1}), date_trunc('day', now() at time zone 'utc'), interval '1 day')::date as day
    )
    select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(sum(a.cost_micros), 0) as cost, count(a.id)::int as n
    from d left join ai_usage a on (a.created_at at time zone 'utc')::date = d.day
    group by d.day order by d.day`;
  return rows.map((r) => ({ day: r.day, costMicros: Number(r.cost), requests: r.n }));
}
