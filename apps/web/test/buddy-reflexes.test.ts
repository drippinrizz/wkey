/** The buddy's pure brainstem: reflexes, pacing, Twitch IRC parsing. No DB, no network. */
import { describe, it, expect } from 'vitest';
import { cleanForBubble, energyOf, isMention, isNoise, mayQuip, reflexFor, shouldSleep, SLEEP_AFTER_MS, type ChatLine } from '@/lib/buddy/reactions';
import { parseTwitchLine } from '@/lib/buddy/twitch';
import { normalizeQuip } from '@/server/buddy';

const line = (text: string, user = 'viewer'): ChatLine => ({ user, text, at: Date.now() });
const none = new Set<string>();

describe('reflexes', () => {
  it('laughs at laughter, hypes at hype, melts at love', () => {
    expect(reflexFor(line('KEKW that was amazing'), 'Buddy', none)).toMatchObject({ mood: 'laugh', burst: 'laughs' });
    expect(reflexFor(line('POGGERS lets gooo'), 'Buddy', none)).toMatchObject({ mood: 'hype', burst: 'stars' });
    expect(reflexFor(line('aww this is so cute'), 'Buddy', none)).toMatchObject({ mood: 'love', burst: 'hearts' });
    expect(reflexFor(line('rip the run, unlucky'), 'Buddy', none)).toMatchObject({ mood: 'sad' });
    expect(reflexFor(line('what a banger tune'), 'Buddy', none)).toMatchObject({ mood: 'dance' });
  });

  it('waves only at a chatter it has not seen before', () => {
    expect(reflexFor(line('hi everyone', 'newbie'), 'Buddy', none)).toMatchObject({ mood: 'wave', reason: 'greeting' });
    expect(reflexFor(line('hi again', 'regular'), 'Buddy', new Set(['regular']))).toBeNull();
  });

  it('treats its name as a mention, with word boundaries', () => {
    const r = reflexFor(line('buddy what do you think?'), 'Buddy', none);
    expect(r?.mention?.text).toBe('buddy what do you think?');
    expect(isMention('mybuddyguy is here', 'Buddy')).toBe(false);
    expect(isMention('yo BUDDY!', 'Buddy')).toBe(true);
    expect(isMention('anything', '')).toBe(false);
  });

  it('ignores bots, commands and links', () => {
    expect(isNoise({ user: 'Nightbot', text: 'hello' })).toBe(true);
    expect(isNoise({ user: 'somebot', text: 'hello' })).toBe(true);
    expect(isNoise({ user: 'human', text: '!uptime' })).toBe(true);
    expect(isNoise({ user: 'human', text: 'check https://evil.example' })).toBe(true);
    expect(isNoise({ user: 'human', text: 'an actual message' })).toBe(false);
    expect(reflexFor(line('KEKW', 'streamelements'), 'Buddy', none)).toBeNull();
  });

  it('plain chatter feeds energy without a pose', () => {
    expect(reflexFor(line('just got home from work'), 'Buddy', none)).toBeNull();
    const now = Date.now();
    const lines = Array.from({ length: 10 }, (_, i) => ({ user: 'u', text: 'x', at: now - i * 1000 }));
    expect(energyOf(lines, now)).toBeCloseTo(0.5);
    expect(energyOf([], now)).toBe(0);
    expect(energyOf(Array.from({ length: 100 }, () => ({ user: 'u', text: 'x', at: now })), now)).toBe(1);
  });
});

describe('sleep and quip pacing', () => {
  it('falls asleep after the quiet window', () => {
    const now = Date.now();
    expect(shouldSleep(now - SLEEP_AFTER_MS - 1, now)).toBe(true);
    expect(shouldSleep(now - 1000, now)).toBe(false);
  });

  it('paces unprompted quips by quips-per-hour with a hard floor', () => {
    const now = Date.now();
    // 60/hour → one a minute
    expect(mayQuip({ quipsPerHour: 60, lastQuipAt: now - 61_000, freshLines: 5, now })).toBe(true);
    expect(mayQuip({ quipsPerHour: 60, lastQuipAt: now - 30_000, freshLines: 5, now })).toBe(false);
    // needs fresh chat to react to
    expect(mayQuip({ quipsPerHour: 60, lastQuipAt: now - 120_000, freshLines: 2, now })).toBe(false);
    // silly config still respects the 20 s floor
    expect(mayQuip({ quipsPerHour: 100_000, lastQuipAt: now - 19_000, freshLines: 9, now })).toBe(false);
  });
});

describe('bubble text', () => {
  it('collapses whitespace and cuts at a word boundary with an ellipsis', () => {
    expect(cleanForBubble('  hello   world  ')).toBe('hello world');
    const long = 'word '.repeat(60);
    const cut = cleanForBubble(long, 50);
    expect(cut.length).toBeLessThanOrEqual(51);
    expect(cut.endsWith('…')).toBe(true);
  });

  it('normalizeQuip strips hashtags and rejects empties', () => {
    expect(normalizeQuip({ say: 'LETS GO #hype #stream', mood: 'hype' })).toMatchObject({ say: 'LETS GO', mood: 'hype' });
    expect(normalizeQuip({ say: ' #only #tags ', mood: 'idle' })).toBeNull();
  });
});

describe('twitch irc parsing', () => {
  it('parses a tagged PRIVMSG with display name and color', () => {
    const m = parseTwitchLine('@badge-info=;color=#FF69B4;display-name=CoolCat;mod=0 :coolcat!coolcat@coolcat.tmi.twitch.tv PRIVMSG #somechan :hello there');
    expect(m).toMatchObject({ user: 'CoolCat', text: 'hello there', color: '#FF69B4' });
  });

  it('falls back to the login and handles /me actions', () => {
    const m = parseTwitchLine(':plainuser!x@y PRIVMSG #chan :\u0001ACTION dances wildly\u0001');
    expect(m).toMatchObject({ user: 'plainuser', text: 'dances wildly', color: null });
  });

  it('returns null for non-messages', () => {
    expect(parseTwitchLine('PING :tmi.twitch.tv')).toBeNull();
    expect(parseTwitchLine(':tmi.twitch.tv 001 justinfan123 :Welcome, GLHF!')).toBeNull();
    expect(parseTwitchLine('@color=x :u!u@u PRIVMSG #c :')).toBeNull();
    expect(parseTwitchLine('')).toBeNull();
  });
});
