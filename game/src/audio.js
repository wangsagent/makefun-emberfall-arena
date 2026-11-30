// All sound is synthesised with WebAudio at play time: short noise bursts and square/triangle
// blips for swings, hits, blocks, jumps and the KO. No audio files, nothing loads. Browsers
// require a user gesture before audio starts, so the context is created lazily on first input.

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { this.ctx = null; }
  }
  tone(freq, dur, type = 'square', vol = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur);
  }
  noise(dur, vol = 0.15, freq = 1800) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t);
  }
  swing() { this.noise(0.07, 0.05, 2600); }
  hit(heavy = false) { this.noise(heavy ? 0.16 : 0.09, heavy ? 0.24 : 0.16, heavy ? 700 : 1100); this.tone(heavy ? 120 : 170, 0.1, 'triangle', 0.16, -60); }
  block() { this.tone(880, 0.06, 'square', 0.07, -200); this.noise(0.05, 0.06, 3200); }
  jump() { this.tone(280, 0.12, 'sine', 0.06, 260); }
  shoot() { this.tone(520, 0.16, 'sawtooth', 0.07, -320); }
  ko() { this.tone(160, 0.5, 'sawtooth', 0.2, -120); this.noise(0.4, 0.2, 300); }
  bell() { this.tone(1180, 0.35, 'sine', 0.1, -40); }
}
