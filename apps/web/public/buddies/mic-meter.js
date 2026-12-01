// Transcription samples stay on this device. Only send them when the recognizer has capacity.
class BuddyMeter extends AudioWorkletProcessor {
  count = 0;
  sum = 0;
  generation = 0;
  slots = 0;
  offset = 0;
  chunk = new Float32Array(2048);
  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      if (data.op === 'speech') {
        this.generation = data.generation;
        this.slots = data.enabled ? 4 : 0;
        this.offset = 0;
      } else if (data.op === 'consumed' && data.generation === this.generation) {
        this.slots = Math.min(4, this.slots + 1);
      }
    };
  }
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (samples) {
      for (const sample of samples) {
        this.sum += sample * sample;
        if (this.slots > 0) {
          this.chunk[this.offset++] = sample * 32768;
          if (this.offset === this.chunk.length) {
            this.port.postMessage({ generation: this.generation, pcm: this.chunk }, [this.chunk.buffer]);
            this.chunk = new Float32Array(2048);
            this.offset = 0;
            this.slots--;
          }
        }
      }
      this.count += samples.length;
      if (this.count >= sampleRate * 0.02) {
        this.port.postMessage(10 * Math.log10(Math.max(1e-9, this.sum / this.count)));
        this.count = this.sum = 0;
      }
    }
    return true;
  }
}
registerProcessor('buddy-meter', BuddyMeter);
