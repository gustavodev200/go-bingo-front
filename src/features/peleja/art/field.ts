import { PELEJA_CROSSINGS, PELEJA_FIELD, PELEJA_YARD } from '@/contracts';
import { Brush, C, INK, makeCanvas, PAPER, TEAM, type Ctx, type Pt } from './brush';

export interface Theme {
  ground: string;
  tile: string;
  tuft: string;
  water: string;
  wave: string;
  veil: string | null;
}
/** O campo muda de hora conforme a patente. */
export const THEMES: Theme[] = [
  { ground: '#e6c07a', tile: '#deb469', tuft: '#8a7a35', water: '#3a98a0', wave: '#bfe6dc', veil: null },
  { ground: '#e0a05c', tile: '#d69350', tuft: '#8a4f2a', water: '#3f7f97', wave: '#f3cf9a', veil: 'rgba(214,84,38,.13)' },
  { ground: '#7f7c9c', tile: '#75728f', tuft: '#3d3a5e', water: '#27466f', wave: '#9fc3e6', veil: 'rgba(28,22,74,.22)' },
];
export const themeFor = (tier: number) => THEMES[tier >= 6 ? 2 : tier >= 3 ? 1 : 0];

/** Sorteio com semente: o cenário sai igual em todo desenho. */
function dice(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** Campo parado, desenhado uma vez. `k` = pixels por unidade do campo. */
export function paintField(theme: Theme, k: number, padX: number, padY: number): HTMLCanvasElement {
  const { w, h, bankTop, bankBottom } = PELEJA_FIELD;
  const image = makeCanvas((w + padX * 2) * k, (h + padY * 2) * k);
  const c = image.getContext('2d');
  if (!c) return image;
  const rnd = dice(11);
  c.scale(k, k);
  c.fillStyle = theme.tuft;
  c.fillRect(0, 0, w + padX * 2, h + padY * 2);
  c.translate(padX, padY);

  c.fillStyle = theme.ground;
  c.fillRect(0, 0, w, h);
  c.fillStyle = theme.tile;
  for (let y = 0; y < h / 100; y++) for (let x = y % 2; x < w / 100; x += 2) c.fillRect(x * 100, y * 100, 100, 100);
  // Metade de cada cordão.
  for (const [y, color] of [[0, TEAM[1]], [bankBottom, TEAM[0]]] as const) {
    c.globalAlpha = 0.09;
    c.fillStyle = color;
    c.fillRect(0, y, w, bankTop);
  }
  c.globalAlpha = 1;

  const b = new Brush(c, 7);
  // Caminhos de terra batida até as passagens.
  c.globalAlpha = 0.35;
  for (const [l, r] of PELEJA_CROSSINGS) {
    const x = (l + r) / 2;
    b.pen = 0;
    c.lineWidth = 170;
    c.lineCap = 'round';
    c.strokeStyle = '#f6dfae';
    c.beginPath();
    const base = x < 800 ? 350 : x > 1000 ? 1450 : 900;
    c.moveTo(base, 520);
    c.lineTo(x, bankTop);
    c.lineTo(x, bankBottom);
    c.lineTo(base, h - 520);
    c.stroke();
  }
  c.globalAlpha = 1;
  b.pen = 7;

  // Tufos e pedrinhas, em pares espelhados: nenhum lado parece melhor.
  for (let i = 0; i < 46; i++) {
    const x = rnd() * w;
    const y = 60 + rnd() * (bankTop - 140);
    for (const [px, py] of [[x, y], [w - x, h - y]] as Pt[]) tuft(c, px, py, theme.tuft, 0.8 + (i % 3) * 0.25);
  }
  outside(b, theme, w, h, padX, padY, rnd);
  river(b, theme, rnd);
  crossings(b);
  yard(b);
  frame(b, w, h);
  if (theme.veil) {
    c.fillStyle = theme.veil;
    c.fillRect(-padX, -padY, w + padX * 2, h + padY * 2);
  }
  return image;
}

function tuft(c: Ctx, x: number, y: number, color: string, s: number) {
  c.strokeStyle = color;
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.beginPath();
  for (const d of [-16, 0, 16]) {
    c.moveTo(x + d * 0.4 * s, y);
    c.lineTo(x + d * s, y - (d ? 20 : 28) * s);
  }
  c.stroke();
}

function river(b: Brush, theme: Theme, rnd: () => number) {
  const { c } = b;
  const { w, bankTop, bankBottom } = PELEJA_FIELD;
  c.fillStyle = theme.water;
  c.fillRect(0, bankTop, w, bankBottom - bankTop);
  // Ondas entalhadas.
  c.strokeStyle = theme.wave;
  c.lineWidth = 8;
  for (let row = 0; row < 5; row++) {
    const y = bankTop + 38 + row * 56;
    for (let x = -40 + (row % 2) * 60; x < w; x += 120) {
      c.globalAlpha = 0.45 + rnd() * 0.4;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + 28, y - 22, x + 56, y);
      c.stroke();
    }
  }
  c.globalAlpha = 1;
  for (const y of [bankTop, bankBottom]) {
    c.lineWidth = 16;
    c.strokeStyle = INK;
    c.beginPath();
    c.moveTo(0, y);
    for (let x = 0; x <= w; x += 60) c.lineTo(x, y + ((x / 60) % 2 ? 7 : -7));
    c.stroke();
  }
}

