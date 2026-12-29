import { C, mix, type Brush, type Pt } from './brush';
import { limb, strike, TAU, turn, type Draw, type Move, type Pose } from './rig';

/** Força do golpe: 0 fora dele, 1 no contato. */
export const blow = (p: Pose) => (p.k === 'hit' ? Math.max(0, 1 - Math.abs(p.f - 0.5) * 2.4) : 0);
export const SKIN = { fair: '#f2c6a2', warm: '#dd9f70', tan: '#bd7a4c', brown: '#84502f', deep: '#5a3525' } as const;

// ----- Peças ------------------------------------------------------------------

export const star = (b: Brush, x: number, y: number, r: number, color: string, points = 4) =>
  b.poly(Array.from({ length: points * 2 }, (_, i): Pt => [x + Math.sin((i / points) * Math.PI) * (i % 2 ? r * 0.4 : r), y - Math.cos((i / points) * Math.PI) * (i % 2 ? r * 0.4 : r)]), color); // prettier-ignore
export const gear = (b: Brush, x: number, y: number, r: number, color: string, spin = 0) => {
  const pts = Array.from({ length: 24 }, (_, i): Pt => {
    const a = spin + (i / 24) * TAU;
    const d = i % 3 ? r : r * 1.32;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });
  b.poly(pts, color);
  b.oval(x, y, r * 0.42, r * 0.42, mix(color, '#100818', 0.55));
};
export const orb = (b: Brush, x: number, y: number, r: number, color: string, glow = 2.4) => {
  b.oval(x, y, r, r, color);
  b.flat(() => b.oval(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.26, '#ffffff'));
  b.glow(x, y, r * glow, color, 0.7);
};

