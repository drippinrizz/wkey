import 'server-only';
import type Stripe from 'stripe';
import { BUDDY_PLANS, PLAN_IDS, type BuddyPlanId } from '@/lib/buddy/plans';
import { devAdaptersAllowed, serverEnv } from '@/lib/env';
import { sql } from '@/server/db';
import { HttpError } from '@/server/http';
import { stripeClient } from './payments';

const lookup = (plan:BuddyPlanId) => `wkey_${plan}_usd_month_${BUDDY_PLANS[plan].monthlyCents}`;
type Buyer = {id:string; email:string|null};
type Subscription = {id:string; plan:BuddyPlanId; provider:'dev'|'stripe'; status:string; customer_id:string|null;
  checkout_id:string|null; stripe_subscription:string|null; cancel_at_end:boolean; period_end:Date|null};
const openStates = ['canceled','expired','incomplete_expired'];
export async function currentSubscription(userId:string) {
  const [row] = await sql<Subscription[]>`select * from buddy_subscriptions where user_id=${userId} and status not in ${sql(openStates)}
    and not (provider='dev' and period_end<=now())`;
  return row ?? null;
}

function validPrice(price:Stripe.Price, plan:BuddyPlanId) {
  return price.lookup_key===lookup(plan) && price.currency==='usd' && price.unit_amount===BUDDY_PLANS[plan].monthlyCents &&
    price.recurring?.interval==='month' && price.recurring.interval_count===1;
}

async function recurringPrice(plan:BuddyPlanId) {
  const stripe = stripeClient();
  const key = lookup(plan);
  const existing = (await stripe.prices.list({active:true,lookup_keys:[key],limit:1})).data[0];
  const price = existing ?? await stripe.prices.create({lookup_key:key, currency:'usd', unit_amount:BUDDY_PLANS[plan].monthlyCents,
    recurring:{interval:'month'}, product_data:{name:BUDDY_PLANS[plan].name}}, {idempotencyKey:key});
  if (!validPrice(price,plan)) throw new HttpError(503,'invalid_plan_price','The configured subscription price needs attention.');
  return price;
}

async function checkoutSession(row:Subscription, buyer:Buyer) {
  const stripe = stripeClient();
  if (row.checkout_id) return stripe.checkout.sessions.retrieve(row.checkout_id);
  const price = await recurringPrice(row.plan);
  const metadata = {kind:'buddy_plan', buddy_subscription_id:row.id};
  return stripe.checkout.sessions.create({mode:'subscription',line_items:[{price:price.id,quantity:1}],
    metadata,subscription_data:{metadata},client_reference_id:buyer.id,...(buyer.email ? {customer_email:buyer.email} : {}),
    success_url:serverEnv().siteUrl+'/plans?checkout=complete',cancel_url:serverEnv().siteUrl+'/plans'},
    {idempotencyKey:'buddy-checkout-'+row.id});
}

export async function startBuddyCheckout(buyer:Buyer, plan:BuddyPlanId):Promise<string> {
  const provider = serverEnv().paymentsMode;
  if (provider==='dev' && !devAdaptersAllowed()) throw new HttpError(503,'payments_unavailable','Payments are unavailable.');
  // Commit the local identity before contacting Stripe so retries reuse the same idempotency key.
  const attempt = await sql.begin(async tx => {
    await tx`select id from profiles where id=${buyer.id} for update`;
    await tx`update buddy_subscriptions set status='expired' where user_id=${buyer.id} and provider='dev' and period_end<=now()`;
    const [open] = await tx<Subscription[]>`select * from buddy_subscriptions where user_id=${buyer.id} and status not in ${tx(openStates)} for update`;
    if (open && open.status!=='checkout') throw new HttpError(409,'already_subscribed','Manage your current plan to change it.');
    if (open) return open;
    const [row] = await tx<Subscription[]>`insert into buddy_subscriptions(user_id,plan,provider)
      values(${buyer.id},${plan},${provider}) returning *`;
    return row;
  });
  const url = await sql.begin(async tx => {
    const [row] = await tx<Subscription[]>`select * from buddy_subscriptions where id=${attempt.id} for update`;
    if (row.status!=='checkout') throw new HttpError(409,'checkout_changed','Refresh your plan to continue.');
    if (row.provider==='dev') {
      if (!devAdaptersAllowed()) throw new HttpError(503,'payments_unavailable','Payments are unavailable.');
      await tx`update buddy_subscriptions set status='active',period_start=date_trunc('milliseconds',now()),period_end=now()+interval '1 month' where id=${row.id}`;
      return '/plans';
    }
    const session = await checkoutSession(row,buyer);
    if (session.status==='complete') return '/plans?checkout=complete';
    if (session.status==='expired' || row.plan!==plan) {
      if (session.status==='open') await stripeClient().checkout.sessions.expire(session.id);
      await tx`update buddy_subscriptions set status='expired' where id=${row.id}`;
      return null;
    }
    if (!session.url) throw new HttpError(502,'checkout_unavailable','Checkout could not be opened.');
    await tx`update buddy_subscriptions set checkout_id=${session.id} where id=${row.id}`;
    return session.url;
  });
  return url ?? startBuddyCheckout(buyer,plan);
}

