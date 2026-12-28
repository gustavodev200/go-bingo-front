// Batida e efeitos sintetizados na hora (WebAudio): nenhum arquivo de áudio, nenhuma melodia pronta.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextAt = 0;
let tempo = 0.2;
/** Último toque de cada som: muita gente batendo junto não vira ruído. */
const last = new Map<string, number>();

const read = (key: string) => {
  try {
    return localStorage.getItem(key) !== '0';
  } catch {
    return true;
  }
};
export const audioPrefs = {
  sound: typeof window === 'undefined' ? true : read('peleja.sound'),
  music: typeof window === 'undefined' ? true : read('peleja.music'),
};
export function setAudioPref(key: 'sound' | 'music', on: boolean) {
  audioPrefs[key] = on;
  try {
    localStorage.setItem(`peleja.${key}`, on ? '1' : '0');
  } catch {
    /* armazenamento bloqueado */
  }
  if (key === 'music' && !on) stopMusic();
}

/** Precisa rodar dentro de um toque (exigência do iOS). */
export function unlockAudio() {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') void ctx.resume();
}

function tone(freq: number, dur: number, vol: number, type: OscillatorType = 'triangle', at = 0, slide = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function hiss(dur: number, vol: number, freq: number, at = 0, type: BiquadFilterType = 'bandpass') {
  if (!ctx || !master || !noise) return;
  const t = ctx.currentTime + at;
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = noise;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur);
}

/** Corda dedilhada, como alaúde. */
function pluck(freq: number, vol: number, at: number, dur = 0.5) {
  tone(freq, dur, vol, 'triangle', at);
  tone(freq * 2, dur * 0.45, vol * 0.35, 'sawtooth', at);
}
/** Tambores de guerra em seis, bordão grave e alaúde que passeia pelo modo dórico, sorteado na hora. */
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12];
const note = (degree: number, base = 146.8) => base * 2 ** (DORIAN[degree] / 12);
export function startMusic(fast = false) {
  tempo = fast ? 0.15 : 0.2;
  if (timer || !ctx || !audioPrefs.music) return;
  nextAt = ctx.currentTime + 0.05;
  step = 0;
  let walk = 4;
  timer = setInterval(() => {
    if (!ctx || document.hidden) return;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.03;
    while (nextAt < ctx.currentTime + 0.25) {
      const at = nextAt - ctx.currentTime;
      const s = step % 12;
      if (s === 0 || s === 6) tone(74, 0.34, 0.34, 'sine', at, -34);
      if (s === 4 || s === 9 || s === 10) tone(112, 0.16, 0.14, 'sine', at, -40);
      if (s % 3 === 0) hiss(0.05, 0.035, 5200, at, 'highpass');
      if (step % 24 === 0) for (const k of [0.5, 0.75]) tone(146.8 * k, tempo * 23, 0.03, 'sawtooth', at);
      if (s % 2 === 0 || Math.random() < 0.3) {
        walk = Math.max(0, Math.min(7, walk + Math.floor(Math.random() * 5) - 2));
        pluck(note(s === 0 ? [0, 4, 7][Math.floor(Math.random() * 3)] : walk, 293.7), 0.05, at);
      }
      nextAt += tempo;
      step++;
    }
  }, 100);
}
export function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
}

export type PelejaSfx =
  | 'tap' | 'card' | 'drop' | 'boom' | 'spell' | 'tower' | 'yard' | 'win' | 'lose' | 'error' | 'open' | 'fresh' | 'coin' | 'emote' | 'count'
  | 'blade' | 'heavy' | 'claw' | 'thud' | 'bow' | 'cast' | 'zap' | 'fire' | 'ice' | 'thunder' | 'holy' | 'roots' | 'undead' | 'fall' | 'crash'; // prettier-ignore
