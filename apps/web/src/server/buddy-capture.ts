import 'server-only';
import { createHmac } from 'node:crypto';
import { sql, type Tx } from './db';
import { sha256, safeEqual } from './crypto';
import { HttpError, forbidden } from './http';
import { topic } from './buddy-signals';
import { games, LEASE_MS, REFLEX_TTL, type Lease } from '@/lib/buddy/capture';
import { z } from 'zod';
import { CamScreen, type Signal } from '@/lib/buddy/signals';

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
type Source = { id: string; token: string; session_id: string; game_epoch: string | null; brain: boolean };
const expired = () => new HttpError(409, 'session_ended', 'Capture ended or another tab owns this buddy.');
export async function notify(tx: Tx, token: string, signal: Signal) {
  await tx`select pg_notify(${topic(token)}, ${JSON.stringify(signal)})`;
}
export async function lockedSession(tx: Tx, sessionId: string, owner?: string) {
  const [row] = await tx<
    Source[]
  >`select b.id,b.token,c.session_id,c.game_epoch,coalesce((b.config->'buddy'->>'brain')::boolean,true) as brain from buddy_capture c join browser_sources b on b.id=c.source_id
    where c.session_id=${sessionId} and b.enabled and c.token_hash=encode(sha256(convert_to(b.token,'UTF8')),'hex')
    and c.expires_at>clock_timestamp() ${owner ? tx`and b.user_id=${owner}` : tx``} for update of b,c`;
  if (!row) throw expired();
  return row;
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
      await tx`update buddy_capture set expires_at=clock_timestamp()+interval '32 seconds',game_epoch=${cmd.gameEpoch} where session_id=${sessionId}`;
      if (cmd.gameEpoch) {
        if (!cmd.channel) throw new HttpError(400, 'channel', 'Choose a broadcast channel.');
        operation = {
          op: 'watch',
          sessionId,
          epoch: cmd.gameEpoch,
          platform: cmd.platform,
          channel: cmd.channel,
          game: cmd.game,
          frames: row.brain,
          combat: cmd.combat === true,
        };
      } else if (row.game_epoch) operation = { op: 'stop', sessionId, epoch: row.game_epoch };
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
      result.cam = status.status || 'CAM worker returned an invalid response';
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
};
export async function workerRequest(
  cmd: WorkerCommand,
): Promise<{ status: string; images?: { at: number; jpeg: string }[] }> {
  const url = process.env.WKEY_CAM_URL;
  if (!url) throw new Error('Missing CAM worker');
  const body = JSON.stringify({ ...cmd, exp: Date.now() + LEASE_MS });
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
    if (!active) throw expired();
    const receivedAt = Date.now();
    const ageMs = receivedAt - msg.capturedAt;
    const ttl = msg.observation.analysis === 'cct-highlight' ? 300_000 :
      msg.observation.analysis === 'cct-screen' ? 20_000 : REFLEX_TTL;
    if (ageMs < -300 || ageMs >= ttl) return { published: false, ageMs };
    await notify(tx, row.token, { ...msg, source: 'cam', receivedAt });
    return { published: true, ageMs: receivedAt - msg.capturedAt };
  });
}
