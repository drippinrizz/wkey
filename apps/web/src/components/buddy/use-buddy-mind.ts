'use client';
/**
 * The buddy's mind: one hook that turns events (chat lines, streamer speech, manual lines) into what
 * the rig shows — mood, speech bubble, particle bursts, energy. Reflexes are free and instant
 * (lib/buddy/reactions); the optional `requestQuip` callback is the paid AI brain.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BuddyMood, BuddyQuip } from '@/lib/buddy/schema';
import { type ChatLine, type Reflex, cleanForBubble, energyOf, isNoise, mayQuip, reflexFor, shouldSleep } from '@/lib/buddy/reactions';

export interface Burst {
  id: number;
  kind: NonNullable<Reflex['burst']>;
}

export interface BubbleState {
  /** chatter the buddy is answering, when any */
  to: string | null;
  text: string;
  /** characters currently shown (typewriter) */
  shown: number;
}

export interface BuddyMindState {
  mood: BuddyMood;
  bubble: BubbleState | null;
  talking: boolean;
  energy: number;
  asleep: boolean;
}

export type QuipTrigger = 'chat' | 'mention' | 'streamer';

export interface BuddyMindOptions {
  buddyName: string;
  brainEnabled: boolean;
  quipsPerHour: number;
  /** the paid brain; absent in pure-demo mode */
  requestQuip?: (trigger: QuipTrigger, lines: ChatLine[], mention?: ChatLine) => Promise<BuddyQuip | null>;
}

const TYPE_MS = 34;
const MENTION_GAP_MS = 12_000;

export function useBuddyMind(opts: BuddyMindOptions) {
  const [mood, setMood] = useState<BuddyMood>('idle');
  const [bubble, setBubble] = useState<BubbleState | null>(null);
  const [energy, setEnergy] = useState(0.2);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [asleep, setAsleep] = useState(false);

  const lines = useRef<ChatLine[]>([]);
  const seenUsers = useRef(new Set<string>());
  const lastEventAt = useRef(Date.now());
  const lastQuipAt = useRef(0);
  const lastMentionAt = useRef(0);
  const freshSinceQuip = useRef(0);
  const poseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const burstSeq = useRef(0);
  const inFlight = useRef(false);
  const o = useRef(opts);
  o.current = opts;

  const fireBurst = useCallback((kind: Burst['kind']) => {
    const id = ++burstSeq.current;
    setBursts((b) => [...b.slice(-6), { id, kind }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1800);
  }, []);

  const holdPose = useCallback((m: BuddyMood, ms: number) => {
    clearTimeout(poseTimer.current);
    setMood(m);
    poseTimer.current = setTimeout(() => setMood('idle'), ms);
  }, []);

  /** show a line in the bubble with the typewriter, in a pose */
  const speak = useCallback(
    (quip: BuddyQuip, to: string | null = null) => {
      const text = cleanForBubble(quip.say);
      if (!text) return;
      clearTimeout(poseTimer.current);
      setMood(quip.mood);
      setBubble({ to, text, shown: 0 });
      const holdMs = Math.max(2600, text.length * TYPE_MS + 2200);
      poseTimer.current = setTimeout(() => {
        setMood('idle');
        setBubble(null);
      }, holdMs);
    },
    [],
  );

  // typewriter
  useEffect(() => {
    if (!bubble || bubble.shown >= bubble.text.length) return;
    const t = setInterval(() => {
      setBubble((b) => (b && b.shown < b.text.length ? { ...b, shown: b.shown + 1 } : b));
    }, TYPE_MS);
    return () => clearInterval(t);
  }, [bubble]);

  const wake = useCallback(() => {
    lastEventAt.current = Date.now();
    if (asleep) {
      setAsleep(false);
      holdPose('surprised', 1600);
    }
  }, [asleep, holdPose]);

  const askBrain = useCallback(
    async (trigger: QuipTrigger, mention?: ChatLine) => {
      const { requestQuip, brainEnabled } = o.current;
      if (!requestQuip || !brainEnabled || inFlight.current) return;
      inFlight.current = true;
      lastQuipAt.current = Date.now();
      freshSinceQuip.current = 0;
      try {
        const quip = await requestQuip(trigger, lines.current.slice(-14), mention);
        if (quip) speak(quip, mention ? mention.user : null);
      } catch {
        /* brain down → the reflexes carry the stream */
      } finally {
        inFlight.current = false;
      }
    },
    [speak],
  );

  /** one chat message in */
  const onChat = useCallback(
    (line: ChatLine) => {
      wake();
      if (isNoise(line)) return;
      lines.current = [...lines.current.slice(-39), line];
      freshSinceQuip.current += 1;
      setEnergy(energyOf(lines.current, Date.now()));
      const reflex = reflexFor(line, o.current.buddyName, seenUsers.current);
      seenUsers.current.add(line.user.toLowerCase());
      if (!reflex) return;
      if (reflex.mention) {
        if (Date.now() - lastMentionAt.current > MENTION_GAP_MS) {
          lastMentionAt.current = Date.now();
          holdPose('think', 2500);
          void askBrain('mention', reflex.mention);
        }
        return;
      }
      if (!bubble) holdPose(reflex.mood, reflex.holdMs);
      if (reflex.burst) fireBurst(reflex.burst);
    },
    [wake, holdPose, fireBurst, askBrain, bubble],
  );

  /** the streamer said something (mic page) */
  const onHeard = useCallback(() => {
    wake();
    if (!bubble) holdPose('think', 1800);
    if (Date.now() - lastQuipAt.current > 45_000) void askBrain('streamer');
  }, [wake, holdPose, askBrain, bubble]);

  // ambient life: decay energy, drift to sleep, offer unprompted quips when chat is moving
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setEnergy(energyOf(lines.current, now));
      if (shouldSleep(lastEventAt.current, now)) {
        setAsleep(true);
        setBubble(null);
        setMood('sleep');
        return;
      }
      if (mayQuip({ quipsPerHour: o.current.quipsPerHour, lastQuipAt: lastQuipAt.current, freshLines: freshSinceQuip.current, now })) {
        void askBrain('chat');
      }
    }, 5000);
    return () => clearInterval(t);
  }, [askBrain]);

  useEffect(() => () => clearTimeout(poseTimer.current), []);

  const state: BuddyMindState = {
    mood: asleep ? 'sleep' : mood,
    bubble,
    talking: !!bubble && bubble.shown < bubble.text.length,
    energy,
    asleep,
  };
  return { state, bursts, onChat, onHeard, speak, fireBurst };
}
