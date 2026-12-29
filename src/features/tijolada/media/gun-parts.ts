import type { Finish } from './materials';

/**
 * Armas por perfil lateral, em centímetros: cano para -Z, origem na mão. A mesma lista vira modelo 3D e ícone.
 * Grupos: `bolt` recua no tiro, `mag` sai na recarga.
 */
export type Group = 'body' | 'bolt' | 'mag';
type Pt = readonly [z: number, y: number];
interface Base {
  m: MatId;
  g?: Group;
  x?: number;
}
export type Part =
  | (Base & { s: 'poly'; p: readonly Pt[]; w: number; b?: number })
  | (Base & {
      s: 'box';
      at: [number, number, number];
      size: [number, number, number];
    })
  | (Base & {
      s: 'tube';
      z: readonly [number, number];
      y: number;
      r: number;
      r2?: number;
    });

export const MATS = {
  black: ['#1d2025', 'matte'],
  rubber: ['#15171a', 'rubber'],
  gun: ['#4b4c4f', 'dark'],
  steel: ['#a4abb5', 'steel'],
  silver: ['#ced4db', 'steel'],
  hole: ['#050506', 'rubber'],
  wood: ['#9a5d2e', 'wood'],
  brass: ['#d9a441', 'brass'],
  yellow: ['#f0b91e', 'plastic'],
  red: ['#c8302a', 'plastic'],
  orange: ['#e8741c', 'plastic'],
  green: ['#3f7d46', 'plastic'],
  olive: ['#5b6b45', 'matte'],
  blue: ['#2560bd', 'plastic'],
  sand: ['#c9a874', 'matte'],
  lens: ['#4fb7ff', 'steel'],
  dot: ['#ff5a3c', 'plastic'],
} as const satisfies Record<string, readonly [string, Finish]>;
export type MatId = keyof typeof MATS;

export interface GunModel {
  parts: readonly Part[];
  /** Boca do cano: [y, z]. */
  muzzle: readonly [number, number];
  /** Onde a mão esquerda apoia: [y, z]; null = uma mão só. */
  fore: readonly [number, number] | null;
  /** Encaixe do pente: [y, z]. */
  mag: readonly [number, number];
  /** Quanto o ferrolho recua. */
  travel: number;
}

const poly = (m: MatId, w: number, p: readonly Pt[], o: { g?: Group; x?: number; b?: number } = {}): Part => ({ s: 'poly', m, w, p, ...o });
const box = (m: MatId, x: number, y: number, z: number, w: number, h: number, d: number, g?: Group): Part => ({ s: 'box', m, at: [x, y, z], size: [w, h, d], g });
const tube = (m: MatId, z0: number, z1: number, y: number, r: number, o: { g?: Group; x?: number; r2?: number } = {}): Part => ({ s: 'tube', m, z: [z0, z1], y, r, ...o });

