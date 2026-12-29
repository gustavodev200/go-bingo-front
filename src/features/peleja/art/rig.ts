import { Brush, C, mix, type Pt } from './brush';

/** Instante do corpo: parado, andando ou golpeando; `f` vai de 0 a 1 no ciclo. */
export interface Pose {
  k: 'idle' | 'walk' | 'hit';
  f: number;
}
/** Desenho em pé: chão em y = 0, olhando para a direita, perto de 110 de altura. */
export type Draw = (b: Brush, team: string, p: Pose) => void;
export const TAU = Math.PI * 2;
/** Ângulo contínuo do ciclo: fogo, capa e asas usam sempre. */
export const turn = (p: Pose) => p.f * TAU;

/** No golpe, `f` 0–0,5 arma e 0,5–1 solta: o contato é exatamente no meio. */
interface Key {
  at: number;
  /** Mão da arma, mão de apoio, giro da arma e inclinação do tronco. */
  hand: Pt;
  off: Pt;
  arm: number;
  lean: number;
}
export type Move = 'slash' | 'thrust' | 'smash' | 'bow' | 'cast' | 'throw' | 'claw' | 'spin';
const REST: Record<Move, Omit<Key, 'at'>> = {
  slash: { hand: [23, -42], off: [-14, -40], arm: -1.15, lean: 0 },
  thrust: { hand: [16, -44], off: [-14, -42], arm: -1.2, lean: 0 },
  smash: { hand: [29, -40], off: [12, -38], arm: -0.95, lean: 0 },
  bow: { hand: [4, -46], off: [31, -52], arm: 0, lean: 0 },
  cast: { hand: [24, -46], off: [-15, -40], arm: -1.5, lean: 0 },
  throw: { hand: [18, -44], off: [-16, -42], arm: 0, lean: 0 },
  claw: { hand: [25, -40], off: [-10, -36], arm: 0, lean: 0.16 },
  spin: { hand: [24, -46], off: [-24, -46], arm: -0.5, lean: 0 },
};
const K = (at: number, hand: Pt, off: Pt, arm: number, lean: number): Key => ({
  at,
  hand,
  off,
  arm,
  lean,
});
const MOVES: Record<Move, Key[]> = {
  slash: [K(0.4, [-9, -88], [18, -50], -2.5, -0.2), K(0.55, [37, -52], [-18, -46], 0.4, 0.26), K(0.75, [31, -34], [-16, -42], 0.95, 0.16)],
  thrust: [K(0.4, [-14, -54], [16, -52], -0.06, -0.16), K(0.55, [40, -53], [6, -52], 0, 0.28), K(0.75, [32, -52], [0, -48], 0, 0.18)],
  smash: [K(0.4, [-4, -106], [-8, -100], -2.3, -0.24), K(0.55, [36, -46], [24, -50], 0.12, 0.3), K(0.75, [34, -42], [22, -46], 0.24, 0.24)],
  bow: [K(0.42, [-10, -62], [33, -62], 0, -0.08), K(0.52, [-16, -60], [33, -62], 0, 0.04), K(0.75, [-6, -56], [32, -60], 0, 0.02)],
  cast: [K(0.4, [6, -78], [-24, -62], -1.9, -0.16), K(0.55, [36, -66], [-20, -70], -0.75, 0.2), K(0.75, [32, -60], [-18, -60], -1, 0.12)],
  throw: [K(0.4, [-22, -84], [22, -62], 0, -0.22), K(0.55, [40, -64], [-18, -48], 0, 0.26), K(0.75, [34, -50], [-18, -44], 0, 0.16)],
  claw: [K(0.4, [-4, -84], [14, -46], 0, -0.1), K(0.55, [42, -44], [-14, -44], 0, 0.36), K(0.75, [32, -30], [22, -56], 0, 0.28)],
  spin: [K(0.3, [38, -58], [-38, -58], -0.05, 0), K(0.7, [38, -58], [-38, -58], -0.05, 0)],
}; // prettier-ignore
const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpPt = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

