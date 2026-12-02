// NOVA BREAKER — SoundEngine: every sound is synthesized live with WebAudio.
// No audio files, no network. A tiny bass pulse runs under play; M toggles mute.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    // A dark two-bar bass line, semitone offsets from A1.
    this.bassLine = [0, 0, 7, 0, 10, 0, 7, 5, 0, 0, 7, 0, 12, 10, 7, 5];
  }

  /** Must be called from a user gesture at least once; browsers block audio before that. */
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, volume, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, volume, lowpass = 1200) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  /** Paddle hit: short blip, pitch climbs with the current combo. */
  paddle(combo = 1) {
    this.tone(220 + combo * 24, 0.07, 'square', 0.16, 330 + combo * 24);
  }

  /** Brick break: bright ping, higher as the combo grows. */
  brick(combo = 1) {
    const base = 520 + Math.min(combo, 8) * 55;
    this.tone(base, 0.09, 'triangle', 0.22, base * 1.6);
    this.tone(base * 2, 0.06, 'sine', 0.1);
  }

  wall() {
    this.tone(180, 0.05, 'square', 0.1, 140);
  }

  powerUp() {
    [660, 830, 990, 1320].forEach((f, i) => this.tone(f, 0.09, 'sine', 0.16, null, i * 0.06));
  }

  laser() {
    this.tone(1400, 0.12, 'sawtooth', 0.12, 220);
    this.noise(0.08, 0.06, 3200);
  }

  explode() {
    this.noise(0.35, 0.3, 900);
    this.tone(120, 0.3, 'sawtooth', 0.2, 40);
  }

  loseLife() {
    [392, 311, 233, 175].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, null, i * 0.11));
  }

  waveClear() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.2, null, i * 0.09));
  }

  gameOver() {
    [330, 262, 208, 165, 131].forEach((f, i) => this.tone(f, 0.24, 'sawtooth', 0.14, null, i * 0.16));
  }

  victory() {
    [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.2, null, i * 0.1));
  }

  launch() {
    this.tone(300, 0.1, 'sine', 0.16, 620);
  }

  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx) return;
      const step = this.bassLine[this.musicStep % this.bassLine.length];
      this.musicStep++;
      const freq = 55 * Math.pow(2, step / 12);
      this.tone(freq, 0.22, 'sawtooth', 0.05);
      if (this.musicStep % 4 === 0) this.tone(freq * 4, 0.05, 'sine', 0.04);
    }, 170);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
