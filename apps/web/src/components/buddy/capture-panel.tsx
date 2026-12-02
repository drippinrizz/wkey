'use client';
import { useEffect, useRef, useState } from 'react';
import { Section, Toggle } from './controls';
import { Button } from '@/components/ui/button';
import { BrowserCapture, initialStatus } from '@/lib/buddy/browser-capture';
import { games } from '@/lib/buddy/capture';
import type { BuddyConfig } from '@/lib/buddy/schema';
import type { Signal } from '@/lib/buddy/signals';

export function CapturePanel({
  token,
  enabled,
  canWatch,
  subscribed,
  onVisualUsage,
  config,
  onSessionChange,
  onLiveSignal,
}: {
  token: string;
  enabled: boolean;
  canWatch: boolean;
  subscribed: boolean;
  onVisualUsage: (remainingMs: number) => void;
  config: BuddyConfig;
  onSessionChange: (active: boolean) => void;
  onLiveSignal: (s: Signal) => void;
}) {
  const [mic, setMic] = useState(true),
    [game, setGame] = useState(false),
    [words, setWords] = useState(false);
  const [title, setTitle] = useState<(typeof games)[number]>('Valorant');
  const [platform, setPlatform] = useState<'twitch' | 'kick'>('twitch');
  const [login, setLogin] = useState<string | null>(null);
  const [device, setDevice] = useState('');
  const channel = (login ?? config.channel).trim().toLowerCase();
  const validChannel = /^[a-z0-9_][a-z0-9_-]{0,29}$/.test(channel);
  const [live, setLive] = useState(false),
    [status, setStatus] = useState(initialStatus),
    [error, setError] = useState('');
  const current = useRef<BrowserCapture | null>(null),
    cfg = useRef(config);
  cfg.current = config;
  useEffect(() => {
    onSessionChange(live);
    return () => onSessionChange(false);
  }, [live, onSessionChange]);
  const stop = () => {
    current.current?.stop();
    current.current = null;
    setLive(false);
    setStatus(initialStatus);
  };
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      current.current?.stop();
    };
  }, []);
  useEffect(() => {
    if (!enabled) stop();
  }, [enabled]);
  function start() {
    if (current.current) return;
    setError('');
    setLive(true);
    const c = (current.current = new BrowserCapture(
      token,
      title,
      platform,
      channel,
      () => cfg.current,
      (next) => {
        setStatus(next);
        if (next.remainingVisualMs !== undefined) onVisualUsage(next.remainingVisualMs);
      },
      (reason) => {
        stop();
        setError(reason);
      },
      onLiveSignal,
    ));
    if (canWatch && game) c.connectGame(title, platform, channel);
    if (mic) void c.connectMic(words, device);
    void c.start().catch((e) => {
      if (current.current === c) {
        stop();
        setError(e.message);
      }
    });
  }
  return (
    <Section
      title="Live session"
      aside={
        live ? <span className="text-xs text-mute">{status.connection || 'Connecting…'}</span> : undefined
      }
    >
      <p className="text-sm text-mute">
        {config.channel
          ? 'Chat uses #' + config.channel + '.'
          : 'Set your Twitch channel here to include chat.'}{' '}
        Keep this capture tab open while live.
      </p>
      {!live && (
        <>
          <Toggle
            checked={mic}
            onChange={setMic}
            label="Hear my mic"
            hint="Uses the browser microphone, with its own mute control."
          />
          {canWatch && <Toggle
            checked={game}
            onChange={setGame}
            label="Watch my broadcast"
            hint="Buddy watches your Twitch or Kick stream with CCT combat mode. Broadcast delay applies."
          />}
        </>
      )}
      {canWatch && ((!live && game) || (live && !status.hasGame)) && (
        <>
          <label>
            Broadcast platform{' '}
            <select
              aria-label="Broadcast platform"
              className="bg-ink-3 p-2"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as typeof platform)}
            >
              <option value="twitch">Twitch</option>
              <option value="kick">Kick</option>
            </select>
          </label>
          <label>
            Broadcast channel{' '}
            <input
              aria-label="Broadcast channel"
              className="bg-ink-3 p-2"
              value={login ?? config.channel}
              onChange={(e) => setLogin(e.target.value)}
              placeholder="Channel name"
              maxLength={30}
            />
          </label>
          <label>
            Game{' '}
            <select
              className="bg-ink-3 p-2"
              value={title}
              onChange={(e) => {
                const name = e.target.value as typeof title;
                setTitle(name);
              }}
            >
              {games.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {(mic || live) && (
        <Toggle
          checked={words}
          onChange={(v) => {
            setWords(v);
            current.current?.words(v);
          }}
          label="Transcribe speech"
          hint="Recognizes English on this device. The first use downloads a 40 MB model. Recognized words can inform AI replies."
        />
      )}
      <p className="text-xs text-mute">
        Connecting a broadcast lets CCT send sampled game frames to Google and broadcast audio to AssemblyAI.
        Your microphone audio stays on this device. With memory on, Buddy saves selected transcript lines, exchanges and game moments across streams. With AI quips on,
        Buddy can send up to three frames and 15 seconds of context to its AI provider. {subscribed ? 'AI replies are included in your plan.' : 'Each generated line uses one prepaid credit.'}
      </p>
      {live && (
        <div className="grid gap-2 text-sm">
          <span>Browser mic · {status.mic}</span>
          {status.microphones.length > 0 && (
            <label>
              Microphone input{' '}
              <select className="bg-ink-3 p-2" value={device} onChange={(e) => {
                const id = e.target.value;
                setDevice(id);
                if (status.hasMic) void current.current?.connectMic(words, id);
              }}>
                <option value="">System default</option>
                {status.microphones.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </label>
          )}
          <meter aria-label="Browser microphone level" min={0} max={1} value={status.meter} />
          {status.hasMic && <span>{status.micCue || 'Listening for speech…'}</span>}
          <Button
            variant="secondary"
            onClick={() =>
              status.hasMic ? current.current?.disconnectMic() : void current.current?.connectMic(words, device)
            }
          >
            {status.hasMic ? 'Mute browser mic' : 'Connect microphone'}
          </Button>
          {status.transcript && <span>{status.transcript}</span>}
          <span>Broadcast · {status.game}</span>
          <span role="status">{status.cam}</span>
          {status.screen && <span>{status.screen}</span>}
          {canWatch && status.remainingVisualMs !== 0 && <Button
            variant="secondary"
            onClick={() =>
              status.hasGame
                ? current.current?.disconnectGame()
                : current.current?.connectGame(title, platform, channel)
            }
          >
            {status.hasGame ? 'Stop watching broadcast' : 'Connect broadcast'}
          </Button>}
          {status.commentary && <span>Commentary · {status.commentary}</span>}
        </div>
      )}
      <Button disabled={!enabled || (!live && canWatch && game && !validChannel)} onClick={live ? stop : start}>
        {live ? 'Stop session' : 'Start live session'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </Section>
  );
}