/** Símbolos do peito, centrados em (0, 0), com uns 9 de raio. */
const SIGNS = {
  dawn: (b, c) => { b.poly([[-10, 4], [-7, -3], [0, -7], [7, -3], [10, 4]], c); b.line([[-12, 7], [12, 7]], 2, c); }, // prettier-ignore
  lens: (b, c) => { b.poly([[0, -9], [6, 0], [0, 9], [-6, 0]], c); b.line([[-11, 0], [11, 0]], 1.6, c); }, // prettier-ignore
  chevrons: (b, c) => { for (const x of [-7, -1, 5]) b.line([[x, -7], [x + 6, 0], [x, 7]], 2.4, c); }, // prettier-ignore
  plumb: (b, c) => { b.line([[0, -10], [0, 0]], 2, c); b.poly([[-5, -1], [5, -1], [0, 10]], c); }, // prettier-ignore
  flame: (b, c) =>
    b.blob(
      [
        [-6, 6],
        [-7, -2],
        [-1, -4],
        [1, -13],
        [7, -2],
        [6, 6],
        [0, 9],
      ],
      c,
    ),
  drop: (b, c) =>
    b.blob(
      [
        [0, -12],
        [7, 1],
        [4, 8],
        [-4, 8],
        [-7, 1],
      ],
      c,
    ),
  waves: (b, c) => { for (const y of [-5, 1, 7]) b.line([[-9, y], [-3, y - 4], [3, y + 3], [9, y - 1]], 2.2, c); }, // prettier-ignore
  fork: (b, c) => { b.line([[0, 10], [0, -10]], 2.4, c); b.line([[-7, -8], [-7, -1], [0, 2]], 2.4, c); b.line([[7, -8], [7, -1], [0, 2]], 2.4, c); }, // prettier-ignore
  eye: (b, c) => { b.blob([[-11, 0], [0, -7], [11, 0], [0, 7]], c); b.oval(0, 0, 3, 3, '#1a1424'); }, // prettier-ignore
  door: (b, c) => { b.poly([[-6, 9], [-6, -7], [6, -9], [6, 9]], c); b.oval(3, 1, 1.4, 1.4, '#1a1424'); }, // prettier-ignore
  fist: (b, c) => { b.poly([[-7, -5], [7, -5], [7, 4], [3, 8], [-5, 8], [-7, 3]], c); b.flat(() => { for (const x of [-3, 1, 4]) b.line([[x, -5], [x, 0]], 1.2, '#1a1424'); }); }, // prettier-ignore
  hourglass: (b, c) =>
    b.poly(
      [
        [-7, -9],
        [7, -9],
        [1, 0],
        [7, 9],
        [-7, 9],
        [-1, 0],
      ],
      c,
    ),
  bell: (b, c) => { b.blob([[-2, -9], [2, -9], [6, 0], [9, 6], [-9, 6], [-6, 0]], c); b.oval(0, 8, 2, 2, c); }, // prettier-ignore
  wings: (b, c) => { b.poly([[0, 6], [-13, -7], [-4, -4], [0, -1], [4, -4], [13, -7]], c); }, // prettier-ignore
  thermal: (b, c) => { for (const x of [-6, 0, 6]) b.line([[x, 8], [x - 3, 2], [x + 3, -3], [x, -9]], 2.2, c); }, // prettier-ignore
  anvil: (b, c) =>
    b.poly(
      [
        [-10, -6],
        [9, -6],
        [5, 0],
        [3, 1],
        [6, 8],
        [-6, 8],
        [-3, 1],
        [-8, -1],
      ],
      c,
    ),
  ring: (b, c) => { b.oval(0, 0, 8, 8, c); b.oval(0, 0, 4.4, 4.4, '#1a1424'); }, // prettier-ignore
  leaf: (b, c) => { b.blob([[0, -11], [8, -2], [3, 8], [-3, 8], [-8, -2]], c); b.line([[0, 9], [0, -5]], 1.4, '#1a1424'); }, // prettier-ignore
  thorn: (b, c) => { for (const a of [-9, 0, 9]) b.poly([[a - 3, 7], [a, -9 + Math.abs(a) * 0.6], [a + 3, 7]], c); }, // prettier-ignore
  bars: (b, c) => { for (const x of [-7, 0, 7]) b.poly([[x - 2, -8], [x + 2, -8], [x + 2, 8], [x - 2, 8]], c); }, // prettier-ignore
  bolt: (b, c) =>
    b.poly(
      [
        [2, -11],
        [-7, 2],
        [-1, 2],
        [-3, 11],
        [7, -3],
        [1, -3],
      ],
      c,
    ),
  comma: (b, c) =>
    b.blob(
      [
        [-4, -7],
        [5, -7],
        [6, 1],
        [0, 11],
        [-3, 8],
        [0, 2],
        [-6, 0],
      ],
      c,
    ),
  rewind: (b, c) => { b.poly([[0, -7], [0, 7], [-9, 0]], c); b.poly([[9, -7], [9, 7], [0, 0]], c); }, // prettier-ignore
  mind: (b, c) => { for (const r of [9, 5.5]) { b.oval(0, 0, r, r, c); b.oval(0, 0, r - 2, r - 2, '#1a1424'); } b.oval(0, 0, 1.6, 1.6, c); }, // prettier-ignore
  cross: (b, c) => { b.line([[-7, -7], [7, 7]], 3.2, c); b.line([[7, -7], [-7, 7]], 3.2, c); }, // prettier-ignore
  crown: (b, c) =>
    b.poly(
      [
        [-9, 6],
        [-10, -6],
        [-4, 0],
        [0, -9],
        [4, 0],
        [10, -6],
        [9, 6],
      ],
      c,
    ),
  shovel: (b, c) => { b.line([[0, -10], [0, 2]], 2.2, c); b.blob([[-5, 0], [5, 0], [4, 7], [0, 11], [-4, 7]], c); }, // prettier-ignore
  zenith: (b, c) => star(b, 0, 0, 12, c, 8),
} satisfies Record<string, (b: Brush, color: string) => void>;

