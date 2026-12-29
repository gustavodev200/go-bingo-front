import type { PelejaBodyId } from '@/contracts';
import { C, mix, type Brush, type Pt } from './brush';
import { TAU, type Draw, type Pose } from './rig';
import { blow, cannon, gear, orb, SKIN, star, sup, turn } from './supers';

const at = (b: Brush, x: number, y: number, a: number, run: () => void) => {
  b.c.save();
  b.c.translate(x, y);
  b.c.rotate(a);
  run();
  b.c.restore();
};
const base = (b: Brush, team: string, w = 40) => {
  b.poly([[-w, -10], [w, -10], [w + 8, 2], [-w - 8, 2]], '#5a6070'); // prettier-ignore
  b.poly([[-w + 3, -18], [w - 3, -18], [w, -9], [-w, -9]], team); // prettier-ignore
};

// ----- Drones -------------------------------------------------------------------

const owl: Draw = (b, team, p) => {
  const f = Math.sin(turn(p) * 2) * 14 + blow(p) * 8;
  for (const s of [-1, 1]) b.poly([[s * 14, -44], [s * 44, -62 - f], [s * 50, -46 - f], [s * 40, -36 - f * 0.4], [s * 14, -28]], '#5a6276'); // prettier-ignore
  b.poly([[-18, -58], [-24, -72], [-10, -64], [10, -64], [24, -72], [18, -58], [17, -26], [0, -10], [-17, -26]], '#3a4152'); // prettier-ignore
  for (const x of [-8, 9]) { b.oval(x, -48, 8.6, 8.6, '#e0a83a'); b.oval(x, -48, 5, 5, '#ff5a4a'); b.glow(x, -48, 13, '#ff5a4a', 0.6); } // prettier-ignore
  b.poly([[-4, -40], [5, -40], [0, -32]], '#e0a83a'); // prettier-ignore
  b.poly([[-15, -30], [15, -30], [12, -22], [-12, -22]], team); // prettier-ignore
};
const robot: Draw = (b, team, p) => {
  const go = p.k === 'walk' ? Math.sin(turn(p)) * 8 : 0;
  for (const s of [-1, 1]) b.poly([[s * 10 - 6 + go * s, -24], [s * 10 + 6 + go * s, -24], [s * 11 + 8 + go * s, 0], [s * 11 - 8 + go * s, 0]], '#5a6070'); // prettier-ignore
  b.poly([[-24, -66], [22, -66], [26, -24], [-26, -24]], '#8ad0b8'); // prettier-ignore
  b.poly([[-16, -56], [16, -56], [14, -36], [-14, -36]], '#2a2c3e'); // prettier-ignore
  b.flat(() => { for (const x of [-7, 7]) b.oval(x, -48, 4, 4, '#ff8ac8'); b.line([[-6, -40], [6, -40]], 2, '#ff8ac8'); }); // prettier-ignore
  b.poly([[-25, -33], [25, -33], [26, -25], [-26, -25]], team); // prettier-ignore
  b.line([[0, -66], [0, -80]], 3, C.steel); // prettier-ignore
  orb(b, 0, -84, 5, '#d83a8a', 2);
  b.line([[22, -50], [34 + blow(p) * 16, -44]], 7, '#5a6070'); // prettier-ignore
  b.oval(38 + blow(p) * 18, -43, 7, 7, '#d83a8a');
};
const dossier: Draw = (b, team, p) => {
  const f = Math.sin(turn(p) * 2) * 0.5 + blow(p) * 0.4;
  at(b, 0, -44, -0.1, () => {
    at(b, -2, 0, -0.5 - f, () => b.poly([[0, -4], [-40, -20], [-42, 14], [0, 16]], '#e8dcc0')); // prettier-ignore
    at(b, 2, 0, 0.5 + f, () => { b.poly([[0, -4], [40, -20], [42, 14], [0, 16]], '#f2ecdc'); b.flat(() => { for (const y of [-6, 0, 6]) b.line([[8, y], [32, y - 5]], 2, '#1f2a5a'); }); }); // prettier-ignore
    b.poly([[-5, -9], [5, -9], [5, 20], [-5, 20]], team); // prettier-ignore
    b.oval(0, 2, 5, 5, '#ff7a6a');
  });
};
const shade: Draw = (b, team, p) => {
  const s = Math.sin(turn(p)) * 5;
  b.blob([[-20, -62], [0, -80], [20, -62], [22, -34], [12 + s, -16], [4, -26], [-6 + s, -6], [-12, -24], [-22, -30]], '#2f3a6a'); // prettier-ignore
  b.flat(() => { b.poly([[-8, -58], [1, -54], [-7, -50]], '#c8ffe0'); b.poly([[14, -58], [6, -54], [14, -50]], '#c8ffe0'); }); // prettier-ignore
  b.glow(3, -54, 26 + blow(p) * 22, '#8affb8', 0.6);
  b.poly([[-20, -44], [22, -44], [21, -37], [-20, -37]], team); // prettier-ignore
};