export function strike(move: Move, p: Pose): Omit<Key, 'at'> {
  const rest = REST[move];
  if (p.k !== 'hit') {
    const w = p.k === 'walk' ? Math.sin(turn(p)) * 4 : 0;
    const y = p.k === 'idle' ? Math.sin(turn(p)) * 1.4 : 0;
    return {
      hand: [rest.hand[0] - w, rest.hand[1] + y],
      off: [rest.off[0] + w, rest.off[1] + y],
      arm: rest.arm + w * 0.015,
      lean: rest.lean + (p.k === 'walk' ? 0.07 : 0),
    };
  }
  const keys: Key[] = [{ at: 0, ...rest }, ...MOVES[move], { at: 1, ...rest }];
  const i = Math.max(
    1,
    keys.findIndex((x) => x.at >= p.f),
  );
  const [a, z] = [keys[i - 1], keys[i]];
  const t = ease(Math.min(1, Math.max(0, (p.f - a.at) / (z.at - a.at))));
  return {
    hand: lerpPt(a.hand, z.hand, t),
    off: lerpPt(a.off, z.off, t),
    arm: lerp(a.arm, z.arm, t),
    lean: lerp(a.lean, z.lean, t),
  };
}

/** Braço ou perna com a dobra no lugar certo. */
export function limb(b: Brush, from: Pt, to: Pt, len: number, bend: 1 | -1, width: number, fill: string) {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.max(1, Math.hypot(dx, dy));
  const out = Math.sqrt(Math.max(0, len * len - (d * d) / 4)) * bend;
  const knee: Pt = [(from[0] + to[0]) / 2 - (dy / d) * out, (from[1] + to[1]) / 2 + (dx / d) * out];
  b.line([from, [knee[0] * 1.25 - (from[0] + to[0]) * 0.125, knee[1] * 1.25 - (from[1] + to[1]) * 0.125], to], width, fill);
}