/** Punho inclinado, com frisos. */
const grip = (m: MatId, dz = 0, w = 3.1): Part[] => [
  poly(m, w, [[-1.4 + dz, 1.4], [4.4 + dz, 1.4], [5 + dz, -1.4], [7.4 + dz, -9.4], [6.6 + dz, -10.4], [2.4 + dz, -10.4], [0.4 + dz, -3.4]], { b: 0.7 }),
  ...[-4, -5.6, -7.2, -8.8].map((y) => box('rubber', 0, y, 3.4 + dz - (y + 4) * 0.28, w + 0.12, 0.5, 3.4)),
]; // prettier-ignore
/** Guarda-mato e gatilho. */
const guard = (dz = 0): Part[] => [box('gun', 0, -3.1, -3.4 + dz, 1, 0.5, 6), box('gun', 0, -1.2, -6.2 + dz, 1, 4, 0.5), poly('steel', 0.7, [[-3.2 + dz, 1], [-2.2 + dz, 1], [-2.6 + dz, -2.2], [-3.6 + dz, -2.4], [-3.2 + dz, -0.8]], { b: 0.12 })]; // prettier-ignore
/** Trilho dentado em cima da arma. */
const rail = (z0: number, z1: number, y: number): Part[] => [
  box('gun', 0, y, (z0 + z1) / 2, 1.8, 0.5, z1 - z0),
  ...Array.from({ length: Math.floor((z1 - z0) / 1.7) }, (_, i) => box('gun', 0, y + 0.45, z0 + 0.7 + i * 1.7, 2.2, 0.5, 0.9)),
];
/** Cano com a boca escura. */
const barrel = (m: MatId, z0: number, z1: number, y: number, r: number): Part[] => [tube(m, z0, z1, y, r), tube('hole', z0 - 0.04, z0 + 0.4, y, r * 0.62)];
/** Quebra-chama com rasgos. */
const brake = (z: number, y: number, r: number): Part[] => [
  tube('gun', z - 4, z, y, r),
  tube('hole', z - 4.04, z - 3.6, y, r * 0.6),
  box('hole', 0, y, z - 1.4, r * 2.04, 0.5, 0.7),
  box('hole', 0, y, z - 2.8, r * 2.04, 0.5, 0.7),
];
/** Luneta: tubo, lentes, torre de ajuste e anéis. */
const scope = (z0: number, z1: number, y: number, r: number): Part[] => {
  const mid = (z0 + z1) / 2;
  return [
    tube('black', z0 + 4, z1 - 3, y, r * 0.72),
    tube('black', z0, z0 + 5, y, r * 1.12, { r2: r * 1.12 }),
    tube('black', z1 - 4.5, z1, y, r),
    tube('lens', z0 - 0.05, z0 + 0.3, y, r * 0.95),
    tube('lens', z1 - 0.2, z1 + 0.05, y, r * 0.82),
    box('gun', 0, y + r * 0.95, mid, 1.8, 1.4, 1.8),
    box('gun', r * 0.95, y, mid, 1.4, 1.6, 1.6),
    box('gun', 0, y - r * 0.9, mid - 4, 2, r * 1.2, 1.6),
    box('gun', 0, y - r * 0.9, mid + 4, 2, r * 1.2, 1.6),
  ];
};
const curvedMag = (m: MatId, dz = 0, w = 2.5): Part[] => [
  poly(m, w, [[-10.5 + dz, 0.5], [-5 + dz, 0.5], [-5.6 + dz, -5], [-7.6 + dz, -10.4], [-11 + dz, -15], [-15.8 + dz, -12.6], [-13 + dz, -8.6], [-11.2 + dz, -4]], { g: 'mag', b: 0.4 }),
  ...[-3.4, -6.4, -9.2].map((y, i) => box('gun', 0, y, -8.4 + dz - i * 1.5, w + 0.12, 0.45, 5, 'mag')),
]; // prettier-ignore
const straightMag = (m: MatId, z: number, y0: number, h: number, w = 2.3, d = 3.6): Part[] => [
  poly(m, w, [[z - d / 2, y0], [z + d / 2, y0], [z + d / 2 + 0.5, y0 - h], [z - d / 2 + 0.3, y0 - h]], { g: 'mag', b: 0.3 }),
  box('gun', 0, y0 - h, z + 0.4, w + 0.4, 0.8, d + 0.6, 'mag'),
]; // prettier-ignore

const pistolSlide = (m: MatId, len: number, h: number, w: number): Part[] => [
  poly(m, w, [[-len, 2.6], [5.4, 2.6], [5.4, 2.6 + h - 0.6], [4.6, 2.6 + h], [-len + 1.4, 2.6 + h], [-len, 2.6 + h - 1.4]], { g: 'bolt', b: 0.45 }),
  ...[1.2, 2.2, 3.2, 4.2].map((z) => box('hole', 0, 2.6 + h * 0.5, z, w + 0.06, h * 0.6, 0.35, 'bolt')),
  box('hole', w / 2 - 0.55, 2.6 + h * 0.72, -4.4, 1.2, h * 0.5, 4, 'bolt'),
  box('black', 0, 3.1 + h, 4.2, 1.8, 1, 0.9, 'bolt'),
  box('black', 0, 3 + h, -len + 1.6, 0.6, 1, 1.1, 'bolt'),
  box('dot', 0, 3.3 + h, -len + 2.18, 0.4, 0.4, 0.1, 'bolt'),
]; // prettier-ignore