// ----- Construções ----------------------------------------------------------------

const spotlight: Draw = (b, team, p) => {
  b.line([[-26, -10], [0, -92]], 6, '#5a6070'); // prettier-ignore
  b.line([[26, -10], [0, -92]], 6, '#5a6070'); // prettier-ignore
  for (const y of [-34, -60]) b.line([[-18 * (1 + (y + 34) / 60), y], [18 * (1 + (y + 34) / 60), y]], 4, '#5a6070'); // prettier-ignore
  base(b, team, 36);
  at(b, 0, -106, Math.sin(turn(p)) * 0.12 - 0.12, () => {
    b.flat(() => b.poly([[26, -16], [92, -40], [92, 34], [26, 14]], '#fff3b855')); // prettier-ignore
    b.blob([[-30, -12], [-20, -22], [24, -26], [28, 0], [24, 26], [-20, 20], [-30, 12]], '#1d6a78'); // prettier-ignore
    b.oval(26, 0, 9, 25, '#ff8a3a');
    b.oval(28, 0, 6, 19, '#fff6d0');
    b.glow(32, 0, 40 + blow(p) * 40, '#ffe9a0', 0.9);
  });
};
const hangar: Draw = (b, team, p) => {
  b.blob([[-60, 0], [-60, -52], [-40, -92], [0, -106], [40, -92], [60, -52], [60, 0]], '#e8eef4'); // prettier-ignore
  b.flat(() => { for (const x of [-42, -22, 22, 42]) b.line([[x, -12], [x, -84 + Math.abs(x) * 0.5]], 2, '#a9b8c6'); }); // prettier-ignore
  b.poly([[-36, 0], [-36, -54], [36, -54], [36, 0]], '#22304a'); // prettier-ignore
  b.flat(() => { for (const x of [-20, 0, 20]) b.line([[x, -2], [x, -12]], 4, '#ffcf3a'); }); // prettier-ignore
  b.poly([[-28, -30], [0, -42], [28, -30], [6, -32], [0, -20], [-6, -32]], '#8a2440'); // prettier-ignore
  b.poly([[-42, -66], [42, -66], [40, -55], [-40, -55]], team); // prettier-ignore
  b.line([[0, -104], [0, -132]], 3, '#5a6070'); // prettier-ignore
  const s = Math.sin(turn(p)) * 4;
  b.poly([[0, -132], [30, -128 + s], [30, -118 + s], [0, -118]], '#ff8a3a'); // prettier-ignore
};
const mortar: Draw = (b, team, p) => {
  base(b, team, 40);
  for (const x of [-26, 26]) gear(b, x, -20, 14, '#4a3560', turn(p) / 4);
  at(b, 0, -30, -0.9 + blow(p) * 0.16, () => {
    b.poly([[-22, -20], [44 - blow(p) * 10, -22], [44 - blow(p) * 10, 22], [-22, 20]], '#4a4c58'); // prettier-ignore
    b.poly([[36 - blow(p) * 10, -27], [50 - blow(p) * 10, -27], [50 - blow(p) * 10, 27], [36 - blow(p) * 10, 27]], '#b8e03a'); // prettier-ignore
    b.glow(54, 0, 14 + blow(p) * 50, '#ffb84a', 0.9);
  });
};
const reactor: Draw = (b, team, p) => {
  const a = turn(p);
  base(b, team, 44);
  b.glow(0, -60, 74, '#a8ff4a', 0.55);
  b.oval(0, -60, 36, 44, '#c8f0c0');
  b.oval(0, -60, 28, 36, '#4a9a3a');
  b.flat(() => { for (let i = 0; i < 5; i++) b.oval(Math.sin(a + i * 1.7) * 15, -36 - ((p.f * 50 + i * 12) % 52), 4, 4, '#e8ffb0'); }); // prettier-ignore
  b.blob([[-4, -26], [-16, -58], [0, -88], [15, -58], [5, -26]], '#8fe05a'); // prettier-ignore
  for (const s of [-1, 1]) b.line([[s * 34, -14], [s * 46, -60], [s * 30, -98]], 6, '#b0583a'); // prettier-ignore
  b.poly([[-20, -108], [20, -108], [26, -96], [-26, -96]], '#b0583a'); // prettier-ignore
};
const turret: Draw = (b, team, p) => {
  base(b, team, 34);
  b.poly([[-14, -18], [14, -18], [9, -46], [-9, -46]], '#5a6070'); // prettier-ignore
  b.poly([[-26, -84], [18, -88], [26, -66], [18, -44], [-26, -46]], '#8ad0b8'); // prettier-ignore
  for (const y of [-78, -65, -52]) b.poly([[18, y - 4], [54 - blow(p) * 9, y - 4], [54 - blow(p) * 9, y + 4], [18, y + 4]], '#4a4e5c'); // prettier-ignore
  b.oval(-6, -66, 9, 9, '#2a2c3e');
  b.oval(-5, -66, 5, 5, '#d83a8a');
  b.glow(56, -65, 10 + blow(p) * 32, '#ffd35c', 0.9);
};
const antenna: Draw = (b, team, p) => {
  b.poly([[-40, 0], [-40, -56], [40, -56], [40, 0]], '#1f2a5a'); // prettier-ignore
  b.flat(() => { for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) b.poly([[-32 + x * 17, -48 + y * 15], [-20 + x * 17, -48 + y * 15], [-20 + x * 17, -40 + y * 15], [-32 + x * 17, -40 + y * 15]], (x + y + Math.floor(p.f * 3)) % 3 ? '#f2ecdc' : '#ff7a6a'); }); // prettier-ignore
  b.poly([[-44, -62], [44, -62], [44, -54], [-44, -54]], team); // prettier-ignore
  b.line([[0, -60], [0, -120]], 5, '#5a6070'); // prettier-ignore
  at(b, 0, -112, -0.6 + Math.sin(turn(p)) * 0.25, () => { b.blob([[-30, -6], [0, 12], [30, -6], [20, 14], [0, 22], [-20, 14]], '#f2ecdc'); b.line([[0, 12], [0, -14]], 3, '#5a6070'); orb(b, 0, -16, 5, '#ff7a6a', 3.4); }); // prettier-ignore
};