export interface Look {
  skin?: string;
  /** Tronco, pernas e botas. */
  top: string;
  legs?: string;
  boots?: string;
  sleeve?: string;
  glove?: string;
  /** Saia ou manto até o chão, em vez de pernas à mostra. */
  robe?: string;
  /** Barra do manto, de 0 (chão) para cima. */
  hem?: number;
  cape?: string;
  /** Largura do corpo; 1 = comum. */
  bulk?: number;
  move: Move;
  /** Montado: sem passada, uma perna só à mostra. */
  seated?: boolean;
  /** Cabeça, com o pescoço em (0, 0). */
  head: (b: Brush, p: Pose) => void;
  /** Peito: cinto, faixa, brasão. Origem no quadril. */
  chest?: (b: Brush) => void;
  /** Arma na mão da frente: origem na mão, ponta para +x. */
  weapon?: (b: Brush, p: Pose) => void;
  /** Escudo, livro ou outra arma na mão de trás. */
  aside?: (b: Brush, p: Pose, hand: Pt) => void;
  /** Mochila, aljava, asas: atrás do tronco. */
  behind?: (b: Brush, p: Pose) => void;
}
/** Gente articulada: passada, respiração, golpe, capa que balança. */
export function human(b: Brush, o: Look, p: Pose) {
  const { c } = b;
  const w = o.bulk ?? 1;
  const skin = o.skin ?? C.skin;
  const s = strike(o.move, p);
  const step = p.k === 'walk' && !o.seated ? Math.sin(turn(p)) : 0;
  const rise = p.k === 'walk' && !o.seated ? Math.abs(Math.cos(turn(p))) * 3.4 : p.k === 'idle' ? Math.sin(turn(p)) * 0.9 : 0;
  const plant = p.k === 'hit' ? Math.sin(p.f * Math.PI) * 7 : 0;
  const hip = -37 - rise;
  c.save();
  if (o.move === 'spin' && p.k === 'hit') {
    // Giro completo: o corpo estreita, vira e volta.
    const k = Math.cos(p.f * TAU);
    c.scale(Math.abs(k) < 0.22 ? (k < 0 ? -0.22 : 0.22) : k, 1);
  }
  const foot = (dir: number): Pt => [dir * (8 * w + plant) + step * dir * 14, -4 - Math.max(0, (p.k === 'walk' ? Math.cos(turn(p)) : 0) * dir) * 9];
  const leg = (dir: 1 | -1) => {
    const f = foot(dir);
    limb(b, [dir * 5 * w, hip], f, 19, -1, 9.5 * w, o.legs ?? mix(o.top, '#000000', 0.35));
    b.blob([[f[0] - 7, f[1] - 6], [f[0] + 4, f[1] - 7], [f[0] + 13, f[1] + 1], [f[0] + 11, f[1] + 5], [f[0] - 8, f[1] + 5]], o.boots ?? C.leather); // prettier-ignore
  };
  const short = o.robe !== undefined && (o.hem ?? 2) > 8;
  if (o.robe && !short && !o.seated) {
    const f = foot(-1);
    b.oval(f[0] + 3, -3, 8, 4.5, o.boots ?? C.leather);
    b.oval(foot(1)[0] + 3, -3, 8, 4.5, o.boots ?? C.leather);
  }

  c.save();
  c.translate(0, hip);
  c.rotate(s.lean);
  c.translate(0, -hip);
  const wave = Math.sin(turn(p)) * 4 - (p.k === 'walk' ? 12 : 0) - s.lean * 34;
  if (o.cape) b.blob([[-12 * w, hip - 39], [8 * w, hip - 40], [2, hip], [-10 + wave * 0.5, -10], [-32 * w + wave, -6 - rise], [-27 * w + wave * 0.4, hip]], o.cape); // prettier-ignore
  o.behind?.(b, p);
  const sleeve = o.sleeve ?? mix(o.top, '#000000', 0.18);
  const far: Pt = [-10 * w, hip - 32];
  const near: Pt = [11 * w, hip - 31];
  limb(b, far, s.off, 17, 1, 8 * w, sleeve);
  b.oval(s.off[0], s.off[1], 5.2, 5.2, o.glove ?? skin);
  o.aside?.(b, p, s.off);
  c.restore();
  if (o.seated) {
    limb(b, [2, hip], [9, hip + 27], 16, -1, 10 * w, o.legs ?? mix(o.top, '#000000', 0.35));
    b.blob([[3, hip + 23], [12, hip + 22], [21, hip + 29], [19, hip + 34], [2, hip + 33]], o.boots ?? C.leather); // prettier-ignore
  } else if (!o.robe || short) {
    leg(-1);
    leg(1);
  }
  c.save();
  c.translate(0, hip);
  c.rotate(s.lean);
  c.translate(0, -hip);
  if (o.robe) {
    const hem = -(o.hem ?? 2);
    const sway = step * 5 + wave * 0.25;
    b.blob([[-11 * w, hip - 8], [11 * w, hip - 8], [21 * w + step * 4, hem - 12], [24 * w + step * 5, hem + 2], [0, hem + 3], [-24 * w + sway, hem + 2], [-20 * w + sway * 0.6, hem - 12]], o.robe); // prettier-ignore
  }
  b.blob([[-15 * w, hip - 36], [0, hip - 40], [15 * w, hip - 36], [17 * w, hip - 20], [13 * w, hip + 4], [-13 * w, hip + 4], [-16 * w, hip - 20]], o.top); // prettier-ignore
  c.save();
  c.translate(0, hip);
  c.scale(w, 1);
  o.chest?.(b);
  c.restore();
  c.save();
  c.translate(2, hip - 37);
  c.rotate(-s.lean * 0.6 + (p.k === 'idle' ? Math.sin(turn(p) + 1) * 0.025 : 0));
  o.head(b, p);
  c.restore();
  if (o.weapon) {
    c.save();
    c.translate(...s.hand);
    c.rotate(s.arm);
    o.weapon(b, p);
    c.restore();
  }
  limb(b, near, s.hand, 17, 1, 8.6 * w, sleeve);
  b.oval(s.hand[0], s.hand[1], 5.6, 5.6, o.glove ?? skin);
  c.restore();
  c.restore();
}

