import { z } from 'zod';
import { notFound, withApi } from '@/server/http';
import { playVoiceLine } from '@/server/buddy-voice';

type Params = {params: Promise<{token:string;line:string}>};
export const GET=withApi<Params>(async (req,ctx)=>{
  const {token,line}=await ctx.params;
  if (!z.uuid().safeParse(line).success || token.length>128) throw notFound('Voice line');
  return playVoiceLine(token,line,req.signal);
});
export const HEAD=()=>new Response(null,{status:405,headers:{Allow:'GET'}});