/** Sentinela no alto do arranha-céu: atira por quem mora ali. */
const sentinel = (team: string) =>
  sup({ skin: SKIN.tan, main: '#e4e8f0', second: mix(team, '#0c0818', 0.2), trim: '#ffd35c', sign: 'eye', cut: 'sides', bulk: 0.94, mask: 'helm', eyes: '#9df3ff', cape: team, drape: 'short', move: 'thrust', weapon: cannon('#8d90a0', '#9df3ff') }); // prettier-ignore
const windows = (b: Brush, w: number, top: number, bottom: number, p: Pose, gap = 12) =>
  b.flat(() => {
    for (let y = top; y < bottom; y += gap) for (let x = -w; x <= w - 8; x += 12) b.poly([[x, y], [x + 8, y], [x + 8, y + 7], [x, y + 7]], (x * 7 + y * 3 + Math.floor(p.f * 2)) % 5 ? '#ffe9a0' : '#5a6a94'); // prettier-ignore
  });
const tower: Draw = (b, team, p) => {
  b.poly([[-40, 0], [-34, -14], [34, -14], [40, 0]], '#4a5068'); // prettier-ignore
  b.poly([[-30, -12], [-30, -78], [30, -78], [30, -12]], '#8f9bb8'); // prettier-ignore
  windows(b, 24, -58, -18, p);
  b.poly([[-36, -88], [36, -88], [34, -74], [-34, -74]], team); // prettier-ignore
  for (const x of [-30, 30]) orb(b, x, -92, 4, '#ffd35c', 2.6);
  b.c.save();
  b.c.translate(0, -86);
  b.c.scale(0.66, 0.66);
  sentinel(team)(b, team, p.k === 'walk' ? { k: 'idle', f: p.f } : p);
  b.c.restore();
};
const headquarters: Draw = (b, team, p) => {
  b.poly([[-66, 0], [-58, -14], [58, -14], [66, 0]], '#4a5068'); // prettier-ignore
  for (const s of [-1, 1]) { b.poly([[s * 34, -12], [s * 34, -74], [s * 58, -66], [s * 58, -12]], '#7a86a6'); b.poly([[s * 32, -82], [s * 60, -72], [s * 60, -64], [s * 32, -73]], team); } // prettier-ignore
  b.poly([[-36, -12], [-36, -112], [-24, -126], [24, -126], [36, -112], [36, -12]], '#a8b3cc'); // prettier-ignore
  windows(b, 30, -74, -34, p, 13);
  b.flat(() => { for (const s of [-1, 1]) for (const y of [-54, -38]) b.poly([[s * 46 - 4, y], [s * 46 + 4, y], [s * 46 + 4, y + 8], [s * 46 - 4, y + 8]], '#ffe9a0'); }); // prettier-ignore
  b.poly([[-12, 0], [-12, -26], [12, -26], [12, 0]], '#22263a'); // prettier-ignore
  b.oval(0, -98, 19, 19, mix(team, '#0c0818', 0.25));
  star(b, 0, -98, 15, '#ffe9a0', 5);
  b.glow(0, -98, 30 + blow(p) * 30, '#ffe9a0', 0.5);
  b.line([[0, -126], [0, -156]], 4, '#5a6070'); // prettier-ignore
  const s = Math.sin(turn(p)) * 4;
  b.poly([[1, -156], [36, -152 + s], [30, -144 + s], [36, -136 + s], [1, -138]], team); // prettier-ignore
};