const GUNS: Record<string, GunModel> = {
  faca: {
    parts: [
      poly('rubber', 2.6, [[-3, -1.6], [8, -1.9], [10, -1], [10, 1.2], [8, 1.9], [-3, 1.6]], { b: 0.7 }),
      ...[0, 2, 4, 6].map((z) => box('hole', 0, 0, z, 2.7, 3.2, 0.4)),
      poly('gun', 2.2, [[-4.4, -3], [-3, -3], [-3, 3], [-4.4, 3]], { b: 0.3 }),
      poly('silver', 0.7, [[-4.4, -1.7], [-4.4, 1.9], [-17, 1.9], [-23, -0.4], [-24.5, -1.5], [-18, -2]], { b: 0.3 }),
      poly('gun', 0.76, [[-6, 0.4], [-6, 1], [-16, 1], [-17, 0.4]], { b: 0.05 }),
      tube('brass', 9.4, 11, 0, 1.2),
    ],
    muzzle: [0, -24], fore: null, mag: [0, 0], travel: 0,
  },
  pino: {
    parts: [
      ...grip('black'), ...guard(),
      poly('black', 2.9, [[-15, 0.6], [4.8, 0.6], [5.6, 2.8], [-15, 2.8]], { b: 0.3 }),
      box('gun', 0, 0.2, -12, 2, 0.8, 4),
      ...barrel('steel', -16.6, -14, 4.7, 1),
      ...pistolSlide('gun', 15.6, 4.1, 3),
      ...straightMag('black', 4.7, -8.6, 2.2, 2.4, 4),
    ],
    muzzle: [4.7, -17], fore: [-4.6, 2.4], mag: [-9, 4.6], travel: 3.4,
  },
  rajadinha: {
    parts: [
      ...grip('black'), ...guard(),
      poly('blue', 3.1, [[-14, 0.2], [4.8, 0.6], [5.6, 2.8], [-14, 2.8]], { b: 0.3 }),
      ...barrel('gun', -20, -13, 4.8, 1.3), box('hole', 0, 4.8, -17.6, 2.66, 0.6, 0.8), box('hole', 0, 4.8, -16, 2.66, 0.6, 0.8),
      ...pistolSlide('blue', 14.6, 4.3, 3.2),
      poly('black', 2.4, [[-13.4, 0.4], [-10.6, 0.4], [-9.8, -6], [-12.4, -6.6]], { b: 0.5 }),
      ...straightMag('gun', 5, -8.6, 8, 2.4, 4),
    ],
    muzzle: [4.8, -20], fore: [-3.4, -11.6], mag: [-10, 5], travel: 3.2,
  },
  trovao: {
    parts: [
      ...grip('wood', 0, 3.5), ...guard(),
      poly('silver', 3.4, [[-19, 0.2], [5, 0.6], [6, 3], [-19, 3]], { b: 0.35 }),
      poly('silver', 3.9, [[-21, 3], [6, 3], [6, 8.2], [5, 9], [-3, 9], [-5, 8], [-19.6, 7.4], [-21, 6]], { g: 'bolt', b: 0.7 }),
      ...[1.8, 2.8, 3.8, 4.8].map((z) => box('hole', 0, 6, z, 3.96, 3.2, 0.35, 'bolt')),
      box('hole', 1.5, 7.2, -4, 1.2, 2, 5, 'bolt'),
      box('black', 0, 9.4, 4.4, 2, 1.2, 1, 'bolt'), box('black', 0, 8.4, -18.6, 0.8, 1.6, 1.6, 'bolt'), box('dot', 0, 8.9, -17.76, 0.5, 0.5, 0.1, 'bolt'),
      ...barrel('steel', -22.4, -19, 5.2, 1.5),
      box('brass', 0, -5.4, 4.4, 3.62, 1.3, 1.3),
      ...straightMag('gun', 4.8, -8.8, 2.2, 2.7, 4.2),
    ],
    muzzle: [5.2, -22.6], fore: [-4.8, 2.6], mag: [-9, 4.8], travel: 4,
  },
  vespa: {
    parts: [
      ...grip('black'), ...guard(),
      poly('yellow', 4, [[-20, 0.6], [6, 0.6], [8, 2.4], [8, 6], [6.6, 7], [-18.6, 7], [-20, 5.6]], { b: 0.6 }),
      box('black', 0, 3.7, -12, 4.1, 0.9, 11), box('black', 0, 2.2, -12, 4.1, 0.5, 11),
      box('hole', 1.7, 5, -4, 1, 1.8, 5.4), box('steel', 1.8, 5, -4, 0.9, 1.4, 4.4, 'bolt'),
      ...rail(-17, 5, 7.2), box('black', 0, 9, -15.6, 0.8, 1.8, 0.8), box('black', 0, 9, 3, 2.2, 1.6, 0.8),
      tube('black', -27, -20, 3.8, 1.9), ...barrel('gun', -30, -27, 3.8, 1.1),
      poly('black', 2.6, [[-17.4, 0.8], [-13.4, 0.8], [-13.8, -5.6], [-14.8, -7], [-17, -6.4]], { b: 0.6 }),
      ...straightMag('gun', -8.6, 0.6, 15, 2.4, 3.8),
      box('gun', 0.9, 5, 14, 0.7, 0.9, 13), box('gun', -0.9, 5, 14, 0.7, 0.9, 13), poly('rubber', 2.8, [[20, 6.4], [22, 6.4], [22, -3], [20, -2]], { b: 0.4 }),
    ],
    muzzle: [3.8, -30], fore: [-2.6, -15.4], mag: [0, -8.6], travel: 3.6,
  },
  marimbondo: {
    parts: [
      ...grip('black', -2), ...guard(-2),
      poly('orange', 4.6, [[-20, 1], [-14, -1.6], [-8.6, -1.6], [-7, 0.8], [3, 0.8], [6, -3.4], [20, -4], [22, -2], [22, 6.4], [20, 7.6], [-16, 7.6], [-20, 5]], { b: 0.8 }),
      poly('black', 4.7, [[8, -2.4], [19.6, -2.9], [19.6, 1], [9.4, 1]], { b: 0.2 }),
      poly('gun', 4.2, [[-14, 7.6], [19, 7.6], [19, 9.6], [-12, 9.6]], { g: 'mag', b: 0.5 }), ...Array.from({ length: 12 }, (_, i) => box('brass', 0, 8.6, -9 + i * 2.2, 4.3, 0.9, 0.9, 'mag')),
      box('black', 0, 11.6, -8, 3.4, 4, 7), tube('lens', -11.7, -11.4, 12, 1.4), tube('lens', -4.6, -4.4, 12, 1.4), box('gun', 0, 9.8, -8, 2.6, 0.8, 8),
      box('hole', 2, 3.6, 2, 0.8, 2, 5), box('steel', 2.1, 3.6, 2, 0.8, 1.5, 4, 'bolt'),
      ...barrel('gun', -30, -20, 3.8, 1.2), ...brake(-26, 3.8, 1.6), poly('rubber', 4.4, [[21.4, -3], [23, -3], [23, 7], [21.4, 7]], { b: 0.4 }),
    ],
    muzzle: [3.8, -30], fore: [-0.6, -14], mag: [8.6, 2], travel: 3,
  },
  rolha: {
    parts: [
      poly('wood', 3.4, [[2, 1.4], [5.4, 3.6], [14, 2.2], [30, 1.6], [31, 0.8], [31, -8.6], [29, -9.2], [14, -3.6], [6, -4.4], [3, -7], [0.6, -5]], { b: 0.9 }),
      poly('rubber', 3.5, [[30.6, 1.7], [32.4, 1.4], [32.4, -9], [30.6, -9]], { b: 0.5 }), ...guard(),
      poly('gun', 3.8, [[-14, 0.4], [4, 0.4], [6, 2.6], [5, 6.2], [-13, 6.6], [-14, 5.8]], { b: 0.6 }),
      box('hole', 1.6, 4.2, -6, 0.9, 1.9, 6.4), box('steel', 1.7, 4.2, -6, 0.8, 1.5, 5.4, 'bolt'),
      ...barrel('gun', -54, -14, 4.9, 1.35), tube('gun', -46, -14, 2, 1.25), tube('steel', -47, -46, 2, 1.4), box('gun', 0, 3.5, -45, 1.4, 4.4, 1.4), box('brass', 0, 6.7, -52.6, 0.6, 0.8, 0.8),
      poly('wood', 4.6, [[-38, 0.4], [-22, 0.4], [-21, 1.8], [-22, 3.8], [-38, 3.8], [-39, 1.8]], { g: 'bolt', b: 0.9 }), ...[-36, -33.4, -30.8, -28.2, -25.6, -23.4].map((z) => box('hole', 0, 1.9, z, 4.66, 2.6, 0.5, 'bolt')),
      tube('red', -9, -4, -1, 1.1, { g: 'mag' }), tube('brass', -4, -2.6, -1, 1.15, { g: 'mag' }),
    ],
    muzzle: [4.9, -54], fore: [0.4, -28], mag: [0, -6], travel: 7,
  },
  sopapo: {
    parts: [
      ...grip('black'), ...guard(),
      poly('red', 4.4, [[-16, 0.4], [6, 0.4], [8, 2], [8, 6.4], [6.6, 7.8], [-15, 7.8], [-16, 6.8]], { b: 0.7 }),
      poly('black', 4.8, [[-36, 1.4], [-16, 0.6], [-16, 7], [-35, 6.6]], { b: 0.7 }), ...[-32, -28, -24, -20].map((z) => box('hole', 0, 4, z, 4.9, 1.3, 2.4)),
      box('hole', 2, 5, -5, 0.8, 2.2, 6), box('steel', 2.1, 5, -5, 0.8, 1.8, 5, 'bolt'), ...rail(-14, 6, 8),
      ...barrel('gun', -47, -36, 4.2, 1.6), ...brake(-43, 4.2, 2.2), box('black', 0, 9.8, -34, 0.8, 5, 1.2), box('dot', 0, 12, -33.3, 0.5, 0.5, 0.2),
      tube('gun', -15, -5, -6.6, 5.4, { g: 'mag' }), tube('steel', -15.2, -4.8, -6.6, 1.6, { g: 'mag' }), box('gun', 0, -1, -10, 2.8, 4, 5, 'mag'),
      poly('black', 3.2, [[8, 6.6], [26, 5.4], [27, 4], [27, -6], [24, -6.4], [20, -1], [8, 0.6]], { b: 0.8 }), poly('rubber', 3.4, [[26.4, 5.4], [28.4, 5.4], [28.4, -6.4], [26.4, -6.4]], { b: 0.5 }),
    ],
    muzzle: [4.2, -47], fore: [0.2, -26], mag: [-3, -10], travel: 4,
  },
  tijolao: {
    parts: [
      ...grip('wood', 1), ...guard(),
      poly('gun', 3.6, [[-16, 0.4], [6.4, 0.4], [7.4, 2.4], [7, 5.4], [-16, 5.4]], { b: 0.4 }),
      poly('gun', 3.3, [[-14, 5.2], [6.6, 5.2], [6, 7], [4.6, 7.8], [-13, 7.8], [-14, 7]], { b: 0.6 }), ...[-10, -6.6, -3.2, 0.2].map((z) => box('black', 0, 6.6, z, 3.4, 1.8, 0.5)),
      box('hole', 1.6, 4.4, -5.6, 0.6, 1.6, 7), box('steel', 1.8, 4.4, -5, 0.8, 1.2, 6, 'bolt'), box('steel', 2.9, 4.4, -7.4, 2, 0.9, 1, 'bolt'), box('steel', 1.9, 1.6, 1.4, 0.4, 0.9, 6),
      poly('wood', 4.6, [[-33, 1.2], [-17, 0.2], [-16, 1.4], [-16, 4.6], [-33, 4.4], [-34, 2.8]], { b: 0.9 }), box('hole', 0, 3, -25, 4.7, 0.7, 11),
      poly('wood', 3.4, [[-32, 5], [-17, 5], [-17, 7.4], [-31, 7.4]], { b: 0.8 }), tube('gun', -37, -32, 6.4, 1.1),
      ...barrel('gun', -50, -33, 3.6, 1), box('gun', 0, 5.4, -37, 1.6, 3.8, 2.2), box('gun', 0, 6, -46.6, 1.4, 5, 1.6), box('steel', 0, 9, -46.6, 0.5, 2, 0.5), ...brake(-49, 3.6, 1.35), box('gun', 0, 8.4, -14.6, 1.8, 1.4, 4),
      ...curvedMag('orange'),
      poly('wood', 3.2, [[6.8, 4.8], [12, 4.4], [28, 2.4], [29, 1.4], [29, -7.4], [27, -8], [12, -1.6], [6.8, 0.6]], { b: 0.9 }), poly('gun', 3.3, [[28.4, 2.4], [29.8, 2.2], [29.8, -8], [28.4, -8]], { b: 0.3 }),
    ],
    muzzle: [3.6, -53], fore: [0.4, -25], mag: [0, -8], travel: 5,
  },
  falcao: {
    parts: [
      ...grip('black'), ...guard(),
      poly('gun', 3.6, [[-13, -0.6], [-7, -1.2], [-5, 0.4], [5.4, 0.4], [8, 2.2], [8, 4], [-13, 4]], { b: 0.4 }),
      poly('gun', 3.5, [[-14, 3.8], [8, 3.8], [8, 7], [-14, 7]], { b: 0.4 }), box('hole', 1.6, 5.4, -4, 0.6, 1.7, 6), box('steel', 1.7, 5.4, -4, 0.7, 1.3, 5.4, 'bolt'), box('gun', 0, 7, 8.4, 3, 0.9, 1.6, 'bolt'), tube('steel', 1, 3.6, 5.4, 0.9, { x: 1.6 }),
      poly('black', 4.6, [[-37, 2.4], [-14, 2], [-14, 6.8], [-37, 6.6]], { b: 0.8 }), ...[-34, -30.4, -26.8, -23.2, -19.6].map((z) => box('hole', 0, 4.5, z, 4.7, 1.5, 2)), ...rail(-36, 7, 7.2),
      box('green', 0, 10.6, -3, 3.6, 4.4, 9), tube('black', -9.4, -7, 10.8, 2.3), tube('lens', -9.5, -9.2, 10.8, 1.9), tube('black', 1.2, 4, 10.8, 1.9), tube('lens', 3.8, 4.1, 10.8, 1.5), box('gun', 0, 13.2, -3, 1.6, 1, 2),
      ...barrel('steel', -50, -37, 4.4, 1), ...brake(-47, 4.4, 1.35), box('gun', 0, 6.4, -39, 1.4, 4.6, 2),
      poly('black', 2.6, [[-29, 2.2], [-25, 2.2], [-24.6, -5], [-25.6, -6.4], [-28.4, -6.4]], { b: 0.6 }),
      poly('gun', 2.4, [[-11.6, -0.4], [-6.8, -0.8], [-7.2, -8], [-8.6, -14.4], [-13.4, -13.4], [-12, -7]], { g: 'mag', b: 0.35 }), box('black', 0, -5, -9.8, 2.5, 0.5, 4.8, 'mag'), box('black', 0, -8, -10.2, 2.5, 0.5, 4.8, 'mag'),
      tube('gun', 8, 21, 4.6, 1.5), poly('black', 3.2, [[13, 6.6], [26, 6.6], [27, 5.6], [27, -6], [25, -6.4], [19, 0.4], [13, 2.4]], { b: 0.7 }), poly('rubber', 3.3, [[26.6, 6.6], [28.2, 6.6], [28.2, -6.6], [26.6, -6.6]], { b: 0.4 }),
    ],
    muzzle: [4.4, -51], fore: [-0.6, -26.6], mag: [0, -9.4], travel: 4,
  },
  bemtevi: {
    parts: [
      ...guard(),
      poly('yellow', 3.8, [[-34, 1], [-14, -0.6], [-6, 0.2], [0, 0.4], [1.4, -3], [4.6, -9.4], [8, -9], [8.4, -4], [14, -2.6], [26, -6.6], [29, -6.4], [29, 3], [27, 4], [12, 3], [7, 2.2], [4, 3.6], [-33, 3.6]], { b: 0.8 }),
      poly('rubber', 3.9, [[28.6, 3.4], [30.4, 3.4], [30.4, -6.8], [28.6, -6.8]], { b: 0.5 }),
      poly('gun', 3, [[-14, 3.2], [6, 3.2], [6, 6], [-14, 6]], { b: 0.6 }), box('hole', 1.2, 5, -5, 0.8, 1.6, 6), tube('steel', -7, 7.4, 4.8, 0.9, { g: 'bolt' }), box('steel', 2.6, 4.2, 5, 3.4, 0.8, 0.8, 'bolt'), tube('black', 4.2, 5.9, 3.4, 0.9, { x: 4.4, g: 'bolt' }),
      ...barrel('gun', -58, -14, 4.6, 1), tube('gun', -20, -14, 4.6, 1.5), box('gun', 0, 6.2, -56, 0.7, 1.8, 1),
      ...scope(-19, 9, 10, 2.2), ...straightMag('gun', -8, 0.4, 5, 2.4, 6),
    ],
    muzzle: [4.6, -58], fore: [-0.8, -25], mag: [-1, -8], travel: 6,
  },
  gaviao: {
    parts: [
      ...guard(),
      poly('green', 4.8, [[-36, 0.4], [-16, -1.4], [-6, -0.4], [0, 0], [1, -4], [3.4, -10.4], [7.6, -10.4], [9, -5], [17, -4.4], [29, -8], [32, -7.6], [32, 4], [30, 5.2], [14, 4.4], [8, 2], [5, 3.6], [-35, 3.6]], { b: 1 }),
      box('hole', 0, -0.6, 12.4, 4.9, 3.2, 4), poly('rubber', 5, [[31.6, 4.6], [33.8, 4.6], [33.8, -8], [31.6, -8]], { b: 0.6 }), poly('black', 4.4, [[14, 4.6], [27, 5.2], [27, 6.6], [15, 6.4]], { b: 0.6 }),
      poly('gun', 3.8, [[-17, 3.2], [7, 3.2], [7, 6.6], [-17, 6.6]], { b: 0.7 }), box('hole', 1.6, 5.4, -6, 0.8, 1.9, 7.6), tube('steel', -9, 9, 5.2, 1.1, { g: 'bolt' }), box('steel', 3, 4.4, 6.4, 4, 0.9, 0.9, 'bolt'), tube('black', 5.4, 7.4, 3.6, 1.1, { x: 5, g: 'bolt' }),
      ...barrel('gun', -70, -17, 4.8, 1.4), tube('gun', -26, -17, 4.8, 1.9), tube('gun', -72, -66, 4.8, 2.3), tube('hole', -72.06, -71.6, 4.8, 1.2), box('hole', 0, 4.8, -68, 4.7, 1.2, 1), box('hole', 0, 4.8, -70, 4.7, 1.2, 1),
      ...scope(-26, 10, 11.6, 2.9), ...straightMag('gun', -9, -0.6, 5.4, 3, 7),
      box('gun', 1.6, 0.6, -40, 0.9, 0.9, 12), box('gun', -1.6, 0.6, -40, 0.9, 0.9, 12),
    ],
    muzzle: [4.8, -72], fore: [-1.4, -26], mag: [-2, -9], travel: 7,
  },
  britadeira: {
    parts: [
      ...grip('black', 1), ...guard(),
      poly('blue', 5.4, [[-18, -0.6], [6, 0.4], [9, 1.6], [9, 7], [-18, 7]], { b: 0.7 }), poly('gun', 5, [[-15, 6.8], [7, 6.8], [6, 9.4], [-14, 9.4]], { b: 0.7 }), box('hole', 2.4, 4.6, -4, 0.8, 2, 8), box('steel', 2.6, 4.6, -4, 0.8, 1.6, 6, 'bolt'), box('steel', 3.6, 4.6, -7, 2, 1, 1.2, 'bolt'),
      box('gun', 0, 13, -7, 1.2, 1.2, 13), box('gun', 0, 11, -13, 1, 3.8, 1.2), box('gun', 0, 11, -1, 1, 3.8, 1.2),
      poly('black', 5, [[-36, 1], [-18, 0.2], [-18, 6.6], [-36, 6.2]], { b: 0.8 }), ...[-33, -29.4, -25.8, -22.2].map((z) => box('hole', 0, 4, z, 5.1, 1.6, 2)),
      ...barrel('gun', -58, -36, 4.2, 1.5), ...[-54, -51.6, -49.2, -46.8, -44.4, -42].map((z) => tube('gun', z, z + 1.2, 4.2, 2.1)), ...brake(-56, 4.2, 2), box('gun', 0, 7.4, -40, 1, 4, 1.4),
      box('steel', 2.6, 0.2, -46, 0.9, 0.9, 18), box('steel', -2.6, 0.2, -46, 0.9, 0.9, 18),
      poly('sand', 9, [[-15, -1.6], [-3, -1.6], [-2.4, -4], [-3, -12.4], [-15, -12.4], [-15.6, -4]], { g: 'mag', b: 1 }), box('black', 0, -5, -9, 9.1, 0.7, 12.4, 'mag'), ...[0, 1, 2, 3, 4].map((i) => box('brass', -2.9, 4 - i * 1.4, -9, 1.6, 0.9, 5, 'mag')),
      poly('black', 3.6, [[9, 6.6], [27, 5.6], [27, -6.6], [22, -6], [15, 0.6], [9, 1.6]], { b: 0.8 }), poly('rubber', 3.8, [[26.6, 6], [28.6, 6], [28.6, -7], [26.6, -7]], { b: 0.5 }),
    ],
    muzzle: [4.2, -60], fore: [-0.2, -27], mag: [-3, -9], travel: 5,
  },
  he: {
    parts: [
      poly('olive', 6.4, [[-3.2, -2], [-2, -3.6], [2, -3.6], [3.2, -2], [3.2, 1.6], [2, 3.4], [-2, 3.4], [-3.2, 1.6]], { b: 1.8 }), box('black', 0, 0.8, 0, 6.5, 0.5, 6.5), box('black', 0, -1.2, 0, 6.5, 0.5, 6.5),
      box('steel', 0, 4.2, 0, 2.6, 1.8, 2.6), poly('steel', 1.4, [[1, 5.4], [3.6, 5], [4.6, 0], [4, -0.2], [2.8, 4], [1, 4.4]], { b: 0.15 }), box('brass', 2, 4.4, -1, 0.5, 2, 2),
    ],
    muzzle: [0, -4], fore: null, mag: [0, 0], travel: 0,
  },
  flash: {
    parts: [poly('silver', 5.2, [[-2.6, -4.6], [2.6, -4.6], [2.6, 3.6], [-2.6, 3.6]], { b: 1.4 }), ...[-2.6, -0.4, 1.8].map((y) => box('hole', 0, y, 0, 5.3, 0.9, 2)), box('blue', 0, 3.4, 0, 4.4, 0.8, 4.4), box('gun', 0, 4.8, 0, 2.4, 1.8, 2.4), poly('steel', 1.3, [[1, 6], [3.2, 5.6], [3.8, 0], [3.2, 0], [2.4, 4.6], [1, 5]], { b: 0.15 })],
    muzzle: [0, -4], fore: null, mag: [0, 0], travel: 0,
  },
  smoke: {
    parts: [poly('gun', 5.2, [[-2.6, -4.8], [2.6, -4.8], [2.6, 3.8], [-2.6, 3.8]], { b: 1.4 }), box('orange', 0, 1.6, 0, 5.3, 1.4, 5.3), box('orange', 0, -2.4, 0, 5.3, 0.6, 5.3), box('black', 0, 4.9, 0, 2.4, 1.8, 2.4), poly('steel', 1.3, [[1, 6], [3.2, 5.6], [3.8, 0], [3.2, 0], [2.4, 4.6], [1, 5]], { b: 0.15 })],
    muzzle: [0, -4], fore: null, mag: [0, 0], travel: 0,
  },
}; // prettier-ignore

export const modelOf = (id: string): GunModel => GUNS[id] ?? GUNS.pino;

/** Contorno de cada peça visto de lado, para o ícone: polígono em (z, -y). */
export function outlineOf(p: Part): readonly Pt[] {
  if (p.s === 'poly') return p.p.map(([z, y]) => [z, -y]);
  const [z0, z1, y0, y1] = p.s === 'box' ? [p.at[2] - p.size[2] / 2, p.at[2] + p.size[2] / 2, p.at[1] - p.size[1] / 2, p.at[1] + p.size[1] / 2] : [p.z[0], p.z[1], p.y - p.r, p.y + p.r];
  return [[z0, -y0], [z1, -y0], [z1, -y1], [z0, -y1]]; // prettier-ignore
}

/** Onde sai o tiro, em centímetros. */
export function muzzleOf(id: string): [number, number, number] {
  const [y, z] = modelOf(id).muzzle;
  return [0, y, z];
}
