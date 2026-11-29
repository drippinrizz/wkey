'use client';
/**
 * The buddy's mind: one hook that turns events (chat lines, streamer speech, manual lines) into what
 * the rig shows — mood, speech bubble, particle bursts, energy. Reflexes are free and instant
 * (lib/buddy/reactions); the optional `requestQuip` callback is the paid AI brain.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BuddyMood, BuddyQuip } from '@/lib/buddy/schema';
import { type ChatLine, type Reflex, cleanForBubble, energyOf, isNoise, mayQuip, reflexFor, shouldSleep } from '@/lib/buddy/reactions';
import { acceptsCue, cameraCue, noticeCue, type Cue, type Signal } from '@/lib/buddy/signals';
import type { PerformanceState } from '@/lib/buddy/player';
import { createCornerPlanner, type HomeCorner } from '@/lib/buddy/placement';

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
  gaze: PerformanceState['gaze'];
  homeCorner?: HomeCorner;
  cue?: PerformanceState['cue'];
}

export type QuipTrigger = 'chat' | 'mention' | 'streamer';

export interface BuddyMindOptions {
  preferredCorner?: HomeCorner;
  buddyName: string;
  brainEnabled: boolean;
  quipsPerHour: number;
  /** the paid brain; absent in pure-demo mode */
  requestQuip?: (trigger: QuipTrigger, lines: ChatLine[], mention?: ChatLine, said?: string[]) => Promise<BuddyQuip | null>;
}

const TYPE_MS = 34;
const MENTION_GAP_MS = 12_000;

