import type Stripe from 'stripe';
import { afterAll, afterEach, expect, it, vi } from 'vitest';
import * as env from '@/lib/env';
import { ENHANCED_REPLIES, MS_PER_HOUR } from '@/lib/buddy/plans';
import { sql } from '@/server/db';
import { buddyQuip, ensureBuddy, updateBuddy } from '@/server/buddy';
import { getBalance } from '@/server/credits';
import { buddyAccess, recordWatch, watchGrant } from '@/server/buddy-plans';
import { manageBuddyPlan, startBuddyCheckout } from '@/server/commerce/buddy-subscriptions';
import * as payments from '@/server/commerce/payments';
import { handleStripeEvent } from '@/server/commerce/webhook';
import { makeUser } from './studio-helpers';

const users: string[] = [];
const events: string[] = [];
async function buyer() {
  const user = await makeUser('monthly');
  users.push(user.id);
  return user;
}
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  if (events.length) await sql`delete from payment_events where id in ${sql(events)}`;
  if (users.length) await sql`delete from auth.users where id in ${sql(users)}`;
  await sql.end();
});

it('settles decoded time once, carries usage across upgrades, and stops visuals at the cap', async () => {
  const user = await buyer();
  await startBuddyCheckout(user,'chat-react');
  expect(await buddyAccess(user.id)).toMatchObject({canWatch:false,memories:false,remainingMs:0});
  await manageBuddyPlan(user.id,'cohost-intelligence');
  await sql`update buddy_subscriptions set period_start=date_trunc('second', now()-interval '1 day') where user_id=${user.id}`;
  const access = await buddyAccess(user.id);
  const allowance = 30 * MS_PER_HOUR;
  expect(access).toMatchObject({canWatch:true,memories:true,remainingMs:allowance});
  const session = crypto.randomUUID();
  const epoch = crypto.randomUUID();
  const grant = await sql.begin(tx => watchGrant(tx,access,session,epoch));
  const sample = {grant,reader:crypto.randomUUID(),elapsedMs:7000,sampledAt:Date.now()-10000};
  await recordWatch(session,crypto.randomUUID(),sample);
  expect((await buddyAccess(user.id)).remainingMs).toBe(allowance);
  await Promise.all([recordWatch(session,epoch,sample),recordWatch(session,epoch,sample)]);
  await recordWatch(session,epoch,{...sample,elapsedMs:5000,sampledAt:sample.sampledAt-2000});
  expect((await buddyAccess(user.id)).remainingMs).toBe(allowance-7000);
  await manageBuddyPlan(user.id,'cohost');
  expect((await buddyAccess(user.id)).remainingMs).toBe(16*MS_PER_HOUR-7000);
  await manageBuddyPlan(user.id,'cohost-intelligence');
  await sql`update buddy_plan_usage set watched_ms=${allowance-500} where subscription_id=${access.subscriptionId!}`;
  await recordWatch(session,epoch,{...sample,elapsedMs:14000,sampledAt:sample.sampledAt+7000});
  expect(await buddyAccess(user.id)).toMatchObject({canWatch:false,memories:true,remainingMs:0});
  await sql`update buddy_subscriptions set period_start=date_trunc('second',now()) where user_id=${user.id}`;
  await recordWatch(session,epoch,{...sample,elapsedMs:15000,sampledAt:sample.sampledAt+8000});
  expect((await buddyAccess(user.id)).remainingMs).toBe(allowance);
});

