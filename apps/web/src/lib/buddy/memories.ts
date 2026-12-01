import { isLaugh } from './reactions';
import type { Moment } from './capture';
export type MemoryKind = 'result' | 'highlight' | 'detail' | 'joke' | 'exchange' | 'community';
export type BuddyMemory = { id: string; kind: MemoryKind; story: string; happenedAt: string };

/** Two different chatters laughing close to a line is a cue to preserve the exchange. */
export function laughterMoment(evidence: Moment['evidence'], at: number) {
  const recent = evidence.filter(e => e.at >= at-10_000 && e.at <= at);
  const split = (s: string) => s.slice(s.indexOf(': ')+2);
  const laughs = recent.filter(e => e.source === 'twitch' && isLaugh(split(e.text)));
  if (new Set(laughs.map(e => e.text.split(': ',1)[0].toLowerCase())).size < 2) return;
  const lead = recent.filter(e => e.at <= laughs[0].at && e.source !== 'cam' && e.text.length >= 10
    && !(e.source === 'twitch' && isLaugh(split(e.text)))).at(-1);
  if (lead) return {at:lead.at, source:lead.source, text:lead.text};
}

// Other jokes and conversations can be saved with the Buddy reply that actually aired.
export function memorableLine(text: string): 'detail' | 'joke' | undefined {
  if (text.length < 10 || /https?:\/\/|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i.test(text)) return;
  if (text.endsWith('?') || /\b(?:what|why|how|which|when)\s+(?:do|did|was|is|are|were|would)\b/i.test(text)) return;
  if (/\b(inside joke|running (?:joke|bit)|we (?:always )?call (?:it|that|this|him|her)|nicknam(?:e|ed)|let['’]?s call (?:it|that|this))\b/i.test(text)) return 'joke';
  if (/\b(my (?:favorite|favourite|main|go-to)|i (?:usually|always|main|prefer|can['’]?t stand)|our tradition|remember (?:that|when)|first (?:ever|time (?:we|i)))\b/i.test(text)) return 'detail';
}
