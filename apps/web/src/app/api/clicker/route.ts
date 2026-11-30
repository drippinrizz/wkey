import { randomUUID } from 'node:crypto';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getUser } from '@/server/auth';
import { signToken, verifyToken } from '@/server/crypto';
import { sql, type Tx } from '@/server/db';
import { json, parseJson, withApi, clientIp, badRequest } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';

const cookie='wk_clicker';
const ttl=60*60*24*365;
const schema=z.object({identity:z.string().max(48),batches:z.array(z.object({id:z.uuid(),count:z.int().min(1).max(32)})).min(1).max(12)});
async function identity(req:NextRequest) {
  const token=verifyToken<{id:string}>(req.cookies.get(cookie)?.value,'clicker');
  const browser=token?.id ?? randomUUID();
  const user=await getUser();
  return { browser, owner:user?'user:'+user.id:'guest:'+browser, account:!!user, fresh:!token };
}
type Identity=Awaited<ReturnType<typeof identity>>;

async function totals(db:Tx | typeof sql, id:Identity) {
  const rows=await db<{owner:string;presses:string}[]>
    `select owner,presses from w_clicker_totals where owner in ('global',${id.owner})`;
  const total=(owner:string)=>Number(rows.find(row=>row.owner===owner)?.presses ?? 0);
  return {you:total(id.owner),global:total('global'),identity:id.owner,account:id.account,guest:'guest:'+id.browser};
}
function reply(req:NextRequest,id:Identity,body:Awaited<ReturnType<typeof totals>>) {
  const response=json(body,{headers:{'Cache-Control':'private, no-store'}});
  if(id.fresh)response.cookies.set(cookie,signToken({id:id.browser},'clicker',ttl),{
    httpOnly:true,sameSite:'lax',secure:req.nextUrl.protocol==='https:',path:'/',maxAge:ttl,
  });
  return response;
}
export const GET=withApi(async req=>{
  const id=await identity(req);
  if(id.account && !id.fresh){
    const guest='guest:'+id.browser;
    const result=await sql.begin(async tx=>{
      const [previous]=await tx`delete from w_clicker_totals where owner=${guest} returning presses`;
      if(previous){
        await tx`update w_clicker_batches set owner=${id.owner} where owner=${guest}`;
        await tx`insert into w_clicker_totals (owner,presses) values (${id.owner},${previous.presses})
          on conflict(owner) do update set presses=w_clicker_totals.presses+excluded.presses`;
      }
      return totals(tx,id);
    });
    return reply(req,id,result);
  }
  return reply(req,id,await totals(sql,id));
});
export const POST=withApi(async req=>{
  const {batches,identity:expected}=await parseJson(req,schema,2048);
  if(new Set(batches.map(b=>b.id)).size!==batches.length)throw badRequest('Duplicate batch');
  const id=await identity(req);
  if(expected!==id.owner)throw badRequest('Refresh clicker identity');
  if(id.fresh && !id.account)throw badRequest('Open the clicker to start a session');
  await rateLimit('w-clicker:'+clientIp(req),180,60);
  const result=await sql.begin(async tx=>{
    // A batch has one writer and can grow to 32 presses. Lock in stable order so
    // overlapping tabs and a retried or out-of-order request each count once.
    let added=0;
    for(const batch of batches.sort((a,b)=>a.id.localeCompare(b.id))){
      const inserted=await tx`insert into w_clicker_batches (id,owner,presses)
        values (${batch.id},${id.owner},${batch.count}) on conflict do nothing returning id`;
      if(inserted.length){added+=batch.count;continue;}
      const [prior]=await tx`select owner,presses from w_clicker_batches where id=${batch.id} for update`;
      if(prior.owner!==id.owner)throw badRequest('Batch belongs to another session');
      if(batch.count>prior.presses){
        await tx`update w_clicker_batches set presses=${batch.count} where id=${batch.id}`;
        added+=batch.count-prior.presses;
      }
    }
    if(added)await tx`insert into w_clicker_totals (owner,presses) values ('global',${added}),(${id.owner},${added})
      on conflict (owner) do update set presses=w_clicker_totals.presses+excluded.presses`;
    return totals(tx,id);
  });
  return reply(req,id,result);
});
