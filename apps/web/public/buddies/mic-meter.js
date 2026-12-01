// Only levels cross from the browser audio thread. No audio is sent to the server.
class BuddyMeter extends AudioWorkletProcessor {
  count = 0;
  sum = 0;
  process(inputs) {
    const samples = inputs[0]?.[0];
    if (samples) {
      for (const sample of samples) this.sum += sample * sample;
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
