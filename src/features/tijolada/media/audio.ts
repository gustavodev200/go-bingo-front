import { TIJO_WEAPONS } from '@/contracts';

// Sintetizador mínimo em WebAudio: tiros, passos, explosões. Sem arquivos de áudio.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let noiseBuf: AudioBuffer | null = null;

const VOLUME = 0.55;
const MUTE_KEY = 'tijolada.muted';
try {
  muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1';
} catch {
  /* storage bloqueado */
}

/** Precisa rodar dentro de um gesto do usuário (iOS). */
export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    const limiter = ctx.createDynamicsCompressor();
    master.connect(limiter).connect(ctx.destination);
  }
  if (ctx.state !== 'running') void ctx.resume();
}

export const isMuted = () => muted;

export function toggleMute(): boolean {
  muted = !muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* storage bloqueado */
  }
  if (master) master.gain.value = muted ? 0 : VOLUME;
  return muted;
}

/** De onde vem o som: volume pela distância e lado do ouvido. */
export interface Place {
  gain: number;
  pan: number;
}
const HERE: Place = { gain: 1, pan: 0 };

export function placeOf(x: number, z: number, me: { x: number; z: number; yaw: number }, reach = 34): Place {
  const dx = x - me.x;
  const dz = z - me.z;
  const d = Math.hypot(dx, dz);
  const right = d < 0.5 ? 0 : (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / d;
  return { gain: Math.max(0, 1 - d / reach) ** 1.6, pan: right * 0.75 };
}

function out(at: Place): AudioNode {
  if (!at.pan || !ctx!.createStereoPanner) return master!;
  const p = ctx!.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, at.pan));
  p.connect(master!);
  return p;
}

function tone(freq: number, dur: number, at: Place, { type = 'sine' as OscillatorType, vol = 0.3, delay = 0, slide = 0 } = {}): void {
  const t = ctx!.currentTime + delay;
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * at.gain), t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out(at));
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, at: Place, { vol = 0.4, delay = 0, freq = 900, sweep = 200, q = 0.7 } = {}): void {
  if (!noiseBuf) {
    noiseBuf = ctx!.createBuffer(1, ctx!.sampleRate * 2, ctx!.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ctx!.currentTime + delay;
  const src = ctx!.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx!.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(40, sweep), t + dur);
  const g = ctx!.createGain();
  g.gain.setValueAtTime(Math.max(0.0002, vol * at.gain), t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(out(at));
  src.start(t, Math.random());
  src.stop(t + dur);
}

/** [duração, frequência, grave, volume] por tipo de arma. */
const GUN: Record<string, [number, number, number, number]> = {
  pistol: [0.13, 1900, 190, 0.5],
  smg: [0.1, 2300, 210, 0.42],
  shotgun: [0.3, 1000, 105, 0.8],
  rifle: [0.17, 1500, 140, 0.6],
  sniper: [0.42, 1100, 85, 0.9],
  heavy: [0.15, 1300, 125, 0.6],
};

export type Sfx = 'step' | 'reload' | 'empty' | 'draw' | 'throw' | 'hit' | 'head' | 'kill' | 'hurt' | 'boom' | 'flash' | 'smoke' | 'buy' | 'deny' | 'whistle' | 'end' | 'spawn' | 'die' | 'beep';

export function shotSound(weapon: number, at: Place = HERE): void {
  if (!ctx || !master || muted || at.gain < 0.02) return;
  const w = TIJO_WEAPONS[weapon];
  const g = GUN[w?.kind];
  if (!g) return noise(0.12, at, { vol: 0.25, freq: 2600, sweep: 700, q: 1.4 });
  const [dur, freq, low, vol] = g;
  // Mais dano, som mais grave: dá para reconhecer a arma de ouvido.
  const k = 1 - Math.min(0.3, w.dmg / 400);
  noise(dur, at, { vol, freq: freq * k, sweep: freq * 0.16 });
  tone(low * k, dur * 0.8, at, { type: 'triangle', vol: vol * 0.9, slide: -low * 0.7 });
}

export function sfx(name: Sfx, at: Place = HERE): void {
  if (!ctx || !master || muted || at.gain < 0.02) return;
  switch (name) {
    case 'step':
      return noise(0.05, at, { vol: 0.22, freq: 420, sweep: 160 });
    case 'reload':
      for (const [delay, freq] of [[0, 1500], [0.35, 900], [0.75, 2000]]) noise(0.05, at, { vol: 0.2, delay, freq, sweep: 500, q: 3 }); // prettier-ignore
      return;
    case 'empty':
      return noise(0.03, at, { vol: 0.2, freq: 3000, sweep: 1800, q: 4 });
    case 'draw':
      return noise(0.07, at, { vol: 0.12, freq: 1200, sweep: 2400, q: 2 });
    case 'throw':
      return noise(0.16, at, { vol: 0.18, freq: 500, sweep: 1500 });
    case 'hit':
      return tone(1250, 0.05, at, { type: 'square', vol: 0.1 });
    case 'head':
      tone(1900, 0.06, at, { type: 'square', vol: 0.12 });
      return tone(2500, 0.1, at, { type: 'triangle', vol: 0.14, delay: 0.03 });
    case 'kill':
      tone(740, 0.08, at, { type: 'square', vol: 0.11 });
      return tone(1110, 0.16, at, { type: 'square', vol: 0.11, delay: 0.07 });
    case 'hurt':
      return tone(190, 0.12, at, { type: 'sawtooth', vol: 0.22, slide: -90 });
    case 'boom':
      noise(0.9, at, { vol: 1, freq: 700, sweep: 60 });
      return tone(80, 0.6, at, { vol: 0.9, slide: -50 });
    case 'flash':
      noise(0.3, at, { vol: 0.7, freq: 3800, sweep: 900 });
      return tone(3100, 0.9, at, { vol: 0.08 });
    case 'smoke':
      return noise(1.1, at, { vol: 0.3, freq: 2600, sweep: 1400, q: 0.5 });
    case 'buy':
      tone(880, 0.06, at, { type: 'triangle', vol: 0.2 });
      return tone(1320, 0.1, at, { type: 'triangle', vol: 0.2, delay: 0.06 });
    case 'deny':
      return tone(170, 0.14, at, { type: 'square', vol: 0.1 });
    case 'whistle':
      tone(660, 0.12, at, { type: 'square', vol: 0.12 });
      return tone(990, 0.3, at, { type: 'square', vol: 0.12, delay: 0.12 });
    case 'end':
      for (const [i, f] of [523, 659, 784, 1046].entries()) tone(f, 0.24, at, { type: 'square', vol: 0.11, delay: i * 0.14 });
      return;
    case 'spawn':
      return tone(420, 0.18, at, { type: 'triangle', vol: 0.2, slide: 420 });
    case 'die':
      for (let i = 0; i < 6; i++) noise(0.05, at, { vol: 0.3, delay: i * 0.06 + Math.random() * 0.03, freq: 1400 + Math.random() * 1400, sweep: 700, q: 4 });
      return;
    case 'beep':
      return tone(880, 0.09, at, { type: 'square', vol: 0.08 });
  }
}