const HAIR = {
  crop: [[-15, -22], [-16, -33], [-6, -40], [8, -40], [16, -34], [15, -28], [4, -31], [-6, -28], [-9, -18]],
  crest: [[-15, -20], [-20, -36], [-10, -38], [-8, -50], [2, -42], [10, -50], [12, -40], [18, -38], [14, -29], [2, -31], [-9, -20]],
  wave: [[-15, -14], [-20, -30], [-10, -43], [8, -44], [20, -36], [15, -28], [6, -34], [-4, -28], [-9, -12]],
  shaved: [[-15, -24], [-13, -35], [0, -39], [13, -35], [15, -30], [0, -33], [-10, -25]],
  afro: [[-22, -12], [-28, -32], [-18, -50], [2, -56], [22, -46], [23, -32], [14, -29], [2, -32], [-9, -24], [-12, -10]],
  bun: [[-14, -14], [-22, -20], [-30, -28], [-28, -40], [-18, -42], [-8, -41], [8, -40], [16, -34], [14, -28], [2, -32], [-9, -18]],
} as const; // prettier-ignore
const FLOW = {
  long: [[-14, -36], [2, -38], [0, -8], [-8, 14], [-20, 24], [-28, 10], [-24, -14]],
  tail: [[-12, -34], [-26, -40], [-40, -22], [-36, 2], [-46, 16], [-28, 8], [-22, -14]],
  braid: [[-12, -34], [-20, -28], [-19, -8], [-24, 10], [-20, 30], [-14, 12], [-10, -10]],
} as const; // prettier-ignore

export interface Super {
  skin?: string;
  /** Uniforme: cor de base, segunda cor e metal. */
  main: string;
  second: string;
  trim: string;
  sign?: keyof typeof SIGNS;
  /** Recorte do uniforme. */
  cut?: 'plain' | 'bib' | 'half' | 'sides' | 'coat' | 'armor' | 'bare';
  /** 1 = heroico; menos é ágil, mais é montanha. */
  bulk?: number;
  woman?: boolean;
  tall?: number;
  hair?: readonly [keyof typeof HAIR, string, (keyof typeof FLOW)?];
  mask?: 'none' | 'domino' | 'visor' | 'hood' | 'helm' | 'fin' | 'half' | 'goggles' | 'dome' | 'blank' | 'void' | 'wrap';
  /** Luz dos olhos. */
  eyes?: string;
  mood?: 'firm' | 'grin' | 'yell';
  beard?: string;
  cape?: string;
  /** Capa curta, asa-delta, sobretudo ou manto rasgado. */
  drape?: 'long' | 'short' | 'glide' | 'torn';
  skirt?: string;
  move: Move;
  /** Voa: corpo suspenso e pernas soltas. */
  fly?: number;
  /** Na mão: origem na mão, ponta para +x. */
  weapon?: (b: Brush, p: Pose, team: string) => void;
  aside?: (b: Brush, p: Pose, hand: Pt, team: string) => void;
  hat?: (b: Brush, p: Pose, team: string) => void;
  behind?: (b: Brush, p: Pose, team: string) => void;
  over?: (b: Brush, p: Pose, team: string) => void;
}

