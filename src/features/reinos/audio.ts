// Sons e ambiente sintetizados na hora (WebAudio); nenhum arquivo de áudio.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ambient: ReturnType<typeof setInterval> | null = null;
let lastHit = 0;

const read = (key: string) => {
  try {
    return localStorage.getItem(key) !== '0';
  } catch {
    return true;
  }
};
export const audioPrefs = {
  sound: typeof window === 'undefined' ? true : read('reinos.sound'),
  music: typeof window === 'undefined' ? true : read('reinos.music'),
};
export function setAudioPref(key: 'sound' | 'music', on: boolean) {
  audioPrefs[key] = on;
  try {
    localStorage.setItem(`reinos.${key}`, on ? '1' : '0');
  } catch {
    /* armazenamento bloqueado */
  }
  if (key === 'music') {
    if (on) startAmbient();
    else stopAmbient();
  }
}

/** Precisa rodar dentro de um toque (exigência do iOS). */
export function unlockAudio() {
  if (!ctx) {
    if (typeof AudioContext === 'undefined') return;
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
    startAmbient();
  }
  if (ctx.state !== 'running') void ctx.resume();
}

function note(freq: number, dur: number, vol = 0.2, type: OscillatorType = 'triangle', at = 0, slide = 0) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Marimba distante: notas sorteadas numa escala pentatônica, nunca a mesma melodia. */
function startAmbient() {
  if (!ctx || ambient || !audioPrefs.music) return;
  const scale = [196, 220, 261.6, 293.7, 329.6, 392, 440];
  ambient = setInterval(() => {
    if (document.hidden) return;
    const f = scale[Math.floor(Math.random() * scale.length)];
    note(f, 1.4, 0.05, 'sine');
    if (Math.random() < 0.35) note(f * 1.5, 1.1, 0.03, 'sine', 0.22);
    if (Math.random() < 0.12) [0, 0.09, 0.18].forEach((d) => note(2100 + Math.random() * 500, 0.07, 0.02, 'sine', 1 + d, 400));
  }, 900);
}
export function stopAmbient() {
  if (ambient) clearInterval(ambient);
  ambient = null;
}

export type ReinosSfx = 'tap' | 'build' | 'coin' | 'deploy' | 'hit' | 'crash' | 'star' | 'win' | 'lose' | 'spell' | 'error' | 'done';
export function sfx(name: ReinosSfx) {
  if (!ctx || !audioPrefs.sound) return;
  const run = (fs: number[], step: number, vol = 0.18) => fs.forEach((f, i) => note(f, step * 2, vol, 'triangle', i * step));
  switch (name) {
    case 'tap':
      return note(520, 0.06, 0.1);
    case 'build':
      return [0, 0.12, 0.24].forEach((d) => note(180, 0.08, 0.25, 'square', d, -60));
    case 'coin':
      return run([880, 1175, 1568], 0.05, 0.12);
    case 'deploy':
      return note(300, 0.09, 0.16, 'triangle', 0, 220);
    case 'hit': {
      const now = performance.now();
      if (now - lastHit < 70) return;
      lastHit = now;
      return note(140 + Math.random() * 60, 0.05, 0.07, 'square', 0, -50);
    }
    case 'crash':
      note(110, 0.35, 0.3, 'sawtooth', 0, -70);
      return note(70, 0.4, 0.3, 'square', 0.03, -30);
    case 'star':
      return run([659, 880, 1319], 0.09, 0.22);
    case 'win':
      return run([392, 494, 587, 784, 988], 0.13, 0.22);
    case 'lose':
      return run([392, 330, 262, 196], 0.18, 0.2);
    case 'spell':
      return note(240, 0.5, 0.2, 'sine', 0, 900);
    case 'error':
      return run([220, 165], 0.09, 0.16);
    case 'done':
      return run([523, 784], 0.1, 0.18);
  }
}
