import 'server-only';
import { sql, type Tx } from './db';
import { BUDDY_PLANS, ENHANCED_REPLIES, MS_PER_HOUR, type BuddyPlanId, type PlanAccess } from '@/lib/buddy/plans';

export async function buddyAccess(userId: string, db: Tx | typeof sql = sql) {
  const [row] = await db<{
    id:string | null; plan:BuddyPlanId | null; period_start:Date | null; period_end:Date | null; used:number; legacy:boolean;
  }[]>`select s.id,s.plan,s.period_start,s.period_end,coalesce(u.watched_ms,0)::int as used,
    exists(select 1 from buddy_legacy_access where user_id=${userId}) as legacy
    from (select 1) anchor left join buddy_subscriptions s on s.user_id=${userId}
      and s.status='active' and s.period_start<=now() and s.period_end>now()
    left join buddy_plan_usage u on u.subscription_id=s.id and u.period_start=s.period_start`;
  const allowance = row.plan ? BUDDY_PLANS[row.plan].visualHours * MS_PER_HOUR : 0;
  const remainingMs = Math.max(0, allowance-row.used);
  const access: PlanAccess = {
    plan:row.plan, legacy:row.legacy, memories:row.plan ? allowance>0 : row.legacy,
    canWatch:row.plan ? remainingMs>0 : row.legacy, remainingMs, periodEnd:row.period_end?.toISOString() ?? null,
  };
  return { ...access, subscriptionId:row.id, periodStart:row.period_start };
}
export type Access = Awaited<ReturnType<typeof buddyAccess>>;

export interface WatchSample { grant:string; reader:string; elapsedMs:number; sampledAt:number }

export async function watchGrant(tx:Tx, access:Access, session:string, epoch:string) {
  const [row]=await tx`insert into buddy_watch_grants(session_id,epoch,subscription_id,period_start,period_end,plan)
    values(${session},${epoch},${access.subscriptionId!},${access.periodStart!},${access.periodEnd!},${access.plan!})
    on conflict(session_id,epoch,subscription_id,period_start) do update set plan=excluded.plan,period_end=excluded.period_end returning id`;
  return row.id as string;
}

/** Only called with decoder receipts from the authenticated worker. Atomically settle a monotonic
 * counter once, including overlapping heartbeat and final-stop responses. */
export async function recordWatch(session:string, epoch:string, sample:WatchSample) {
  await sql.begin(async tx => {
    const [grant]=await tx<{subscription_id:string;period_start:Date;period_end:Date;plan:BuddyPlanId}[]>
      `select * from buddy_watch_grants where id=${sample.grant} and session_id=${session} and epoch=${epoch}`;
    if (!grant) return;
    const {subscription_id:subscriptionId,period_start:periodStart}=grant;
    const limit=BUDDY_PLANS[grant.plan].visualHours*MS_PER_HOUR;
    const end=Math.min(Date.now(),sample.sampledAt,grant.period_end.getTime());
    await tx`insert into buddy_watch_readers(id,subscription_id,elapsed_ms,sampled_at)
      values(${sample.reader},${subscriptionId},0,${periodStart}) on conflict do nothing`;
    const [prev] = await tx`select elapsed_ms,sampled_at from buddy_watch_readers where id=${sample.reader}
      and subscription_id=${subscriptionId} for update`;
    if (!prev || sample.elapsedMs <= Number(prev.elapsed_ms)) return;
    const delta = Math.min(sample.elapsedMs-Number(prev.elapsed_ms),
      Math.max(0,end-Math.max(periodStart.getTime(),prev.sampled_at.getTime())));
    await tx`update buddy_watch_readers set elapsed_ms=${sample.elapsedMs},sampled_at=${new Date(sample.sampledAt)} where id=${sample.reader}`;
    if (delta>0) await tx`insert into buddy_plan_usage(subscription_id,period_start,watched_ms)
      values(${subscriptionId},${periodStart},${Math.min(delta,limit)})
      on conflict(subscription_id,period_start) do update set watched_ms=greatest(buddy_plan_usage.watched_ms,
        least(${limit},buddy_plan_usage.watched_ms+excluded.watched_ms))`;
  });
}

export async function reserveEnhancedReply(access:Access) {
  if (access.plan!=='cohost-intelligence' || !access.subscriptionId || !access.periodStart) return false;
  const rows = await sql`insert into buddy_plan_usage(subscription_id,period_start,enhanced_replies)
    values(${access.subscriptionId},${access.periodStart},1)
    on conflict(subscription_id,period_start) do update set enhanced_replies=buddy_plan_usage.enhanced_replies+1
    where buddy_plan_usage.enhanced_replies<${ENHANCED_REPLIES} returning enhanced_replies`;
  return rows.length>0;
}

export async function releaseEnhancedReply(access:Access) {
  if (access.subscriptionId && access.periodStart) await sql`update buddy_plan_usage set enhanced_replies=greatest(0,enhanced_replies-1)
    where subscription_id=${access.subscriptionId} and period_start=${access.periodStart}`;
}
