import 'server-only';
import postgres from 'postgres';
import { sql, sessionModeUrl } from './db';
import { serverEnv } from '@/lib/env';
import { hmac, sha256 } from './crypto';
import { connectTwitchChat } from '@/lib/buddy/twitch';
import type { Signal } from '@/lib/buddy/signals';

export const camKey = (token: string) => hmac(token, 'buddy-cam-v1');
export const topic = (token: string) => 'buddy_' + sha256(token).slice(0,48);
export async function publishCam(token: string, signal: Signal) {
  await sql.notify(topic(token), JSON.stringify(signal));
}

// LISTEN is session-bound. Share its dedicated connection across current SSE subscribers,
// apart from the short-lived query pool. Close it when the last viewer disconnects.
let bus: ReturnType<typeof postgres> | undefined;
let subscribers = 0;
async function listen(token: string, emit: (data: string) => void) {
  const conn = bus ??= postgres(sessionModeUrl(serverEnv().databaseUrl), { max:1, prepare:false, connect_timeout:5, onnotice:()=>{} });
  subscribers++;
  const release = () => {
    if (--subscribers === 0 && bus === conn) { bus = undefined; void conn.end({ timeout:1 }).catch(()=>{}); }
  };
  try {
    const entry = await conn.listen(topic(token), emit);
    return async () => { try { await entry.unlisten(); } finally { release(); } };
  } catch (error) { release(); throw error; }
}

export function signalStream(token: string, channel: string, abort: AbortSignal) {
  const encoder = new TextEncoder();
  let finish: (cancelled?: boolean) => void = () => {};
  return new ReadableStream<Uint8Array>({
    start(ctrl) {
      let done = false;
      let unsubscribe: (() => Promise<void>) | undefined;
      let retry: ReturnType<typeof setTimeout> | undefined;
      let chat: ReturnType<typeof connectTwitchChat> | undefined;
      const send = (raw: string) => { if (!done) ctrl.enqueue(encoder.encode(raw)); };
      const event = (data: string) => send('data: '+data+'\n\n');
      let checking=false, generation=0;
      const state = async () => {
        if(checking||done)return;
        checking=true;
        const version=generation;
        try {
          const [row]=await sql`select c.session_id from browser_sources b left join buddy_capture c on c.source_id=b.id
            and c.token_hash=${sha256(token)} and c.expires_at>clock_timestamp() where b.token=${token} and b.enabled`;
          if(!row){finish();return;}
          if(version===generation)send('event: capture-state\ndata: '+JSON.stringify({sessionId:row.session_id})+'\n\n');
        } catch { /* a transient database reconnect is retried on the heartbeat */ }
        finally{checking=false;}
      };
      const keepalive = setInterval(() => {send(': ping\n\n');void state();}, 12000);
      const deadline = setTimeout(() => finish(), 225000);
      const abortStream = () => finish();
      finish = (cancelled = false) => {
        if (done) return;
        done = true;
        clearTimeout(deadline); clearTimeout(retry); clearInterval(keepalive);
        abort.removeEventListener('abort', abortStream);
        chat?.close();
        void unsubscribe?.().catch(()=>{});
        if (!cancelled) ctrl.close();
      };
      if (abort.aborted) { finish(); return; }
      abort.addEventListener('abort',abortStream,{ once:true });
      send('retry: 500\n\n');
      if (channel) {
        const twitch = (s: Signal) => event(JSON.stringify(s));
        chat = connectTwitchChat(channel, m => twitch({ source:'twitch', id:m.id ?? crypto.randomUUID(),
          receivedAt:m.at, line:{ user:m.user, text:m.text, at:m.at } }), undefined,
          (type, id) => twitch({ source:'twitch', id:id ?? crypto.randomUUID(), receivedAt:Date.now(), event:type }));
      }
      const connectCam = () => {
        void listen(token, data=>{
          if ((JSON.parse(data) as Signal).source==='session') generation++;
          event(data);
        }).then(off => {
          if (done) void off().catch(()=>{});
          else { unsubscribe=off; void state(); send('event: cam-ready\ndata: {}\n\n'); }
        }).catch(() => {
          if (done) return;
          send('event: cam-unavailable\ndata: {}\n\n');
          retry = setTimeout(connectCam, 5000);
        });
      };
      connectCam();
    },
    cancel() { finish(true); },
  });
}