function head(b: Brush, o: Super, p: Pose, team: string) {
  const skin = o.skin ?? SKIN.warm;
  const lit = o.eyes;
  const mask = o.mask ?? 'none';
  const sway = Math.sin(turn(p)) * 2 - (p.k === 'walk' ? 6 : 0) - blow(p) * 8;
  if (o.hair?.[2]) b.blob(FLOW[o.hair[2]].map(([x, y]): Pt => [x + (sway * Math.max(0, y + 30)) / 34, y]), mix(o.hair[1], '#120a24', 0.2)); // prettier-ignore
  if (mask === 'hood') b.blob([[-20, 0], [-23, -26], [-10, -46], [10, -44], [20, -28], [16, -20], [12, 2]], o.cape ?? o.second); // prettier-ignore
  // Casaco sem ninguém dentro: só a gola e três fagulhas onde haveria um rosto.
  if (mask === 'void') {
    b.poly([[-18, 6], [-22, -20], [-8, -10], [2, -4], [12, -11], [20, -22], [17, 6]], o.second); // prettier-ignore
    b.flat(() => b.oval(1, -6, 11, 5, '#0e0a18'));
    for (let i = 0; i < 3; i++) orb(b, -9 + i * 10, -22 - (i % 2) * 8 + Math.sin(turn(p) + i * 2) * 3, 4, o.trim, 3);
    return o.hat?.(b, p, team);
  }
  if (mask === 'blank') {
    b.blob([[-14, -34], [0, -40], [15, -35], [17, -16], [9, 2], [-3, 3], [-14, -10]], '#f4f2ee'); // prettier-ignore
    return o.hat?.(b, p, team);
  }
  // Queixo largo e reto nos homens, mais fino nas mulheres.
  const jaw = o.woman ? 0 : 3;
  b.poly([[-13, -34], [8, -36], [16, -29], [16, -13], [14 + jaw * 0.4, -5], [8 + jaw, 3], [1, 3], [-9 - jaw * 0.4, -5], [-14, -16]], skin); // prettier-ignore
  b.flat(() => {
    b.poly([[-13, -14], [-8, -5], [1, 2], [8, 2], [-2, -3], [-7, -12]], mix(skin, '#3a1626', 0.3)); // prettier-ignore
    b.line([[10, -13], [12, -9], [9, -8]], 1.3, mix(skin, '#3a1626', 0.55)); // prettier-ignore
    if (o.mood === 'yell') b.poly([[4, -6], [13, -6.500], [11, 0], [5, 0]], '#4a1020'); // prettier-ignore
    else if (o.mood === 'grin') b.poly([[3, -5.500], [14, -6.500], [10, -1.500], [6, -1.500]], '#ffffff'); // prettier-ignore
    else b.line([[4, -3.400], [12, -3.900]], 1.7, o.woman ? '#a8303c' : mix(skin, '#3a1626', 0.65)); // prettier-ignore
  });
  if (o.beard) b.poly([[-9, -12], [-3, -7], [4, -7], [14, -7], [15, -2], [7, 9], [-1, 7], [-10, -3]], o.beard); // prettier-ignore
  if (o.beard) b.flat(() => b.line([[5, -3], [11, -3.300]], 1.6, '#2a1420')); // prettier-ignore
  const covered = mask !== 'none' && mask !== 'half';
  const look = (white: string) =>
    b.flat(() => {
      b.poly([[-1, -20], [6, -18], [5, -14.500], [0, -15]], white); // prettier-ignore
      b.poly([[10, -18], [16, -20], [15, -15], [11, -14.500]], white); // prettier-ignore
      if (lit) for (const x of [3, 13]) b.glow(x, -17, 8, lit, 0.7);
    });
  if (!covered) {
    look(lit ?? '#ffffff');
    if (!lit) b.dots([[4, -16.600], [12.800, -16.600]], 1.5, '#2a1a24'); // prettier-ignore
    b.flat(() => { b.line([[-2, -22], [7, -19.500]], 2.3, o.hair?.[1] ?? '#2a1a24'); b.line([[9.500, -19.500], [17, -22]], 2.3, o.hair?.[1] ?? '#2a1a24'); }); // prettier-ignore
  }
  if (mask === 'domino') { b.poly([[-14, -22], [-3, -24], [8, -20], [17, -24], [17, -13], [9, -12], [7, -15], [1, -11], [-13, -15]], o.second); look(lit ?? '#ffffff'); } // prettier-ignore
  if (mask === 'half') b.poly([[-13, -11], [2, -13], [16, -12], [14, -4], [9, 4], [0, 4], [-10, -4]], o.second); // prettier-ignore
  if (mask === 'wrap') { b.poly([[-15, -30], [16, -31], [17, -11], [-14, -11]], o.second); look(lit ?? '#ffffff'); b.poly([[-13, -25], [-32 + sway, -30], [-28 + sway, -20], [-13, -18]], o.second); } // prettier-ignore
  if (o.hair && mask !== 'hood' && mask !== 'helm' && mask !== 'fin') b.poly(HAIR[o.hair[0]], o.hair[1]);
  if (mask === 'visor') { b.poly([[-15, -23], [18, -23], [19, -14], [9, -12], [-14, -16]], '#1a1a2c'); b.flat(() => b.poly([[-2, -20.500], [16.500, -20.500], [16.500, -16], [-2, -17]], lit ?? o.trim)); b.glow(9, -18, 15, lit ?? o.trim, 0.65); } // prettier-ignore
  if (mask === 'hood') { b.flat(() => b.poly([[-10, -34], [14, -34], [16, -20], [-9, -20]], '#120c1c')); look(lit ?? '#ffffff'); b.line([[-14, 0], [-14, -26], [-2, -41], [12, -38], [17, -26]], 4, o.trim); } // prettier-ignore
  if (mask === 'helm' || mask === 'fin') {
    b.poly([[-16, -4], [-18, -28], [-8, -42], [9, -42], [18, -30], [18, -21], [8, -19], [8, -10], [3, -4]], o.main); // prettier-ignore
    if (mask === 'fin') b.poly([[-20, -26], [-12, -54], [8, -46], [15, -36], [0, -38], [-10, -30]], o.trim); // prettier-ignore
    b.flat(() => b.poly([[0, -20], [17, -23], [17, -17], [1, -14.500]], '#120c1c')); // prettier-ignore
    b.flat(() => { b.poly([[3, -19], [8, -18.500], [7, -16]], lit ?? '#ffffff'); b.poly([[11, -19], [16, -20.500], [15, -17]], lit ?? '#ffffff'); }); // prettier-ignore
    if (lit) b.glow(9, -18, 15, lit, 0.7);
  }
  if (mask === 'goggles') { b.line([[-15, -20], [16, -19]], 5, '#2a2430'); for (const x of [2, 13]) { b.oval(x, -18, 6, 5.600, o.trim); b.oval(x, -18, 3.800, 3.600, lit ?? '#9df3ff'); } } // prettier-ignore
  if (mask === 'dome') { look(lit ?? '#ffffff'); b.flat(() => { b.oval(1, -18, 23, 24, '#bfe9ff44'); b.line([[-12, -32], [-5, -38], [4, -39]], 3, '#ffffffcc'); }); b.line([[-18, 2], [18, 3]], 6, o.trim); } // prettier-ignore
  o.hat?.(b, p, team);
}

