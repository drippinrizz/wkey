'use client';
/**
 * The buddy's mind: one hook that turns events (chat lines, streamer speech, manual lines) into what
 * the rig shows — mood, speech bubble, particle bursts, energy. Reflexes are free and instant
 * (lib/buddy/reactions); the optional `requestQuip` callback is the paid AI brain.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { BuddyMood, BuddyPersonality, BuddyQuip } from '@/lib/buddy/schema';
import { type ChatLine, type Reflex, cleanForBubble, energyOf, isNoise, mayQuip, reflexFor, shouldSleep } from '@/lib/buddy/reactions';
import { acceptsCue, cameraCue, noticeCue, type Cue, type Signal } from '@/lib/buddy/signals';
import type { PerformanceState } from '@/lib/buddy/player';
import { createCornerPlanner, type HomeCorner, type HudRegion } from '@/lib/buddy/placement';
import { LEASE_MS, LINE_TTL } from '@/lib/buddy/capture';
import { gaitFor, nextWander, type MoveIntent, type MoveOrder } from '@/lib/buddy/locomotion';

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
  activity?: 'thinking' | 'watching';
  homeCorner?: HomeCorner;
  cue?: PerformanceState['cue'];
  /** where the legs should take it next (absent = stand in place, e.g. the motion studio) */
  move?: MoveOrder;
  /** the HUD boxes the CAM last reported, so the legs keep out of them */
  hud?: HudRegion[];
}

export type QuipTrigger = 'chat' | 'mention' | 'streamer';

export interface BuddyMindOptions {
  onSpokenLine?: (lineId?: string) => Promise<void> | void;
  preferredCorner?: HomeCorner;
  pinnedCorner?: HomeCorner;
  keepFacingGame?: boolean;
  buddyName: string;
  brainEnabled: boolean;
  quipsPerHour: number;
  /** sets the gait: how often it wanders, how fast it runs */
  personality?: BuddyPersonality;
  /** false = stand in place (studio review). Default true: the buddy moves around its source. */
  roam?: boolean;
  /** the paid brain; absent in pure-demo mode */
  requestQuip?: (trigger: QuipTrigger, lines: ChatLine[], mention?: ChatLine, said?: string[]) => Promise<BuddyQuip | null>;
}

