import type { PelejaBodyId } from '@/contracts';
import { blow, gear, orb, star, turn } from './anime';
import { shield } from './arms';
import { C, mix, type Brush, type Pt } from './brush';
import { mantis, sentinel } from './heroes';
import { beast, limb, TAU, type Draw, type Pose } from './rig';

// ----- Peças comuns ------------------------------------------------------------

/** Dois olhos de bicho; `mad` inclina, `lit` acende. */
function eyes(b: Brush, x: number, y: number, r: number, gap: number, o: { iris?: string; mad?: boolean; lit?: boolean } = {}) {
  b.flat(() => {
    for (const dx of [0, gap]) {
      if (o.lit) {
        b.oval(x + dx, y, r, r, o.iris ?? '#fff3b8');
        b.glow(x + dx, y, r * 2.4, o.iris ?? '#fff3b8', 0.5);
        continue;
      }
      b.oval(x + dx, y, r, r * 1.2, '#ffffff');
      b.oval(x + dx + r * 0.25, y + r * 0.1, r * 0.6, r * 0.85, o.iris ?? '#241a30');
      b.oval(x + dx + r * 0.45, y - r * 0.4, r * 0.26, r * 0.3, '#ffffff');
    }
    if (o.mad) {
      b.line([[x - r * 1.2, y - r * 1.7], [x + r, y - r * 1.1]], r * 0.55, '#241a30'); // prettier-ignore
      b.line([[x + gap - r, y - r * 1.1], [x + gap + r * 1.2, y - r * 1.7]], r * 0.55, '#241a30'); // prettier-ignore
    }
  });
}
const smile = (b: Brush, x: number, y: number, w: number, open = 0) =>
  b.flat(() => (open > 0.15 ? b.oval(x, y, w * 0.7, w * open, '#5a1626') : b.line([[x - w, y - 1], [x, y + w * 0.5], [x + w, y - 1]], 2.2, '#241a30'))); // prettier-ignore
/** Pulo de quem não tem pernas: estica no ar, amassa no chão. */
function hop(b: Brush, p: Pose, run: () => void, high = 14) {
  const { c } = b;
  const j = p.k === 'walk' ? Math.abs(Math.sin(turn(p))) : 0;
  const s = p.k === 'idle' ? Math.sin(turn(p)) * 0.03 : p.k === 'walk' ? (j - 0.45) * 0.24 : p.f < 0.5 ? -p.f * 0.4 : (1 - p.f) * 0.4;
  c.save();
  c.translate(blow(p) * 16, -j * high);
  c.scale(1 - s, 1 + s);
  run();
  c.restore();
}
const tiny = (b: Brush, p: Pose, x: number, y: number, color: string) => {
  const go = p.k === 'walk' ? Math.sin(turn(p)) * 9 : 0;
  for (const s of [-1, 1]) limb(b, [x + s * 8, y], [x + s * 9 + go * s, -3], 9, -1, 6, color);
};

// ----- Bichos e coisas vivas ---------------------------------------------------

const drop: Draw = (b, team, p) =>
  hop(b, p, () => {
    const s = Math.sin(turn(p)) * 3;
    b.blob([[-28, -4], [-32, -26], [-16, -52], [2 + s, -88], [18, -52], [32, -26], [28, -4], [0, 4]], '#58b4ea'); // prettier-ignore
    b.flat(() => { b.blob([[-20, -14], [-22, -32], [-10, -48], [-12, -26]], '#c4ecff'); b.oval(14, -16, 6, 4, '#8ad4fa'); }); // prettier-ignore
    eyes(b, -4, -32, 5.6, 17, { mad: true });
    smile(b, 6, -16, 6, blow(p));
    b.poly([[-26, -10], [27, -10], [26, -2], [-25, -2]], team); // prettier-ignore
  });
