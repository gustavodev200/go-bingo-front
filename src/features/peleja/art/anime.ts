import { C, mix, type Brush, type Pt } from './brush';
import { human, turn, type Draw, type Look, type Pose } from './rig';

/** Força do golpe: 0 fora dele, 1 no contato. */
export const blow = (p: Pose) => (p.k === 'hit' ? Math.max(0, 1 - Math.abs(p.f - 0.5) * 2.4) : 0);
export const SKIN = {
  fair: '#f6cfae',
  warm: '#e6a878',
  tan: '#c98656',
  brown: '#8d5638',
  deep: '#633a2a',
} as const;

// ----- Rosto -----------------------------------------------------------------

export interface AnimeFace {
  skin?: string;
  iris?: string;
  brow?: string;
  mood?: 'calm' | 'fierce' | 'sly' | 'sweet' | 'asleep';
  mouth?: 'smile' | 'grin' | 'open' | 'flat' | 'none';
  /** Olho sem pupila, aceso. */
  lit?: string;
  cheeks?: boolean;
}
const EYES: Pt[] = [[2, 0], [13.5, 0]]; // prettier-ignore
/** Rosto de três quartos: queixo fino, olhos grandes com dois brilhos. */
export function animeFace(b: Brush, o: AnimeFace = {}) {
  const skin = o.skin ?? SKIN.fair;
  const mood = o.mood ?? 'calm';
  b.blob([[-17, -31], [-4, -38], [14, -36], [21, -24], [18, -9], [9, 3], [1, 2], [-12, -6], [-18, -18]], skin); // prettier-ignore
  b.oval(-12, -14, 3.6, 5, mix(skin, '#b0503c', 0.16));
  b.flat(() => {
    b.blob([[-13, -9], [-2, -2], [8, 1], [3, 3], [-10, -4]], mix(skin, '#6a2a3a', 0.2)); // prettier-ignore
    for (const [x] of EYES) {
      if (o.lit) {
        b.oval(x, -16, 3.6, mood === 'fierce' ? 3 : 4.4, o.lit);
        b.glow(x, -16, 8, o.lit, 0.45);
        continue;
      }
      if (mood === 'asleep') {
        b.line([[x - 4, -15], [x, -13], [x + 4, -15]], 2, '#2a1a24'); // prettier-ignore
        continue;
      }
      const tall = mood === 'sweet' ? 7 : mood === 'sly' ? 4.2 : mood === 'fierce' ? 5 : 6;
      const iris = o.iris ?? '#4a7fd0';
      b.oval(x, -15.5, 4.4, tall, '#ffffff');
      b.oval(x + 0.9, -15.2, 3.2, tall * 0.88, mix(iris, '#0c0818', 0.45));
      b.oval(x + 0.9, -13.6, 2.6, tall * 0.55, iris);
      b.oval(x + 1, -15.4, 1.4, tall * 0.42, '#120a18');
      b.oval(x + 2.2, -18 + (6 - tall) * 0.4, 1.4, 1.6, '#ffffff');
      b.oval(x - 0.5, -12.6, 0.8, 0.9, '#ffffff');
      b.line([[x - 5, -15.5 - tall * 0.62], [x, -16.5 - tall], [x + 5, -15.5 - tall * 0.7]], 2.4, '#1c111c'); // prettier-ignore
    }
    const brow = o.brow ?? '#3a241c';
    const tilt = mood === 'fierce' ? 3.4 : mood === 'sly' ? 1.6 : mood === 'sweet' ? -1.4 : 0.4;
    b.line([[-3, -26 - tilt * 0.4], [6, -26 + tilt * 0.7]], 2.4, brow); // prettier-ignore
    b.line([[10, -26 + tilt * 0.7], [18, -26 - tilt * 0.4]], 2.4, brow); // prettier-ignore
    b.line([[10.4, -9.6], [11.4, -8.6]], 1.4, mix(skin, '#5a1f10', 0.5)); // prettier-ignore
    if (o.cheeks) for (const x of [-3, 16]) b.oval(x, -8, 3.4, 1.8, mix(skin, '#ff5a6a', 0.4));
    const lip = mix(skin, '#6a1a18', 0.65);
    const m = o.mouth ?? 'smile';
    if (m === 'smile') b.line([[4, -5], [8, -3], [13, -5.4]], 1.7, lip); // prettier-ignore
    if (m === 'flat') b.line([[5, -4], [12, -4.4]], 1.7, lip); // prettier-ignore
    if (m === 'grin') {
      b.blob([[2, -7], [15, -7.6], [11, -1], [6, -0.6]], '#5a1626'); // prettier-ignore
      b.poly([[3.4, -6.4], [14, -6.8], [13, -4.4], [4.4, -4]], '#ffffff'); // prettier-ignore
    }
    if (m === 'open') {
      b.oval(8.6, -3.8, 3.8, 3.4, '#5a1626');
      b.oval(8.6, -2, 2.4, 1.4, '#ff7a80');
    }
  });
}

