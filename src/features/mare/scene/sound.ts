export type Cue = 'chop' | 'clang' | 'thud' | 'flesh' | 'swing' | 'step' | 'splash' | 'shot' | 'boom' | 'bow' | 'pick' | 'craft' | 'build' | 'door' | 'hurt' | 'mark' | 'reload' | 'eat' | 'fall' | 'denied' | 'beep';

/** Everything is synthesised on the spot; no audio files. */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private wind: GainNode | null = null;
  private waves: GainNode | null = null;
  private birdAt = 0;
  private level = 0.7;

  /** Browsers only allow audio after a gesture. */
  unlock(): void {
    if (this.ctx) return void this.ctx.resume();
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = this.level;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.wind = this.bed(420, 0.6);
    this.waves = this.bed(700, 0.4);
  }

  set volume(v: number) {
    this.level = v;
    if (this.master) this.master.gain.value = v;
  }

  close(): void {
    void this.ctx?.close();
    this.ctx = null;
  }

  private bed(freq: number, q: number): GainNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(f).connect(g).connect(this.master!);
    src.start();
    return g;
  }

  ambience(time: number, seaside: number, height: number, day: number): void {
    if (!this.ctx || !this.wind || !this.waves) return;
    this.wind.gain.value = (0.018 + Math.min(1, height / 50) * 0.05) * (0.7 + Math.sin(time * 0.4) * 0.3);
    this.waves.gain.value = seaside * 0.11 * (0.55 + 0.45 * Math.sin(time * 0.75));
    if (time > this.birdAt) {
      this.birdAt = time + 3 + Math.random() * 9;
      const base = day > 0.3 ? 2100 + Math.random() * 1500 : 3900;
      const n = day > 0.3 ? 2 + Math.floor(Math.random() * 4) : 6;
      for (let i = 0; i < n; i++) this.tone(base * (1 + (day > 0.3 ? Math.random() * 0.3 : 0)), base * (day > 0.3 ? 0.8 : 1), 0.06, 0.012, 'sine', i * (day > 0.3 ? 0.13 : 0.07));
    }
  }

  private tone(from: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(freq: number, dur: number, gain: number, type: BiquadFilterType = 'bandpass', delay = 0, q = 1): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master!);
    src.start(t, Math.random());
    src.stop(t + dur + 0.02);
  }

  /** `near` 0..1 fades with distance. */
  play(cue: Cue, near = 1): void {
    if (this.ctx?.state !== 'running' || near < 0.02) return;
    const v = near;
    switch (cue) {
      case 'chop':
        this.tone(190, 70, 0.12, 0.35 * v, 'triangle');
        return this.hiss(1400, 0.08, 0.35 * v);
      case 'clang':
        this.tone(1250, 1100, 0.18, 0.1 * v, 'triangle');
        this.tone(2140, 2000, 0.12, 0.06 * v);
        return this.hiss(3200, 0.07, 0.3 * v);
      case 'thud':
        this.tone(120, 50, 0.13, 0.35 * v);
        return this.hiss(500, 0.08, 0.25 * v);
      case 'flesh':
        this.tone(150, 60, 0.1, 0.3 * v);
        return this.hiss(800, 0.1, 0.35 * v, 'lowpass');
      case 'swing':
        return this.hiss(900, 0.14, 0.13 * v, 'bandpass', 0, 2);
      case 'step':
        return this.hiss(320 + Math.random() * 160, 0.07, 0.12 * v, 'lowpass');
      case 'splash':
        return this.hiss(1100, 0.22, 0.13 * v, 'bandpass', 0, 0.7);
      case 'shot':
        this.hiss(1800, 0.09, 0.9 * v, 'lowpass');
        this.hiss(500, 0.4, 0.45 * v, 'lowpass');
        return this.tone(170, 40, 0.16, 0.6 * v, 'square');
      case 'boom':
        this.hiss(220, 1.6, 1.4 * v, 'lowpass');
        return this.tone(85, 25, 0.9, 1 * v);
      case 'bow':
        this.tone(330, 110, 0.15, 0.18 * v, 'triangle');
        return this.hiss(2200, 0.18, 0.1 * v);
      case 'pick':
        return this.tone(620, 900, 0.07, 0.08 * v, 'triangle');
      case 'craft':
        this.tone(520, 520, 0.07, 0.1 * v, 'triangle');
        return this.tone(780, 780, 0.12, 0.1 * v, 'triangle', 0.08);
      case 'build':
        for (const d of [0, 0.11]) this.tone(230, 110, 0.07, 0.35 * v, 'triangle', d);
        return this.hiss(1000, 0.06, 0.3 * v);
      case 'door':
        this.tone(260, 190, 0.22, 0.07 * v, 'sawtooth');
        return this.tone(110, 60, 0.12, 0.3 * v, 'sine', 0.2);
      case 'hurt':
        this.tone(210, 120, 0.16, 0.25 * v, 'sawtooth');
        return this.hiss(500, 0.1, 0.3 * v, 'lowpass');
      case 'mark':
        return this.tone(1500, 1250, 0.05, 0.12 * v, 'square');
      case 'reload':
        for (const d of [0, 0.25, 0.5]) this.hiss(2600, 0.04, 0.25 * v, 'bandpass', d, 4);
        return;
      case 'eat':
        for (const d of [0, 0.14, 0.27]) this.hiss(900, 0.07, 0.2 * v, 'bandpass', d);
        return;
      case 'fall':
        this.hiss(300, 1.2, 0.35 * v, 'lowpass', 0.5);
        return this.tone(80, 35, 0.4, 0.5 * v, 'sine', 1);
      case 'denied':
        return this.tone(210, 160, 0.12, 0.1 * v, 'square');
      case 'beep':
        return this.tone(1150, 1150, 0.06, 0.12 * v, 'square');
    }
  }
}
