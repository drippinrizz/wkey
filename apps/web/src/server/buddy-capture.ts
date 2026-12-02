import 'server-only';
import { createHmac } from 'node:crypto';
import { sql, type Tx } from './db';
import { sha256, safeEqual } from './crypto';
import { HttpError, forbidden } from './http';
import { topic } from './buddy-signals';
import { games, LEASE_MS, REFLEX_TTL, type Lease } from '@/lib/buddy/capture';
import { z } from 'zod';
import { CamScreen, type Signal } from '@/lib/buddy/signals';
import { memorableLine } from '@/lib/buddy/memories';
import { saveMemory } from './buddy-memory';
import { buddyAccess, recordWatch, watchGrant, type WatchSample } from './buddy-plans';
import { REPLY_GAP_MS } from '@/lib/buddy/plans';

const base = { sessionId: z.uuid() };
export const Control = z.discriminatedUnion('op', [
  z.object({ ...base, op: z.literal('start') }),
  z.object({
    ...base,
    op: z.literal('beat'),
    gameEpoch: z.uuid().nullable(),
    combat: z.boolean().optional(),
    game: z.enum(games),
    platform: z.enum(['twitch', 'kick']),
    channel: z
      .string()
      .max(30)
      .regex(/^$|^[a-z0-9_][a-z0-9_-]*$/),
  }),
  z.object({ ...base, op: z.literal('stop') }),
  z.object({ ...base, op: z.literal('memory'), id: z.string().min(1).max(96), at: z.number().int(),
    source: z.enum(['streamer','twitch','raid','streamer-laugh','chat-laugh']), text: z.string().min(1).max(240) }),
  z.object({
    ...base,
    op: z.literal('mic'),
    id: z.uuid(),
    capturedAt: z.number().int(),
    kind: z.enum(['speech', 'spike']),
  }),
]);
export const Observation = z.object({
  ...base,
  gameEpoch: z.uuid(),
  id: z.uuid(),
  capturedAt: z.number().int(),
  observation: CamScreen,
});
type Source = { id: string; user_id:string; token: string; session_id: string; game_epoch: string | null; brain: boolean; memory: boolean; selected_game: string | null };
const expired = () => new HttpError(409, 'session_ended', 'Capture ended or another tab owns this buddy.');
export async function notify(tx: Tx, token: string, signal: Signal) {
  await tx`select pg_notify(${topic(token)}, ${JSON.stringify(signal)})`;
}
export async function lockedSession(tx: Tx, sessionId: string, owner?: string) {
  const [row] = await tx<
    Source[]
  >`select b.id,b.user_id,b.token,c.session_id,c.game_epoch,c.selected_game,coalesce((b.config->'buddy'->>'brain')::boolean,true) as brain,
    coalesce((b.config->'buddy'->>'memory')::boolean,true) as memory from buddy_capture c join browser_sources b on b.id=c.source_id
    where c.session_id=${sessionId} and b.enabled and c.token_hash=encode(sha256(convert_to(b.token,'UTF8')),'hex')
    and c.expires_at>clock_timestamp() ${owner ? tx`and b.user_id=${owner}` : tx``} for update of b,c`;
  if (!row) throw expired();
  const access=await buddyAccess(row.user_id,tx);
  return {...row,memory:row.memory && access.memories,access};
}
function signature(value: string) {
  const key = process.env.WKEY_CAM_SECRET;
  if (!key || key.length < 32) throw new HttpError(503, 'cam_offline', 'CAM worker is not configured.');
  return createHmac('sha256', key).update(value).digest('base64url');
}
export function workerAuthorized(sessionId: string, epoch: string, auth: string | null) {
  if (!safeEqual(auth ?? '', 'Bearer ' + signature('publish:' + sessionId + ':' + epoch))) throw forbidden();
}
export async function control(owner: string, cmd: z.infer<typeof Control>): Promise<Lease> {
  let operation: WorkerCommand | undefined;
  const result = await sql.begin(async (tx) => {
    const sessionId = cmd.sessionId;
    const now = Date.now();
    const result: Lease = { sessionId, serverNow: now };
    if (cmd.op === 'start') {
      const [buddy] =
        await tx`select id,token from browser_sources where user_id=${owner} and kind='avatar' and enabled for update`;
      if (!buddy) throw new HttpError(409, 'disabled', 'Enable your buddy before starting a session.');
      const hash = sha256(buddy.token);
      const rows = await tx`insert into buddy_capture(source_id,session_id,token_hash,expires_at)
        values(${buddy.id},${sessionId},${hash},clock_timestamp()+interval '32 seconds')
        on conflict(source_id) do update set session_id=excluded.session_id,token_hash=excluded.token_hash,
        expires_at=excluded.expires_at,game_epoch=null,last_moment_ms=0,interpreting_until=null,interpretation_id=null
        where buddy_capture.expires_at<=clock_timestamp() or buddy_capture.token_hash<>excluded.token_hash returning session_id`;
      if (!rows.length)
        throw new HttpError(
          409,
          'busy',
          'Another capture tab is active. Stop it or wait 32 seconds after closing it.',
        );
      await notify(tx, buddy.token, {
        source: 'session',
        id: crypto.randomUUID(),
        sessionId,
        receivedAt: now,
        active: true,
      });
      return result;
    }
    const row = await lockedSession(tx, sessionId, owner);
    if (cmd.op === 'stop') {
      if (row.game_epoch) operation = { op: 'stop', sessionId, epoch: row.game_epoch };
      await tx`delete from buddy_capture where session_id=${sessionId}`;
      await notify(tx, row.token, {
        source: 'session',
        id: crypto.randomUUID(),
        sessionId,
        receivedAt: now,
        active: false,
      });
    } else if (cmd.op === 'beat') {
      if (row.access.plan) {
        result.replyGapMs = REPLY_GAP_MS[row.access.plan];
        result.remainingVisualMs = row.access.remainingMs;
      }
      const epoch = row.access.canWatch ? cmd.gameEpoch : null;
      if (cmd.gameEpoch && !epoch) {
        result.watchEnded = true;
        result.cam = row.access.plan && row.access.memories ? 'Visual hours used for this billing cycle.' : 'Gameplay watching requires Cohost.';
      }
      if (row.game_epoch && row.game_epoch !== epoch) {
        await notify(tx, row.token, {source:'game-ended', id:crypto.randomUUID(), sessionId, receivedAt:now});
      }
      await tx`update buddy_capture set expires_at=clock_timestamp()+interval '32 seconds',game_epoch=${epoch},
        selected_game=${epoch ? cmd.game : null} where session_id=${sessionId}`;
      if (epoch) {
        if (!cmd.channel) throw new HttpError(400, 'channel', 'Choose a broadcast channel.');
        operation = {
          op: 'watch',
          sessionId,
          epoch,
          ...(row.access.plan && {meterGrant:await watchGrant(tx,row.access,sessionId,epoch),
            validUntil:Math.min(Date.parse(row.access.periodEnd!),now+row.access.remainingMs)}),
          platform: cmd.platform,
          channel: cmd.channel,
          game: cmd.game,
          frames: row.brain,
          combat: cmd.combat === true,
        };
      } else if (row.game_epoch) operation = { op: 'stop', sessionId, epoch: row.game_epoch };
    } else if (cmd.op === 'memory') {
      if (row.memory && now-cmd.at < 15_000 && cmd.at <= now+300) {
        const laugh = cmd.source === 'streamer-laugh' || cmd.source === 'chat-laugh';
        const kind = cmd.source === 'raid' ? 'community' : laugh ? 'joke' : memorableLine(cmd.text);
        if (kind) {
          const story = cmd.source === 'raid' ? 'The channel received a Twitch raid.'
            : (cmd.source.startsWith('streamer') ? 'The streamer said ' : 'In Twitch chat, ') + JSON.stringify(cmd.text)
              + (laugh ? '. Several chatters laughed just afterward.' : '');
          await saveMemory(tx, row.id, cmd.source+':'+cmd.id, kind, story, cmd.at, !cmd.source.startsWith('streamer'));
        }
      }
    } else if (fresh(cmd.capturedAt, now)) {
      await notify(tx, row.token, {
        source: 'mic',
        id: cmd.id,
        sessionId,
        receivedAt: now,
        capturedAt: cmd.capturedAt,
        kind: cmd.kind,
      });
    }
    return result;
  });
  if (operation) {
    try {
      const status = await workerRequest(operation);
      if (status.meter) {
        await recordWatch(operation.sessionId,operation.epoch,status.meter);
        if (operation.op==='watch') {
          const access = await buddyAccess(owner);
          result.remainingVisualMs = access.remainingMs;
          if (!access.canWatch) {
            await workerRequest({op:'stop',sessionId:operation.sessionId,epoch:operation.epoch});
            result.watchEnded=true;
            result.cam='Gameplay paused. Your visual allowance has ended.';
          }
        }
      }
      if (operation.meterGrant && status.meterVersion!==1 && status.status.includes('Broadcast frames')) {
        await workerRequest({op:'stop',sessionId:operation.sessionId,epoch:operation.epoch});
        result.watchEnded=true;
        result.cam='Gameplay paused. The broadcast worker needs a metering update.';
      } else if (!result.watchEnded) result.cam = status.status || 'CAM worker returned an invalid response';
    } catch {
      result.cam = 'CAM worker unavailable · reconnecting';
    }
  }
  return { ...result, serverNow: Date.now() };
}