// ----- Magias ----------------------------------------------------------------------

const burstRays = (b: Brush, y: number, color: string, n: number, r: number, turnBy = 0) =>
  b.flat(() => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turnBy; b.poly([[Math.cos(a - 0.09) * r * 0.4, y + Math.sin(a - 0.09) * r * 0.4], [Math.cos(a) * r, y + Math.sin(a) * r], [Math.cos(a + 0.09) * r * 0.4, y + Math.sin(a + 0.09) * r * 0.4]], color); } }); // prettier-ignore
const dawn: Draw = (b, team, p) => {
  const j = Math.sin(turn(p)) * 3;
  b.glow(0, -60, 84, '#ff9a4a', 0.6);
  for (const [x, y, w] of [[-34, -8, 9], [-6, 0, 12], [22, -10, 9], [44, -22, 6]] as const) { b.poly([[x - w * 0.4, y - 100], [x + w * 0.4, y - 100], [x + w, y - 12], [x, y + 2], [x - w, y - 12]], '#ffd98a'); b.flat(() => b.line([[x, y - 92], [x, y - 14 + j]], w * 0.4, '#ffffff')); } // prettier-ignore
  b.blob([[-56, -92], [-40, -112], [0, -120], [40, -112], [56, -92], [0, -84]], '#ff8a3a'); // prettier-ignore
  b.poly([[-20, -104], [20, -104], [14, -94], [-14, -94]], team); // prettier-ignore
};
const flood: Draw = (b, team, p) => {
  const s = Math.sin(turn(p)) * 4;
  b.blob([[-60, 0], [-58, -38], [-36, -80 + s], [4, -102 + s], [46, -94], [56, -70], [34, -76], [20, -62], [32, -36], [60, -18], [60, 0]], '#2a6f9c'); // prettier-ignore
  b.blob([[-46, 0], [-40, -34], [-18, -64 + s], [6, -74 + s], [0, -44], [16, -18], [42, 0]], '#6cc4f0'); // prettier-ignore
  b.dots([[10, -106 + s], [30, -104], [48, -92], [58, -78]], 7, '#ffffff'); // prettier-ignore
  at(b, -18, -26 + s, -0.25, () => { b.poly([[-22, -10], [18, -10], [24, 0], [24, 8], [-24, 8], [-24, 0]], team); b.poly([[-12, -10], [-8, -20], [10, -20], [14, -10]], '#dff0ff'); }); // prettier-ignore
};
const curfew: Draw = (b, team, p) => {
  const k = 1 + Math.sin(turn(p) * 2) * 0.05;
  b.glow(0, -66, 84, '#ff5a4a', 0.5);
  b.flat(() => { for (const s of [-1, 1]) for (const r of [44, 56, 68]) b.line([[s * r * k * 0.72, -98], [s * r * k, -70], [s * r * k * 0.72, -42]], 4, '#ff8a7a'); }); // prettier-ignore
  b.poly([[-34, 0], [34, 0], [28, -20], [-28, -20]], '#3a4152'); // prettier-ignore
  b.poly([[-27, -20], [27, -20], [27, -30], [-27, -30]], team); // prettier-ignore
  b.blob([[-24, -30], [-26, -76], [0, -104], [26, -76], [24, -30]], '#e0342f'); // prettier-ignore
  b.flat(() => b.blob([[-14, -40], [-15, -72], [-4, -86], [-5, -44]], '#ffb0a0')); // prettier-ignore
};
const wind: Draw = (b, team, p) => {
  b.glow(0, -58, 82, '#ffd35c', 0.7);
  burstRays(b, -58, '#ffe9a8', 14, 62, turn(p) / 14);
  b.blob([[0, -14], [-36, -46], [-38, -80], [-16, -92], [0, -76], [16, -92], [38, -80], [36, -46]], '#ff8a3a'); // prettier-ignore
  b.line([[-46, -56], [-18, -56], [-9, -74], [3, -38], [13, -62], [20, -56], [46, -56]], 5, '#ffffff'); // prettier-ignore
  b.poly([[-9, -14], [9, -14], [5, -4], [-5, -4]], team); // prettier-ignore
};
const impact: Draw = (b, team, p) => {
  burstRays(b, -46, '#ffb03a', 12, 62, turn(p) / 12);
  b.oval(0, -44, 30, 30, '#4a3560');
  b.poly([[-30, -52], [30, -52], [31, -36], [-31, -36]], team); // prettier-ignore
  b.flat(() => { for (const x of [-16, 0, 16]) b.poly([[x - 6, -52], [x, -52], [x + 6, -36], [x, -36]], '#b8e03a'); }); // prettier-ignore
  b.poly([[-8, -80], [8, -80], [8, -70], [-8, -70]], '#8d90a0'); // prettier-ignore
  b.line([[4, -80], [12, -94], [24, -96]], 4, '#c9a878'); // prettier-ignore
  b.flame(26, -92, 16, 24, turn(p));
};
const spores: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -64, 78, '#c8ff6a', 0.45);
  b.blob([[-54, -50], [-48, -82], [-20, -98], [18, -100], [48, -82], [54, -52], [24, -40], [-26, -40]], '#a8bf5a'); // prettier-ignore
  b.flat(() => { for (let i = 0; i < 14; i++) b.oval(Math.cos(i * 2.4 + a * 0.2) * (12 + ((i * 11) % 36)), -70 + Math.sin(i * 2.4 + a * 0.2) * 22, 3.6, 3.6, i % 2 ? '#fff6a8' : '#e8ff9a'); }); // prettier-ignore
  b.poly([[-9, 0], [-6, -34], [6, -34], [9, 0]], '#f0e6cc'); // prettier-ignore
  b.blob([[-34, -28], [-22, -52], [0, -60], [22, -52], [34, -28], [0, -22]], '#b0583a'); // prettier-ignore
  b.dots([[-14, -42], [4, -48], [18, -38]], 4.4, '#f0e6cc'); // prettier-ignore
  b.poly([[-9, -12], [9, -12], [10, -4], [-10, -4]], team); // prettier-ignore
};
const plating: Draw = (b, team, p) => {
  b.glow(0, -56, 78, '#5fe0f0', 0.45 + Math.sin(turn(p)) * 0.08);
  const hexa = (x: number, y: number, r: number, fill: string) => b.poly(Array.from({ length: 6 }, (_, i): Pt => [x + Math.cos((i / 6) * TAU) * r, y + Math.sin((i / 6) * TAU) * r]), fill); // prettier-ignore
  for (const [x, y] of [
    [-32, -76],
    [32, -76],
    [-32, -38],
    [32, -38],
    [0, -95],
    [0, -19],
  ] as const)
    hexa(x, y, 20, '#8d98ac');
  hexa(0, -57, 22, team);
  b.line([[-10, -57], [10, -57]], 6, '#ffffff'); // prettier-ignore
  b.line([[0, -67], [0, -47]], 6, '#ffffff'); // prettier-ignore
};
const vortex: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -56, 90, '#7a6aff', 0.5);
  b.oval(0, -56, 52, 52, '#2f3a6a');
  b.oval(0, -56, 40, 40, '#141230');
  b.flat(() => { for (let i = 0; i < 4; i++) b.line(Array.from({ length: 13 }, (_, q): Pt => [Math.cos(a / 4 + i * 1.57 + q * 0.32) * (48 - q * 3.6), -56 + Math.sin(a / 4 + i * 1.57 + q * 0.32) * (48 - q * 3.6)]), 4.4, i % 2 ? '#8affb8' : '#a89aff'); }); // prettier-ignore
  b.oval(0, -56, 7, 7, '#ffffff');
  for (const [x, y] of [[-50, -96], [52, -92], [48, -14]] as const) at(b, x, y, a / 4 + x, () => b.poly([[-7, -6], [7, -4], [4, 7], [-6, 5]], team)); // prettier-ignore
};
const blackout: Draw = (b, team, p) => {
  const j = Math.floor(p.f * 6) % 2 ? 3 : -3;
  b.glow(0, -60, 80, '#8ad8ff', 0.6);
  for (const [x, h] of [[-46, 46], [-20, 66], [24, 56], [48, 38]] as const) { b.poly([[x - 13, 0], [x - 13, -h], [x + 13, -h], [x + 13, 0]], '#22263a'); b.flat(() => b.poly([[x - 6, -h + 10], [x, -h + 10], [x, -h + 18], [x - 6, -h + 18]], x === 24 ? '#ffe9a0' : '#4a5068')); } // prettier-ignore
  b.poly([[-60, -8], [60, -8], [62, 2], [-62, 2]], team); // prettier-ignore
  b.poly([[12, -124 + j], [-22, -72], [-2, -74], [-14, -26], [30, -84], [8, -82], [28, -120 + j]], '#8ad8ff'); // prettier-ignore
};

export const GADGETS = {
  corujas: owl, robozinhos: robot, dossies: dossier, vultos: shade,
  holofote: spotlight, hangar, morteiro: mortar, reator: reactor, torreta: turret, antena: antenna, torre: tower, castelo: headquarters,
  aurora: dawn, enchente: flood, toque: curfew, folego: wind, fumaca: impact, esporos: spores, blindagem: plating, vortice: vortex, apagao: blackout,
} satisfies Partial<Record<PelejaBodyId, Draw>>; // prettier-ignore
