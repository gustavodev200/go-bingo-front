// Batida e efeitos sintetizados na hora (WebAudio): nenhum arquivo de áudio, nenhuma melodia pronta.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let step = 0;
let nextAt = 0;
let tempo = 0.2;
let lastHit = 0;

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

/** Zabumba e triângulo em compasso de baião; a sanfona só segura acordes sorteados. */
export function startMusic(fast = false) {
  tempo = fast ? 0.145 : 0.185;
  if (timer || !ctx || !audioPrefs.music) return;
  nextAt = ctx.currentTime + 0.05;
  step = 0;
  timer = setInterval(() => {
    if (!ctx || document.hidden) return;
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.03;
    while (nextAt < ctx.currentTime + 0.25) {
      const at = nextAt - ctx.currentTime;
      const s = step % 8;
      if (s === 0 || s === 3) tone(92, 0.24, 0.3, 'sine', at, -45);
      if (s === 6) hiss(0.05, 0.1, 1700, at);
      hiss(s % 2 ? 0.03 : 0.09, s % 2 ? 0.03 : 0.05, 7500, at, 'highpass');
      if (step % 16 === 0) {
        const roots = [196, 220, 261.6, 174.6];
        const r = roots[Math.floor(Math.random() * roots.length)];
        for (const k of [1, 1.25, 1.5]) tone(r * k, tempo * 13, 0.018, 'sawtooth', at);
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

export type PelejaSfx = 'tap' | 'card' | 'drop' | 'hit' | 'boom' | 'spell' | 'tower' | 'yard' | 'win' | 'lose' | 'error' | 'open' | 'fresh' | 'coin' | 'emote' | 'count';
export function sfx(name: PelejaSfx) {
  if (!ctx || !audioPrefs.sound) return;
  const run = (fs: number[], gap: number, vol = 0.18, type: OscillatorType = 'triangle') => fs.forEach((f, i) => tone(f, gap * 2.2, vol, type, i * gap));
  switch (name) {
    case 'tap':
      return hiss(0.04, 0.16, 2400);
    case 'card':
      return hiss(0.09, 0.2, 3400);
    case 'drop':
      hiss(0.12, 0.2, 700);
      return tone(170, 0.16, 0.28, 'sine', 0, -80);
    case 'hit': {
      const now = performance.now();
      if (now - lastHit < 75) return;
      lastHit = now;
      return tone(150 + Math.random() * 90, 0.05, 0.07, 'square', 0, -60);
    }
    case 'boom':
      hiss(0.35, 0.4, 420);
      return tone(100, 0.35, 0.3, 'sine', 0, -60);
    case 'spell':
      return tone(320, 0.35, 0.12, 'triangle', 0, 700);
    case 'tower':
      hiss(0.4, 0.5, 300);
      tone(80, 0.6, 0.4, 'sine', 0, -40);
      return run([392, 523, 659], 0.1, 0.14, 'sawtooth');
    case 'yard':
      return run([523, 659, 784], 0.07, 0.13);
    case 'win':
      return run([392, 523, 659, 784, 1047, 784, 1047], 0.13, 0.2);
    case 'lose':
      return run([392, 349, 294, 220], 0.2, 0.18);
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
