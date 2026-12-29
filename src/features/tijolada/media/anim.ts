/** Contas de animação, sem three.js: molas, curvas e poses por tempo. */

const STEP = 1 / 120;

/** Mola com amortecimento. Anda em passos curtos: igual em 30, 60 ou 144 quadros por segundo. */
export class Spring {
  v = 0;
  constructor(
    private readonly stiffness: number,
    private readonly damping: number,
    public x = 0,
  ) {}

  to(target: number, dt: number): number {
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) {
      const h = Math.min(left, STEP);
      this.v += ((target - this.x) * this.stiffness - this.v * this.damping) * h;
      this.x += this.v * h;
    }
    return this.x;
  }

  hit(speed: number): void {
    this.v += speed;
  }

  set(x: number): void {
    this.x = x;
    this.v = 0;
  }
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** De 0 a 1 entre `a` e `b`, com começo e fim suaves. */
export function smooth(a: number, b: number, v: number): number {
  const k = clamp((v - a) / (b - a), 0, 1);
  return k * k * (3 - 2 * k);
}

/** Aproximação exponencial que não depende da taxa de quadros. */
export const follow = (from: number, to: number, speed: number, dt: number) => to + (from - to) * Math.exp(-speed * dt);

export interface ReloadPose {
  /** Arma inclinada para o lado do pente. */
  tilt: number;
  /** Mão esquerda: 0 no guarda-mão, 1 no pente. */
  hand: number;
  /** Pente: 0 encaixado, 1 fora de vista. */
  mag: number;
  /** Ferrolho puxado para trás. */
  bolt: number;
}

/** Recarga de 0 a 1: inclina, tira o pente, encaixa outro e puxa o ferrolho. */
export function reloadPose(k: number): ReloadPose {
  return {
    tilt: smooth(0, 0.14, k) * (1 - smooth(0.84, 1, k)),
    hand: smooth(0.06, 0.18, k) * (1 - smooth(0.64, 0.78, k)),
    mag: smooth(0.2, 0.36, k) - smooth(0.44, 0.6, k),
    bolt: smooth(0.68, 0.76, k) - smooth(0.8, 0.85, k),
  };
}

/** Pé numa passada: no apoio vai para trás no chão, no resto volta pelo ar. */
export function footAt(phase: number, reach: number, lift: number): { along: number; up: number } {
  return {
    along: Math.cos(phase) * reach,
    up: Math.max(0, -Math.sin(phase)) * lift,
  };
}

export type V3 = [number, number, number];

/** Junta do meio (cotovelo ou joelho) de um membro de dois ossos. `pole` diz para que lado ela dobra. */
export function bend(from: V3, to: V3, a: number, b: number, pole: V3): { mid: V3; end: V3 } {
  let d: V3 = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const raw = Math.hypot(...d) || 1e-6;
  const len = clamp(raw, Math.abs(a - b) + 0.01, a + b - 0.002);
  d = [d[0] / raw, d[1] / raw, d[2] / raw];
  const along = (a * a - b * b + len * len) / (2 * len);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  const dot = pole[0] * d[0] + pole[1] * d[1] + pole[2] * d[2];
  const p: V3 = [pole[0] - d[0] * dot, pole[1] - d[1] * dot, pole[2] - d[2] * dot];
  const pl = Math.hypot(...p) || 1;
  return {
    mid: [from[0] + d[0] * along + (p[0] / pl) * out, from[1] + d[1] * along + (p[1] / pl) * out, from[2] + d[2] * along + (p[2] / pl) * out],
    end: [from[0] + d[0] * len, from[1] + d[1] * len, from[2] + d[2] * len],
  };
}