const puddle: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.oval(0, -3, 50 + Math.sin(a) * 4, 12, '#2f86c0');
  b.blob([[-36, -4], [-40, -34], [-26, -70 + Math.sin(a) * 4], [4, -88 + Math.sin(a + 1) * 3], [30, -72], [38, -34], [36, -4]], '#3f9fd8'); // prettier-ignore
  b.blob([[24, -50], [48 + k * 22, -66 + k * 20], [62 + k * 32, -46 + k * 8], [46 + k * 20, -30], [26, -30]], '#58b4ea'); // prettier-ignore
  b.blob([[-30, -50], [-52, -44], [-56, -24], [-40, -22], [-28, -32]], '#58b4ea'); // prettier-ignore
  b.flat(() => {
    b.blob([[-24, -40], [-18, -66], [0, -76], [-10, -52]], '#a4dcf8'); // prettier-ignore
    for (let i = 0; i < 3; i++) b.oval(-14 + i * 16, -16 - ((p.f + i / 3) % 1) * 34, 3.4, 3.4, '#c4ecff');
  });
  eyes(b, 2, -56, 6.4, 20, { iris: '#143a5c' });
  smile(b, 14, -38, 8, k);
  b.c.save();
  // Barquinho de papel como chapéu.
  b.c.translate(0, -86 + Math.sin(a) * 3);
  b.poly([[-26, -8], [26, -8], [16, 6], [-16, 6]], '#fff8e6'); // prettier-ignore
  b.poly([[-10, -8], [0, -28], [10, -8]], team); // prettier-ignore
  b.c.restore();
};
const cyclone: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.glow(0, -70, 86, '#7fd0ff', 0.35 + k * 0.4);
  for (let i = 0; i < 7; i++) {
    const y = -8 - i * 17;
    const w = 13 + i * 10;
    b.oval(Math.sin(a + i * 0.7) * (9 - i), y, w, 8 + i * 1.7, mix('#5a7aa8', '#dff2ff', i / 8), Math.sin(a + i) * 0.1);
  }
  b.flat(() => { for (let i = 1; i < 7; i++) b.line([[-8 - i * 7, -10 - i * 17], [Math.sin(a * 2 + i) * 12, -4 - i * 17], [8 + i * 7, -11 - i * 17]], 2.4, '#ffffff99'); }); // prettier-ignore
  b.oval(6, -78, 21, 18, '#ffffff');
  b.flat(() => { b.oval(11, -78, 11, 13, '#ffd04a'); b.oval(13, -78, 4, 10, '#1f2440'); b.oval(8, -84, 3, 3, '#ffffff'); }); // prettier-ignore
  b.poly([[-34, -122], [-44, -150], [-22, -138], [0, -162], [22, -138], [46, -150], [36, -122]], C.gold); // prettier-ignore
  b.poly([[-30, -126], [32, -126], [34, -118], [-32, -118]], team); // prettier-ignore
  b.flat(() => b.line([[44, -92], [58 + k * 18, -84], [52 + k * 18, -72], [70 + k * 34, -58]], 4, '#ffe14a')); // prettier-ignore
  b.glow(58 + k * 20, -76, 18 + k * 30, '#ffe14a', 0.8);
};
const cuckoo: Draw = (b, team, p) => {
  const flap = Math.sin(turn(p) * (p.k === 'idle' ? 2 : 1));
  const k = blow(p);
  b.c.save();
  b.c.translate(k * 14, -44 - flap * 3 + k * 12);
  b.c.rotate(k * 0.4);
  b.poly([[-2, -6], [-30, -30 - flap * 26], [-46, -14 - flap * 26], [-34, 4]], '#c08a3a'); // prettier-ignore
  b.blob([[-30, 0], [-12, -22], [18, -22], [30, -2], [14, 18], [-16, 16]], '#e8644a'); // prettier-ignore
  b.poly([[-26, -2], [-54, -8], [-48, 4], [-54, 14], [-24, 10]], '#c08a3a'); // prettier-ignore
  b.oval(22, -18, 16, 15, '#f28a5c');
  b.poly([[34, -24], [56, -16], [34, -9]], '#ffd04a'); // prettier-ignore
  eyes(b, 24, -20, 5.4, 0, { mad: true });
  gear(b, -2, 0, 9, C.gold, turn(p));
  b.poly([[2, -8], [-20, -34 - flap * 30], [-38, -16 - flap * 30], [-22, 6]], '#e0a84a'); // prettier-ignore
  b.line([[-4, 16], [-4, 26], [2, 30]], 3, C.gold); // prettier-ignore
  // Chave de corda girando nas costas.
  b.oval(-12, -28, 6 * Math.abs(Math.cos(turn(p))) + 1.5, 6, team);
  b.c.restore();
};
/** Pipa grande com piloto pendurado. */
const kite: Draw = (b, team, p) => {
  const s = Math.sin(turn(p)) * 5;
  const k = blow(p);
  b.c.save();
  b.c.translate(-k * 6, -60 + s * 0.6);
  b.line([[-20, 10], [-44 + s, 28], [-36 - s, 46], [-60 + s, 60]], 3, '#fff2d0'); // prettier-ignore
  for (const [x, y] of [[-42 + s, 27], [-38 - s, 45]]) b.poly([[x - 8, y - 5], [x + 8, y + 5], [x + 8, y - 5], [x - 8, y + 5]], '#ffd04a'); // prettier-ignore
  b.poly([[-50, -8], [4, -58], [54, -12], [4, 16]], team); // prettier-ignore
  b.poly([[4, -58], [54, -12], [4, 16]], '#fff2d0'); // prettier-ignore
  b.line([[-50, -8], [54, -12]], 3, C.wood); // prettier-ignore
  b.line([[4, -58], [4, 16]], 3, C.wood); // prettier-ignore
  b.blob([[-14, 12], [18, 12], [22, 30], [10, 40], [-12, 36]], '#e0a03a'); // prettier-ignore
  b.oval(8, 4, 15, 14, '#f6cfae');
  b.blob([[-8, 4], [-9, -10], [6, -15], [22, -8], [20, -2], [4, -4]], '#7a4a2a'); // prettier-ignore
  eyes(b, 9, 5, 3.6, 9);
  b.line([[14, 26], [36 + k * 8, 22]], 7, '#4a5c7a'); // prettier-ignore
  if (k) b.glow(44, 22, 26 * k, '#ffe14a', 0.9);
  b.c.restore();
};
const whale: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.c.save();
  b.c.translate(k * 10, -46 + Math.sin(a) * 3);
  b.c.rotate(k * 0.35);
  b.blob([[-44, -6], [-74, -30 + Math.sin(a) * 8], [-84, -14 + Math.sin(a) * 8], [-66, 0], [-80, 14 + Math.sin(a) * 8], [-46, 10]], '#8fb4e6'); // prettier-ignore
  b.blob([[-54, 0], [-40, -34], [0, -46], [42, -36], [58, -6], [46, 22], [0, 30], [-40, 18]], '#a9caf2'); // prettier-ignore
  b.blob([[-30, 14], [10, 6], [54, 2], [44, 20], [0, 28]], '#f4f8ff'); // prettier-ignore
  b.flat(() => { for (const x of [-8, 8, 24]) b.line([[x, 14], [x + 4, 24]], 2, '#b8cce8'); }); // prettier-ignore
  b.blob([[-10, 8], [6, 12], [-8, 34 + Math.sin(a) * 6], [-22, 28]], '#8fb4e6'); // prettier-ignore
  eyes(b, 34, -10, 5.4, 0);
  b.flat(() => b.oval(24, 2, 6, 3, '#ff9ab0'));
  smile(b, 46, 4, 6);
  b.poly([[-26, -40], [-4, -45], [-2, -26], [-24, -22]], team); // prettier-ignore
  b.flat(() => { for (let i = 0; i < 3; i++) { const f = (p.f + i / 3) % 1; b.oval(2 + Math.sin(i * 3) * 10, -50 - f * 32, 5 - f * 3, 5 - f * 3, '#ffffffcc'); } }); // prettier-ignore
  b.c.restore();
};
/** Serpente de nuvem, com crista e bigodes de vento. */
const leviathan: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.glow(0, -60, 100, '#cfe6ff', 0.3);
  for (let i = 9; i >= 0; i--) {
    const x = 8 - i * 11 + (i < 3 ? k * 12 : 0);
    const y = -66 + Math.sin(a - i * 0.7) * (4 + i * 1.8) + i * 2.4;
    const r = 27 - i * 2;
    if (i % 2 === 0) b.poly([[x - 9, y - r * 0.7], [x - 13, y - r - 17], [x + 8, y - r * 0.8]], '#7fa8e0'); // prettier-ignore
    b.oval(x, y, r, r * 0.92, i % 2 ? '#ffffff' : '#e2edfb');
    if (i === 3) b.poly([[x - 6, y - r], [x + 8, y - r], [x + 8, y + r * 0.8], [x - 6, y + r * 0.8]], team); // prettier-ignore
  }
  const hx = 38 + k * 22;
  const hy = -74 + Math.sin(a) * 4;
  for (const s of [-1, 1]) b.line([[hx - 12, hy - 18], [hx - 26, hy - 40 + s * 4], [hx - 20 + s * 10, hy - 60]], 6, '#d8a640'); // prettier-ignore
  b.blob([[hx - 28, hy - 12], [hx - 8, hy - 30], [hx + 26, hy - 20], [hx + 48, hy - 4], [hx + 40, hy + 6], [hx - 6, hy + 8], [hx - 26, hy + 10]], '#ffffff'); // prettier-ignore
  b.blob([[hx - 14, hy + 6], [hx + 36, hy + 6 + k * 5], [hx + 26, hy + 16 + k * 14], [hx - 8, hy + 18]], '#cfe0f6'); // prettier-ignore
  if (k) b.glow(hx + 46, hy + 8, 46 * k, '#9fe8ff', 0.9);
  eyes(b, hx + 8, hy - 10, 5.4, 0, { iris: '#ffb03a', lit: true });
  b.line([[hx + 38, hy], [hx + 52, hy + 14 + Math.sin(a) * 5], [hx + 40, hy + 32]], 2.8, '#7fa8e0'); // prettier-ignore
};
const jester: Draw = (b, team, p) =>
  hop(
    b,
    p,
    () => {
      const s = Math.sin(turn(p)) * 4;
      b.poly([[-22, 0], [-24, -28], [22, -28], [20, 0]], '#7a4fd0'); // prettier-ignore
      star(b, -1, -14, 9, '#ffd04a');
      for (let i = 0; i < 3; i++) b.line([[-12, -30 - i * 8], [0, -26 - i * 8], [12, -32 - i * 8]], 4, C.steel); // prettier-ignore
      b.oval(2, -66, 19, 18, '#fff2e0');
      b.blob([[-18, -70], [-34 + s, -94], [-46 + s, -78]], team); // prettier-ignore
      b.blob([[-20, -72], [-14, -84], [0, -108 + s], [18, -84], [22, -72], [0, -80]], '#ffd04a'); // prettier-ignore
      b.blob([[18, -72], [30, -96 - s], [48 + s, -82]], team); // prettier-ignore
      for (const [x, y] of [[-46 + s, -78], [0, -108 + s], [48 + s, -82]]) b.oval(x, y, 4.6, 4.6, C.gold); // prettier-ignore
      eyes(b, -1, -67, 4.6, 14);
      b.flat(() => b.oval(8, -61, 3.6, 3.4, '#e2574c'));
      smile(b, 7, -55, 8, 0.4 + blow(p) * 0.4);
    },
    20,
  );
