import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { json, parseJson, withApi } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { manageBuddyPlan, startBuddyCheckout } from '@/server/commerce/buddy-subscriptions';
import { PLAN_IDS } from '@/lib/buddy/plans';

const Body = z.discriminatedUnion('action',[
  z.object({action:z.literal('subscribe'),plan:z.enum(PLAN_IDS)}),
  z.object({action:z.literal('manage'),plan:z.enum(PLAN_IDS).optional()}),
]);
export const POST = withApi(async req => {
  const user = await requireUser();
  await rateLimit('buddy-plan:'+user.id,20,60);
  const cmd = await parseJson(req,Body,1024);
  const url = cmd.action==='manage' ? await manageBuddyPlan(user.id,cmd.plan) :
    await startBuddyCheckout({id:user.id,email:user.email ?? null},cmd.plan);
  return json({url});
});
