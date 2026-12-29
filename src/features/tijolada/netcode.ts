import {
  TIJO_TICK_MS,
  TijoFlag,
  tijoArm,
  tijoMove,
  tijoUnpack,
  type TijoAction,
  type TijoBody,
  type TijoCommand,
  type TijoFrame,
  type TijoFrameMessage,
  type TijoFramePlayer,
  type TijoMe,
} from '@/contracts';
import type { TijoAnnouncement } from './connection';

const MAX_PENDING = 90;
/** Diferença maior que isto não é corrigida aos poucos: teleporta. */
const SNAP = 1.5;

/**
 * Previsão do meu boneco: cada comando vale na hora, com o código do servidor; cada quadro volta ao estado
 * oficial e repete os comandos ainda não confirmados. O que sobra de diferença some aos poucos.
 */
export class Predictor {
  body: TijoBody | null = null;
  /** Posição no passo anterior, para desenhar entre dois passos. */
  prev = { x: 0, y: 0, z: 0 };
  private pending: TijoCommand[] = [];
  private seq = 0;
  private err = { x: 0, y: 0, z: 0 };

  get waiting(): number {
    return this.pending.length;
  }

  reconcile(me: TijoMe, frozen: boolean): void {
    const base = tijoUnpack(me.b);
    this.pending = this.pending.filter((c) => c.s > me.seq);
    if (me.dead > 0 || !this.body) {
      this.place(base);
      return;
    }
    for (const c of this.pending) {
      tijoMove(base, c, frozen);
      tijoArm(base, c, frozen);
    }
    const d = { x: this.body.x - base.x, y: this.body.y - base.y, z: this.body.z - base.z };
    if (Math.hypot(d.x, d.y, d.z) > SNAP) {
      this.place(base);
      return;
    }
    for (const k of ['x', 'y', 'z'] as const) {
      this.err[k] += d[k];
      this.prev[k] -= d[k];
    }
    this.body = base;
  }

  private place(b: TijoBody): void {
    this.body = b;
    this.prev = { x: b.x, y: b.y, z: b.z };
    this.err = { x: 0, y: 0, z: 0 };
  }

  /** Um passo do cliente: devolve o comando numerado e o que aconteceu na arma. */
  step(c: Omit<TijoCommand, 's'>, frozen: boolean): { cmd: TijoCommand; actions: TijoAction[] } | null {
    const b = this.body;
    if (!b) return null;
    const cmd = { ...c, s: ++this.seq };
    this.pending.push(cmd);
    if (this.pending.length > MAX_PENDING) this.pending.shift();
    this.prev = { x: b.x, y: b.y, z: b.z };
    tijoMove(b, cmd, frozen);
    return { cmd, actions: tijoArm(b, cmd, frozen) };
  }

  /** Onde desenhar agora; `k` = fração do passo corrente, `dt` em segundos. */
  view(k: number, dt: number): { x: number; y: number; z: number } | null {
    const b = this.body;
    if (!b) return null;
    const decay = Math.exp(-dt * 14);
    const at = (a: 'x' | 'y' | 'z') => {
      this.err[a] *= decay;
      return this.prev[a] + (b[a] - this.prev[a]) * k + this.err[a];
    };
    return { x: at('x'), y: at('y'), z: at('z') };
  }
}

export interface Actor {
  seat: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouch: number;
  /** Metros por segundo no chão. */
  speed: number;
  alive: boolean;
  flags: number;
  held: number;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const turn = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** Quadros recebidos: desenha os outros um pouco no passado, interpolando entre dois quadros. */
export class Timeline {
  private frames: TijoFrame[] = [];
  /** Relógio local menos relógio do servidor, no melhor caso de atraso. */
  private offset = NaN;
  private jitter = 0;

  get latest(): TijoFrame | null {
    return this.frames.at(-1) ?? null;
  }

  push(f: TijoFrame, now: number): void {
    const last = this.latest;
    if (last && f.tick <= last.tick) {
      // Partida nova na mesma sala: a contagem recomeça.
      if (f.tick > last.tick - 60) return;
      this.frames = [];
      this.offset = NaN;
    }
    this.frames.push(f);
    if (this.frames.length > 24) this.frames.shift();
    const sample = now - f.tick * TIJO_TICK_MS;
    if (!(sample > this.offset)) this.offset = sample;
    else {
      this.jitter = Math.max(sample - this.offset, this.jitter * 0.98);
      this.offset += (sample - this.offset) * 0.01;
    }
  }

  /** Tick (com fração) que está sendo desenhado; vai no comando para o servidor conferir os tiros. */
  tickAt(now: number): number {
    const last = this.latest;
    if (!last) return 0;
    const delay = 1.6 + Math.min(3, this.jitter / TIJO_TICK_MS);
    return Math.max(0, Math.min(last.tick, (now - this.offset) / TIJO_TICK_MS - delay));
  }

  actors(tick: number): Actor[] {
    const i = this.frames.findIndex((f) => f.tick >= tick);
    const b = this.frames[i];
    if (!b) return [];
    const a = this.frames[i - 1] ?? b;
    const k = a === b ? 1 : (tick - a.tick) / (b.tick - a.tick);
    return b.p.map((p) => blend(a.p.find((o) => o[0] === p[0]) ?? p, p, k, b.tick - a.tick || 1));
  }
}

function blend(a: TijoFramePlayer, b: TijoFramePlayer, k: number, ticks: number): Actor {
  // Renasceu ou morreu entre os dois quadros: não desliza pelo mapa.
  const jump = Math.hypot(b[1] - a[1], b[3] - a[3]) > 250 || (a[7] & TijoFlag.ALIVE) !== (b[7] & TijoFlag.ALIVE);
  const from = jump ? b : a;
  return {
    seat: b[0],
    x: lerp(from[1], b[1], k) / 100,
    y: lerp(from[2], b[2], k) / 100,
    z: lerp(from[3], b[3], k) / 100,
    yaw: turn(from[4] / 1000, b[4] / 1000, k),
    pitch: lerp(from[5], b[5], k) / 1000,
    crouch: lerp(from[6], b[6], k) / 100,
    speed: (Math.hypot(b[1] - from[1], b[3] - from[3]) / 100 / ticks) * (1000 / TIJO_TICK_MS),
    alive: (b[7] & TijoFlag.ALIVE) !== 0,
    flags: b[7],
    held: b[8],
  };
}

/** Leva quadros e anúncios do socket ao jogo sem passar pelo estado do React. */
export class FrameBus {
  latest: TijoFrameMessage | null = null;
  private readonly ears = new Set<(m: TijoAnnouncement) => void>();
  announce(m: TijoAnnouncement): void {
    // Partida nova: o último quadro da anterior não vale mais.
    if (m.event === 'tijolada:match_started') this.latest = null;
    for (const fn of this.ears) fn(m);
  }
  onAnnounce(fn: (m: TijoAnnouncement) => void): () => void {
    this.ears.add(fn);
    return () => this.ears.delete(fn);
  }
  private readonly subs = new Set<(f: TijoFrameMessage) => void>();
  push(f: TijoFrameMessage): void {
    this.latest = f;
    for (const fn of this.subs) fn(f);
  }
  subscribe(fn: (f: TijoFrameMessage) => void): () => void {
    this.subs.add(fn);
    return () => this.subs.delete(fn);
  }
}