export async function syncBuddySubscription(subId:string, localId:string) {
  return sql.begin(async tx => {
    const [row] = await tx<Subscription[]>`select * from buddy_subscriptions where id=${localId} and provider='stripe' for update`;
    if (!row || (row.stripe_subscription && row.stripe_subscription!==subId)) return false;
    // Re-read under lock: webhooks can be duplicated or delivered out of order.
    const sub = await stripeClient().subscriptions.retrieve(subId);
    if (sub.metadata.kind!=='buddy_plan' || sub.metadata.buddy_subscription_id!==row.id) return false;
    const item = sub.items.data[0];
    const plan = item && PLAN_IDS.find(id=>validPrice(item.price,id));
    const valid = plan && item.quantity===1 && sub.items.data.length===1;
    await tx`update buddy_subscriptions set stripe_subscription=${sub.id},
      customer_id=${typeof sub.customer==='string' ? sub.customer : sub.customer.id},plan=${valid ? plan : row.plan},
      status=${valid || openStates.includes(sub.status) ? sub.status : 'invalid_price'},
      period_start=${item ? new Date(item.current_period_start*1000) : null},period_end=${item ? new Date(item.current_period_end*1000) : null},
      cancel_at_end=${sub.cancel_at_period_end || !!sub.cancel_at} where id=${row.id}`;
    return true;
  });
}

export async function manageBuddyPlan(userId:string, next?:BuddyPlanId) {
  const row = await currentSubscription(userId);
  if (!row || row.status==='checkout') throw new HttpError(409,'no_subscription','Choose a monthly plan first.');
  if (row.provider==='dev') {
    if (!devAdaptersAllowed()) throw new HttpError(403,'unavailable','Dev billing is disabled.');
    await sql`update buddy_subscriptions set plan=coalesce(${next ?? null},plan),cancel_at_end=${!next} where id=${row.id}`;
    return '/plans';
  }
  if (!row.customer_id || !row.stripe_subscription) throw new HttpError(409,'pending','Your subscription is still being confirmed.');
  const stripe = stripeClient();
  const prices = await Promise.all(PLAN_IDS.map(recurringPrice));
  const key = 'wkey_portal_'+prices.map(p=>p.id).join('_');
  const configurations = await stripe.billingPortal.configurations.list({active:true,limit:100});
  const configuration = configurations.data.find(c=>c.metadata?.catalog===key) ??
    await stripe.billingPortal.configurations.create({metadata:{catalog:key},features:{
      customer_update:{enabled:false},invoice_history:{enabled:true},payment_method_update:{enabled:true},
      subscription_cancel:{enabled:true,mode:'at_period_end'},
      subscription_update:{enabled:true,default_allowed_updates:['price'],proration_behavior:'always_invoice',
        products:prices.map(p=>({product:typeof p.product==='string' ? p.product : p.product.id,prices:[p.id]}))},
    }},{idempotencyKey:key});
  const params:Stripe.BillingPortal.SessionCreateParams = {customer:row.customer_id,configuration:configuration.id,return_url:serverEnv().siteUrl+'/plans'};
  if (next) {
    const sub = await stripe.subscriptions.retrieve(row.stripe_subscription);
    params.flow_data={type:'subscription_update_confirm',subscription_update_confirm:{subscription:sub.id,
      items:[{id:sub.items.data[0].id,quantity:1,price:prices[PLAN_IDS.indexOf(next)].id}]}};
  }
  return (await stripe.billingPortal.sessions.create(params)).url;
}
