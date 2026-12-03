import { z } from 'zod';
import { requireUser } from '@/server/auth';
import { buddyQuip } from '@/server/buddy';
import { lockedSession, notify, workerRequest } from '@/server/buddy-capture';
import { sql } from '@/server/db';
import { signToken, verifyToken } from '@/server/crypto';
import { json, parseJson, withApi, HttpError } from '@/server/http';
import { rateLimit } from '@/server/rate-limit';
import { EVIDENCE_MS, LINE_TTL, Moment } from '@/lib/buddy/capture';
import type { BuddyMood } from '@/lib/buddy/schema';
import { saveMemory } from '@/server/buddy-memory';
import { REPLY_GAP_MS } from '@/lib/buddy/plans';

const body = z.discriminatedUnion('op', [
  z.object({ op: z.literal('interpret'), sessionId: z.uuid(), moment: Moment }),
  z.object({ op: z.literal('show'), sessionId: z.uuid(), ticket: z.string().max(6144) }),
]);
type Line = { sessionId: string; id: string; end: number; say: string; mood: BuddyMood; voiceLine?:string; exchange?: string; chat?: boolean };
export const maxDuration = 20;
export const POST = withApi(async (req) => {
  const user = await requireUser();
  await rateLimit('buddy:moments:' + user.id, 20, 60);
  const cmd = await parseJson(req, body, 200000);
  if (cmd.op === 'show') {
    const line = verifyToken<Line>(cmd.ticket, 'buddy-line');
    if (!line || line.sessionId !== cmd.sessionId || Date.now() - line.end > LINE_TTL)
      return json({ shown: false });
    const shown = await sql.begin(async (tx) => {
      const row = await lockedSession(tx, cmd.sessionId, user.id);
      const done =
        await tx`update buddy_capture set interpretation_id=null where session_id=${cmd.sessionId} and interpretation_id=${line.id}
        and exists(select 1 from browser_sources where id=${row.id} and (config->'buddy'->>'brain')::boolean) returning source_id`;
      if (!done.length) return false;
      if (row.memory && line.exchange) {
        await saveMemory(tx, row.id, 'reply:'+line.id, 'exchange', line.exchange + ' Buddy replied ' + JSON.stringify(line.say), line.end, line.chat === true);
      }
      await notify(tx, row.token, {
        source: 'commentary',
        sessionId: cmd.sessionId,
        id: line.id,
        receivedAt: Date.now(),
        capturedAt: line.end,
        windowStart: line.end - EVIDENCE_MS,
        say: line.say,
        mood: line.mood,
        voiceLine: line.voiceLine,
      });
      return true;
    });
    return json({ shown });
  }
  const m = cmd.moment,
    age = Date.now() - m.end;
  if (age < -300 || age > 2500 || m.evidence.some((e) => e.at < m.end - EVIDENCE_MS || e.at > m.end))
    return json({ ticket: null });
  const target = await sql.begin(async (tx) => {
    const row = await lockedSession(tx, cmd.sessionId, user.id);
    if (!row.brain || (m.trigger==='gameplay' && !row.access.canWatch)) return null;
    const claim =
      await tx`update buddy_capture set last_moment_ms=${m.end}, interpretation_id=${m.id},interpreting_until=now()+interval '15 seconds'
      where session_id=${cmd.sessionId} and last_moment_ms<${m.end - (row.access.plan ? REPLY_GAP_MS[row.access.plan] : 15000)}
      and (interpreting_until is null or interpreting_until<now()) returning source_id`;
    if (!claim.length) return null;
    await notify(tx, row.token, {source:'thought', id:m.id + ':start', requestId:m.id, active:true,
      sessionId:cmd.sessionId, receivedAt:Date.now()});
    return row;
  });
  if (!target) return json({ ticket: null });
  try {
    const media = target.game_epoch && target.access.canWatch
      ? await workerRequest({
          op: 'context',
          sessionId: cmd.sessionId,
          epoch: target.game_epoch,
          end: m.end,
        }).catch(() => null)
      : null;
    const images = (media?.images ?? [])
      .filter((f) => f.at <= m.end && f.at >= m.end - EVIDENCE_MS)
      .slice(-3);
    const quip = await buddyQuip(
      target.token,
      { trigger: m.trigger === 'gameplay' ? 'chat' : m.trigger, lines: [], said: [] },
      { moment: { ...m, images } },
    );
    const ttl = LINE_TTL - (Date.now() - m.end);
    const quoteSource = m.trigger === 'streamer' ? 'streamer' : m.trigger === 'mention' ? 'twitch' : null;
    const quote = quoteSource && target.memory && !quip.clarification ? m.evidence.filter(e => e.source === quoteSource).at(-1)?.text : undefined;
    const exchange = quote ? (quoteSource === 'streamer' ? 'The streamer said ' : 'In Twitch chat, ') + JSON.stringify(quote) : undefined;
    return json({
      ticket:
        ttl > 0
          ? signToken(
              { sessionId: cmd.sessionId, id: m.id, end: m.end, ...quip, exchange, chat:quoteSource === 'twitch' },
              'buddy-line',
              Math.ceil(ttl / 1000),
            )
          : null,
    });
  } catch (err) {
    if (err instanceof HttpError && err.code === 'silence') return json({ ticket: null });
    throw err;
  } finally {
    await sql.begin(async tx => {
      await tx`update buddy_capture set interpreting_until=null where session_id=${cmd.sessionId} and interpretation_id=${m.id}`;
      await notify(tx, target.token, {source:'thought', id:m.id + ':end', requestId:m.id, active:false,
        sessionId:cmd.sessionId, receivedAt:Date.now()});
    });
  }
});
