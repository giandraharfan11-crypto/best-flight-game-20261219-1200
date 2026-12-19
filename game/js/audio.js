// Procedural WebAudio: engine hum, wind rush, ring chime, stall warning,
// landing thud and a small success arpeggio. No audio files needed.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.windGain = null;
    this.lastStallBeep = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);
    // Engine: two detuned oscillators through a lowpass.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    const sub = ctx.createOscillator();
    sub.type = "triangle";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 520; filter.Q.value = 2;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter); sub.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.engineOsc.start(); sub.start();
    this.subOsc = sub;
    // Wind: looping filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = "bandpass"; band.frequency.value = 900; band.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();
  }

  update(throttle, speed, stalled) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + throttle * 95;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.035 + throttle * 0.075, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.14, speed / 900), t, 0.15);
    if (stalled && t - this.lastStallBeep > 0.55) {
      this.lastStallBeep = t;
      this.tone(880, 0.16, "square", 0.05);
    }
  }

  tone(freq, dur, type = "sine", vol = 0.12, when = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + when;
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(start); osc.stop(start + dur + 0.05);
  }

  ring(combo) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0.35, "sine", 0.16);
    this.tone(base * 1.5, 0.45, "sine", 0.12, 0.07);
    this.tone(base * 2, 0.5, "triangle", 0.08, 0.14);
  }

  thud(hard) { this.tone(hard ? 62 : 92, 0.3, "sine", hard ? 0.3 : 0.16); }

  click() { this.tone(1180, 0.07, "triangle", 0.06); }

  splash() {
    this.tone(240, 0.5, "sine", 0.12);
    this.tone(160, 0.7, "triangle", 0.1, 0.08);
  }

  fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.55, "triangle", 0.15, i * 0.14));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.85;
    return this.muted;
  }
}