export function useBuddyMind(opts: BuddyMindOptions) {
  const preferred = opts.preferredCorner ?? 'bottom-left';
  const [homeCorner,setHomeCorner] = useState(preferred);
  const planner = useRef(createCornerPlanner(preferred));
  useEffect(() => {
    planner.current = createCornerPlanner(preferred);
    setHomeCorner(preferred);
  }, [preferred]);
  const [mood, setMood] = useState<BuddyMood>('idle');
  const [bubble, setBubble] = useState<BubbleState | null>(null);
  const [energy, setEnergy] = useState(0.2);
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [asleep, setAsleep] = useState(false);
  const [gaze, setGaze] = useState<PerformanceState['gaze']>('viewer');
  const [cue, setCue] = useState<PerformanceState['cue']>();
  const busy = useRef({ priority: 0, until: 0, mood: 'idle' as BuddyMood });

  const lines = useRef<ChatLine[]>([]);
  /** the buddy's own last lines, so the brain can continue a conversation instead of starting over */
  const said = useRef<string[]>([]);
  const seenUsers = useRef(new Set<string>());
  const lastEventAt = useRef(Date.now());
  const lastQuipAt = useRef(0);
  const lastMentionAt = useRef(0);
  const freshSinceQuip = useRef(0);
  const poseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastScreenLook = useRef(Date.now());
  const leadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bubbleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const recent = useRef(new Set<string>());
  const burstSeq = useRef(0);
  const inFlight = useRef(false);
  const o = useRef(opts);
  o.current = opts;

  const fireBurst = useCallback((kind: Burst['kind']) => {
    const id = ++burstSeq.current;
    setBursts((b) => [...b.slice(-6), { id, kind }]);
    setTimeout(() => setBursts((b) => b.filter((x) => x.id !== id)), 1800);
  }, []);

  const perform = useCallback((next: Cue, receipt?: PerformanceState['cue']) => {
    const now = Date.now();
    if (!acceptsCue(busy.current, next, now)) return;
    busy.current = { priority: next.priority, until: now + next.holdMs, mood: next.mood };
    clearTimeout(leadTimer.current);
    clearTimeout(poseTimer.current);
    setGaze(next.gaze);
    setCue(receipt);
    const pose = () => {
      setMood(next.mood);
      if (next.burst) fireBurst(next.burst);
    };
    if (next.leadMs) leadTimer.current = setTimeout(pose, next.leadMs);
    else pose();
    poseTimer.current = setTimeout(() => { setMood('idle'); setGaze('viewer'); }, next.holdMs);
  }, [fireBurst]);

  /** show a line in the bubble with the typewriter, in a pose */
  const speak = useCallback(
    (quip: BuddyQuip, to: string | null = null) => {
      const text = cleanForBubble(quip.say);
      if (!text) return;
      said.current = [...said.current.slice(-5), text];
      setAsleep(false);
      lastEventAt.current = Date.now();
      clearTimeout(bubbleTimer.current);
      setBubble({ to, text, shown: 0 });
      const holdMs = Math.max(2600, text.length * TYPE_MS + 2200);
      perform({ mood:quip.mood, holdMs, priority:2, gaze:to ? 'chat' : 'viewer', leadMs:0 });
      bubbleTimer.current = setTimeout(() => setBubble(null), holdMs);
    },
    [perform],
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
    setAsleep(false);
  }, []);

  const askBrain = useCallback(
    async (trigger: QuipTrigger, mention?: ChatLine) => {
      const { requestQuip, brainEnabled } = o.current;
      if (!requestQuip || !brainEnabled || inFlight.current) return;
      inFlight.current = true;
      lastQuipAt.current = Date.now();
      freshSinceQuip.current = 0;
      try {
        const quip = await requestQuip(trigger, lines.current.slice(-14), mention, said.current);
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
    (line: ChatLine, receipt?: PerformanceState['cue']) => {
      if (isNoise(line)) return;
      wake();
      lines.current = [...lines.current.slice(-39), line];
      freshSinceQuip.current += 1;
      setEnergy(energyOf(lines.current, Date.now()));
      const reflex = reflexFor(line, o.current.buddyName, seenUsers.current);
      seenUsers.current.add(line.user.toLowerCase());
      if (seenUsers.current.size > 4000) seenUsers.current.delete(seenUsers.current.values().next().value!);
      if (reflex?.mention) {
        if (Date.now() - lastMentionAt.current > MENTION_GAP_MS) {
          lastMentionAt.current = Date.now();
          perform({ mood:'think', holdMs:2500, gaze:'chat', priority:3, leadMs:90 }, receipt);
          void askBrain('mention', reflex.mention);
        }
        return;
      }
      perform({ mood:reflex?.mood ?? 'idle', holdMs:reflex?.holdMs ?? 1000,
        gaze:'chat', priority:reflex ? 2 : 1, leadMs:120, burst:reflex?.burst }, receipt);
    },
    [wake, perform, askBrain],
  );

  const onSignal = useCallback((signal: Signal, viewport?: {width:number; height:number}) => {
    const key = signal.source + ':' + signal.id;
    if (recent.current.has(key)) return;
    recent.current.add(key);
    if (recent.current.size > 512) recent.current.delete(recent.current.values().next().value!);
    const receipt = { id:key, source:signal.source, receivedAt:signal.receivedAt };
    if (signal.source === 'twitch' && 'line' in signal) { onChat(signal.line, receipt); return; }
    if (signal.source === 'cam' && signal.observation.hud) {
      setHomeCorner(planner.current.observe(signal.observation.hud, signal.receivedAt,
        viewport?.width ?? window.innerWidth, viewport?.height ?? window.innerHeight));
    }
    const next = signal.source === 'cam' ? cameraCue(signal.observation.action) : noticeCue(signal.event);
    if (next) { wake(); perform(next, receipt); }
  }, [onChat, perform, wake]);

  /** the streamer said something (mic page) */
  const onHeard = useCallback(() => {
    wake();
    perform({ mood:'think', holdMs:1800, gaze:'viewer', priority:2, leadMs:0 });
    if (Date.now() - lastQuipAt.current > 45_000) void askBrain('streamer');
  }, [wake, perform, askBrain]);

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
      if (now-lastEventAt.current>14_000 && now-lastScreenLook.current>23_000 && now>busy.current.until) {
        lastScreenLook.current=now;
        perform({mood:'idle',holdMs:1550,priority:0,gaze:'gameplay',leadMs:0});
      }
      if (mayQuip({ quipsPerHour: o.current.quipsPerHour, lastQuipAt: lastQuipAt.current, freshLines: freshSinceQuip.current, now })) {
        void askBrain('chat');
      }
    }, 5000);
    return () => clearInterval(t);
  }, [askBrain,perform]);

  useEffect(() => () => {
    clearTimeout(poseTimer.current);
    clearTimeout(leadTimer.current);
    clearTimeout(bubbleTimer.current);
  }, []);

  const state: BuddyMindState = {
    mood: asleep ? 'sleep' : mood,
    bubble,
    talking: !!bubble && bubble.shown < bubble.text.length,
    energy,
    asleep,
    gaze,
    homeCorner,
    cue,
  };
  return { state, bursts, onChat, onSignal, onHeard, speak, fireBurst };
}