it('includes premium replies, falls back to the standard model and preserves prepaid credits', async () => {
  const user = await buyer();
  await startBuddyCheckout(user,'cohost-intelligence');
  const buddy = await ensureBuddy(user.id);
  await updateBuddy(user.id,{config:{...buddy.config,brain:true}});
  const balance = await getBalance(user.id);
  const parse = vi.fn().mockResolvedValue({stop_reason:'end_turn',parsed_output:{say:'I saw that!',mood:'hype'}});
  const run = () => buddyQuip(buddy.token,{trigger:'mention',mention:{user:'lee',text:'hey buddy'},lines:[]},
    {client:{beta:{messages:{parse}}} as never});
  await run();
  expect(parse.mock.calls[0][0].model).toBe('claude-sonnet-5-5');
  const access = await buddyAccess(user.id);
  const [usage] = await sql`select enhanced_replies from buddy_plan_usage where subscription_id=${access.subscriptionId!}`;
  expect(usage.enhanced_replies).toBe(1);
  await sql`update buddy_plan_usage set enhanced_replies=${ENHANCED_REPLIES} where subscription_id=${access.subscriptionId!}`;
  await sql`update browser_sources set config=config #- '{live,brainAt}' where id=${buddy.id}`;
  await run();
  expect(parse.mock.calls[1][0].model).not.toBe('claude-sonnet-5-5');
  expect(await getBalance(user.id)).toBe(balance);
});

it('creates one $89 recurring Stripe item and reconciles renewal, replay and cancellation', async () => {
  const user = await buyer();
  const settings = env.serverEnv();
  vi.spyOn(env,'serverEnv').mockReturnValue({...settings,paymentsMode:'stripe'});
  const price = {id:'price_premium',product:'prod_premium',lookup_key:'wkey_cohost-intelligence_usd_month_8900',
    currency:'usd',unit_amount:8900,recurring:{interval:'month',interval_count:1}};
  const checkout = vi.fn().mockResolvedValue({id:'cs_'+user.id,status:'open',url:'https://checkout.stripe.test/session'});
  const createPrice = vi.fn().mockResolvedValue(price);
  const retrieve = vi.fn();
  vi.spyOn(payments,'stripeClient').mockReturnValue({prices:{list:async()=>({data:[]}),create:createPrice},
    checkout:{sessions:{create:checkout}},subscriptions:{retrieve}} as unknown as Stripe);
  await startBuddyCheckout(user,'cohost-intelligence');
  expect(createPrice.mock.calls[0][0]).toMatchObject({unit_amount:8900,currency:'usd',recurring:{interval:'month'}});
  const params = checkout.mock.calls[0][0];
  expect(params).toMatchObject({mode:'subscription',client_reference_id:user.id,line_items:[{price:price.id,quantity:1}]});
  expect(params.subscription_data.metadata).toEqual(params.metadata);
  expect((await buddyAccess(user.id)).plan).toBeNull();
  const now = Math.floor(Date.now()/1000);
  const sub = {id:'sub_'+user.id, customer:'cus_'+user.id, metadata:params.metadata,status:'active',cancel_at_period_end:false,
    items:{data:[{id:'si_test',quantity:1,price,current_period_start:now-3600,current_period_end:now+2592000}]}};
  retrieve.mockResolvedValue(sub);
  async function deliver(type:string, object:object, id='evt_'+crypto.randomUUID()) {
    events.push(id);
    return handleStripeEvent({id,type,data:{object}} as Stripe.Event);
  }
  const first = 'evt_'+crypto.randomUUID();
  expect(await deliver('customer.subscription.created',sub,first)).toMatchObject({status:'processed'});
  expect(await deliver('customer.subscription.created',sub,first)).toMatchObject({status:'duplicate'});
  expect((await buddyAccess(user.id)).remainingMs).toBe(30*MS_PER_HOUR);
  const initial = await buddyAccess(user.id);
  await sql`insert into buddy_plan_usage(subscription_id,period_start,watched_ms) values(${initial.subscriptionId!},${initial.periodStart!},3600000)`;
  expect((await buddyAccess(user.id)).remainingMs).toBe(29*MS_PER_HOUR);
  sub.items.data[0].current_period_start = now-1;
  await deliver('invoice.paid',{parent:{subscription_details:{metadata:params.metadata,subscription:sub.id}}});
  expect((await buddyAccess(user.id)).remainingMs).toBe(30*MS_PER_HOUR);
  retrieve.mockResolvedValue({...sub,status:'canceled'});
  await deliver('customer.subscription.deleted',sub);
  await deliver('customer.subscription.updated',sub);
  expect(await buddyAccess(user.id)).toMatchObject({plan:null,memories:false,canWatch:false});
});