const sprout: Draw = (b, team, p) =>
  hop(
    b,
    p,
    () => {
      tiny(b, p, 0, -16, '#4a7a3a');
      b.blob([[-24, -14], [-28, -38], [-14, -60], [14, -60], [28, -38], [24, -14], [0, -6]], '#8fd06a'); // prettier-ignore
      const s = Math.sin(turn(p)) * 5;
      b.line([[0, -58], [2 + s * 0.4, -80]], 4, '#4a7a3a'); // prettier-ignore
      b.blob([[2, -78], [-14 + s, -100], [-34 + s, -92], [-20, -76]], '#5fae5a'); // prettier-ignore
      b.blob([[2, -78], [16 + s, -104], [38 + s, -94], [22, -76]], '#7fd070'); // prettier-ignore
      eyes(b, -5, -40, 5, 17, { mad: true });
      smile(b, 5, -26, 5, blow(p));
      b.poly([[-25, -20], [25, -20], [22, -13], [-22, -13]], team); // prettier-ignore
    },
    10,
  );
const cactus: Draw = (b, team, p) => {
  const k = blow(p);
  const w = p.k === 'hit' && p.f < 0.5 ? p.f * 2 : 0;
  hop(
    b,
    p,
    () => {
      tiny(b, p, 0, -14, '#3a5c34');
      b.line([[-22, -48], [-44 + w * 6, -46], [-42, -70]], 15, '#4f9450'); // prettier-ignore
      b.oval(-41, -76, 13, 12, '#d0402f');
      b.blob([[-28, -10], [-32, -60], [-24, -100], [0, -112], [24, -100], [32, -60], [28, -10], [0, -2]], '#5fae5a'); // prettier-ignore
      b.flat(() => { for (const x of [-15, 0, 15]) b.line([[x, -100], [x * 1.2, -60], [x, -12]], 2, '#3f8044'); for (const [x, y] of [[-22, -84], [22, -92], [-24, -30], [23, -28], [-8, -20], [10, -98]]) b.line([[x, y], [x + 4, y - 6]], 1.8, '#f4f0d0'); }); // prettier-ignore
      eyes(b, 0, -74, 6, 17, { mad: true });
      smile(b, 9, -56, 6);
      b.poly([[-32, -44], [32, -44], [31, -34], [-31, -34]], team); // prettier-ignore
      for (const [x, y, r] of [
        [-6, -114, 6],
        [6, -116, 6],
        [0, -122, 6],
        [0, -114, 4],
      ] as const)
        b.oval(x, y, r, r, r < 5 ? C.gold : '#ff8ab0');
      b.line([[24, -54], [38 + k * 14 - w * 14, -46], [46 + k * 30 - w * 30, -64 + k * 8]], 15, '#4f9450'); // prettier-ignore
      b.oval(48 + k * 34 - w * 32, -68 + k * 12, 15, 14, '#e8503f');
    },
    6,
  );
};
const dumpling: Draw = (b, team, p) => {
  const roll = p.k === 'walk' ? Math.sin(turn(p)) * 0.3 : 0;
  const k = blow(p);
  b.c.save();
  b.c.translate(k * 18, -38 - Math.abs(roll) * 16);
  b.c.rotate(roll + k * 0.3);
  b.blob([[-46, 14], [-50, -14], [-30, -40], [0, -56], [30, -40], [50, -14], [46, 14], [24, 36], [-24, 36]], '#fff2dc'); // prettier-ignore
  b.flat(() => { for (const x of [-26, -13, 0, 13, 26]) b.line([[x * 1.1, -30 + Math.abs(x) * 0.3], [x * 0.5, -44], [0, -54]], 2.6, '#d9b98a'); b.oval(-30, 6, 8, 5, '#ffb8a8'); b.oval(32, 6, 8, 5, '#ffb8a8'); }); // prettier-ignore
  b.oval(0, -56, 7, 6, '#e2574c');
  eyes(b, -10, -8, 6.5, 24, { mad: true });
  smile(b, 4, 10, 9, k);
  b.poly([[-45, 18], [45, 18], [34, 30], [-34, 30]], team); // prettier-ignore
  b.c.restore();
  b.flat(() => { for (let i = 0; i < 3; i++) { const f = (p.f + i / 3) % 1; b.oval(-16 + i * 16 + Math.sin(f * 6) * 4, -100 - f * 28, 7 - f * 6, 7 - f * 6, '#ffffff'); } }); // prettier-ignore
};
const pepper: Draw = (b, team, p) =>
  hop(b, p, () => {
    tiny(b, p, 0, -14, '#7a1a1a');
    b.blob([[-4, -2], [-24, -22], [-28, -54], [-12, -74], [16, -72], [28, -50], [22, -20]], '#e8382f'); // prettier-ignore
    b.flat(() => b.blob([[-18, -30], [-20, -52], [-10, -62], [-12, -40]], '#ff8a70')); // prettier-ignore
    b.poly([[-18, -68], [-8, -80], [2, -72], [12, -82], [22, -66], [2, -62]], '#4f9450'); // prettier-ignore
    b.line([[4, -76], [10, -92]], 6, '#4f9450'); // prettier-ignore
    eyes(b, -4, -48, 5.6, 17, { mad: true });
    smile(b, 6, -33, 7, 0.3 + blow(p) * 0.4);
    b.poly([[-25, -26], [24, -26], [21, -17], [-22, -17]], team); // prettier-ignore
    const k = blow(p);
    if (k) { b.c.save(); b.c.translate(20, -34); b.c.rotate(1.5); b.flame(0, 0, 22 * k, 46 * k, turn(p)); b.c.restore(); } // prettier-ignore
  });
