import type { ServerMessage } from 'vosk-browser/dist/interfaces';

// One recognizer per selected microphone. Dropping the generation also fences queued audio.
export class LocalSpeech {
  private worker?: Worker;
  private readonly recognizerId = crypto.randomUUID();
  private closed = false;
  private timeout?: ReturnType<typeof setTimeout>;

  constructor(
    readonly generation: number,
    private port: MessagePort,
    private rate: number,
    private status: (text: string) => void,
    private heard: (text: string) => void,
  ) {}

  start() {
    this.status('Loading English transcription on this device…');
    this.timeout = setTimeout(() => this.fail(), 120_000);
    try {
      const worker = this.worker = new Worker('/buddies/speech/vosk-0.0.8-worker.js');
      worker.onerror = () => this.fail();
      worker.onmessageerror = () => this.fail();
      worker.onmessage = ({ data }: MessageEvent<ServerMessage | undefined>) => {
        if (this.closed || !data) return;
        if (data.event === 'error') return this.fail();
        if (data.event === 'load') {
          if (!data.result) return this.fail();
          clearTimeout(this.timeout);
          worker.postMessage({ action: 'create', recognizerId: this.recognizerId, sampleRate: this.rate });
          this.port.postMessage({ op: 'speech', enabled: true, generation: this.generation });
          this.status('Listening for words on this device…');
          return;
        }
        this.port.postMessage({ op: 'consumed', generation: this.generation });
        if (data.event === 'partialresult' && data.result.partial) {
          this.status('Hearing “' + data.result.partial.slice(0, 200) + '”');
        } else if (data.event === 'result') {
          const text = data.result.text.trim().slice(0, 200);
          if (text) {
            this.status('Heard “' + text + '”');
            this.heard(text);
          }
        }
      };
      worker.postMessage({ action: 'set', key: 'logLevel', value: -1 });
      worker.postMessage({ action: 'load', modelUrl: new URL('/buddies/speech/en-us-0.15.tar.gz', location.origin).href });
    } catch {
      this.fail();
    }
  }
  accept(pcm: Float32Array) {
    if (!this.closed) this.worker?.postMessage({
      action: 'audioChunk', recognizerId: this.recognizerId, sampleRate: this.rate, data: pcm,
    }, [pcm.buffer]);
  }
  private fail() {
    if (this.closed) return;
    this.stop();
    this.status('Transcription failed to load or stopped. Switch Transcribe speech off and on to retry.');
  }
  stop() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timeout);
    this.port.postMessage({ op: 'speech', enabled: false, generation: this.generation });
    this.worker?.terminate();
    this.worker = undefined;
  }
}
