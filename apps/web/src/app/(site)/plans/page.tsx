import Link from 'next/link';
import { requireUserPage } from '@/server/auth';
import { buddyAccess } from '@/server/buddy-plans';
import { currentSubscription } from '@/server/commerce/buddy-subscriptions';
import { BUDDY_PLANS, ENHANCED_REPLIES, MS_PER_HOUR, PLAN_IDS } from '@/lib/buddy/plans';
import { PlanButton } from '@/components/account/plan-button';
import { Container } from '@/components/ui/primitives';
import { serverEnv } from '@/lib/env';

export const metadata = {title:'Buddy plans'};
export default async function PlansPage({searchParams}:{searchParams:Promise<{checkout?:string}>}) {
  const user=await requireUserPage('/plans');
  const [access,current,query]=await Promise.all([buddyAccess(user.id),currentSubscription(user.id),searchParams]);
  const subscribed=!!current && current.status!=='checkout';
  return <Container className="py-10 sm:py-16">
    <h1 className="display text-4xl">Buddy plans</h1>
    <p className="mt-3 text-bone-2">Choose what your buddy can follow on stream. All prices are monthly in USD.</p>
    {serverEnv().paymentsMode==='dev' && !serverEnv().isProd && <p className="mt-3 text-sm text-mute">Local billing preview. Plan changes here simulate a subscription.</p>}
    {query.checkout==='complete' && !access.plan && <p role="status" className="mt-3">Payment confirmation is pending. Refresh this page in a moment.</p>}
    {current && subscribed && <section className="mt-6 rounded-xl bg-ink-2 p-5">
      <h2 className="text-xl font-semibold">{BUDDY_PLANS[current.plan].name}</h2>
      <p>{current.cancel_at_end ? 'Ends' : access.plan ? 'Cycle ends' : current.status}{current.period_end && ' · '+current.period_end.toISOString().slice(0,10)}</p>
      {access.plan && BUDDY_PLANS[access.plan].visualHours>0 && <p className="my-2">
        {(access.remainingMs/MS_PER_HOUR).toLocaleString('en-US',{maximumFractionDigits:2})} of {BUDDY_PLANS[access.plan].visualHours} visual hours remaining</p>}
      <PlanButton action="manage" label={current.provider==='dev' ? 'Simulate cancellation at cycle end' : 'Manage billing'} />
    </section>}
    <div className="mt-8 grid gap-4 md:grid-cols-3">{PLAN_IDS.map(id=>{
      const item=BUDDY_PLANS[id];
      return <section key={id} className="flex flex-col gap-3 rounded-xl border border-line bg-ink-2 p-5">
        <h2 className="display text-2xl">{item.name}</h2>
        <p><strong className="display text-3xl">${item.monthlyCents/100}</strong> / month</p>
        <p>{item.summary}</p>
        {item.visualHours>0 && <p className="font-semibold">{item.visualHours} visual hours per billing cycle</p>}
        {id==='cohost-intelligence' && <p>{ENHANCED_REPLIES} enhanced replies per cycle. Standard replies continue afterward.</p>}
        <div className="mt-auto pt-3">{subscribed && current.plan===id ? <p>Current plan</p> :
          <PlanButton action={subscribed ? 'manage' : 'subscribe'} plan={id} label={subscribed ? 'Change to '+item.name : 'Choose '+item.name} />}</div>
      </section>;
    })}</div>
    <p className="mt-5 text-sm text-bone-2">Visual time counts while your buddy receives gameplay frames. Mic and chat can continue when visual time runs out. The allowance resets at the start of each billing cycle.</p>
    <Link href="/buddy" className="mt-5 inline-block underline">Open buddy room</Link>
  </Container>;
}