const caramel: Draw = (b, team, p) => {
  const k = blow(p);
  const a = turn(p);
  const s = Math.sin(a) * 6;
  const skin = '#c8722a';
  b.line([[-38, -46], [-72, -40 + s], [-88, -64 + s], [-78, -84 + s]], 15, skin); // prettier-ignore
  b.oval(-78, -88 + s, 11, 13, '#ffe0a0');
  const rise = beast(b, { hide: skin, long: 42, back: 74, deep: 42, leg: 13, hoof: '#7a3a1a' }, p, () => {
    // Calda escorrendo pelo lombo.
    b.blob([[-46, -76], [-10, -86], [36, -80], [44, -58], [30, -44], [22, -60], [8, -38], [-4, -60], [-18, -42], [-28, -62], [-42, -50]], '#ffd98a'); // prettier-ignore
    for (const x of [-34, -14, 6, 24]) b.poly([[x, -80], [x + 7, -102], [x + 15, -80]], '#fff2d0'); // prettier-ignore
    b.poly([[-16, -84], [4, -85], [6, -38], [-12, -40]], team); // prettier-ignore
  });
  b.c.save();
  b.c.translate(0, -rise);
  b.line([[34, -64], [54, -84], [58, -104]], 21, skin); // prettier-ignore
  b.poly([[44, -124], [32, -146], [58, -130]], '#fff2d0'); // prettier-ignore
  b.blob([[36, -108], [46, -130], [70, -132], [96, -112], [96, -102], [66, -94], [44, -94]], skin); // prettier-ignore
  b.blob([[50, -96], [92, -98 + k * 5], [84, -86 + k * 12], [56, -86]], '#a85a20'); // prettier-ignore
  b.blob([[38, -122], [54, -134], [74, -128], [66, -116], [56, -104], [48, -118]], '#ffd98a'); // prettier-ignore
  eyes(b, 72, -114, 5.6, 0, { iris: '#ff7a24', mad: true });
  if (k) { b.c.translate(92, -98); b.c.rotate(1.7); b.flame(0, 0, 40 * k, 62 * k, a); b.glow(0, -20, 60 * k, C.fire, 0.9); } // prettier-ignore
  b.c.restore();
};
const lantern: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.c.save();
  b.c.translate(k * 16, -42 + Math.sin(a) * 4);
  b.c.rotate(Math.sin(a) * 0.1 + k * 0.4);
  b.glow(0, 0, 56, '#ffb84a', 0.6 + k * 0.3);
  b.blob([[-20, 22], [-10, 24], [-14 + Math.sin(a) * 6, 44], [0, 30], [12 + Math.sin(a) * 6, 46], [12, 24], [20, 22]], '#ffe9b8'); // prettier-ignore
  b.blob([[-24, -18], [24, -18], [32, 2], [24, 22], [-24, 22], [-32, 2]], '#ffcf6b'); // prettier-ignore
  b.flat(() => { for (const x of [-14, 0, 14]) b.line([[x * 0.8, -17], [x * 1.3, 2], [x * 0.8, 21]], 1.8, '#d08a3a'); }); // prettier-ignore
  b.poly([[-26, -26], [26, -26], [22, -16], [-22, -16]], team); // prettier-ignore
  b.poly([[-22, 20], [22, 20], [20, 27], [-20, 27]], team); // prettier-ignore
  b.line([[0, -26], [-6, -40], [6, -46]], 3, C.iron); // prettier-ignore
  eyes(b, -5, 0, 4.8, 17);
  smile(b, 5, 11, 5, k);
  b.c.restore();
};
/** Corpo comum do vagão e da locomotiva: rodas, solavanco, janelas. */
const wheels = (b: Brush, xs: readonly number[], r: number, p: Pose) => {
  for (const x of xs) {
    b.oval(x, -r, r, r, '#3a3f52');
    b.oval(x, -r, r * 0.6, r * 0.6, C.gold);
    const a = p.k === 'walk' ? turn(p) * 2 : 0.4;
    b.line([[x - Math.cos(a) * r * 0.8, -r - Math.sin(a) * r * 0.8], [x + Math.cos(a) * r * 0.8, -r + Math.sin(a) * r * 0.8]], 2.6, '#3a3f52'); // prettier-ignore
  }
};
const wagon: Draw = (b, team, p) => {
  const j = p.k === 'walk' ? Math.sin(turn(p) * 2) * 2 : 0;
  b.c.save();
  b.c.translate(blow(p) * 18, 0);
  wheels(b, [-36, 36], 14, p);
  b.c.translate(0, j);
  b.poly([[-62, -20], [-62, -80], [62, -80], [62, -20]], '#8a3f34'); // prettier-ignore
  b.blob([[-68, -78], [-60, -96], [0, -104], [60, -96], [68, -78]], '#4a5068'); // prettier-ignore
  b.poly([[-62, -38], [62, -38], [62, -28], [-62, -28]], team); // prettier-ignore
  for (const x of [-44, -12]) { b.poly([[x - 12, -46], [x - 12, -72], [x + 12, -72], [x + 12, -46]], '#ffcf6b'); b.glow(x, -58, 20, '#ffb84a', 0.5); } // prettier-ignore
  // A frente virou cara.
  b.poly([[16, -78], [62, -78], [62, -42], [16, -42]], '#a85244'); // prettier-ignore
  eyes(b, 30, -62, 7, 20, { iris: '#ffb84a', lit: true });
  b.flat(() => b.poly([[24, -50], [58, -50], [54, -44], [28, -44]], '#fff2d0')); // prettier-ignore
  b.poly([[60, -30], [80, -14], [58, -10]], C.steel); // prettier-ignore
  b.c.restore();
};
const locomotive: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.glow(0, -40, 100, '#7a6ad0', 0.35);
  b.flat(() => { for (let i = 0; i < 5; i++) { const f = (p.f + i / 5) % 1; b.oval(34 - f * 80, -116 - f * 30 - i, 15 - f * 12, 13 - f * 10, '#b8aee6'); } }); // prettier-ignore
  b.c.save();
  b.c.translate(k * 18, p.k === 'walk' ? Math.sin(a * 2) * 2 : 0);
  wheels(b, [-56, -22, 14, 46], 17, p);
  b.line([[-56, -17 + Math.sin(a * 2) * 5], [46, -17 + Math.sin(a * 2) * 5]], 6, C.steel); // prettier-ignore
  b.poly([[-80, -28], [-80, -108], [-30, -108], [-30, -28]], '#2d2456'); // prettier-ignore
  b.poly([[-88, -106], [-22, -106], [-28, -118], [-82, -118]], team); // prettier-ignore
  b.poly([[-70, -62], [-70, -94], [-42, -94], [-42, -62]], '#a8ffe0'); // prettier-ignore
  b.glow(-56, -78, 26, '#5fffc8', 0.6);
  b.poly([[-34, -30], [-34, -80], [62, -80], [62, -30]], '#3d3474'); // prettier-ignore
  for (const x of [-14, 12, 38]) b.poly([[x - 3, -81], [x + 3, -81], [x + 3, -29], [x - 3, -29]], C.gold); // prettier-ignore
  b.poly([[26, -80], [22, -112], [46, -112], [42, -80]], '#2d2456'); // prettier-ignore
  b.oval(62, -56, 13, 27, '#5a4fa0');
  eyes(b, 58, -64, 7, 12, { iris: '#5fffc8', lit: true });
  b.poly([[60, -32], [92, -4], [40, -4]], C.steel); // prettier-ignore
  for (const x of [58, 68, 78]) b.poly([[x - 5, -46], [x + 4, -46], [x, -36 + k * 6]], '#fff2d0'); // prettier-ignore
  b.c.restore();
};
const smokeCat: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  const s = Math.sin(a) * 6;
  const fur = '#5c6480';
  b.blob([[-30, -34], [-54, -50 + s], [-46, -86 + s], [-62, -104 - s], [-74, -80 + s], [-68, -44], [-40, -22]], '#8a94b4'); // prettier-ignore
  b.c.save();
  b.c.translate(k * 18, -k * 10);
  const rise = beast(b, { hide: fur, long: 30, back: 50, deep: 26, leg: 8, hoof: '#dfe4f4' }, p);
  b.c.translate(34, -58 - rise);
  b.poly([[-18, -14], [-16, -38], [0, -22]], fur); // prettier-ignore
  b.poly([[8, -22], [20, -38], [24, -12]], fur); // prettier-ignore
  b.oval(4, -6, 25, 21, '#6d7696');
  eyes(b, -1, -8, 6, 17, { iris: '#ffe14a', lit: true });
  b.flat(() => b.poly([[8, 0], [14, 0], [11, 4]], '#ff9ab0')); // prettier-ignore
  smile(b, 11, 7, 5);
  b.poly([[-16, 10], [18, 12], [14, 20], [-14, 18]], team); // prettier-ignore
  b.oval(2, 20, 4.6, 4.6, C.gold);
  if (k) for (const y of [-6, 0, 6]) b.line([[34, 14 + y], [52, 22 + y * 1.6]], 2.6, '#ffffff'); // prettier-ignore
  b.c.restore();
  b.flat(() => { for (let i = 0; i < 3; i++) { const f = (p.f + i / 3) % 1; b.oval(-70 - f * 14, -96 - f * 30, 7 - f * 6, 7 - f * 6, '#aab4d4'); } }); // prettier-ignore
};
const bolt: Draw = (b, team, p) =>
  hop(
    b,
    p,
    () => {
      tiny(b, p, 0, -20, C.iron);
      const k = blow(p);
      b.line([[-22, -36], [-34, -26]], 6, C.iron); // prettier-ignore
      b.poly([[-24, -18], [-24, -50], [24, -50], [24, -18]], '#8a98b4'); // prettier-ignore
      b.poly([[-24, -36], [24, -36], [24, -27], [-24, -27]], team); // prettier-ignore
      b.poly([[-20, -52], [-26, -66], [-14, -82], [16, -82], [28, -66], [22, -52]], C.gold); // prettier-ignore
      eyes(b, -5, -67, 6, 17, { iris: '#8affc0', lit: true });
      b.line([[1, -82], [1, -96]], 3, C.iron); // prettier-ignore
      b.oval(1, -99, 4.6, 4.6, '#e2574c');
      b.line([[22, -38], [38 + k * 18, -38]], 6, C.iron); // prettier-ignore
      b.blob([[36 + k * 18, -46], [52 + k * 20, -48], [44 + k * 18, -38], [52 + k * 20, -28], [36 + k * 18, -30]], C.steel); // prettier-ignore
    },
    8,
  );
