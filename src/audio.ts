// SFX & ambience prosedural (WebAudio) — tanpa aset eksternal.
type Bus = 'sfx' | 'music';
const SCALE = [293.66, 311.13, 392.0, 440.0, 523.25, 587.33, 622.25, 783.99]; // in-sen pada D

class Sound {
  ctx: AudioContext | null = null;
  enabled = true;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private last = new Map<string, number>();
  private ambientOn = false;
  intensity = 0;

  unlock(): void {
    if (!this.ctx) {
      const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
      const AC = w.AudioContext ?? w.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? 0.8 : 0;
      this.master.connect(ctx.destination);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4;
      comp.connect(this.master);
      this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(comp);
      this.musicBus = ctx.createGain(); this.musicBus.gain.value = 0.55; this.musicBus.connect(this.master);
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.startAmbient();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.05);
  }

  private gate(name: string, ms: number): boolean {
    const n = performance.now();
    if ((this.last.get(name) ?? 0) + ms > n) return false;
    this.last.set(name, n);
    return true;
  }

  tone(freq: number, dur: number, type: OscillatorType, vol: number, freq2 = 0, delay = 0, bus: Bus = 'sfx'): void {
    const c = this.ctx; const out = bus === 'music' ? this.musicBus : this.sfxBus;
    if (!c || !out || !this.enabled) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freq2 > 0) o.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out);
    o.start(t); o.stop(t + dur + 0.03);
  }

  noise(dur: number, vol: number, freq: number, q: number, type: BiquadFilterType, freq2 = 0, delay = 0): void {
    const c = this.ctx; const out = this.sfxBus; const buf = this.noiseBuf;
    if (!c || !out || !buf || !this.enabled) return;
    const t = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (freq2 > 0) f.frequency.exponentialRampToValueAtTime(freq2, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  slash(): void { if (!this.gate('slash', 70)) return; this.noise(0.13, 0.3, 1600, 1.3, 'bandpass', 5200); }
  hit(): void { if (!this.gate('hit', 45)) return; this.tone(240, 0.06, 'square', 0.04, 120); }
  kill(): void { if (!this.gate('kill', 55)) return; this.noise(0.18, 0.16, 900, 0.8, 'lowpass', 160); this.tone(150, 0.14, 'sine', 0.1, 60); }
  pickup(): void { if (!this.gate('pick', 40)) return; const f = 880 + Math.random() * 260; this.tone(f, 0.07, 'sine', 0.06, f * 1.5); }
  level(): void { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.4, 'triangle', 0.12, 0, i * 0.07)); }
  hurt(): void { if (!this.gate('hurt', 120)) return; this.tone(150, 0.25, 'sawtooth', 0.12, 55); this.noise(0.15, 0.2, 700, 1, 'lowpass'); }
  ready(): void { this.tone(660, 0.18, 'sine', 0.09, 990); this.tone(990, 0.25, 'sine', 0.06, 1320, 0.1); }
  zanshin(): void { this.noise(0.45, 0.32, 400, 0.7, 'bandpass', 4200); this.tone(196, 1.3, 'sine', 0.26); this.tone(294, 1.1, 'sine', 0.12); this.tone(392, 0.9, 'triangle', 0.05); }
  parry(): void { this.tone(1760, 0.5, 'triangle', 0.2); this.tone(2637, 0.4, 'sine', 0.12); this.tone(3520, 0.25, 'sine', 0.07); this.noise(0.12, 0.28, 5000, 2, 'highpass'); }
  dodge(): void { this.tone(1100, 0.14, 'sine', 0.08, 1700); }
  taiko(): void {
    for (let i = 0; i < 3; i++) { this.tone(115, 0.55, 'sine', 0.5, 46, i * 0.26); this.noise(0.1, 0.25, 350, 1, 'lowpass', 0, i * 0.26); }
  }
  slam(): void { if (!this.gate('slam', 90)) return; this.tone(85, 0.5, 'sine', 0.4, 34); this.noise(0.35, 0.26, 500, 0.7, 'lowpass', 80); }
  thunder(): void { if (!this.gate('thunder', 80)) return; this.noise(0.45, 0.36, 3200, 0.5, 'lowpass', 140); this.tone(68, 0.35, 'sawtooth', 0.12, 40); }
  arrow(): void { if (!this.gate('arrow', 90)) return; this.noise(0.12, 0.1, 3200, 3, 'bandpass', 1200); }
  wind(): void { if (!this.gate('wind', 120)) return; this.noise(0.22, 0.08, 900, 2, 'bandpass', 2600); }
  click(): void { this.tone(720, 0.05, 'triangle', 0.06); }
  roar(): void {
    const c = this.ctx; const out = this.sfxBus;
    if (!c || !out || !this.enabled) return;
    const t = c.currentTime;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(48, t + 1.6);
    const lfo = c.createOscillator(); lfo.frequency.value = 18; const lg = c.createGain(); lg.gain.value = 14;
    lfo.connect(lg); lg.connect(o.frequency);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 650;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    o.connect(f); f.connect(g); g.connect(out);
    o.start(t); lfo.start(t); o.stop(t + 1.8); lfo.stop(t + 1.8);
    this.noise(1.2, 0.2, 300, 0.6, 'lowpass', 90);
  }
  victory(): void {
    this.tone(146.8, 3, 'sine', 0.3); this.tone(220, 2.6, 'sine', 0.12);
    [587.33, 659.25, 783.99, 880, 1174.66].forEach((f, i) => this.tone(f, 1.2, 'triangle', 0.09, 0, 0.3 + i * 0.16));
  }
  defeat(): void { [392, 311.13, 293.66, 196].forEach((f, i) => this.tone(f, 1.1, 'triangle', 0.1, 0, i * 0.28)); this.tone(73, 2.5, 'sine', 0.25); }


  swing(step: number, heavy: boolean): void {
    if (!this.gate('swing', 50)) return;
    const f = heavy ? 900 : 1700;
    this.noise(heavy ? 0.22 : 0.13, heavy ? 0.36 : 0.28, f, 1.2, 'bandpass', f * (step === 2 ? 4.5 : 3.2));
    if (step === 2) this.noise(0.3, 0.2, 500, 0.8, 'bandpass', 2600, 0.04);
  }
  impact(heavy: boolean): void { if (!this.gate('impact', 40)) return; this.tone(heavy ? 95 : 150, heavy ? 0.22 : 0.1, 'sine', heavy ? 0.32 : 0.14, 45); this.noise(0.08, heavy ? 0.25 : 0.12, 2400, 1, 'bandpass'); }
  dash(): void { this.noise(0.2, 0.22, 600, 0.9, 'bandpass', 3000); this.tone(300, 0.15, 'sine', 0.06, 700); }
  streak(): void { [392, 523.25, 659.25].forEach((f, i) => this.tone(f, 0.25, 'square', 0.04, 0, i * 0.05)); this.tone(98, 0.4, 'sine', 0.2, 50); }

  private startAmbient(): void {
    const c = this.ctx; const buf = this.noiseBuf; const out = this.musicBus;
    if (!c || !buf || !out || this.ambientOn) return;
    this.ambientOn = true;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 0.8;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.08; const lg = c.createGain(); lg.gain.value = 220;
    lfo.connect(lg); lg.connect(f.frequency);
    const g = c.createGain(); g.gain.value = 0.1;
    src.connect(f); f.connect(g); g.connect(out);
    src.start(); lfo.start();
    let step = 0;
    window.setInterval(() => {
      if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
      step++;
      const busy = 0.25 + this.intensity * 0.4;
      if (Math.random() < busy) {
        const n = SCALE[Math.floor(Math.random() * SCALE.length)];
        this.tone(n, 1.6, 'triangle', 0.05, 0, 0, 'music');
        this.tone(n * 2, 0.5, 'sine', 0.015, 0, 0.01, 'music');
      }
      if (step % 12 === 0) this.tone(73.4, 3.5, 'sine', 0.09, 0, 0, 'music');
      if (this.intensity > 0.5 && step % 4 === 0) this.tone(98, 0.4, 'sine', 0.12 * this.intensity, 45, 0, 'music');
    }, 420);
  }
}

export const sfx = new Sound();