/** Super-herói articulado: ombros largos, cintura fina, traço de quadrinho e capa com peso. */
export const sup =
  (o: Super): Draw =>
  (b, team, p) => {
    const { c } = b;
    const w = o.bulk ?? 1;
    const girl = !!o.woman;
    const s = strike(o.move, p);
    const a = turn(p);
    const walk = p.k === 'walk' && !o.fly;
    const step = walk ? Math.sin(a) : 0;
    const rise = walk ? Math.abs(Math.cos(a)) * 3.4 : p.k === 'idle' ? Math.sin(a) * 1.1 : 0;
    const plant = p.k === 'hit' ? Math.sin(p.f * Math.PI) * 8 : 3;
    const hip = -42 - rise;
    const sh = hip - 34;
    const dark = mix(o.main, '#0c0818', 0.34);
    const wide = (girl ? 16.5 : 22) * w;
    const waist = (girl ? 8.5 : 11) * (0.45 + w * 0.55);
    c.save();
    c.scale(1, o.tall ?? 1);
    if (o.fly) {
      c.translate(0, -o.fly + Math.sin(a) * 3);
      c.rotate(p.k === 'walk' ? 0.2 : 0.05);
    }
    if (o.move === 'spin' && p.k === 'hit') {
      const k = Math.cos(p.f * TAU);
      c.scale(Math.abs(k) < 0.22 ? (k < 0 ? -0.22 : 0.22) : k, 1);
    }
    const leg = (dir: 1 | -1) => {
      const f: Pt = o.fly
        ? [dir * 5 - 9 - (p.k === 'walk' ? 9 : 0), -9 + dir * 4 + Math.sin(a + dir) * 2]
        : [dir * (9 * w + plant) + step * dir * 15, -4 - Math.max(0, (walk ? Math.cos(a) : 0) * dir) * 9];
      const tone = dir < 0 ? mix(dark, '#0c0818', 0.25) : o.cut === 'half' ? o.second : dark;
      limb(b, [dir * 5 * w, hip], f, 21, -1, (girl ? 10.5 : 12.5) * (0.5 + w * 0.5), tone);
      // Bota até o meio da canela.
      const shin: Pt = [(f[0] * 1.7 + dir * 5 * w * 0.3) / 2, f[1] - 14];
      b.line([shin, [f[0], f[1] - 1]], 11 * (0.5 + w * 0.5), o.second); // prettier-ignore
      b.blob([[f[0] - 7, f[1] - 5], [f[0] + 5, f[1] - 6], [f[0] + 15, f[1] + 1], [f[0] + 12, f[1] + 5], [f[0] - 8, f[1] + 5]], o.second); // prettier-ignore
    };
    const tilt = (run: () => void) => {
      c.save();
      c.translate(0, hip);
      c.rotate(s.lean + (walk ? 0.05 : 0));
      c.translate(0, -hip);
      run();
      c.restore();
    };
    const arm = (from: Pt, hand: Pt, far: boolean) => {
      const thick = (girl ? 8.6 : 12) * (0.35 + w * 0.65);
      const tone = o.cut === 'bare' ? (o.skin ?? SKIN.warm) : o.cut === 'bib' || o.cut === 'sides' ? o.second : o.main;
      if (!girl || o.cut === 'armor') b.oval(from[0], from[1] + 2, 10 * w, 9.4 * w, far ? mix(tone, '#0c0818', 0.3) : tone);
      limb(b, from, hand, 18, 1, thick, far ? mix(tone, '#0c0818', 0.3) : tone);
      // Luva com punho.
      const [dx, dy] = [from[0] - hand[0], from[1] - hand[1]];
      const d = Math.max(1, Math.hypot(dx, dy));
      b.line([[hand[0] + (dx / d) * 9, hand[1] + (dy / d) * 9 + 2], hand], thick * 1.15, o.trim); // prettier-ignore
      b.oval(hand[0], hand[1], 6 * (0.6 + w * 0.4), 6 * (0.6 + w * 0.4), o.trim);
    };
    const wave = Math.sin(a) * 5 - (p.k === 'walk' ? 18 : 0) - s.lean * 36;

    tilt(() => {
      o.behind?.(b, p, team);
      if (o.cape) {
        const len = o.drape === 'short' ? 0.55 : 1;
        const y = (k: number) => sh + 4 + (-6 - sh) * k * len;
        if (o.drape === 'glide') b.poly([[-8, sh], [-54, sh - 22 + wave], [-46, sh + 12], [-58, sh + 30], [-30, sh + 26], [-20, sh + 48], [6, sh + 8]], o.cape); // prettier-ignore
        else if (o.drape === 'torn') b.poly([[-12 * w, sh - 2], [10, sh - 3], [2, y(0.6)], [-6 + wave * 0.5, y(1)], [-14 + wave * 0.6, y(0.8)], [-22 + wave, y(1.02)], [-28 + wave, y(0.78)], [-38 * w + wave, y(0.94)], [-26 * w + wave * 0.4, y(0.45)]], o.cape); // prettier-ignore
        else b.blob([[-14 * w, sh - 4], [10 * w, sh - 4], [3, y(0.5)], [-8 + wave * 0.6, y(1)], [-40 * w + wave, y(1.02)], [-30 * w + wave * 0.45, y(0.45)]], o.cape); // prettier-ignore
        b.flat(() => b.line([[-14 * w, sh + 6], [-22 * w + wave * 0.4, y(0.5)], [-26 * w + wave, y(0.92)]], 2.4, mix(o.cape!, '#0c0818', 0.4))); // prettier-ignore
      }
      arm([-wide + 4, sh + 3], s.off, true);
      o.aside?.(b, p, s.off, team);
    });
    leg(-1);
    leg(1);
    tilt(() => {
      if (o.skirt) b.poly([[-waist - 1, hip - 6], [waist + 1, hip - 6], [waist + 9 + step * 4, hip + 16], [-waist - 9 + step * 4, hip + 16]], o.skirt); // prettier-ignore
      const bare = o.cut === 'bare';
      const body: Pt[] = girl
        ? [[-wide, sh - 1], [-4, sh - 5], [wide, sh - 1], [wide - 1, sh + 13], [waist, hip - 10], [waist + 4, hip + 5], [-waist - 4, hip + 5], [-waist, hip - 10], [-wide + 1, sh + 13]] // prettier-ignore
        : [[-wide, sh + 1], [-7, sh - 6], [7, sh - 6], [wide, sh + 1], [wide - 1, sh + 14], [waist + 1, hip - 6], [waist, hip + 5], [-waist, hip + 5], [-waist - 1, hip - 6], [-wide + 1, sh + 14]]; // prettier-ignore
      b.poly(body, bare ? (o.skin ?? SKIN.warm) : o.main);
      if (o.cut === 'bib') b.poly([[-9, sh - 4], [11, sh - 4], [wide - 4, sh + 11], [3, hip - 7], [-wide + 8, sh + 11]], o.second); // prettier-ignore
      if (o.cut === 'half') b.poly([[1, sh - 5], [wide - 1, sh + 1], [wide - 2, sh + 14], [waist, hip - 6], [waist, hip + 4], [1, hip + 4]], o.second); // prettier-ignore
      if (o.cut === 'sides') for (const k of [-1, 1]) b.poly([[k * (wide - 1), sh + 6], [k * (waist - 3), hip - 8], [k * (waist - 2), hip + 4], [k * waist, hip - 5]], o.second); // prettier-ignore
      if (o.cut === 'coat') for (const k of [-1, 1]) b.poly([[k * wide, sh], [k * 6, sh - 4], [k * 4, hip - 6], [k * 7 + step * 3, hip + 26], [k * (waist + 10) + step * 3, hip + 26], [k * (waist + 1), hip - 6]], o.second); // prettier-ignore
      if (o.cut === 'armor') { b.poly([[-wide + 1, sh + 1], [wide - 1, sh + 1], [wide - 4, sh + 15], [3, sh + 21], [-wide + 4, sh + 15]], o.second); for (const y of [-12, -5]) b.line([[-waist, hip + y], [waist, hip + y]], 2, o.trim); } // prettier-ignore
      // Peito e abdome marcados, como em quadrinho.
      const ink = mix(bare ? (o.skin ?? SKIN.warm) : o.main, '#0c0818', 0.5);
      if (o.cut !== 'coat' && o.cut !== 'armor')
        b.flat(() => {
          b.line([[-wide + 6, sh + 13], [-3, sh + 16], [2, sh + 12]], 1.7, ink); // prettier-ignore
          b.line([[2, sh + 12], [7, sh + 16], [wide - 4, sh + 12]], 1.7, ink); // prettier-ignore
          if (!girl) for (const y of [-14, -7]) b.line([[-4, hip + y], [2, hip + y + 1], [8, hip + y]], 1.4, ink); // prettier-ignore
        });
      if (o.sign) {
        c.save();
        c.translate(2, sh + 9);
        SIGNS[o.sign](b, o.trim);
        c.restore();
      }
      // Cinto com a cor do time: de quem é a tropa se lê aqui e na faixa do braço.
      b.poly([[-waist - 2, hip - 3], [waist + 2, hip - 3], [waist + 1, hip + 5], [-waist - 1, hip + 5]], team); // prettier-ignore
      b.oval(2, hip + 1, 4.2, 4, o.trim);
      if (o.cape) { b.oval(-wide + 7, sh + 1, 3.6, 3.6, o.trim); b.oval(wide - 6, sh + 1, 3.6, 3.6, o.trim); } // prettier-ignore
      c.save();
      c.translate(2, sh - 4);
      c.rotate(-s.lean * 0.6);
      c.scale(0.98, 0.98);
      head(b, o, p, team);
      c.restore();
      if (o.weapon) {
        c.save();
        c.translate(...s.hand);
        c.rotate(s.arm);
        o.weapon(b, p, team);
        c.restore();
      }
      const near: Pt = [wide - 4, sh + 3];
      arm(near, s.hand, false);
      b.line([[near[0] - 5, near[1] + 10], [near[0] + 6, near[1] + 9]], 4, team); // prettier-ignore
    });
    o.over?.(b, p, team);
    c.restore();
  };

