export type ArenaSfx =
  | 'titan_attack'
  | 'blaster_attack'
  | 'spark_attack'
  | 'bard_attack'
  | 'hit'
  | 'wall_break'
  | 'kill'
  | 'super_leap'
  | 'super_land'
  | 'super_blast'
  | 'turret_deploy'
  | 'heal'
  | 'cube_taken'
  | 'ball_kick'
  | 'super_kick'
  | 'goal'
  | 'countdown'
  | 'go'
  | 'win'
  | 'lose';

const MUTE_KEY = 'arena-brawl.muted';

type AudioContextCtor = typeof AudioContext;

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;
let mutedCache: boolean | null = null;

function readMuted(): boolean {
  if (mutedCache !== null) return mutedCache;
  try {
    if (typeof window === 'undefined') return false;
    mutedCache = window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    mutedCache = false;
  }
  return mutedCache;
}

function getContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function ensureContext(): AudioContext | null {
  const Ctor = getContextCtor();
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.6));
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buf;
  return buf;
}

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  duration: number,
  gainPeak: number,
  delay = 0,
): void {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playNoise(
  ctx: AudioContext,
  filterType: BiquadFilterType,
  startFreq: number,
  endFreq: number,
  q: number,
  duration: number,
  gainPeak: number,
  delay = 0,
): void {
  const now = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  filter.Q.setValueAtTime(q, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now);
  src.stop(now + duration + 0.03);
}

export function isMuted(): boolean {
  return readMuted();
}

export function toggleMute(): boolean {
  const next = !readMuted();
  mutedCache = next;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    }
  } catch {
    // Modo privado ou localStorage indisponível.
  }
  return next;
}

export function unlockAudio(): void {
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Silenciosamente ignorado caso o navegador ainda bloqueie.
    });
  }
}

export function playSfx(kind: ArenaSfx): void {
  if (readMuted()) return;
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {
      // Sem gesto do usuário ainda.
    });
  }

  try {
    switch (kind) {
      case 'titan_attack':
        playNoise(ctx, 'lowpass', 650, 140, 2.2, 0.14, 0.18);
        playTone(ctx, 'triangle', 165, 58, 0.14, 0.22);
        break;

      case 'blaster_attack':
        playNoise(ctx, 'bandpass', 1800, 320, 1.0, 0.13, 0.22);
        playTone(ctx, 'sawtooth', 220, 68, 0.09, 0.11);
        break;

      case 'spark_attack':
        playTone(ctx, 'sawtooth', 980, 340, 0.11, 0.09);
        playTone(ctx, 'sine', 1650, 620, 0.09, 0.08, 0.015);
        break;

      case 'bard_attack':
        playTone(ctx, 'triangle', 392, 523.25, 0.18, 0.11);
        playTone(ctx, 'sine', 587.33, 783.99, 0.2, 0.08, 0.02);
        break;

      case 'hit':
        playTone(ctx, 'square', 240, 85, 0.06, 0.075);
        playNoise(ctx, 'highpass', 1200, 400, 0.8, 0.05, 0.07);
        break;

      case 'wall_break':
        playNoise(ctx, 'bandpass', 900, 180, 1.2, 0.24, 0.24);
        playTone(ctx, 'triangle', 140, 42, 0.22, 0.2);
        playTone(ctx, 'square', 190, 65, 0.1, 0.08, 0.04);
        break;

      case 'kill':
        playTone(ctx, 'sawtooth', 320, 160, 0.12, 0.11);
        playTone(ctx, 'triangle', 523.25, 783.99, 0.18, 0.14, 0.06);
        playTone(ctx, 'sine', 783.99, 1046.5, 0.24, 0.12, 0.13);
        break;

      case 'super_leap':
        playTone(ctx, 'sine', 180, 620, 0.28, 0.15);
        playNoise(ctx, 'bandpass', 400, 1600, 1.5, 0.22, 0.1);
        break;

      case 'super_land':
        playTone(ctx, 'sine', 130, 32, 0.34, 0.3);
        playNoise(ctx, 'lowpass', 950, 90, 1.4, 0.32, 0.28);
        playTone(ctx, 'sawtooth', 160, 48, 0.18, 0.12);
        break;

      case 'super_blast':
        playNoise(ctx, 'lowpass', 2400, 160, 0.9, 0.28, 0.3);
        playTone(ctx, 'sawtooth', 195, 42, 0.25, 0.2);
        playTone(ctx, 'square', 380, 90, 0.12, 0.1, 0.02);
        break;

      case 'turret_deploy':
        playTone(ctx, 'square', 280, 190, 0.08, 0.1);
        playTone(ctx, 'triangle', 440, 660, 0.12, 0.12, 0.08);
        playTone(ctx, 'sine', 660, 880, 0.14, 0.1, 0.15);
        break;

      case 'heal':
        playTone(ctx, 'sine', 523.25, 587.33, 0.18, 0.11, 0);
        playTone(ctx, 'sine', 659.25, 783.99, 0.2, 0.1, 0.07);
        playTone(ctx, 'triangle', 1046.5, 1174.66, 0.26, 0.09, 0.14);
        break;

      case 'cube_taken':
        playTone(ctx, 'sine', 784, 1046.5, 0.1, 0.12, 0);
        playTone(ctx, 'triangle', 1046.5, 1568, 0.16, 0.1, 0.06);
        break;

      case 'ball_kick':
        playTone(ctx, 'sine', 210, 72, 0.11, 0.2);
        playNoise(ctx, 'lowpass', 750, 220, 1.5, 0.06, 0.09);
        break;

      case 'super_kick':
        playTone(ctx, 'sine', 280, 58, 0.2, 0.26);
        playTone(ctx, 'sawtooth', 420, 1400, 0.14, 0.08);
        playNoise(ctx, 'bandpass', 1800, 480, 1.0, 0.18, 0.2);
        break;

      case 'goal':
        playTone(ctx, 'triangle', 523.25, 523.25, 0.2, 0.16, 0);
        playTone(ctx, 'triangle', 659.25, 659.25, 0.2, 0.16, 0.1);
        playTone(ctx, 'triangle', 783.99, 783.99, 0.26, 0.18, 0.2);
        playTone(ctx, 'sawtooth', 1046.5, 1046.5, 0.45, 0.11, 0.3);
        playNoise(ctx, 'bandpass', 1200, 2200, 0.8, 0.45, 0.08, 0.15);
        break;

      case 'countdown':
        playTone(ctx, 'sine', 520, 490, 0.12, 0.13);
        break;

      case 'go':
        playTone(ctx, 'triangle', 587.33, 880, 0.24, 0.18);
        playTone(ctx, 'sine', 880, 1174.66, 0.28, 0.14, 0.04);
        break;

      case 'win':
        playTone(ctx, 'triangle', 523.25, 523.25, 0.16, 0.14, 0);
        playTone(ctx, 'triangle', 659.25, 659.25, 0.16, 0.14, 0.11);
        playTone(ctx, 'triangle', 783.99, 783.99, 0.18, 0.15, 0.22);
        playTone(ctx, 'sawtooth', 1046.5, 1046.5, 0.48, 0.12, 0.34);
        break;

      case 'lose':
        playTone(ctx, 'triangle', 392, 349.23, 0.22, 0.13, 0);
        playTone(ctx, 'triangle', 329.63, 293.66, 0.24, 0.13, 0.18);
        playTone(ctx, 'sawtooth', 261.63, 196, 0.42, 0.1, 0.36);
        break;
    }
  } catch {
    // Evita falha se o contexto de áudio estiver em estado inválido.
  }
}