/** Sons de combate que se repetem muito, com o intervalo mínimo (ms). */
const GAP: Partial<Record<PelejaSfx, number>> = { blade: 70, heavy: 90, claw: 80, thud: 70, bow: 80, cast: 90, zap: 90, fire: 90, ice: 110, fall: 90, boom: 60 };
export function sfx(name: PelejaSfx) {
  if (!ctx || !audioPrefs.sound) return;
  const gap = GAP[name];
  if (gap) {
    const now = performance.now();
    if (now - (last.get(name) ?? -999) < gap) return;
    last.set(name, now);
  }
  const run = (fs: number[], gap: number, vol = 0.18, type: OscillatorType = 'triangle') => fs.forEach((f, i) => tone(f, gap * 2.2, vol, type, i * gap));
  switch (name) {
    case 'tap':
      return hiss(0.04, 0.16, 2400);
    case 'card':
      return hiss(0.09, 0.2, 3400);
    case 'drop':
      hiss(0.12, 0.2, 700);
      return tone(170, 0.16, 0.28, 'sine', 0, -80);
    case 'blade': {
      // Aço: dois parciais desafinados e curtos.
      const f = 1500 + Math.random() * 900;
      hiss(0.05, 0.06, 5200, 0, 'highpass');
      tone(f, 0.09, 0.035, 'square', 0, -300);
      return tone(f * 1.51, 0.12, 0.025, 'triangle');
    }
    case 'heavy':
      hiss(0.12, 0.16, 500);
      return tone(110, 0.18, 0.24, 'sine', 0, -60);
    case 'claw':
      return hiss(0.08, 0.13, 2600 + Math.random() * 900);
    case 'thud':
      hiss(0.03, 0.08, 1900);
      return tone(190, 0.06, 0.08, 'sine', 0, -80);
    case 'bow':
      hiss(0.07, 0.05, 3600);
      return tone(330, 0.08, 0.05, 'triangle', 0, -190);
    case 'cast':
      return tone(520, 0.14, 0.05, 'sine', 0, 420);
    case 'zap':
      return tone(980, 0.12, 0.05, 'sawtooth', 0, -700);
    case 'fire':
      hiss(0.28, 0.2, 700);
      return tone(130, 0.2, 0.12, 'sine', 0, -70);
    case 'ice':
      return run([1760, 2350, 2960], 0.035, 0.05, 'sine');
    case 'thunder':
      hiss(0.4, 0.4, 900);
      return tone(70, 0.5, 0.35, 'sawtooth', 0.04, -35);
    case 'holy':
      return run([523, 659, 784, 1047, 1319], 0.07, 0.11, 'sine');
    case 'roots':
      hiss(0.35, 0.28, 240);
      return tone(65, 0.4, 0.2, 'sawtooth', 0, 40);
    case 'undead':
      tone(110, 0.8, 0.14, 'sawtooth', 0, -50);
      return run([220, 262, 311], 0.12, 0.09, 'sine');
    case 'fall':
      return tone(240, 0.18, 0.06, 'triangle', 0, -160);
    case 'crash':
      hiss(0.35, 0.34, 380);
      return tone(90, 0.3, 0.22, 'sine', 0, -50);
    case 'boom':
      hiss(0.35, 0.4, 420);
      return tone(100, 0.35, 0.3, 'sine', 0, -60);
    case 'spell':
      return tone(320, 0.35, 0.12, 'triangle', 0, 700);
    case 'tower':
      hiss(0.4, 0.5, 300);
      tone(80, 0.6, 0.4, 'sine', 0, -40);
      return run([294, 440, 587], 0.11, 0.12, 'sawtooth');
    case 'yard':
      return run([523, 659, 784], 0.07, 0.13);
    case 'win':
      return run([294, 440, 587, 440, 587, 698, 880], 0.14, 0.18);
    case 'lose':
      return run([349, 294, 262, 220, 147], 0.22, 0.17);
    case 'error':
      return run([200, 150], 0.08, 0.16, 'square');
    case 'open':
      return hiss(0.3, 0.35, 2600);
    case 'fresh':
      return run([659, 880, 1175, 1568], 0.08, 0.18);
    case 'coin':
      return run([1175, 1568], 0.06, 0.12);
    case 'emote':
      return tone(620, 0.12, 0.12, 'sine', 0, 300);
    case 'count':
      return tone(440, 0.12, 0.2, 'square');
  }
}
