'use client';
/**
 * The hosted OBS browser source (/s/<token>): the buddy, live. Polls GET /api/s/<token> (ETag) for
 * config + owner pushes, subscribes to the API's Twitch and CAM feed, and asks the brain
 * endpoint for AI quips. Renders
 * nothing (fully transparent) for unknown/disabled tokens, backing off so a dead URL costs nothing.
 */
import { useEffect, useRef, useState } from 'react';
import type { BuddyQuip, PublicBuddyPayload } from '@/lib/buddy/schema';
import type { ChatLine } from '@/lib/buddy/reactions';
import { camAnalysis, type Signal } from '@/lib/buddy/signals';
import { homeForGameplay } from '@/lib/buddy/placement';
import { BuddyStage } from './stage';
import { useBuddyMind, type QuipTrigger } from './use-buddy-mind';

const POLL_MS = 5000;
const MAX_BACKOFF_MS = 60000;

export function HostedBuddy({ token }: { token: string }) {
  const [payload, setPayload] = useState<PublicBuddyPayload | null>(null);
  const etag = useRef<string | null>(null);
  const brainDownUntil = useRef(0);

  const cfg = payload?.buddy ?? null;
  const finishVoice = useRef<(() => void) | null>(null);
  const voiceEnabled = !!cfg && cfg.voiceEnabled !== false;
  function stopVoice() {
    finishVoice.current?.();
  }
  useEffect(() => {
    if (!voiceEnabled) stopVoice();
    return stopVoice;
  }, [token, voiceEnabled]);

  const requestQuip = useRef(async (trigger: QuipTrigger, lines: ChatLine[], mention?: ChatLine, said: string[] = []): Promise<BuddyQuip | null> => {
    if (Date.now() < brainDownUntil.current) return null;
    const res = await fetch(`/api/s/${encodeURIComponent(token)}/brain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        trigger,
        lines: lines.slice(-14).map((l) => ({ user: l.user.slice(0, 40), text: l.text.slice(0, 200) })),
        mention: mention ? { user: mention.user.slice(0, 40), text: mention.text.slice(0, 200) } : undefined,
        said: said.slice(-6).map((s) => s.slice(0, 200)),
      }),
    });
    if (res.ok) {const quip=await res.json() as BuddyQuip;return activeSession.current ? null : quip;}
    // 402 no credits / 429 pace / 5xx: back off and let the reflexes carry it
    const retry = parseInt(res.headers.get('Retry-After') ?? '', 10);
    brainDownUntil.current = Date.now() + (Number.isFinite(retry) ? retry * 1000 : res.status === 402 ? 600_000 : 60_000);
    return null;
  });

  const activeSession=useRef<string|null>(null);
  const mind = useBuddyMind({
    onSpokenLine(lineId) {
      stopVoice();
      if (!voiceEnabled || !lineId) return;
      const player = new Audio('/api/s/'+encodeURIComponent(token)+'/voice/'+encodeURIComponent(lineId));
      return new Promise<void>(resolve => {
        const finish = () => {
          if (finishVoice.current !== finish) return;
          finishVoice.current = null;
          clearTimeout(timeout);
          player.onended = player.onerror = null;
          player.pause();
          player.removeAttribute('src');
          player.load();
          resolve();
        };
        const timeout = setTimeout(finish, 30_000);
        finishVoice.current = finish;
        player.onended = player.onerror = finish;
        void player.play().catch(finish);
      });
    },
    preferredCorner: homeForGameplay(cfg?.gameplaySide),
    pinnedCorner: cfg?.pinnedCorner,
    keepFacingGame: cfg?.keepFacingGame,
    buddyName: cfg?.buddyName ?? 'Buddy',
    brainEnabled: cfg?.brain ?? false,
    quipsPerHour: cfg?.quipsPerHour ?? 20,
    personality: cfg?.personality,
    get requestQuip() {
      return activeSession.current || Date.now() < brainDownUntil.current ? undefined : requestQuip.current;
    },
  });
  const mindRef = useRef(mind);
  mindRef.current = mind;

  // poll config + owner pushes
  const seenSayAt = useRef<string | null>(null);
  const clockOffset = useRef(0);
  const seenHeardAt = useRef<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let backoff = POLL_MS;
    const poll = async () => {
      let next = POLL_MS;
      try {
        const before=Date.now();
        const res = await fetch(`/api/s/${encodeURIComponent(token)}`, {
          cache: 'no-store',
          headers: etag.current ? { 'If-None-Match': etag.current } : {},
        });
        const clock=res.headers.get('X-Buddy-Time');
        if (clock) clockOffset.current=(Number(res.headers.get('X-Buddy-Received')??clock)-before+Number(clock)-Date.now())/2;
        if (res.status === 200) {
          etag.current = res.headers.get('ETag');
          const body = (await res.json()) as PublicBuddyPayload;
          if (!cancelled) {
            setPayload(body);
            if (seenSayAt.current === null) {
              // first load: remember what's already there so stale pushes don't replay
              seenSayAt.current = body.data.sayAt ?? '';
              seenHeardAt.current = body.data.heardAt ?? '';
            } else {
              // owner typed a line → say it (once)
              if (body.data.say && body.data.sayAt && body.data.sayAt !== seenSayAt.current) {
                seenSayAt.current = body.data.sayAt;
                const at=Date.parse(body.data.sayAt);
                if (Date.now()+clockOffset.current-at<6500) mindRef.current.onSignal({source:'owner',id:body.data.sayAt,say:body.data.say,receivedAt:at,voiceLine:body.data.voiceLine ?? undefined});
              }
              // streamer spoke (mic page) → react
              if (body.data.heardAt && body.data.heardAt !== seenHeardAt.current) {
                seenHeardAt.current = body.data.heardAt;
                if (Date.now()+clockOffset.current-Date.parse(body.data.heardAt)<6000) mindRef.current.onHeard();
              }
            }
          }
          backoff = POLL_MS;
        } else if (res.status === 304) {
          backoff = POLL_MS;
        } else if (res.status === 404) {
          etag.current = null;
          if (!cancelled) setPayload(null);
          backoff = Math.min(MAX_BACKOFF_MS, backoff * 2);
          next = backoff;
        } else {
          const retry = parseInt(res.headers.get('Retry-After') ?? '', 10);
          backoff = Math.min(MAX_BACKOFF_MS, Math.max(backoff * 2, Number.isFinite(retry) ? retry * 1000 : 0));
          next = backoff;
        }
      } catch {
        backoff = Math.min(MAX_BACKOFF_MS, backoff * 2);
        next = backoff;
      }
      if (!cancelled) timer = setTimeout(poll, document.hidden ? Math.max(next, 15000) : next);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [token]);

  // One API stream carries both inputs, including CAM-only sources with chat disabled.
  const channel = cfg?.channel;
  useEffect(() => {
    if (channel === undefined) return;
    const stream = new EventSource(`/api/s/${encodeURIComponent(token)}/signals`);
    stream.addEventListener('capture-state', e => {
      const {sessionId} = JSON.parse((e as MessageEvent).data);
      if (activeSession.current !== sessionId) {
        activeSession.current = sessionId;
        mindRef.current.onSignal({source:'session', id:crypto.randomUUID(), receivedAt:Date.now(), active:!!sessionId});
      }
    });
    stream.onmessage = (e) => {
      const signal=JSON.parse(e.data) as Signal;
      const age=Date.now()+clockOffset.current-(camAnalysis(signal) ? signal.receivedAt : signal.capturedAt??signal.receivedAt);
      if (age>(signal.source==='owner'||signal.source==='commentary'?6500:1900)) return;
      if(signal.source==='session')activeSession.current=signal.active?(signal.sessionId??null):null;
      else if(signal.sessionId && signal.sessionId!==activeSession.current)return;
      mindRef.current.onSignal(signal);
    };
    return () => stream.close();
  }, [channel, token]);

  if (!cfg) return <div className="fixed inset-0" aria-hidden />;
  return (
    <div className="fixed inset-0">
      <BuddyStage config={cfg} state={mind.state} bursts={mind.bursts} />
    </div>
  );
}