function crossings(b: Brush) {
  const { bankTop: a, bankBottom: z } = PELEJA_FIELD;
  const [ford, , plank] = PELEJA_CROSSINGS;
  // Vau: lajes de pedra.
  const stones: Pt[] = [[0.24, 0.1], [0.74, 0.16], [0.5, 0.36], [0.17, 0.5], [0.83, 0.5], [0.5, 0.66], [0.24, 0.86], [0.74, 0.9]]; // prettier-ignore
  b.c.fillStyle = 'rgba(240,222,180,.55)';
  b.c.fillRect(ford[0], a, ford[1] - ford[0], z - a);
  stones.forEach(([x, y], i) => b.oval(ford[0] + x * (ford[1] - ford[0]), a + y * (z - a), 62, 40, i % 2 ? '#b8a88c' : '#a39378'));
  // Pinguela de tábuas.
  for (let y = a - 26, i = 0; y < z + 10; y += 42, i++) b.poly([[plank[0], y], [plank[1], y + (i % 2 ? 5 : -5)], [plank[1], y + 40], [plank[0], y + 40]], i % 2 ? '#9a6437' : '#8a562d'); // prettier-ignore
  for (const x of plank) b.line([[x, a - 40], [x, z + 40]], 16, C.dark); // prettier-ignore
}

function yard(b: Brush) {
  const { x, y, r } = PELEJA_YARD;
  const [, [l, rr]] = PELEJA_CROSSINGS;
  const { bankTop: a, bankBottom: z } = PELEJA_FIELD;
  b.poly([[l, a - 18], [rr, a - 18], [rr, z + 18], [l, z + 18]], '#e9c987'); // prettier-ignore
  b.oval(x, y, r - 36, r - 78, '#d9a65a');
  // Rosácea no chão, onde a roda se forma.
  b.pen = 5;
  for (let i = 0; i < 12; i++) {
    const t = (i / 12) * Math.PI * 2;
    b.oval(x + Math.cos(t) * 134, y + Math.sin(t) * 102, 24, 18, i % 2 ? C.clay : C.bone, t);
  }
  b.oval(x, y, 78, 58, C.bone);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2;
    b.poly([[x, y], [x + Math.cos(t - 0.2) * 44, y + Math.sin(t - 0.2) * 33], [x + Math.cos(t) * 68, y + Math.sin(t) * 50], [x + Math.cos(t + 0.2) * 44, y + Math.sin(t + 0.2) * 33]], i % 2 ? TEAM[0] : TEAM[1]); // prettier-ignore
  }
  b.pen = 7;
}

/** Moldura de folheto: tarja escura com dentes de papel. */
function frame(b: Brush, w: number, h: number) {
  const { c } = b;
  c.lineWidth = 22;
  c.strokeStyle = INK;
  c.strokeRect(-4, -4, w + 8, h + 8);
  c.fillStyle = PAPER;
  for (let y = 10; y < h; y += 56)
    for (const [x, d] of [[-10, 1], [w + 10, -1]] as const) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + d * 18, y + 22);
      c.lineTo(x, y + 44);
      c.fill();
    }
}

/** Fora do campo: o riacho segue, com mandacarus, casinhas de taipa e mato. */
function outside(b: Brush, theme: Theme, w: number, h: number, padX: number, padY: number, rnd: () => number) {
  const { c } = b;
  const cactus = (x: number, y: number, s: number) => {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    b.line([[0, 0], [0, -150]], 34, C.leaf); // prettier-ignore
    b.line([[0, -60], [-48, -64], [-48, -112]], 24, C.leaf); // prettier-ignore
    b.line([[0, -84], [46, -88], [46, -140]], 24, C.leaf); // prettier-ignore
    b.oval(0, -166, 13, 12, C.pink);
    c.restore();
  };
  const house = (x: number, y: number, wall: string) => {
    c.save();
    c.translate(x, y);
    b.poly([[-70, 0], [-70, -84], [70, -84], [70, 0]], wall); // prettier-ignore
    b.poly([[-88, -80], [-56, -136], [56, -136], [88, -80]], C.clay); // prettier-ignore
    b.poly([[-16, 0], [-16, -52], [16, -52], [16, 0]], C.teal); // prettier-ignore
    b.poly([[32, -30], [32, -56], [56, -56], [56, -30]], C.night); // prettier-ignore
    c.restore();
  };
  const { bankTop, bankBottom } = PELEJA_FIELD;
  for (const x of [-padX, w]) {
    c.fillStyle = theme.water;
    c.fillRect(x, bankTop, padX, bankBottom - bankTop);
    c.fillStyle = INK;
    c.fillRect(x, bankTop - 8, padX, 16);
    c.fillRect(x, bankBottom - 8, padX, 16);
  }
  if (padX < 160) return;
  const walls = [C.bone, '#e8a7a0', '#a9cfc4', '#f0cf7a'];
  let i = 0;
  for (let y = 60; y < h + padY; y += 230)
    for (let x = 130; x < padX + 100; x += 260)
      for (const right of [false, true]) {
        const px = (right ? w + x : -x) + rnd() * 90 - 45;
        const py = y + rnd() * 80;
        const pick = rnd();
        if (py > bankTop - 30 && py < bankBottom + 190) continue;
        if (pick < 0.2) house(px, py, walls[i++ % 4]);
        else if (pick < 0.55) cactus(px, py, 0.6 + rnd() * 0.5);
        else tuft(c, px, py, 'rgba(29,20,17,.35)', 1.6);
      }
}