// ----- Armas e poderes ---------------------------------------------------------

export const pole = (b: Brush, from: number, to: number, w = 4.4, color: string = C.steel) => b.line([[from, 0], [to, 0]], w, color); // prettier-ignore
/** Energia na mão: cresce no golpe. */
export const charge =
  (color: string, r = 6) =>
  (b: Brush, p: Pose) =>
    orb(b, 9, 0, r + blow(p) * 6, color, 2.8 + blow(p));
export const beam = (color: string) => (b: Brush, p: Pose) => {
  orb(b, 8, 0, 5 + blow(p) * 3, color, 3);
  if (blow(p) > 0.2) { b.flat(() => b.line([[8, 0], [66, 0]], 5 * blow(p), '#ffffff')); b.glow(40, 0, 34, color, 0.8); } // prettier-ignore
};
export const fistOf = (metal: string, glow?: string) => (b: Brush, p: Pose) => {
  b.poly([[-12, -9], [2, -11], [14, -10], [18, -4], [18, 6], [12, 11], [-12, 9]], metal); // prettier-ignore
  b.flat(() => { for (const y of [-4, 1, 6]) b.line([[9, y], [17, y]], 1.5, mix(metal, '#0c0818', 0.5)); }); // prettier-ignore
  if (glow) b.glow(12, 0, 18 + blow(p) * 26, glow, 0.8);
};
export const blade =
  (color: string, len = 48, glow?: string) =>
  (b: Brush, p: Pose) => {
    b.line([[-7, 0], [5, 0]], 5, '#2a2430'); // prettier-ignore
    b.poly([[4, -8], [8, -8], [8, 8], [4, 8]], C.gold); // prettier-ignore
    b.poly([[8, -4.500], [len - 8, -4], [len, 0], [len - 8, 3], [8, 3]], color); // prettier-ignore
    if (glow) b.glow(len * 0.6, 0, 18 + blow(p) * 20, glow, 0.7);
  };