const fridge: Draw = (b, team, p) => {
  const k = blow(p);
  const w = p.k === 'hit' && p.f < 0.5 ? p.f * 2 : 0;
  const go = p.k === 'walk' ? Math.sin(turn(p)) : 0;
  b.c.save();
  b.c.rotate(go * 0.05);
  for (const s of [-1, 1]) b.poly([[s * 20 - 13, -4 - Math.max(0, go * s) * 8], [s * 20 + 13, -4 - Math.max(0, go * s) * 8], [s * 20 + 9, -22], [s * 20 - 9, -22]], C.iron); // prettier-ignore
  b.line([[-36, -84], [-54, -60], [-50, -36]], 13, C.iron); // prettier-ignore
  b.oval(-50, -34, 11, 11, '#d0405a');
  b.poly([[-38, -18], [-40, -120], [40, -120], [38, -18]], '#dfeaf4'); // prettier-ignore
  b.line([[-39, -80], [39, -80]], 4, '#8a98b4'); // prettier-ignore
  b.line([[30, -72], [30, -44]], 5, C.steel); // prettier-ignore
  eyes(b, -10, -101, 7, 24, { iris: '#2f6fb0', mad: true });
  b.poly([[-30, -70], [-6, -70], [-6, -48], [-30, -48]], team); // prettier-ignore
  star(b, 12, -56, 9, '#ffd04a');
  b.flat(() => { for (const x of [-24, -10, 6, 20]) b.poly([[x - 5, -80], [x + 5, -80], [x, -66]], '#9fe8ff'); }); // prettier-ignore
  b.line([[36, -86], [54 + k * 12, -92 - w * 34 + k * 24], [58 + k * 28, -62 - w * 60 + k * 14]], 13, C.iron); // prettier-ignore
  b.oval(60 + k * 30, -60 - w * 62 + k * 16, 15, 15, '#d0405a');
  if (k) b.glow(64 + k * 30, -46, 44 * k, C.frost, 0.9);
  b.c.restore();
};
const scrap: Draw = (b, team, p) => {
  const k = blow(p);
  const w = p.k === 'hit' && p.f < 0.5 ? p.f * 2 : 0;
  const go = p.k === 'walk' ? Math.sin(turn(p)) : 0;
  const a = turn(p);
  for (const s of [-1, 1]) {
    const up = Math.max(0, go * s) * 10;
    b.poly([[s * 28 - 10, -46], [s * 28 + 10, -46], [s * 28 + 12, -16 - up], [s * 28 - 12, -16 - up]], C.iron); // prettier-ignore
    b.poly([[s * 28 - 17, -up], [s * 28 + 19, -up], [s * 28 + 13, -18 - up], [s * 28 - 13, -18 - up]], '#b8743a'); // prettier-ignore
  }
  b.c.save();
  b.c.rotate(go * 0.04);
  b.line([[-44, -100], [-70, -84], [-66, -48]], 17, '#6d7692'); // prettier-ignore
  b.oval(-66, -44, 16, 16, '#b8743a');
  b.poly([[-46, -42], [-56, -112], [-30, -128], [32, -128], [56, -112], [46, -42]], '#7f8aa8'); // prettier-ignore
  b.poly([[-46, -58], [47, -58], [46, -46], [-45, -46]], team); // prettier-ignore
  b.poly([[-54, -112], [-30, -128], [-12, -128], [-20, -88], [-50, -88]], '#c8643a'); // prettier-ignore
  gear(b, 14, -88, 15, C.gold, a);
  gear(b, 36, -74, 9, C.steel, -a * 1.6);
  b.glow(14, -88, 30, '#ffb03a', 0.4 + k * 0.4);
  // Cabeça: uma televisão velha.
  b.poly([[-20, -126], [-22, -160], [30, -160], [28, -126]], '#4a5068'); // prettier-ignore
  b.poly([[-14, -132], [-15, -154], [22, -154], [21, -132]], '#1c2a34'); // prettier-ignore
  eyes(b, -4, -144, 5, 16, { iris: '#8affc0', lit: true });
  b.line([[-4, -160], [-16, -178]], 3, C.steel); // prettier-ignore
  b.line([[8, -160], [22, -180]], 3, C.steel); // prettier-ignore
  b.line([[46, -104], [68 + k * 8, -110 - w * 40 + k * 30], [70 + k * 20, -72 - w * 80 + k * 20]], 17, '#6d7692'); // prettier-ignore
  b.poly([[54 + k * 20, -86 - w * 80 + k * 26], [92 + k * 20, -86 - w * 80 + k * 26], [92 + k * 20, -52 - w * 80 + k * 26], [54 + k * 20, -52 - w * 80 + k * 26]], '#b8743a'); // prettier-ignore
  b.c.restore();
};
/** Tsuru de papel dobrado, só vincos. */
const paperBird: Draw = (b, team, p) => {
  const flap = Math.sin(turn(p) * (p.k === 'idle' ? 2 : 1));
  const k = blow(p);
  b.c.save();
  b.c.translate(k * 18, -42 - flap * 3 + k * 10);
  b.c.rotate(k * 0.45);
  b.poly([[-6, 0], [-22, -44 - flap * 18], [16, -4]], '#d9d2ea'); // prettier-ignore
  b.poly([[-24, 4], [-56, -18], [-14, -6]], '#ffffff'); // prettier-ignore
  b.poly([[-28, 2], [0, -14], [26, 0], [0, 18]], team); // prettier-ignore
  b.poly([[14, -2], [40, -30], [30, 4]], '#ffffff'); // prettier-ignore
  b.poly([[36, -30], [58, -22], [38, -19]], '#f0e6ff'); // prettier-ignore
  b.poly([[0, 2], [-12, -56 - flap * 26], [24, -4]], '#ffffff'); // prettier-ignore
  b.flat(() => { b.oval(43, -24, 2.4, 2.4, '#241a30'); b.line([[4, -4], [-8, -46 - flap * 24]], 1.6, '#b8aed0'); }); // prettier-ignore
  b.c.restore();
};
const blot: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  const ink = '#1c1730';
  const w = (i: number) => Math.sin(a + i * 1.7) * 5;
  b.oval(0, -2, 44 + w(0), 10, ink);
  b.blob([[-34, -4], [-40 + w(1), -44], [-34, -84 + w(2)], [-16, -104], [-10 + w(3), -122], [4, -106], [22 + w(4), -118], [28, -92], [40 + w(5), -60], [36, -4]], ink); // prettier-ignore
  b.blob([[24, -66], [50 + k * 18, -84 + k * 22], [66 + k * 32, -66 + k * 12], [84 + k * 30, -72 + k * 26], [66 + k * 24, -48], [28, -44]], ink); // prettier-ignore
  b.blob([[-28, -64], [-54, -56], [-62, -30 + w(1)], [-46, -40], [-28, -46]], ink); // prettier-ignore
  b.flat(() => {
    b.blob([[-20, -50], [-22, -80], [-10, -92], [-12, -64]], '#4a3f78'); // prettier-ignore
    for (let i = 0; i < 4; i++) b.oval(-36 + i * 24, -4 - ((p.f + i / 4) % 1) * 24, 3, 4, ink);
    // Letras engolidas.
    b.c.font = '700 15px serif';
    b.c.fillStyle = '#8a7ac0';
    ['f', 'i', 'm'].forEach((l, i) => b.c.fillText(l, -20 + i * 17, -26 + w(i)));
  });
  eyes(b, 2, -78, 7, 19, { iris: '#ff5a8a', lit: true });
  b.flat(() => b.blob([[-4, -60], [12, -56], [28, -62], [14, -48 + k * 8]], '#ff5a8a')); // prettier-ignore
  b.poly([[-39, -42], [39, -42], [38, -33], [-38, -33]], team); // prettier-ignore
};
const blank: Draw = (b, team, p) => {
  const a = turn(p);
  const k = blow(p);
  b.glow(0, -76, 100, '#ffffff', 0.35 + k * 0.4);
  // Folhas soltas em volta de um vazio com forma de gente.
  for (let i = 0; i < 7; i++) {
    const t = a + (i / 7) * TAU;
    b.c.save();
    b.c.translate(Math.cos(t) * 56, -72 + Math.sin(t) * 28);
    b.c.rotate(t * 1.5);
    b.poly([[-9, -12], [9, -12], [9, 12], [-9, 12]], i % 2 ? '#ffffff' : '#ece6f8'); // prettier-ignore
    b.c.restore();
  }
  b.poly([[-10, -100], [14, -100], [34, -8 + Math.sin(a) * 4], [14, -16], [2, -2], [-12, -14], [-32, -6 - Math.sin(a) * 4]], '#ffffff'); // prettier-ignore
  b.poly([[-2, -98], [14, -98], [12, -46], [2, -40]], team); // prettier-ignore
  b.poly([[10, -94], [44 + k * 28, -104 + k * 30], [58 + k * 34, -84 + k * 24], [16, -74]], '#f4f0ff'); // prettier-ignore
  b.poly([[-10, -94], [-42, -92], [-54, -64], [-12, -74]], '#f4f0ff'); // prettier-ignore
  b.poly([[-20, -104], [-24, -140], [-6, -152], [22, -148], [28, -118], [14, -100]], '#ffffff'); // prettier-ignore
  b.poly([[-24, -140], [-6, -152], [-10, -134]], '#cfc4e8'); // prettier-ignore
  b.flat(() => { b.line([[-2, -124], [6, -122]], 3, '#241a30'); b.line([[14, -122], [21, -124]], 3, '#241a30'); }); // prettier-ignore
  if (k) b.glow(66, -76, 50 * k, '#ffffff', 1);
};