// ----- Cabelo ----------------------------------------------------------------

const BANGS = {
  zig: [[20, -17], [15, -26], [11, -18], [5, -27], [-1, -18], [-6, -27], [-12, -14], [-16, -20]],
  side: [[21, -16], [14, -26], [2, -27], [-8, -19], [-14, -8], [-17, -16]],
  blunt: [[20, -20], [12, -21], [4, -21], [-8, -20], [-12, -8], [-18, -8]],
  part: [[21, -9], [18, -23], [7, -34], [-3, -24], [-11, -8], [-18, -10]],
  back: [[19, -26], [10, -31], [-4, -30], [-12, -20], [-14, -10], [-18, -14]],
} as const; // prettier-ignore
const CROWN = {
  round: [[-22, -22], [-20, -38], [-6, -47], [12, -45], [23, -33]],
  tufts: [[-24, -20], [-29, -35], [-20, -36], [-24, -52], [-9, -45], [-4, -60], [6, -47], [19, -55], [18, -43], [29, -40], [23, -29]],
  swept: [[-22, -18], [-34, -30], [-24, -33], [-38, -48], [-18, -44], [-22, -58], [2, -48], [16, -45], [23, -32]],
  tall: [[-20, -20], [-21, -40], [-14, -58], [4, -66], [18, -56], [22, -36]],
  flat: [[-21, -20], [-22, -42], [-10, -47], [14, -46], [22, -38], [22, -30]],
} as const; // prettier-ignore
export interface Hair {
  color: string;
  bangs?: keyof typeof BANGS;
  crown?: keyof typeof CROWN;
  /** O que desce por trás. */
  tail?: 'long' | 'bob' | 'pony' | 'braid' | 'twin' | 'puffs' | 'bun' | 'comet';
  tip?: string;
}
function hairBack(b: Brush, h: Hair, p: Pose) {
  const s = Math.sin(turn(p)) * 3 - (p.k === 'walk' ? 7 : 0) - blow(p) * 10;
  const tip = h.tip ?? h.color;
  const dark = mix(h.color, '#120a24', 0.22);
  switch (h.tail) {
    case 'long':
      b.blob([[-20, -34], [4, -40], [6, -4], [-2 + s * 0.4, 22], [-14 + s, 40], [-22 + s, 28], [-30 + s, 34], [-28, 4]], dark); // prettier-ignore
      return b.flat(() => b.line([[-18, -10], [-20 + s * 0.4, 10], [-20 + s, 28]], 3, tip)); // prettier-ignore
    case 'bob':
      return b.blob([[-22, -34], [6, -40], [20, -10], [14, 4], [2, 0], [-14, 6], [-26, 4 + s * 0.3], [-26, -14]], dark); // prettier-ignore
    case 'pony':
      b.blob([[-14, -38], [-32, -46], [-46 + s, -26], [-42 + s * 1.4, 4], [-52 + s * 2, 18], [-32 + s, 8], [-26 + s * 0.6, -14]], dark); // prettier-ignore
      return b.oval(-19, -37, 5, 6, tip);
    case 'braid':
      for (let i = 0; i < 6; i++) b.oval(-18 - i * 3 + s * i * 0.32, -10 + i * 10, 8 - i * 0.6, 7, i % 2 ? h.color : dark);
      return b.oval(-36 + s * 2, 52, 4, 6, tip);
    case 'twin':
      for (const [x, k] of [
        [-20, 1],
        [14, 0.8],
      ] as const) {
        b.blob([[x, -40], [x - 18, -46], [x - 28 + s, -20], [x - 22 + s * 1.5, 14], [x - 12 + s, 0], [x - 6, -20]], k < 1 ? dark : h.color); // prettier-ignore
        b.oval(x - 5, -40, 4.6, 4.6, tip);
      }
      return;
    case 'puffs':
      for (const x of [-20, 18]) {
        b.oval(x, -42, 15, 14, dark);
        b.dots([[x - 5, -46], [x + 5, -40], [x - 2, -36]], 3, mix(h.color, '#ffffff', 0.14)); // prettier-ignore
      }
      return;
    case 'bun':
      b.oval(-13, -50, 11, 10, dark);
      return b.line([[-24, -56], [-2, -45]], 2.6, tip); // prettier-ignore
    case 'comet':
      // Cauda de cometa: corre para trás e nunca para.
      b.blob([[-10, -44], [-34, -52 + s], [-62, -44 + s * 2], [-92, -20 + s * 3], [-66, -24 + s * 2], [-74, 2 + s * 2], [-44, -12 + s], [-28, 2], [-14, -8]], h.color); // prettier-ignore
      b.flat(() => b.blob([[-16, -34], [-44, -40 + s], [-78, -22 + s * 2.4], [-46, -24 + s], [-22, -14]], tip)); // prettier-ignore
      return b.glow(-52, -26, 46, tip, 0.5);
  }
}
function hairFront(b: Brush, h: Hair) {
  b.poly([...CROWN[h.crown ?? 'round'], ...BANGS[h.bangs ?? 'zig']], h.color);
  b.flat(() => b.line([[-12, -36], [0, -40], [13, -36]], 2.6, mix(h.color, '#ffffff', 0.45))); // prettier-ignore
}