export interface FaceLook {
  skin?: string;
  iris?: string;
  brow?: string;
  /** Olhos acesos, sem branco. */
  lit?: string;
  mouth?: 'calm' | 'grin' | 'grim' | 'none';
  lips?: string;
  r?: number;
}
/** Rosto de três quartos, com o queixo no pescoço. */
export function face(b: Brush, o: FaceLook = {}) {
  const r = o.r ?? 15;
  const skin = o.skin ?? C.skin;
  b.blob([[-r, -r * 1.9], [r * 0.7, -r * 2.05], [r * 1.15, -r * 1.1], [r * 0.8, -r * 0.1], [r * 0.15, r * 0.25], [-r * 0.75, -r * 0.2], [-r * 1.1, -r]], skin); // prettier-ignore
  b.oval(-r * 0.62, -r * 0.88, 3.2, 4.4, mix(skin, '#a04030', 0.18));
  b.flat(() => {
    for (const x of [r * 0.12, r * 0.74]) {
      if (o.lit) {
        b.oval(x, -r, 2.7, 2.2, o.lit);
        b.glow(x, -r, 8, o.lit, 0.9);
      } else {
        b.oval(x, -r, 2.9, 3.5, C.white);
        b.oval(x + 0.8, -r * 0.98, 1.9, 2.7, o.iris ?? '#3a2a24');
        b.oval(x + 1.3, -r * 1.06, 0.7, 0.8, '#ffffff');
      }
    }
  });
  const brow = o.brow ?? '#3a241c';
  b.flat(() => {
    b.line([[-r * 0.12, -r * 1.32], [r * 0.34, -r * 1.27]], 2, brow); // prettier-ignore
    b.line([[r * 0.6, -r * 1.27], [r * 0.98, -r * 1.34]], 2, brow); // prettier-ignore
    b.line([[r * 0.52, -r * 0.82], [r * 0.62, -r * 0.62], [r * 0.46, -r * 0.6]], 1.4, mix(skin, '#5a1f10', 0.45)); // prettier-ignore
    const m = o.mouth ?? 'calm';
    const lips = o.lips ?? mix(skin, '#6a1a18', 0.55);
    if (m === 'grin') b.blob([[r * 0.05, -r * 0.4], [r * 0.8, -r * 0.42], [r * 0.45, -r * 0.08]], C.white); // prettier-ignore
    if (m !== 'none') b.line(m === 'grim' ? [[r * 0.15, -r * 0.26], [r * 0.45, -r * 0.34], [r * 0.72, -r * 0.27]] : [[r * 0.12, -r * 0.36], [r * 0.45, -r * 0.22], [r * 0.75, -r * 0.36]], o.lips ? 2.4 : 1.7, lips); // prettier-ignore
  });
}

export interface Beast {
  hide: string;
  /** Meio-comprimento, altura do lombo, grossura do corpo e das pernas. */
  long: number;
  back: number;
  deep: number;
  leg: number;
  hoof?: string;
}
/** Bicho de quatro patas: trote em diagonais; devolve quanto o corpo subiu. */
export function beast(b: Brush, o: Beast, p: Pose, coat?: () => void): number {
  const a = turn(p);
  const go = p.k === 'walk';
  const rise = go ? Math.abs(Math.sin(a)) * 4 : p.k === 'idle' ? Math.sin(a) * 0.8 : Math.sin(p.f * Math.PI) * 4;
  const belly = -o.back + o.deep * 0.55 - rise;
  const leg = (x: number, ph: number, far: boolean) => {
    const sx = go ? Math.sin(a + ph) * o.long * 0.42 : p.k === 'hit' && x > 0 ? Math.sin(p.f * Math.PI) * 9 : 0;
    const up = go ? Math.max(0, Math.cos(a + ph)) * 11 : p.k === 'hit' && x > 0 ? Math.sin(p.f * Math.PI) * 16 : 0;
    const tone = far ? mix(o.hide, '#0a0614', 0.35) : o.hide;
    const f: Pt = [x + sx, -4 - up];
    limb(b, [x, belly], f, (-belly - 4) * 0.55, x > 0 ? 1 : -1, o.leg, tone);
    b.oval(f[0] + 2, f[1] + 1, o.leg * 0.72, 4, o.hoof ?? C.black);
  };
  leg(-o.long * 0.62, 0.5, true);
  leg(o.long * 0.7, Math.PI + 0.5, true);
  b.blob([[-o.long, belly - o.deep * 0.95], [-o.long * 0.3, belly - o.deep * 0.95], [o.long * 0.7, belly - o.deep * 1.1], [o.long * 1.08, belly - o.deep * 0.5], [o.long * 0.7, belly + o.deep * 0.18], [-o.long * 0.2, belly + o.deep * 0.08], [-o.long * 0.95, belly + o.deep * 0.12], [-o.long * 1.12, belly - o.deep * 0.4]], o.hide); // prettier-ignore
  coat?.();
  leg(-o.long * 0.78, Math.PI, false);
  leg(o.long * 0.56, 0, false);
  return rise;
}
