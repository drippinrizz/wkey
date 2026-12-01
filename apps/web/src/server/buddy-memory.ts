import 'server-only';
import { sql, type Tx } from './db';
import type { BuddyMemory, MemoryKind } from '@/lib/buddy/memories';

export async function saveMemory(tx: Tx, sourceId: string, eventKey: string, kind: MemoryKind, text: string, at: number, fromBroadcast: boolean) {
  const story = text.replace(/\s+/g, ' ').trim().slice(0, 640);
  if (!story) return;
  const inserted = await tx`insert into buddy_memories(source_id,event_key,kind,story,happened_at,from_broadcast)
    select ${sourceId},${eventKey},${kind},${story},${new Date(at)},${fromBroadcast}
    where not exists (select 1 from buddy_memories where source_id=${sourceId} and kind=${kind}
      and kind in ('detail','joke') and lower(story)=lower(${story})
      and happened_at between ${new Date(at-1800_000)} and ${new Date(at+1800_000)})
    on conflict do nothing returning id`;
  if (inserted.length) {
    // Separate retention per kind keeps a busy chat from displacing match history or running jokes.
    await tx`delete from buddy_memories where id in (select id from buddy_memories
      where source_id=${sourceId} and kind=${kind} order by happened_at desc, id desc offset 160)`;
  }
}

export function recentMemories(sourceId: string) {
  return sql<BuddyMemory[]>`select id,kind,story,happened_at as "happenedAt" from buddy_memories
    where source_id=${sourceId} order by happened_at desc, id desc limit 24`;
}

async function queryVector(query: string): Promise<number[]> {
  const url = process.env.BUDDY_MEMORY_ENCODER_URL;
  if (!url) return [];
  try {
    const response = await fetch(url, {method:'POST', cache:'no-store', signal:AbortSignal.timeout(160),
      headers:{'Content-Type':'application/json'}, body:JSON.stringify({text:query})});
    if (!response.ok) return [];
    const vector: unknown = await response.json();
    if (Array.isArray(vector) && vector.length === 384 && vector.every(n => typeof n === 'number' && Number.isFinite(n))) return vector;
  } catch { /* Keyword recall also works while the local encoder warms up. */ }
  return [];
}

export async function recallMemories(sourceId: string, input: string, before = Date.now(), publicOnly = false) {
  const query = input.trim().slice(0, 600);
  if (!query) return [];
  const vector = await queryVector(query);
  const vectorLiteral = '{' + vector.join(',') + '}';
  const kind = /\b(win|won|lose|lost|victor(?:y|ies)|champion|match result)\b/i.test(query) ? 'result'
    : /\b(joke|nickname|running bit)\b/i.test(query) ? 'joke' : '';
  const recent = /\b(last|latest|previous|recent|earlier|yesterday)\b/i.test(query);
  const reminisce = /\bwhat (?:else )?do you (?:remember|know) about (?:me|us|our streams?)\b|\bwhat happened (?:on |in )?(?:our |the )?last stream\b/i.test(query);
  return sql<BuddyMemory[]>`with terms as (
    select to_tsquery('english',coalesce(string_agg(quote_literal(word), ' | '),'')) as q
    from unnest(tsvector_to_array(to_tsvector('english',${query}))) word
  ), scored as (
    select m.id,m.kind,m.story,m.happened_at,
      ts_rank(m.search_text, terms.q) as lexical,
      case when ${vector.length > 0} and m.embedding is not null then
        (select sum(a::double precision*b) from unnest(m.embedding, ${vectorLiteral}::double precision[]) as dims(a,b)) else 0 end as similarity
    from buddy_memories m cross join terms where m.source_id=${sourceId} and m.happened_at < ${new Date(before)}
    and (not ${publicOnly} or m.from_broadcast)
  ) select id, kind, story, happened_at as "happenedAt" from scored
    where lexical > 0 or similarity >= 0.34 or kind=${kind} or ${reminisce}
    order by (case when ${recent} and kind=${kind} then 1 else 0 end) desc,
      (case when ${recent} and kind=${kind} then happened_at end) desc,
      (similarity + least(lexical*3, 0.6) + case when kind=${kind} then 0.12 else 0 end) desc,
      happened_at desc limit 3`;
}
