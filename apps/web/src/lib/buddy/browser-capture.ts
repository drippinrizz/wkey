import { LocalSpeech } from './local-speech';
import { memorableLine, laughterMoment } from './memories';
import { EVIDENCE_MS, games, LINE_TTL, voiceDetector, type Lease, type Moment } from './capture';
import type { BuddyConfig } from './schema';
import { camAnalysis, type Signal } from './signals';
import { isLaugh, isMention, isNoise, isSpokenAddress } from './reactions';

type Game = (typeof games)[number];
type Status = {
  mic: string;
  game: string;
  cam: string;
  meter: number;
  connection: string;
  transcript: string;
  commentary: string;
  screen: string;
  hasMic: boolean;
  micCue: string;
  microphones: { id: string; label: string }[];
  hasGame: boolean;
  remainingVisualMs?: number;
};
export const initialStatus: Status = {
  mic: 'Off',
  game: 'Off',
  cam: '',
  meter: 0,
  connection: '',
  transcript: '',
  commentary: '',
  screen: '',
  hasMic: false,
  micCue: '',
  microphones: [],
  hasGame: false,
};
async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const r = await fetch('/api/buddy/capture' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
    cache: 'no-store',
  });
  const v = await r.json();
  if (!r.ok) throw Object.assign(new Error(v.error?.message ?? 'Connection failed'), { status: r.status });
  return v;
}
const release = (stream?: MediaStream) => stream?.getTracks().forEach((t) => t.stop());
const message = (e: unknown) => (e instanceof Error ? e.message : 'Input unavailable');