// ----- Personagem ------------------------------------------------------------

export interface Hero extends Omit<Look, 'head'>, AnimeFace {
  hair?: Hair;
  /** Chapéu, óculos, chifres: por cima do cabelo. */
  hat?: (b: Brush, p: Pose) => void;
  hatBack?: (b: Brush, p: Pose) => void;
  /** Rosto próprio, no lugar do comum. */
  mask?: (b: Brush, p: Pose) => void;
  under?: (b: Brush, p: Pose) => void;
  over?: (b: Brush, p: Pose) => void;
  /** Altura do pulo ou do voo do desenho. */
  float?: number;
}
export const hero =
  (make: (team: string) => Hero): Draw =>
  (b, team, p) => {
    const o = make(team);
    b.c.save();
    if (o.float) b.c.translate(0, -o.float + Math.sin(turn(p)) * 3);
    o.under?.(b, p);
    human(b, {
      ...o,
      head: (d, q) => {
        // Cabeça grande: o rosto precisa ser lido no campo.
        d.c.scale(1.2, 1.2);
        o.hatBack?.(d, q);
        if (o.hair) hairBack(d, o.hair, q);
        if (o.mask) o.mask(d, q);
        else animeFace(d, o);
        if (o.hair) hairFront(d, o.hair);
        o.hat?.(d, q);
      },
    }, p); // prettier-ignore
    o.over?.(b, p);
    b.c.restore();
  };

// ----- Roupa: origem no quadril, ombros perto de -36 -------------------------