type WorkerCommand = {
  op: string;
  sessionId: string;
  epoch: string;
  platform?: string;
  channel?: string;
  game?: string;
  end?: number;
  frames?: boolean;
  combat?: boolean;
  meterGrant?: string;
  validUntil?: number;
};
export async function workerRequest(
  cmd: WorkerCommand,
): Promise<{ status: string; images?: { at: number; jpeg: string }[]; meterVersion?:number; meter?:WatchSample }> {
  const url = process.env.WKEY_CAM_URL;
  if (!url) throw new Error('Missing CAM worker');
  const body = JSON.stringify({ ...cmd, exp: Math.min(Date.now()+LEASE_MS,cmd.validUntil ?? Infinity) });
  const response = await fetch(url.replace(/\/$/, '') + '/control', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + signature('control:' + body) },
    body,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(1400),
  });
  if (!response.ok) throw new Error('CAM unavailable');
  return response.json();
}
export function fresh(at: number, now: number) {
  return at <= now + 300 && now - at < REFLEX_TTL;
}
export async function publishObservation(msg: z.infer<typeof Observation>) {
  return sql.begin(async (tx) => {
    const row = await lockedSession(tx, msg.sessionId);
    const [active] =
      await tx`select 1 from buddy_capture where session_id=${msg.sessionId} and game_epoch=${msg.gameEpoch}`;
    if (!active || !row.access.canWatch) throw expired();
    const receivedAt = Date.now();
    const ageMs = receivedAt - msg.capturedAt;
    const { analysis, outcome } = msg.observation;
    let ttl = REFLEX_TTL;
    if (analysis === 'cct-highlight') ttl = 300_000;
    if (analysis === 'cct-screen') ttl = outcome?.scope === 'match' ? 90_000 : 20_000;
    if (ageMs < -300 || ageMs >= ttl) return { published: false, ageMs };
    if (row.memory && (analysis === 'cct-highlight' || (analysis === 'cct-screen' && outcome))) {
      const game = msg.observation.game || row.selected_game;
      const description = outcome
        ? `The streamer's side ${outcome.result === 'win' ? 'won' : 'lost'} a ${outcome.scope}${game ? ' in '+game : ''}. ${msg.observation.text}`
        : `Gameplay highlight${game ? ' in '+game : ''}. ${msg.observation.text}`;
      await saveMemory(tx, row.id, 'cam:'+msg.id, outcome ? 'result' : 'highlight', description, msg.capturedAt, true);
    }
    await notify(tx, row.token, { ...msg, source: 'cam', receivedAt });
    return { published: true, ageMs: receivedAt - msg.capturedAt };
  });
}