export class BrowserCapture {
  readonly id = crypto.randomUUID();
  private dead = false;
  private abort = new AbortController();
  private beatTimer?: ReturnType<typeof setInterval>;
  private sse?: EventSource;
  private offset = 0;
  private lastLease = 0;
  private lease?: Lease;
  private beating = false;
  private epoch: string | null = null;
  private micGeneration = 0;
  private mic?: MediaStream;
  private ctx?: AudioContext;
  private audio?: AudioWorkletNode;
  private speech?: LocalSpeech;
  private speechGeneration = 0;
  private evidence: Moment['evidence'] = [];
  private revision = 0;
  private busy = false;
  private nextMoment = 0;
  private prevAction = 0;
  private lastLaughAt = -1;
  private micPending = false;
  private wantWords = false;
  private view = { ...initialStatus };
  constructor(
    private token: string,
    private gameName: Game,
    private platform: 'twitch' | 'kick',
    private channel: string,
    private config: () => BuddyConfig,
    private update: (s: Status) => void,
    private ended: (s: string) => void,
    private previewLive: (s: Signal) => void,
  ) {}
  private set(v: Partial<Status>) {
    if (!this.dead) this.update((this.view = { ...this.view, ...v }));
  }
  private now() {
    return Math.round(Date.now() + this.offset);
  }
  private call(cmd: Record<string, unknown>) {
    return post<Lease>(
      '',
      { ...cmd, sessionId: this.id },
      AbortSignal.any([this.abort.signal, AbortSignal.timeout(6000)]),
    );
  }
  async start() {
    const before = Date.now();
    const r = await this.call({ op: 'start' });
    if (this.dead) return;
    this.offset = ((r.serverReceivedAt ?? r.serverNow) - before + r.serverNow - Date.now()) / 2;
    this.lastLease = Date.now();
    this.lease = r;
    this.set({ connection: 'Session live' });
    this.sse = new EventSource('/api/s/' + encodeURIComponent(this.token) + '/signals');
    this.sse.onmessage = (e) => this.signal(JSON.parse(e.data));
    this.beatTimer = setInterval(() => void this.beat(), 7000);
    void this.beat();
  }
  private async beat() {
    if (!this.lease || this.dead) return;
    if (Date.now() - this.lastLease >= 32000) {
      this.stop();
      this.ended('Capture lease expired. Start a new session to reconnect.');
      return;
    }
    if (this.beating) return;
    this.beating = true;
    const epoch = this.epoch,
      before = Date.now();
    try {
      const r = await this.call({
        op: 'beat',
        gameEpoch: epoch,
        combat: !!epoch,
        game: this.gameName,
        platform: this.platform,
        channel: this.channel,
      });
      if (this.dead) return;
      this.offset = ((r.serverReceivedAt ?? r.serverNow) - before + r.serverNow - Date.now()) / 2;
      this.lastLease = Date.now();
      this.lease = r;
      this.set({ connection: 'Session live', remainingVisualMs: r.remainingVisualMs });
      if (epoch && epoch === this.epoch) {
        if (r.watchEnded) this.disconnectGame();
        this.set({ cam: r.cam ?? 'Connecting to the broadcast' });
      }
    } catch (e) {
      if (this.dead) return;
      if ((e as { status?: number }).status === 409 || Date.now() - this.lastLease >= 32000) {
        this.stop();
        this.ended(message(e));
        return;
      }
      this.set({ connection: 'Reconnecting to WKeyClub' });
    } finally {
      this.beating = false;
      if (!this.dead && epoch !== this.epoch) void this.beat();
    }
  }
  async connectMic(words: boolean, deviceId = '') {
    this.disconnectMic();
    this.wantWords = words;
    const gen = this.micGeneration;
    this.set({ mic: 'Requesting browser microphone…' });
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Open the setup page directly in Chrome or Edge to enable the microphone.');
      // Resume during the click. Waiting for a permission dialog can consume user activation.
      const ctx = (this.ctx = new AudioContext());
      const ready = Promise.all([ctx.audioWorklet.addModule('/buddies/mic-meter.js?v=2'), ctx.resume()]);
      void ready.catch(() => {});
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: true, autoGainControl: false, noiseSuppression: true },
        video: false,
      });
      if (this.dead || gen !== this.micGeneration) {
        release(s);
        return;
      }
      this.mic = s;
      const track = s.getAudioTracks()[0];
      track.onended = () => {
        this.disconnectMic();
        this.set({ mic: 'Microphone disconnected' });
      };
      await ready;
      if (gen !== this.micGeneration || this.dead) return;
      const meter = (this.audio = new AudioWorkletNode(ctx, 'buddy-meter'));
      const silent = ctx.createGain();
      silent.gain.value = 0;
      ctx.createMediaStreamSource(s).connect(meter).connect(silent).connect(ctx.destination);
      const detect = voiceDetector();
      let lastPaint = 0;
      meter.port.onmessage = ({ data }: MessageEvent<number | { generation: number; pcm: Float32Array }>) => {
        if (!track.enabled || this.dead || gen !== this.micGeneration) return;
        if (typeof data !== 'number') {
          if (this.speech?.generation === data.generation) this.speech.accept(data.pcm);
          return;
        }
        const db = data;
        const at = this.now();
        if (at - lastPaint >= 100) {
          this.set({ meter: Math.min(1, Math.max(0, (db + 65) / 55)) });
          lastPaint = at;
        }
        const kind = detect(db, at);
        if (kind && this.lease && !this.micPending) {
          this.micPending = true;
          void this.call({ op: 'mic', kind, capturedAt: at, id: crypto.randomUUID() })
            .catch(() => this.set({ connection: 'Mic cue could not reach WKeyClub' }))
            .finally(() => {
              this.micPending = false;
            });
        }
      };
      this.set({ mic: track.label || 'Browser microphone', hasMic: true });
      void navigator.mediaDevices.enumerateDevices().then((devices) => {
        if (gen === this.micGeneration && !this.dead) {
          this.set({ microphones: devices.filter(d => d.kind === 'audioinput' && d.deviceId).map((d, i) => ({ id: d.deviceId, label: d.label || 'Microphone ' + (i + 1) })) });
        }
      }).catch(() => {});
      this.words(this.wantWords);
    } catch (e) {
      if (gen === this.micGeneration && !this.dead) {
        this.disconnectMic();
        this.set({ mic: e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Microphone permission blocked. Allow microphone access for this site in your browser, then click Connect microphone.'
          : message(e) });
      }
    }
  }
  words(on: boolean) {
    this.wantWords = on;
    this.speech?.stop();
    this.speech = undefined;
    this.set({ transcript: '' });
    if (!on || !this.audio || !this.ctx || this.dead) return;
    this.speech = new LocalSpeech(++this.speechGeneration, this.audio.port, this.ctx.sampleRate,
      (transcript) => this.set({ transcript }),
      (text) => {
        if (!this.lease || this.dead) return;
        const at = this.now();
        this.remember('streamer', text, at);
        if (memorableLine(text)) this.saveMoment('streamer', crypto.randomUUID(), text, at);
        if (isSpokenAddress(text, this.config().buddyName)) {
          void this.interpret('streamer', at);
        }
      });
    void this.speech.start();
  }
  disconnectMic() {
    this.micGeneration++;
    this.words(false);
    release(this.mic);
    this.mic = undefined;
    if (this.audio) {
      this.audio.port.onmessage = null;
      this.audio.port.close();
      this.audio.disconnect();
      this.audio = undefined;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = undefined;
    }
    this.set({ mic: 'Muted', hasMic: false, meter: 0, micCue: '' });
  }
  connectGame(game: Game, platform: 'twitch' | 'kick', channel: string) {
    if (!/^[a-z0-9_][a-z0-9_-]{0,29}$/i.test(channel)) {
      this.set({ game: 'Enter your Twitch or Kick channel name' });
      return;
    }
    this.gameName = game;
    this.platform = platform;
    this.channel = channel.toLowerCase();
    this.epoch = crypto.randomUUID();
    this.prevAction = 0;
    this.set({ hasGame: true, game: platform + '/' + this.channel, cam: 'Connecting to broadcast HLS', screen: '' });
    void this.beat();
  }
  disconnectGame() {
    const watching = !!this.epoch;
    this.epoch = null;
    this.prevAction = 0;
    this.revision++;
    this.set({ hasGame: false, game: 'Off', cam: '', screen: '' });
    if (watching) this.previewLive({source:'game-ended', id:crypto.randomUUID(), receivedAt:this.now()});
    if (watching && !this.dead) void this.beat();
  }
  private remember(source: Moment['evidence'][number]['source'], text: string, at: number) {
    this.evidence = this.evidence.filter((e) => e.at >= this.now() - EVIDENCE_MS).slice(-31);
    this.evidence.push({ source, text: text.slice(0, 240), at });
  }
  private saveMoment(source: 'streamer' | 'twitch' | 'raid' | 'streamer-laugh' | 'chat-laugh', id: string, text: string, at: number) {
    if (this.config().memory === false) return;
    void this.call({op:'memory', source, id, text:text.slice(0,240), at})
      .catch(() => this.set({ connection:'Session live · could not save a memory' }));
  }
  private signal(s: Signal) {
    if (this.dead || (s.sessionId && s.sessionId !== this.id)) return;
    const at = s.capturedAt ?? s.receivedAt;
    if (this.now() - (camAnalysis(s) ? s.receivedAt : at) > (s.source === 'commentary' ? LINE_TTL : 1900)) return;
    if (s.source === 'thought' || s.source === 'game-ended') {
      this.previewLive(s);
      return;
    }
    if (s.source === 'commentary') {
      this.set({ commentary: s.say });
      this.previewLive(s);
      return;
    }
    if (s.source === 'owner') {
      this.revision++;
      return;
    }
    if (s.source === 'twitch') {
      if ('event' in s) {
        if (s.event === 'raid') this.saveMoment('raid', s.id, 'raid', at);
        this.revision++;
        return;
      }
      if (isNoise(s.line)) return;
      this.remember('twitch', s.line.user + ': ' + s.line.text, at);
      if (this.config().memory !== false && isLaugh(s.line.text)) {
        const joke = laughterMoment(this.evidence, at);
        if (joke && joke.at !== this.lastLaughAt) {
          this.lastLaughAt = joke.at;
          this.saveMoment(joke.source === 'streamer' ? 'streamer-laugh' : 'chat-laugh', s.id, joke.text, at);
        }
      }
      if (memorableLine(s.line.text)) this.saveMoment('twitch', s.id, s.line.user + ': ' + s.line.text, at);
      if (isMention(s.line.text, this.config().buddyName)) {
        this.revision++;
        void this.interpret('mention', this.now());
      }
    } else if (s.source === 'mic') {
      if (s.kind === 'spike') this.revision++;
      this.set({ micCue: (s.kind === 'spike' ? 'Loud sound received' : 'Speech received') + ' · ' + new Date().toLocaleTimeString() });
      this.previewLive(s);
    } else if (s.source === 'cam') {
      if (s.gameEpoch && s.gameEpoch !== this.epoch) return;
      if ('analysis' in s.observation && s.observation.analysis) {
        const highlight = s.observation.analysis === 'cct-highlight';
        this.set({ screen: (highlight ? 'Earlier highlight · ' : 'CCT saw · ') + s.observation.text });
        if (highlight) {
          this.previewLive(s);
          const secondsAgo = Math.max(0, Math.round((s.receivedAt-at)/1000));
          this.remember('cam', `Earlier highlight from ${secondsAgo} seconds ago: ${s.observation.text}`, s.receivedAt);
          void this.interpret('gameplay', this.now());
          return;
        }
      }
      this.previewLive(s);
      this.remember(
        'cam',
        'outcome' in s.observation && s.observation.outcome
          ? `CCT confirmed a ${s.observation.outcome.scope} ${s.observation.outcome.result} for the streamer's side. ${s.observation.text}`
          : 'text' in s.observation && s.observation.text ? s.observation.text
          : 'Gameplay action level ' + s.observation.action,
        'outcome' in s.observation && s.observation.outcome ? s.receivedAt : at,
      );
      const rising = s.observation.action >= 2 && this.prevAction < 2;
      this.prevAction = s.observation.action;
      if (rising || ('outcome' in s.observation && s.observation.outcome)) {
        this.revision++;
        void this.interpret('gameplay', this.now());
      }
    }
  }
  private async interpret(trigger: Moment['trigger'], end: number) {
    if (this.dead) return;
    if (!this.config().brain || this.busy || end < this.nextMoment) {
      if (trigger === 'streamer') this.set({ commentary: !this.config().brain
        ? 'Turn on AI quips for a reply.' : this.busy ? 'A reply is in progress.' : 'Buddy is between replies. Try again in a moment.' });
      return;
    }
    const evidence = this.evidence
      .filter((e) => e.at >= end - EVIDENCE_MS && e.at <= end)
      .sort((a, b) => a.at - b.at);
    if (!evidence.length) return;
    this.busy = true;
    this.set({ commentary: 'Thinking…' });
    this.nextMoment = end + (this.lease?.replyGapMs ?? 20000);
    const revision = this.revision;
    try {
      const { ticket } = await post<{ ticket: string | null }>(
        '/moment',
        {
          op: 'interpret',
          sessionId: this.id,
          moment: { id: crypto.randomUUID(), trigger, end, evidence },
        },
        this.abort.signal,
      );
      if (
        ticket &&
        !this.dead &&
        this.config().brain &&
        revision === this.revision &&
        this.now() - end < LINE_TTL
      ) {
        const { shown } = await post<{ shown: boolean }>('/moment', { op: 'show', sessionId: this.id, ticket }, this.abort.signal);
        if (!shown) this.set({ commentary: 'The moment passed before the reply could play.' });
      } else this.set({ commentary: 'Buddy stayed quiet for this moment.' });
    } catch (e) {
      this.set({ commentary: message(e) });
      if ((e as { status?: number }).status === 402) this.nextMoment = end + 60000;
    } finally {
      this.busy = false;
    }
  }
  stop() {
    if (this.dead) return;
    this.dead = true;
    this.previewLive({source:'session', active:false, sessionId:this.id, id:crypto.randomUUID(), receivedAt:this.now()});
    this.abort.abort();
    clearInterval(this.beatTimer);
    this.sse?.close();
    this.disconnectMic();
    this.disconnectGame();
    this.evidence = [];
    void fetch('/api/buddy/capture', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'stop', sessionId: this.id }),
    }).catch(() => {});
  }
}