const TYPE_MS = 34;
const MENTION_GAP_MS = 12_000;
/** chat can't yank it back and forth faster than this */
const CHAT_RUN_GAP_MS = 2_500;
const STAY_HOME: MoveOrder = {intent:'home', seq:-1, pick:.5};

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
  const [watchingFeed, setWatchingFeed] = useState(false);
  const [thought, setThought] = useState<string | null>(null);
  const watchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const thoughtTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const rehearsalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const startThought = useCallback((id: string) => {
    clearTimeout(thoughtTimer.current);
    setThought(id);
    thoughtTimer.current = setTimeout(() => setThought(null), LINE_TTL);
  }, []);
  const endThought = useCallback((id: string) => setThought(current => current === id ? null : current), []);
  const stopWatching = useCallback(() => {
    clearTimeout(watchTimer.current);
    watchTimer.current = undefined;
    setWatchingFeed(false);
  }, []);
  const [cue, setCue] = useState<PerformanceState['cue']>();
  const busy = useRef({ priority: 0, until: 0, mood: 'idle' as BuddyMood });
  const roams = opts.roam !== false;
  const [move, setMove] = useState<MoveOrder | undefined>(() => (roams ? { intent: 'home', seq: 0, pick: .5 } : undefined));
  const [hud, setHud] = useState<HudRegion[]>([]);
  const moveSeq = useRef(0);
  const lastRun = useRef({ intent: 'home' as MoveIntent, at: 0 });
  const asleepNow = useRef(false);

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
  const speechRevision = useRef(0);
  const recent = useRef(new Set<string>());
  const burstSeq = useRef(0);
  const inFlight = useRef(false);
  const o = useRef(opts);
  o.current = opts;

  /** send the legs somewhere; the planner in lib/buddy/locomotion decides the exact spot */
  const go = useCallback((intent: MoveIntent, hurry = false) => {
    if (o.current.roam === false || o.current.pinnedCorner) return;
    const now = Date.now();
    if (!hurry && intent === lastRun.current.intent && intent !== 'wander' && now - lastRun.current.at < CHAT_RUN_GAP_MS) return;
    lastRun.current = { intent, at: now };
    setMove({ intent, seq: ++moveSeq.current, pick: Math.random(), hurry });
  }, []);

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
      clearTimeout(rehearsalTimer.current);
      setThought(current => current?.startsWith('rehearsal:') ? null : current);
      said.current = [...said.current.slice(-5), text];
      setAsleep(false);
      lastEventAt.current = Date.now();
      clearTimeout(bubbleTimer.current);
      setBubble({ to, text, shown: 0 });
      const revision = ++speechRevision.current;
      const playback = o.current.onSpokenLine?.(quip.voiceLine);
      const holdMs = Math.max(2600, text.length * TYPE_MS + 2200);
      perform({ mood:quip.mood, holdMs, priority:2, gaze:to ? 'chat' : 'viewer', leadMs:0 });
      if (to) go('chat');
      bubbleTimer.current = setTimeout(async () => {
        await playback;
        if (speechRevision.current === revision) setBubble(null);
      }, holdMs);
    },
    [perform, go],
  );

  // The room rehearses a canned answer locally using the same thought and speech bubbles as OBS.
  const rehearseReply = useCallback((quip: BuddyQuip, to: string | null = null) => {
    clearTimeout(rehearsalTimer.current);
    clearTimeout(bubbleTimer.current);
    setBubble(null);
    setAsleep(false);
    lastEventAt.current = Date.now();
    const id = 'rehearsal:' + crypto.randomUUID();
    startThought(id);
    rehearsalTimer.current = setTimeout(() => { endThought(id); speak(quip, to); }, 1600);
  }, [startThought, endThought, speak]);

  // typewriter
  useEffect(() => {
    if (!bubble || bubble.shown >= bubble.text.length) return;
    const t = setInterval(() => {
      setBubble((b) => (b && b.shown < b.text.length ? { ...b, shown: b.shown + 1 } : b));
    }, TYPE_MS);
    return () => clearInterval(t);
  }, [bubble]);

  const interruption = useRef(0);
  const lastLaugh = useRef(0);
  const gameAction = useRef({level:0,at:0});
  const observedBroadcast = useRef<string | undefined>(undefined);
  const wake = useCallback(() => {
    lastEventAt.current = Date.now();
    setAsleep(false);
  }, []);

  const askBrain = useCallback(
    async (trigger: QuipTrigger, mention?: ChatLine) => {
      const { requestQuip, brainEnabled } = o.current;
      if (!requestQuip || !brainEnabled || inFlight.current) return;
      inFlight.current = true;
      const id = crypto.randomUUID();
      startThought(id);
      lastQuipAt.current = Date.now();
      freshSinceQuip.current = 0;
      try {
        const revision=interruption.current, started=Date.now();
        const quip = await requestQuip(trigger, lines.current.filter(l=>started-l.at<=15000).slice(-14), mention, said.current);
        if (quip && revision===interruption.current && Date.now()-started<6500 && o.current.brainEnabled) speak(quip, mention ? mention.user : null);
      } catch {
        /* brain down → the reflexes carry the stream */
      } finally {
        endThought(id);
        inFlight.current = false;
      }
    },
    [speak, startThought, endThought],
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
          interruption.current++;
          lastMentionAt.current = Date.now();
          perform({ mood:'think', holdMs:2500, gaze:'chat', priority:7, leadMs:60 }, receipt);
          go('chat');
          void askBrain('mention', reflex.mention);
        }
        return;
      }
      if (reflex?.mood==='laugh') {
        if (Date.now()-lastLaugh.current<3600) return;
        lastLaugh.current=Date.now();
      }
      perform({ mood:reflex?.mood ?? 'idle', holdMs:reflex?.holdMs ?? 1000,
        gaze:'chat', priority:reflex?.mood==='laugh' ? 5 : reflex ? 2 : 1, leadMs:120, burst:reflex?.burst }, receipt);
      if (reflex && Math.random() < gaitFor(o.current.personality).runToChat) go('chat');
    },
    [wake, perform, askBrain, go],
  );

  const lastResultAt = useRef(0);
  const onSignal = useCallback((signal: Signal, viewport?: {width:number; height:number}) => {
    const key = signal.source + ':' + signal.id;
    if (recent.current.has(key)) return;
    recent.current.add(key);
    if (recent.current.size > 512) recent.current.delete(recent.current.values().next().value!);
    if (signal.source === 'thought') {
      if (signal.active) { wake(); startThought(signal.requestId); } else endThought(signal.requestId);
      return;
    }
    if (signal.source === 'game-ended' || signal.source === 'session') {
      stopWatching();
      gameAction.current={level:0,at:0};
      observedBroadcast.current=undefined;
      lastResultAt.current=0;
      if (signal.source === 'session') { interruption.current++; setThought(null); }
      return;
    }
    const receipt = { id:key, source:signal.source, receivedAt:signal.receivedAt,capturedAt:signal.capturedAt };
    if (signal.source==='owner') { interruption.current++; speak({say:signal.say,mood:'happy',voiceLine:signal.voiceLine}); return; }
    if (signal.source==='commentary') {
      const coversResult = signal.windowStart <= lastResultAt.current && lastResultAt.current <= (signal.capturedAt ?? 0);
      if (coversResult || busy.current.priority<7 || Date.now()>=busy.current.until) speak(signal);
      return;
    }
    if (signal.source==='mic') {
      wake();
      const spike=signal.kind==='spike';
      if (busy.current.until>Date.now() && busy.current.priority>=(spike?8:6)) {
        setGaze('viewer'); setCue(receipt); return;
      }
      perform({mood:spike?'surprised':'think',gaze:'viewer',priority:spike?8:6,holdMs:spike?650:550,leadMs:0},receipt);
      if (gameAction.current.level>=2 && Date.now()-gameAction.current.at<2500) {
        clearTimeout(poseTimer.current);
        poseTimer.current=setTimeout(()=>perform({mood:'idle',gaze:'gameplay',priority:1,holdMs:800,leadMs:0}),spike?660:560);
      }
      return;
    }
    if (signal.source === 'twitch' && 'line' in signal) { onChat(signal.line, receipt); return; }
    if (signal.source === 'cam' && signal.observation.hud) {
      const before = planner.current.corner;
      const corner = planner.current.observe(signal.observation.hud, signal.receivedAt,
        viewport?.width ?? window.innerWidth, viewport?.height ?? window.innerHeight);
      setHomeCorner(corner);
      setHud(signal.observation.hud);
      // the HUD needs this corner: hurry to the new home
      if (corner !== before) go('home', true);
    }
    let firstBroadcastObservation = false;
    if (signal.source==='cam') {
      firstBroadcastObservation = watchTimer.current === undefined;
      wake();
      setWatchingFeed(true);
      clearTimeout(watchTimer.current);
      watchTimer.current = setTimeout(stopWatching, LEASE_MS);
      if ('outcome' in signal.observation && signal.observation.outcome) lastResultAt.current = signal.receivedAt;
      if ('analysis' in signal.observation && signal.observation.analysis === 'cct-highlight') {
        wake();
        perform({mood:'think', gaze:'gameplay', priority:1, holdMs:1400, leadMs:0}, receipt);
        return;
      }
      if (signal.gameEpoch && signal.gameEpoch !== observedBroadcast.current) {
        firstBroadcastObservation = true;
        observedBroadcast.current = signal.gameEpoch;
      }
      const last=gameAction.current;
      gameAction.current={level:signal.observation.action,at:Date.now()};
      if (!firstBroadcastObservation && !('outcome' in signal.observation && signal.observation.outcome)
          && last.level===signal.observation.action && Date.now()-last.at<3000) return;
    } else {
      interruption.current++;
      o.current.onSpokenLine?.();
      clearTimeout(bubbleTimer.current);
      setBubble(null);
    }
    const next = signal.source === 'cam' ? cameraCue(signal.observation.action, firstBroadcastObservation,
      'outcome' in signal.observation ? signal.observation.outcome : undefined) : noticeCue(signal.event);
    if (next) { wake(); perform(next, receipt); }
    // a big play pulls it toward the game; a raid or sub sends it running to chat
    if (signal.source === 'cam' && signal.observation.action >= 2) go('gameplay', signal.observation.action === 3);
    else if (signal.source === 'twitch' && 'event' in signal) go('chat', true);
  }, [onChat, perform, wake, go, speak, startThought, endThought, stopWatching]);

  const rehearseWatch = useCallback(() => {
    clearTimeout(bubbleTimer.current);
    clearTimeout(rehearsalTimer.current);
    setBubble(null);
    setThought(null);
    busy.current.until = 0;
    const id = crypto.randomUUID();
    onSignal({source:'cam', id, receivedAt:Date.now(), gameEpoch:id, observation:{kind:'screen', action:0}});
  }, [onSignal]);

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
        // shuffle home to nap
        if (!asleepNow.current) go('home');
        asleepNow.current = true;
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
  }, [askBrain,perform,go]);

  useEffect(() => { if (!asleep) asleepNow.current = false; }, [asleep]);

  // idle legs: wander the source on the personality's clock (a hype buddy zooms about, deadpan barely)
  useEffect(() => {
    if (!roams) return;
    let timer: ReturnType<typeof setTimeout>;
    const plan = () => {
      const { delayMs, intent } = nextWander(gaitFor(o.current.personality), Math.random);
      timer = setTimeout(() => {
        // don't wander off mid-reaction or in its sleep
        if (!asleepNow.current && Date.now() >= busy.current.until) go(intent);
        plan();
      }, delayMs);
    };
    plan();
    return () => clearTimeout(timer);
  }, [roams, go, opts.personality]);

  useEffect(() => () => {
    interruption.current++;
    speechRevision.current++;
    clearTimeout(watchTimer.current);
    clearTimeout(thoughtTimer.current);
    clearTimeout(rehearsalTimer.current);
    clearTimeout(poseTimer.current);
    clearTimeout(leadTimer.current);
    clearTimeout(bubbleTimer.current);
  }, []);

  const facing = opts.keepFacingGame && watchingFeed ? 'gameplay' : gaze;
  const thinking = !!thought && (opts.brainEnabled || thought.startsWith('rehearsal:'));
  const state: BuddyMindState = {
    mood: asleep ? 'sleep' : thinking && !bubble && mood === 'idle' ? 'think' : mood,
    bubble,
    talking: !!bubble && bubble.shown < bubble.text.length,
    energy,
    asleep,
    gaze: facing,
    activity: asleep || bubble ? undefined : thinking ? 'thinking' : watchingFeed && facing === 'gameplay' ? 'watching' : undefined,
    homeCorner: opts.pinnedCorner ?? homeCorner,
    cue,
    move: roams && opts.pinnedCorner ? STAY_HOME : move,
    hud: opts.pinnedCorner ? undefined : hud,
  };
  return { state, bursts, onChat, onSignal, onHeard, speak, rehearseReply, rehearseWatch, fireBurst };
}