export const scarf = (b: Brush, color: string) => {
  b.blob([[-14, -38], [2, -42], [15, -37], [12, -29], [0, -27], [-13, -30]], color); // prettier-ignore
  b.blob([[-10, -33], [-3, -32], [-6, -10], [-16, -12]], color); // prettier-ignore
};
export const jacket = (b: Brush, color: string, shirt: string, trim: string = C.gold) => {
  b.poly([[-4, -38], [9, -38], [7, 4], [0, 4]], shirt); // prettier-ignore
  b.poly([[-15, -36], [-4, -39], [1, -16], [-2, 7], [-16, 6]], color); // prettier-ignore
  b.poly([[9, -39], [15, -35], [15, 6], [7, 7], [6, -16]], color); // prettier-ignore
  b.flat(() => {
    b.line([[-4, -36], [1, -16], [-2, 6]], 2, trim); // prettier-ignore
    b.line([[9, -36], [6, -16], [7, 6]], 2, trim); // prettier-ignore
  });
};
export const sash = (b: Brush, color: string) => {
  b.poly([[-14, -9], [14, -9], [14, -1], [-14, -1]], color); // prettier-ignore
  b.blob([[-9, -3], [0, -3], [-5, 17], [-15, 15]], color); // prettier-ignore
};
export const apron = (b: Brush, color: string) => {
  b.poly([[-7, -34], [9, -34], [10, -14], [14, 12], [-13, 12], [-8, -14]], color); // prettier-ignore
  b.poly([[-5, -4], [8, -4], [8, 5], [-5, 5]], mix(color, '#000000', 0.12)); // prettier-ignore
};
export const buttons = (b: Brush, color: string = C.gold) => b.dots([[4, -28], [4, -19], [4, -10]], 2.2, color); // prettier-ignore
export const star = (b: Brush, x: number, y: number, r: number, color: string) =>
  b.poly(Array.from({ length: 8 }, (_, i): Pt => [x + Math.sin((i / 4) * Math.PI) * (i % 2 ? r * 0.36 : r), y - Math.cos((i / 4) * Math.PI) * (i % 2 ? r * 0.36 : r)]), color); // prettier-ignore
export const gear = (b: Brush, x: number, y: number, r: number, color: string, spin = 0) => {
  const pts: Pt[] = [];
  for (let i = 0; i < 24; i++) {
    const a = spin + (i / 24) * Math.PI * 2;
    const d = i % 3 ? r : r * 1.32;
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  b.poly(pts, color);
  b.oval(x, y, r * 0.42, r * 0.42, mix(color, '#100818', 0.55));
};
export const goggles = (b: Brush, y: number, glass: string) => {
  b.line([[-20, y + 1], [21, y - 1]], 4, '#4a3326'); // prettier-ignore
  for (const x of [3, 14]) {
    b.oval(x, y, 6.4, 6, C.gold);
    b.oval(x, y, 4, 3.8, glass);
  }
};

// ----- Armas e objetos: origem na mão, ponta para +x ---------------------------

export const pole = (b: Brush, from: number, to: number, w = 4.4, color: string = C.wood) => b.line([[from, 0], [to, 0]], w, color); // prettier-ignore
export const orb = (b: Brush, x: number, y: number, r: number, color: string, glow = 2.4) => {
  b.oval(x, y, r, r, color);
  b.flat(() => b.oval(x - r * 0.3, y - r * 0.35, r * 0.3, r * 0.26, '#ffffff'));
  b.glow(x, y, r * glow, color, 0.7);
};
/** Guarda-chuva: aberto como escudo ou fechado como espada. */
export const umbrella = (b: Brush, open: boolean, cloth: string, rib: string) => {
  if (!open) {
    pole(b, -16, 50, 3.6, '#3a2f45');
    b.blob([[4, -5], [34, -6], [50, 0], [34, 6], [4, 5]], cloth); // prettier-ignore
    return b.line([[-16, 0], [-22, 6], [-15, 10]], 3.6, C.gold); // prettier-ignore
  }
  pole(b, -10, 26, 3.6, '#3a2f45');
  b.blob([[24, 0], [12, -14], [8, -34], [26, -28], [36, 0], [26, 28], [8, 34], [12, 14]], cloth); // prettier-ignore
  b.flat(() => {
    for (const y of [-26, 0, 26]) b.line([[10, y * 1.15], [35, y * 0.1]], 1.8, rib); // prettier-ignore
  });
};
export const pan = (b: Brush, fire: boolean, p: Pose) => {
  pole(b, -8, 20, 5, '#3a2a2a');
  b.oval(36, 0, 18, 13, '#4a4a58');
  b.flat(() => b.oval(36, -1, 13, 8, '#2a2a34'));
  if (!fire) return;
  b.c.save();
  b.c.translate(36, 0);
  b.c.rotate(Math.PI / 2.6);
  b.flame(0, 4, 24 + blow(p) * 16, 28 + blow(p) * 26, turn(p));
  b.c.restore();
};
export const ribbon = (b: Brush, color: string, p: Pose) => {
  pole(b, -4, 14, 3, C.gold);
  const s = Math.sin(turn(p)) * 8;
  b.line([[14, 0], [28, -14 + s], [40, 6 - s], [54, -10 + s], [66, 4]], 6, color); // prettier-ignore
};
export { turn } from './rig';