// ----- Construções ---------------------------------------------------------------

const lighthouse: Draw = (b, team, p) => {
  const a = turn(p);
  b.blob([[-44, 0], [-34, -16], [0, -22], [34, -16], [44, 0], [0, 6]], '#6d6a92'); // prettier-ignore
  b.poly([[-22, -12], [-15, -88], [15, -88], [22, -12]], '#fff2d0'); // prettier-ignore
  b.poly([[-20, -34], [20, -34], [18, -52], [-18, -52]], team); // prettier-ignore
  b.poly([[-17, -70], [17, -70], [15.5, -84], [-15.5, -84]], team); // prettier-ignore
  b.poly([[-22, -88], [22, -88], [20, -96], [-20, -96]], C.iron); // prettier-ignore
  b.poly([[-22, -118], [0, -140], [22, -118]], '#4a4f9c'); // prettier-ignore
  star(b, 0, -146, 9, C.gold);
  orb(b, 0, -107, 11, '#ffe14a', 3 + blow(p) * 2.6);
  // Anel de Saturno girando na luneta.
  b.c.save();
  b.c.translate(0, -107);
  b.c.rotate(Math.sin(a) * 0.3);
  b.c.lineWidth = 4;
  b.c.strokeStyle = '#9df3ff';
  b.c.beginPath();
  b.c.ellipse(0, 0, 30, 8, 0, 0, TAU);
  b.c.stroke();
  b.c.restore(); // prettier-ignore
};
const nest: Draw = (b, team, p) => {
  const s = Math.sin(turn(p)) * 4;
  b.blob([[-60, 2], [-54, -14], [-24, -20], [6, -16], [36, -20], [60, -8], [56, 6], [0, 10]], '#eef4ff'); // prettier-ignore
  b.poly([[-40, -14], [-36, -66], [36, -66], [40, -14]], '#b8865a'); // prettier-ignore
  b.blob([[-15, -14], [-15, -40], [0, -52], [15, -40], [15, -14]], '#3a2a34'); // prettier-ignore
  b.glow(0, -28, 26, '#ffb84a', 0.5);
  b.poly([[-54, -62], [0, -108], [54, -62]], team); // prettier-ignore
  b.line([[0, -106], [0, -134]], 4, C.wood); // prettier-ignore
  b.poly([[0, -150 + s], [22, -134 + s], [0, -118 + s], [-22, -134 + s]], '#ffd04a'); // prettier-ignore
  for (const x of [-34, 34]) b.poly([[x, -92 + s], [x + 13, -80 + s], [x, -68 + s], [x - 13, -80 + s]], x < 0 ? '#ff8a9a' : '#7fd0ff'); // prettier-ignore
};
const cannon: Draw = (b, team, p) => {
  const kick = p.k === 'hit' && p.f >= 0.5 ? Math.sin((p.f - 0.5) * TAU) * 14 : 0;
  const k = blow(p);
  b.poly([[-46, 0], [-38, -26], [38, -26], [46, 0]], team); // prettier-ignore
  for (const x of [-28, 0, 28]) star(b, x, -12, 7, '#ffd04a');
  b.c.save();
  b.c.translate(-kick * 0.8, -44 + kick * 0.3);
  b.c.rotate(-0.5);
  b.blob([[-46, 0], [-40, -24], [-10, -28], [54, -22], [54, 22], [-10, 28], [-40, 24]], '#d0405a'); // prettier-ignore
  for (const x of [-14, 18]) b.poly([[x, -28], [x + 9, -27], [x + 9, 27], [x, 28]], '#fff2d0'); // prettier-ignore
  b.oval(56, 0, 9, 25, '#ffd04a');
  b.oval(57, 0, 6, 18, '#241a30');
  if (p.k !== 'hit' || p.f < 0.5) { b.oval(60, -2, 13, 13, '#4a9ae0'); eyes(b, 60, -4, 3.6, 8); } // prettier-ignore
  if (k) b.glow(74, 0, 60 * k, '#ffb03a', 1);
  b.c.restore();
  gear(b, -4, -32, 15, C.gold, 0.2);
};
const greenhouse: Draw = (b, team, p) => {
  const a = turn(p);
  b.poly([[-50, 0], [-50, -14], [50, -14], [50, 0]], '#b8643a'); // prettier-ignore
  b.glow(0, -50, 78, '#ff9a3c', 0.6 + Math.sin(a) * 0.12);
  b.blob([[-44, -12], [-46, -56], [-26, -92], [0, -104], [26, -92], [46, -56], [44, -12]], '#ffc98a'); // prettier-ignore
  for (const [x, h, c] of [
    [-20, 38, '#e2574c'],
    [4, 56, '#ff8a3a'],
    [24, 34, '#ffd04a'],
  ] as const) {
    b.line([[x, -14], [x + Math.sin(a + x) * 4, -14 - h]], 4, '#4f8a3a'); // prettier-ignore
    b.flame(x + Math.sin(a + x) * 4, -8 - h, 22, 26, a + x, [c, C.flame, '#fff3c4']);
  }
  b.flat(() => { for (const x of [-24, 0, 24]) b.line([[x * 1.7, -14], [x * 1.6, -56], [0, -103]], 3.4, '#5a7a5c'); b.line([[-46, -54], [46, -54]], 3.4, '#5a7a5c'); b.line([[-34, -30], [-36, -56], [-24, -78]], 4, '#ffffffaa'); }); // prettier-ignore
  b.poly([[-12, -102], [12, -102], [8, -114], [-8, -114]], team); // prettier-ignore
  b.flame(0, -112, 22, 30, a);
};
const turret: Draw = (b, team, p) => {
  const k = blow(p);
  for (const [x, y] of [[-34, 0], [34, 0], [4, 4]]) b.line([[0, -30], [x, y]], 7, C.iron); // prettier-ignore
  b.poly([[-22, -26], [-24, -62], [24, -62], [22, -26]], '#c8d2e4'); // prettier-ignore
  b.poly([[-23, -52], [23, -52], [22, -38], [-22, -38]], team); // prettier-ignore
  b.c.save();
  b.c.translate(-k * 5, -78);
  b.poly([[14, -9], [52, -7], [52, 7], [14, 9]], C.iron); // prettier-ignore
  b.poly([[50, -10], [60, -10], [60, 10], [50, 10]], C.gold); // prettier-ignore
  b.poly([[-26, -18], [22, -18], [22, 18], [-26, 18]], '#e0a84a'); // prettier-ignore
  eyes(b, -6, -2, 6.4, 17, { iris: '#ff5a4a', lit: true });
  b.line([[-14, -18], [-18, -36]], 3, C.iron); // prettier-ignore
  b.oval(-18, -38, 4, 4, '#e2574c');
  if (k) b.glow(66, 0, 34 * k, '#ffe14a', 1);
  b.c.restore();
};
const shelf: Draw = (b, team, p) => {
  const a = turn(p);
  b.poly([[-46, 0], [-48, -112], [48, -112], [46, 0]], '#7a4a34'); // prettier-ignore
  const spines = ['#d0405a', '#4a9ae0', '#ffd04a', '#5fae5a', '#8a5ab0', '#e8764a'];
  for (const [r, y] of [
    [0, -8],
    [1, -76],
  ] as const) {
    b.poly([[-40, y], [-40, y - 28], [40, y - 28], [40, y]], '#3a2230'); // prettier-ignore
    for (let i = 0; i < 6; i++) b.poly([[-37 + i * 12.6, y], [-37 + i * 12.6, y - 18 - ((i * 7 + r * 5) % 9)], [-26 + i * 12.6, y - 18 - ((i * 7 + r * 5) % 9)], [-26 + i * 12.6, y]], spines[(i + r * 2) % 6]); // prettier-ignore
  }
  // O vão do meio é a cara.
  b.poly([[-40, -42], [-40, -70], [40, -70], [40, -42]], '#2a1624'); // prettier-ignore
  eyes(b, -14, -57, 7, 28, { iris: '#ffe14a', lit: true });
  b.poly([[-54, -110], [-46, -124], [46, -124], [54, -110]], team); // prettier-ignore
  b.c.save();
  b.c.translate(0, -134 + Math.sin(a) * 4);
  b.poly(
    [
      [0, 6],
      [-26, -4],
      [-24, -20],
      [0, -10],
    ],
    '#fffaf0',
  );
  b.poly(
    [
      [0, 6],
      [26, -4],
      [24, -20],
      [0, -10],
    ],
    '#f0e6d0',
  );
  b.c.restore(); // prettier-ignore
};
const pennant = (b: Brush, x: number, y: number, team: string, p: Pose, s = 1) => {
  const w = Math.sin(turn(p)) * 3;
  b.line([[x, y], [x, y - 44 * s]], 3.4, C.wood); // prettier-ignore
  b.poly([[x, y - 44 * s], [x + 34 * s, y - 34 * s + w], [x, y - 25 * s]], team); // prettier-ignore
};
const block = (b: Brush, x: number, w: number, y: number, h: number, tone: string) => {
  b.poly([[x - w * 1.1, y], [x - w, y - h], [x + w, y - h], [x + w * 1.1, y]], tone); // prettier-ignore
  b.flat(() => {
    for (let r = 0, yy = y - 10; yy > y - h + 6; yy -= 13, r++) for (let q = -w + 6 + (r % 2) * 9; q < w - 9; q += 18) if ((r * 7 + q * 3) % 5 > 1) b.line([[x + q, yy], [x + q + 9, yy]], 1.8, mix(tone, '#1a1630', 0.25)); // prettier-ignore
  });
};
/** Torre: base clara, telhado curvo na cor do time e sentinela no alto. */
const tower: Draw = (b, team, p) => {
  b.oval(0, -3, 50, 13, '#5a5680');
  block(b, 0, 34, -2, 78, '#d9d4ea');
  b.blob([[-10, -4], [-10, -26], [0, -36], [10, -26], [10, -4]], '#3a3260'); // prettier-ignore
  b.oval(0, -56, 9, 9, '#ffe14a');
  b.glow(0, -56, 22, '#ffd35c', 0.6);
  b.c.save();
  b.c.translate(0, -90);
  b.c.scale(0.8, 0.8);
  sentinel(b, team, p);
  b.c.restore();
  b.poly([[-46, -74], [-52, -90], [52, -90], [46, -74]], team); // prettier-ignore
  for (const x of [-40, -14, 14, 40]) b.oval(x, -91, 7, 7, C.gold);
};
const castle: Draw = (b, team, p) => {
  const tone = '#d2cce6';
  b.oval(0, -3, 74, 15, '#5a5680');
  for (const x of [-48, 48]) {
    block(b, x, 17, -4, 88, mix(tone, '#1a1630', 0.14));
    b.blob([[x - 25, -90], [x - 15, -108], [x, -146], [x + 15, -108], [x + 25, -90], [x, -86]], team); // prettier-ignore
    b.oval(x, -58, 6, 8, '#ffe14a');
  }
  block(b, 0, 36, 0, 100, tone);
  b.blob([[-18, 0], [-18, -30], [0, -46], [18, -30], [18, 0]], '#3a3260'); // prettier-ignore
  b.glow(0, -18, 26, mix(team, '#ffffff', 0.3), 0.7);
  shield(b, 0, -72, team, 0.95);
  b.blob([[-46, -98], [-30, -110], [0, -118], [30, -110], [46, -98], [0, -92]], team); // prettier-ignore
  // Cristal do portal: carrega antes de disparar.
  const heat = p.k === 'hit' ? 1 - Math.abs(p.f - 0.45) * 1.6 : 0.2;
  const y = -140 + Math.sin(turn(p)) * 2;
  const pts: Pt[] = [[0, y - 24], [13, y - 4], [0, y + 22], [-13, y - 4]]; // prettier-ignore
  b.poly(pts, mix(team, '#ffffff', 0.4));
  b.flat(() => b.poly([[0, y - 20], [-9, y - 4], [0, y]], '#ffffffaa')); // prettier-ignore
  b.glow(0, y, 30 + Math.max(0, heat) * 26, mix(team, '#ffffff', 0.3), 0.8);
  pennant(b, -48, -142, team, p, 0.62);
  pennant(b, 48, -142, team, p, 0.62);
};

export const CREATURES = {
  goteiras: drop, poca: puddle, tufao: cyclone, cuco: cuckoo, pipas: kite, baleote: whale, leviata: leviathan, palhacos: jester, brotos: sprout, cacto: cactus,
  bolinho: dumpling, pimentas: pepper, caramelo: caramel, lanternas: lantern, vagao: wagon, locomotiva: locomotive, gato: smokeCat, parafusos: bolt, geladeira: fridge, mega: scrap,
  origamis: paperBird, borrao: blot, pagina: blank, louva: mantis,
  farol: lighthouse, ninho: nest, canhao: cannon, estufa: greenhouse, torreta: turret, estante: shelf, torre: tower, castelo: castle,
} satisfies Partial<Record<PelejaBodyId, Draw>>; // prettier-ignore