export const hammer =
  (color: string, head = 17) =>
  (b: Brush) => {
    pole(b, -20, 38, 5.4, '#4a4458');
    b.poly([[30, -head], [50, -head], [50, head], [30, head]], color); // prettier-ignore
    b.poly([[27, -head - 3], [53, -head - 3], [53, -head + 3], [27, -head + 3]], mix(color, '#ffffff', 0.3)); // prettier-ignore
  };
export const cannon = (color: string, lit: string) => (b: Brush, p: Pose) => {
  b.poly([[-18, -8], [16, -9], [16, 9], [-18, 8]], color); // prettier-ignore
  b.poly([[14, -6], [42, -7], [42, 7], [14, 6]], mix(color, '#0c0818', 0.35)); // prettier-ignore
  b.poly([[38, -10], [48, -10], [48, 10], [38, 10]], color); // prettier-ignore
  b.glow(48, 0, 9 + blow(p) * 34, lit, 0.9);
};
/** Pluma ou labareda em volta do corpo. */
export const blaze = (color: string, hot: string) => (b: Brush, p: Pose) => {
  for (const [x, y, k] of [[-22, -28, 1], [-14, -72, 0.9], [14, -78, 0.7], [20, -30, 0.7]] as const) b.flame(x, y, 24 * k, 38 * k + blow(p) * 14, turn(p) + x, [color, hot, '#fff3c4']); // prettier-ignore
  b.glow(0, -54, 66, color, 0.45);
};
export const halo = (color: string, r = 62, alpha = 0.4) => (b: Brush, p: Pose) => b.glow(0, -58, r + Math.sin(turn(p)) * 4 + blow(p) * 16, color, alpha); // prettier-ignore
export const rings =
  (color: string, n = 3) =>
  (b: Brush, p: Pose) =>
    b.flat(() => {
      const { c } = b;
      c.strokeStyle = color;
      c.lineWidth = 2.4;
      for (let i = 0; i < n; i++) {
        const k = ((p.f + i / n) % 1) * 0.8 + 0.3;
        c.globalAlpha = 1.1 - k;
        c.beginPath();
        c.ellipse(0, -60, 50 * k, 56 * k, 0, 0, TAU);
        c.stroke();
      }
      c.globalAlpha = 1;
    });
export const wings =
  (color: string, tip: string, size = 1) =>
  (b: Brush, p: Pose) => {
    const f = Math.sin(turn(p)) * 9 + blow(p) * 10;
    for (const k of [-1, 0.72]) b.poly([[k * 8, -70], [k * 40 * size, -100 - f], [k * 70 * size, -96 - f * 1.4], [k * 60 * size, -78 - f], [k * 64 * size, -62 - f * 0.6], [k * 44 * size, -62], [k * 40 * size, -46], [k * 10, -48]], k < 0 ? color : mix(color, '#0c0818', 0.25)); // prettier-ignore
    b.flat(() => { for (const k of [-1, 0.72]) b.line([[k * 12, -68], [k * 40 * size, -92 - f], [k * 64 * size, -90 - f * 1.3]], 3, tip); }); // prettier-ignore
  };
export { turn } from './rig';
