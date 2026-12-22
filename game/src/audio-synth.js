// Tiny WebAudio synth: countdown, drift tier chimes, boost, items, fanfare.
export class AudioSynth {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* silent */ } }
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur = 0.15, type = 'sine', vol = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  }
  count(final) { this.tone(final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.08); }
  pickup() { this.tone(660, 0.1, 'sine', 0.1, 440); }
  boost() { this.tone(220, 0.35, 'sawtooth', 0.07, 660); }
  driftTier(tier) { this.tone([0, 587, 740, 988][tier], 0.14, 'triangle', 0.12); }
  useItem(id) { this.tone(id === 'firefly' ? 1175 : 523, 0.18, 'triangle', 0.11, 300); }
  spin() { this.tone(700, 0.4, 'sine', 0.1, -520); }
  lap(final) { [523, 659, 784, final ? 1047 : 784].forEach((f, i) =>
    setTimeout(() => this.tone(f, 0.22, 'triangle', 0.12), i * 110)); }
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) =>
    setTimeout(() => this.tone(f, 0.3, 'triangle', 0.13), i * 140)); }
}
