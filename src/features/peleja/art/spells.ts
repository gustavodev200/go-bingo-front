import type { PelejaBodyId } from '@/contracts';
import { gear, orb, star, turn } from './anime';
import { C, mix, type Brush, type Pt } from './brush';
import { TAU, type Draw } from './rig';

const spin = (b: Brush, x: number, y: number, a: number, run: () => void) => {
  b.c.save();
  b.c.translate(x, y);
  b.c.rotate(a);
  run();
  b.c.restore();
};
const parcel: Draw = (b, team, p) => {
  const j = Math.sin(turn(p)) * 3;
  b.flat(() => { for (const [x, y, s] of [[-14, -40, 1], [34, -84, 0.7], [-40, -86, 0.6]] as const) b.poly([[x, y + 14 * s], [x + 54 * s, y - 62 * s], [x + 18 * s, y + 20 * s]], '#ffb03a88'); }); // prettier-ignore
  for (const [x, y, r] of [[34, -84 + j, 13], [-40, -86 - j, 11]] as const) { b.glow(x, y, r * 3, '#ffd35c', 0.8); star(b, x, y, r, '#ffe9a0'); } // prettier-ignore
  b.glow(-4, -34, 60, '#ffb03a', 0.6);
  spin(b, -4, -32 + j, -0.25, () => {
    b.poly([[-27, -22], [27, -22], [27, 24], [-27, 24]], '#c08a5a'); // prettier-ignore
    b.poly([[-7, -22], [7, -22], [7, 24], [-7, 24]], team); // prettier-ignore
    star(b, 0, 0, 13, '#ffe14a');
  });
};
const flood: Draw = (b, team, p) => {
  const s = Math.sin(turn(p)) * 4;
  b.blob([[-60, 0], [-56, -44], [-30, -88 + s], [10, -104 + s], [44, -92], [54, -68], [36, -74], [22, -64], [30, -40], [58, -22], [60, 0]], '#2f86c0'); // prettier-ignore
  b.blob([[-46, 0], [-40, -40], [-18, -72 + s], [8, -82 + s], [-2, -48], [14, -20], [40, 0]], '#6cc4f0'); // prettier-ignore
  b.flat(() => { for (const [x, y, r] of [[10, -104, 9], [28, -100, 8], [44, -90, 7], [52, -76, 5], [58, -96, 4], [36, -114, 4]] as const) b.oval(x, y + s, r, r, '#ffffff'); }); // prettier-ignore
  spin(b, -14, -30 + s, 0.2, () => { b.poly([[-22, -4], [22, -4], [13, 9], [-13, 9]], '#fff8e6'); b.poly([[-9, -4], [0, -24], [9, -4]], team); }); // prettier-ignore
};
const pause: Draw = (b, team, p) => {
  b.glow(0, -54, 76, '#8a9cff', 0.5);
  b.oval(0, -54, 49, 49, C.gold);
  b.oval(0, -54, 41, 41, '#f4f6ff');
  b.flat(() => { for (let i = 0; i < 12; i++) b.oval(Math.cos((i / 12) * TAU) * 34, -54 + Math.sin((i / 12) * TAU) * 34, 2.4, 2.4, '#4a4f9c'); }); // prettier-ignore
  for (const x of [-11, 11]) b.poly([[x - 6, -76], [x + 6, -76], [x + 6, -32], [x - 6, -32]], team); // prettier-ignore
  b.oval(0, -110, 8, 7, C.gold);
  for (const s of [-1, 1]) spin(b, s * 38, -100, s * 0.7, () => b.oval(0, 0, 13, 9, '#c08a3a'));
  gear(b, 46, -14, 12, '#8a9cff', turn(p) * 0.1);
};
const overtime: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -54, 84, '#ffd35c', 0.8);
  b.flat(() => { for (let i = 0; i < 12; i++) { const t = (i / 12) * TAU + a / 12; const r = i % 2 ? 62 : 50; b.poly([[Math.cos(t - 0.1) * 30, -54 + Math.sin(t - 0.1) * 30], [Math.cos(t) * r, -54 + Math.sin(t) * r], [Math.cos(t + 0.1) * 30, -54 + Math.sin(t + 0.1) * 30]], '#ffe9a8'); } }); // prettier-ignore
  b.oval(-9, -58, 31, 31, C.gold);
  b.oval(13, -48, 31, 31, C.gold);
  b.oval(13, -48, 24, 24, '#fff8e6');
  b.line([[13, -48], [13 + Math.cos(a) * 18, -48 + Math.sin(a) * 18]], 3.4, team); // prettier-ignore
  b.line([[13, -48], [22, -56]], 3.4, '#4a3326'); // prettier-ignore
};
const confetti: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -44, 66, '#ff8ad0', 0.6);
  const hues = ['#ffd04a', '#4a9ae0', '#5fae5a', '#e2574c', '#8a5ab0', '#ffffff'];
  for (let i = 0; i < 16; i++) {
    const t = i * 2.4;
    const r = 36 + ((i * 17) % 28);
    spin(b, Math.cos(t) * r, -46 + Math.sin(t) * r * 0.95, t + a, () => b.poly([[-6, -3], [6, -3], [6, 3], [-6, 3]], hues[i % 6])); // prettier-ignore
  }
  b.oval(0, -40, 29, 29, '#4a2f6a');
  b.poly([[-28, -47], [28, -47], [29, -33], [-29, -33]], team); // prettier-ignore
  star(b, 0, -40, 10, '#ffe14a');
  b.line([[8, -68], [16, -84], [30, -86]], 4, '#c9a878'); // prettier-ignore
  b.flame(31, -82, 16, 24, a);
};
const pollen: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -60, 76, '#d8ff7a', 0.5);
  b.blob([[-54, -48], [-46, -78], [-18, -96], [16, -98], [46, -80], [54, -50], [30, -36], [-30, -36]], '#c8d86a'); // prettier-ignore
  b.flat(() => { for (let i = 0; i < 14; i++) b.oval(Math.cos(i * 2.4 + a * 0.2) * (12 + ((i * 11) % 36)), -66 + Math.sin(i * 2.4 + a * 0.2) * 24, 3.4, 3.4, i % 2 ? '#fff6a8' : '#f0b83a'); }); // prettier-ignore
  b.line([[0, 0], [-4, -20], [0, -34]], 5, '#4f8a3a'); // prettier-ignore
  for (let i = 0; i < 6; i++) spin(b, 0, -38, (i / 6) * TAU, () => b.oval(0, -15, 7, 11, i % 2 ? '#ff9ad8' : mix(team, '#ffffff', 0.3)));
  b.oval(0, -38, 9, 9, '#ffd04a');
};
const soup: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -52, 72, '#8affc0', 0.55);
  b.flat(() => { for (let i = 0; i < 3; i++) { const s = Math.sin(a + i) * 6; b.line([[-20 + i * 20, -64], [-14 + i * 20 + s, -80], [-24 + i * 20 - s, -94], [-16 + i * 20, -108]], 5, '#ffffffaa'); } }); // prettier-ignore
  b.blob([[-50, -56], [50, -56], [44, -22], [22, -4], [-22, -4], [-44, -22]], team); // prettier-ignore
  b.oval(0, -56, 50, 13, '#fff2d0');
  b.oval(0, -56, 42, 9, '#f0a04a');
  b.dots([[-20, -57], [4, -53], [22, -58]], 4, '#5fae5a'); // prettier-ignore
  star(b, 0, -28, 13, '#fff2d0');
  b.line([[24, -60], [50, -100]], 6, C.steel); // prettier-ignore
};
const tunnel: Draw = (b, team, p) => {
  const a = turn(p);
  b.glow(0, -52, 86, '#8a5cff', 0.5);
  b.blob([[-54, 0], [-56, -56], [-34, -96], [0, -108], [34, -96], [56, -56], [54, 0]], '#7f8096'); // prettier-ignore
  b.blob([[-40, 0], [-42, -52], [-24, -82], [0, -90], [24, -82], [42, -52], [40, 0]], '#140c26'); // prettier-ignore
  b.flat(() => {
    for (let i = 0; i < 3; i++) {
      const pts: Pt[] = [];
      for (let q = 0; q < 14; q++) pts.push([Math.cos(a + i * 2.1 + q * 0.34) * (36 - q * 2.4), -44 + Math.sin(a + i * 2.1 + q * 0.34) * (36 - q * 2.4)]);
      b.line(pts, 4, i ? '#8a5cff' : '#c9b6ff');
    }
  });
  orb(b, 0, -44, 6, '#ffffff', 4);
  b.poly([[-12, -112], [12, -112], [9, -92], [-9, -92]], team); // prettier-ignore
};
const short: Draw = (b, team, p) => {
  const j = Math.floor(p.f * 6) % 2 ? 4 : -4;
  b.glow(0, -52, 80, '#ffe14a', 0.7);
  b.poly([[-34, -4], [-34, -60], [34, -60], [34, -4]], '#d9dcf2'); // prettier-ignore
  for (const x of [-13, 13]) b.oval(x, -36, 5, 8, '#241a30');
  b.oval(0, -16, 6, 5, '#241a30');
  b.poly([[-34, -12], [34, -12], [34, -4], [-34, -4]], team); // prettier-ignore
  b.poly([[6, -118 + j], [-24, -72], [-4, -74], [-14, -38], [26, -84], [6, -82], [22, -114 + j]], '#ffe14a'); // prettier-ignore
  b.flat(() => { for (const s of [-1, 1]) b.line([[s * 40, -70], [s * 52, -80 + j], [s * 48, -92], [s * 62, -102 - j]], 3.4, '#8ad8ff'); }); // prettier-ignore
};
/** Magias: rosto da carta e fantasma da mira. */
export const SPELL_ART = {
  pacote: parcel,
  enxurrada: flood,
  pausa: pause,
  hora: overtime,
  confete: confetti,
  polen: pollen,
  sopa: soup,
  tunel: tunnel,
  curto: short,
} satisfies Partial<Record<PelejaBodyId, Draw>>;
