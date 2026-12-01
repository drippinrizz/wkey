/**
 * The buddy's reflexes: pure, instant, zero-credit reactions to chat events. The AI brain adds the
 * witty lines; this engine keeps the rig alive every second in between. Pure functions — all state
 * lives in the caller — so every reflex is unit-testable.
 */
import type { BuddyMood } from './schema';

export interface ChatLine {
  user: string;
  text: string;
  at: number;
}

export interface Reflex {
  mood: BuddyMood;
  /** ms the pose holds before easing back to idle */
  holdMs: number;
  /** particle burst to fire with the pose */
  burst?: 'hearts' | 'stars' | 'laughs' | 'zzz' | 'notes' | 'sparks';
  /** why it fired (telemetry + tests) */
  reason: string;
  /** a mention the brain should answer (the buddy was addressed) */
  mention?: ChatLine;
}

const LAUGH_RE = /\b(lul|lol|lmao|lmfao|kekw|omegalul|haha+|jaja+|xd)\b/i;
export const isLaugh = (text: string) => LAUGH_RE.test(text);
const HYPE_RE = /\b(pog|poggers|pogchamp|lets\s*go+|letsgo+|ez\s*clap|gg|clutch|insane|cracked|w\b|dub)\b/i;
const LOVE_RE = /\b(love|cute|adorable|aww+|precious|<3)\b|❤|💜|🥰|😍/i;
const SAD_RE = /\b(sadge|pepehands|rip|unlucky|oof|pain|noo+)\b|😢|😭/i;
const SHOCK_RE = /\b(what|wtf|no\s*way|omg|bruh|monkas|insane)\b[!?]*$|😱|\?\?\?/i;
const GREET_RE = /^(hi|hii+|hey+|yo+|hello|sup|hola|heya|o\/)\b/i;
const DANCE_RE = /\b(dance|vibe|vibin|banger|tune|bop)\b|🎵|🎶|💃|🕺/i;

/** Messages the buddy should never read as content. */
export function isNoise(line: { user: string; text: string }): boolean {
  const u = line.user.toLowerCase();
  if (/bot$|^(nightbot|streamelements|streamlabs|moobot|fossabot|wizebot|soundalerts)$/.test(u)) return true;
  const t = line.text.trim();
  if (!t || t.startsWith('!')) return true; // commands are for other bots
  if (/https?:\/\//i.test(t)) return true; // never read links out on stream
  return false;
}

/** Did this message address the buddy by name? */
export function isMention(text: string, buddyName: string): boolean {
  if (!buddyName) return false;
  const name = buddyName.toLowerCase().replace(/[^a-z0-9 _-]/g, '');
  if (!name) return false;
  return new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(text);
}

/** Spoken transcripts may lack punctuation or mishear the name before a direct question. */
export function isSpokenAddress(text: string, buddyName: string): boolean {
  if (isMention(text, buddyName)) return true;
  if (/^(?:hey\s+)?chat\b/i.test(text)) return false;
  return /^(?:[\w'-]+[\s,]+){0,3}(?:can|could|would|will|do|did|are|have) you\b/i.test(text);
}

/**
 * The reflex for one chat message, or null (most messages just feed the energy meter).
 * `seenUsers` lets the buddy wave at a chatter's first message of the stream.
 */
export function reflexFor(line: ChatLine, buddyName: string, seenUsers: Set<string>): Reflex | null {
  if (isNoise(line)) return null;
  const t = line.text;
  if (isMention(t, buddyName)) return { mood: 'surprised', holdMs: 1500, reason: 'mention', mention: line };
  const firstTime = !seenUsers.has(line.user.toLowerCase());
  if (firstTime && GREET_RE.test(t)) return { mood: 'wave', holdMs: 2600, burst: 'hearts', reason: 'greeting' };
  if (LAUGH_RE.test(t)) return { mood: 'laugh', holdMs: 2800, burst: 'laughs', reason: 'laugh' };
  if (HYPE_RE.test(t)) return { mood: 'hype', holdMs: 3000, burst: 'stars', reason: 'hype' };
  if (LOVE_RE.test(t)) return { mood: 'love', holdMs: 2800, burst: 'hearts', reason: 'love' };
  if (DANCE_RE.test(t)) return { mood: 'dance', holdMs: 4000, burst: 'notes', reason: 'dance' };
  if (SAD_RE.test(t)) return { mood: 'sad', holdMs: 2600, reason: 'sad' };
  if (SHOCK_RE.test(t)) return { mood: 'surprised', holdMs: 2000, reason: 'shock' };
  return null;
}

/** 0..1 energy from chat velocity: how bouncy idle is, and how eager the brain is to quip. */
export function energyOf(lines: ChatLine[], now: number): number {
  const windowMs = 60_000;
  const n = lines.filter((l) => now - l.at < windowMs).length;
  return Math.max(0, Math.min(1, n / 20));
}

/** Asleep after this long with no chat and nothing heard; any message wakes it (that's the bit people clip). */
export const SLEEP_AFTER_MS = 4 * 60_000;

export function shouldSleep(lastEventAt: number, now: number): boolean {
  return now - lastEventAt > SLEEP_AFTER_MS;
}

/**
 * When the brain may quip on its own (beyond mentions, which always may): enough new chat since the
 * last quip, spaced by the owner's quips-per-hour budget with a hard floor so bursts can't drain credits.
 */
export function mayQuip(opts: { quipsPerHour: number; lastQuipAt: number; freshLines: number; now: number }): boolean {
  const minGapMs = Math.max(20_000, Math.round(3_600_000 / Math.max(1, opts.quipsPerHour)));
  return opts.freshLines >= 3 && opts.now - opts.lastQuipAt >= minGapMs;
}

/** Keep a line safe to show on a stream overlay: trimmed, one line, length-capped. */
export function cleanForBubble(text: string, max = 160): string {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max / 2 ? cut.slice(0, sp) : cut).trim()}…`;
}
