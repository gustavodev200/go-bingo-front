import { PELEJA_CROSSINGS, PELEJA_FIELD, PELEJA_YARD } from '@/contracts';
import { Brush, C, INK, makeCanvas, mix, TEAM, type Ctx, type Pt } from './brush';

export interface Theme {
  grass: string;
  deep: string;
  road: string;
  water: string;
  wave: string;
  pine: string;
  /** O que cai do céu durante a luta. */
  air: 'leaf' | 'ash' | 'snow';
  veil: string | null;
}
/** O campo muda conforme a patente: parque da cidade, distrito das fábricas, avenida na neve. */
export const THEMES: Theme[] = [
  {
    grass: '#7fc06a',
    deep: '#2f6a62',
    road: '#7d8496',
    water: '#2f8fd0',
    wave: '#d0f4ff',
    pine: '#2f8a62',
    air: 'leaf',
    veil: null,
  },
  {
    grass: '#b98a6a',
    deep: '#5a2f48',
    road: '#6a5a66',
    water: '#d85024',
    wave: '#ffd06a',
    pine: '#8a4058',
    air: 'ash',
    veil: 'rgba(120,30,20,.13)',
  },
  {
    grass: '#a8b8ea',
    deep: '#4a4a9c',
    road: '#5a5f94',
    water: '#3a3aa0',
    wave: '#c4d4ff',
    pine: '#4a6ab8',
    air: 'snow',
    veil: 'rgba(60,60,170,.08)',
  },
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
  const { w, h, bankTop } = PELEJA_FIELD;
  const image = makeCanvas((w + padX * 2) * k, (h + padY * 2) * k);
  const c = image.getContext('2d');
  if (!c) return image;
  const rnd = dice(11);
  const b = new Brush(c, 7);
  c.scale(k, k);
  c.fillStyle = theme.deep;
  c.fillRect(0, 0, w + padX * 2, h + padY * 2);
  c.translate(padX, padY);

  c.fillStyle = theme.grass;
  c.fillRect(0, 0, w, h);
  // Relva em manchas suaves e xadrez bem leve, que ajuda a medir distância.
  c.globalAlpha = 0.09;
  c.fillStyle = '#10141c';
  for (let y = 0; y < h / 100; y++) for (let x = y % 2; x < w / 100; x += 2) c.fillRect(x * 100, y * 100, 100, 100);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [rnd() * w, rnd() * (bankTop - 80), 110 + rnd() * 160];
    c.globalAlpha = 0.16;
    for (const [px, py] of [
      [x, y],
      [w - x, h - y],
    ] as Pt[])
      blur(c, px, py, r, i % 2 ? mix(theme.grass, '#ffffff', 0.35) : theme.deep);
  }
  c.globalAlpha = 1;
  roads(b, theme, rnd);
  for (let i = 0; i < 54; i++) {
    const x = rnd() * w;
    const y = 60 + rnd() * (bankTop - 140);
    for (const [px, py] of [
      [x, y],
      [w - x, h - y],
    ] as Pt[])
      (i % 6 ? tuft : pebble)(c, px, py, i % 6 ? mix(theme.grass, theme.deep, 0.55) : '#8d90a0', 0.8 + (i % 3) * 0.25);
  }
  // Pátio de pedra de cada castelo, com a cor do dono.
  for (const [y, color] of [
    [240, TEAM[1]],
    [h - 240, TEAM[0]],
  ] as const) {
    c.globalAlpha = 0.16;
    blur(c, w / 2, y, 760, color);
    c.globalAlpha = 1;
  }
  outside(b, theme, w, h, padX, padY, rnd);
  river(b, theme, rnd);
  crossings(b, rnd);
  circle(b);
  border(b, w, h);
  if (theme.veil) {
    c.fillStyle = theme.veil;
    c.fillRect(-padX, -padY, w + padX * 2, h + padY * 2);
  }
  // Penumbra nos cantos: o olho vai para o meio.
  const g = c.createRadialGradient(w / 2, h / 2, h * 0.34, w / 2, h / 2, h * 0.72);
  g.addColorStop(0, 'rgba(12,8,28,0)');
  g.addColorStop(1, 'rgba(24,16,70,.42)');
  c.fillStyle = g;
  c.fillRect(-padX, -padY, w + padX * 2, h + padY * 2);
  return image;
}

function blur(c: Ctx, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color}00`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}
function tuft(c: Ctx, x: number, y: number, color: string, s: number) {
  c.strokeStyle = color;
  c.lineWidth = 6;
  c.lineCap = 'round';
  c.beginPath();
  for (const d of [-14, 0, 14]) {
    c.moveTo(x + d * 0.4 * s, y);
    c.quadraticCurveTo(x + d * 0.5 * s, y - 14 * s, x + d * s, y - (d ? 20 : 27) * s);
  }
  c.stroke();
}
function pebble(c: Ctx, x: number, y: number, color: string, s: number) {
  const b = new Brush(c, 4);
  b.oval(x, y, 17 * s, 11 * s, color);
  b.oval(x + 20 * s, y + 5, 9 * s, 7 * s, color);
}

/** Avenidas de asfalto, das torres até as passagens. */
function roads(b: Brush, theme: Theme, rnd: () => number) {
  const { c } = b;
  const { w, h, bankTop } = PELEJA_FIELD;
  const path = (x: number, base: number) => {
    c.beginPath();
    c.moveTo(base, h - 480);
    c.quadraticCurveTo(base, h - 900, x, PELEJA_FIELD.bankBottom - 30);
    c.moveTo(w - base, 480);
    c.quadraticCurveTo(w - base, 900, w - x, bankTop + 30);
  };
  c.lineCap = 'round';
  const lanes = PELEJA_CROSSINGS.map(([l, r]) => (l + r) / 2);
  const base = (x: number) => (x < 800 ? 350 : x > 1000 ? 1450 : 900);
  for (const [width, color, alpha] of [
    [196, theme.deep, 0.35],
    [168, theme.road, 0.9],
  ] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.strokeStyle = color;
    for (const x of lanes) {
      path(x, base(x));
      c.stroke();
    }
    c.globalAlpha = 1;
  }
  // Faixa tracejada no meio da pista.
  c.lineWidth = 12;
  c.setLineDash([46, 40]);
  c.strokeStyle = '#ffe9a0';
  c.globalAlpha = 0.85;
  for (const x of lanes) {
    path(x, base(x));
    c.stroke();
  }
  c.setLineDash([]);
  // Bueiros e remendos.
  b.pen = 4;
  c.globalAlpha = 0.5;
  for (const x of lanes)
    for (let i = 0; i < 4; i++) {
      const px = base(x) + (rnd() - 0.5) * 110;
      const py = h - 560 - rnd() * 260;
      b.oval(px, py, 19, 14, mix(theme.road, '#15101c', 0.45));
      b.oval(w - px, h - py, 19, 14, mix(theme.road, '#15101c', 0.45));
    }
  c.globalAlpha = 1;
  b.pen = 7;
}

function river(b: Brush, theme: Theme, rnd: () => number) {
  const { c } = b;
  const { w, bankTop, bankBottom } = PELEJA_FIELD;
  const g = c.createLinearGradient(0, bankTop, 0, bankBottom);
  g.addColorStop(0, mix(theme.water, '#0a0820', 0.5));
  g.addColorStop(0.35, theme.water);
  g.addColorStop(1, mix(theme.water, '#ffffff', 0.12));
  c.fillStyle = g;
  c.fillRect(0, bankTop, w, bankBottom - bankTop);
  for (const [y, dir] of [
    [bankTop, 1],
    [bankBottom, -1],
  ] as const) {
    // Barranco de pedra.
    for (let x = -20; x < w + 40; x += 62) b.blob([[x - 38, y - 14], [x, y - 24 - rnd() * 10], [x + 38, y - 12], [x + 34, y + 16 * dir + 8], [x - 32, y + 16 * dir + 10]], mix('#a7a0c8', theme.deep, 0.25 + rnd() * 0.3)); // prettier-ignore
  }
}

function crossings(b: Brush, rnd: () => number) {
  const { bankTop: a, bankBottom: z } = PELEJA_FIELD;
  const [stone, , plank] = PELEJA_CROSSINGS;
  const { c } = b;
  c.fillStyle = 'rgba(10,8,28,.4)';
  c.fillRect(stone[0] - 6, a, stone[1] - stone[0] + 30, z - a + 26);
  c.fillRect(plank[0] - 6, a, plank[1] - plank[0] + 26, z - a + 22);
  // Ponte de pedra.
  b.poly([[stone[0], a - 34], [stone[1], a - 34], [stone[1], z + 34], [stone[0], z + 34]], '#b8b2dc'); // prettier-ignore
  b.pen = 3;
  for (let y = a - 26, i = 0; y < z + 20; y += 38, i++)
    for (let x = stone[0] + 8 - (i % 2) * 32; x < stone[1] - 10; x += 66) {
      const l = Math.max(stone[0] + 6, x);
      const r = Math.min(stone[1] - 6, x + 62);
      if (r - l > 12) b.poly([[l, y], [r, y], [r, y + 34], [l, y + 34]], mix('#c4bfe4', '#5a5490', rnd() * 0.35)); // prettier-ignore
    }
  b.pen = 7;
  for (const x of stone) {
    b.poly([[x - 15, a - 50], [x + 15, a - 50], [x + 15, z + 50], [x - 15, z + 50]], '#7a74ac'); // prettier-ignore
    for (const y of [a - 50, (a + z) / 2, z + 50]) b.oval(x, y, 24, 22, '#ffd84a');
  }
  // Ponte de tábuas e correntes.
  for (let y = a - 30, i = 0; y < z + 14; y += 40, i++) b.poly([[plank[0] - 4, y + (rnd() - 0.5) * 6], [plank[1] + 4, y + (rnd() - 0.5) * 6], [plank[1] + 4, y + 37], [plank[0] - 4, y + 37]], mix('#8a5a34', '#2b1a1c', rnd() * 0.4)); // prettier-ignore
  for (const x of plank) {
    b.line([[x, a - 40], [x, z + 40]], 11, C.iron); // prettier-ignore
    for (const y of [a - 40, z + 40]) b.oval(x, y, 19, 19, C.wood);
  }
}

/** Portal no meio do rio: quem domina recebe mana mais rápido. */
function circle(b: Brush) {
  const { x, y, r } = PELEJA_YARD;
  const [, [l, rr]] = PELEJA_CROSSINGS;
  const { bankTop: a, bankBottom: z } = PELEJA_FIELD;
  b.c.fillStyle = 'rgba(10,8,28,.4)';
  b.c.fillRect(l - 6, a, rr - l + 26, z - a + 26);
  b.poly([[l, a - 26], [rr, a - 26], [rr, z + 26], [l, z + 26]], '#6a62a8'); // prettier-ignore
  b.oval(x, y, r - 30, r - 72, '#a29ad8');
  b.pen = 4;
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    b.line([[x + Math.cos(t) * 104, y + Math.sin(t) * 78], [x + Math.cos(t) * (r - 34), y + Math.sin(t) * (r - 76)]], 2); // prettier-ignore
  }
  b.oval(x, y, 104, 78, '#40387c');
  b.oval(x, y, 82, 60, '#2a2260');
  b.pen = 7;
}
/** Portal aceso; o palco desenha por cima, na cor de quem domina. */
export function paintRunes(c: Ctx, color: string, spin: number, alpha: number) {
  const { x, y } = PELEJA_YARD;
  c.save();
  c.globalAlpha = alpha;
  c.strokeStyle = color;
  c.lineWidth = 7;
  c.lineCap = 'round';
  c.beginPath();
  c.ellipse(x, y, 92, 68, 0, 0, Math.PI * 2);
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2 + spin;
    const p = (r: number, d: number): Pt => [x + Math.cos(t + d) * r, y + Math.sin(t + d) * r * 0.74];
    c.moveTo(...p(112, -0.1));
    c.lineTo(...p(138, 0));
    c.lineTo(...p(112, 0.1));
    if (i % 2) {
      c.moveTo(...p(120, 0));
      c.lineTo(...p(150, 0));
    }
  }
  // Três braços em espiral, como água girando.
  for (let arm = 0; arm < 3; arm++)
    for (let i = 0; i <= 10; i++) {
      const t = (arm / 3) * Math.PI * 2 - spin + i * 0.26;
      const p: Pt = [x + Math.cos(t) * (74 - i * 6), y + Math.sin(t) * (55 - i * 4.4)];
      if (i) c.lineTo(...p);
      else c.moveTo(...p);
    }
  c.stroke();
  c.restore();
}

/** Moldura de blocos em volta do campo. */
function border(b: Brush, w: number, h: number) {
  const { bankTop: a, bankBottom: z } = PELEJA_FIELD;
  b.pen = 4;
  for (const x of [-20, w + 20])
    for (let y = -30; y < h + 40; y += 62) if (y < a - 60 || y > z + 10) b.poly([[x - 21, y], [x + 21, y], [x + 21, y + 56], [x - 21, y + 56]], (y / 62) % 2 < 1 ? '#8f88c4' : '#7a72b4'); // prettier-ignore
  for (const y of [-22, h + 22]) for (let x = -30; x < w + 40; x += 74) b.poly([[x, y - 21], [x + 68, y - 21], [x + 68, y + 21], [x, y + 21]], (x / 74) % 2 < 1 ? '#8f88c4' : '#7a72b4'); // prettier-ignore
  b.pen = 7;
  b.c.lineWidth = 8;
  b.c.strokeStyle = INK;
  b.c.globalAlpha = 0.5;
  b.c.strokeRect(2, 2, w - 4, a - 40);
  b.c.strokeRect(2, z + 34, w - 4, h - z - 38);
  b.c.globalAlpha = 1;
}

/** Fora do campo: quarteirões da cidade, árvores e postes. */
function outside(b: Brush, theme: Theme, w: number, h: number, padX: number, padY: number, rnd: () => number) {
  const { c } = b;
  const snow = theme.air === 'snow';
  const at = (x: number, y: number, s: number, run: () => void) => {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    run();
    c.restore();
  };
  const tree = () => {
    b.line([[0, 0], [0, -56]], 20, C.wood); // prettier-ignore
    for (const [x, y, r] of [
      [-34, -78, 40],
      [34, -82, 42],
      [0, -122, 48],
    ])
      b.oval(x, y, r, r * 0.92, theme.pine);
    b.flat(() => {
      b.oval(0, -84, 46, 34, theme.pine);
      for (const [x, y, r] of [[-40, -92, 14], [24, -104, 13], [-10, -142, 18]]) b.oval(x, y, r, r * 0.7, snow ? '#ffffff' : mix(theme.pine, '#ffffff', 0.3)); // prettier-ignore
    });
  };
  const block = (wall: string, roof: string, tall: number) => {
    b.poly([[-66, 0], [-66, -tall], [66, -tall], [66, 0]], wall); // prettier-ignore
    b.poly([[-74, -tall], [-60, -tall - 34], [60, -tall - 34], [74, -tall]], roof); // prettier-ignore
    b.flat(() => {
      for (let y = -tall + 20; y < -26; y += 34) for (let x = -50; x < 44; x += 28) b.poly([[x, y], [x + 17, y], [x + 17, y + 20], [x, y + 20]], rnd() < 0.62 ? '#ffe9a0' : mix(wall, '#0c0818', 0.45)); // prettier-ignore
      if (snow) b.poly([[-60, -tall - 34], [60, -tall - 34], [63, -tall - 24], [-63, -tall - 24]], '#ffffff'); // prettier-ignore
    });
    b.poly([[14, -tall - 34], [14, -tall - 62], [40, -tall - 62], [40, -tall - 34]], mix(roof, '#0c0818', 0.2)); // prettier-ignore
  };
  const lamp = () => {
    b.line([[0, 0], [0, -128], [34, -142]], 10, C.iron); // prettier-ignore
    b.oval(38, -134, 17, 10, '#fff3b8');
    b.glow(38, -126, 70, '#ffe9a0', 0.4);
  };
  const { bankTop, bankBottom } = PELEJA_FIELD;
  for (const x of [-padX, w]) {
    c.fillStyle = theme.water;
    c.fillRect(x, bankTop, padX, bankBottom - bankTop);
  }
  const spots: [number, number][] = [];
  for (let y = 20; y < h + padY; y += 118)
    for (let x = 105; x < padX + 90; x += 150)
      for (const right of [false, true]) {
        const px = (right ? w + x : -x) + rnd() * 70 - 35;
        const py = y + rnd() * 70;
        if (py > bankTop - 24 && py < bankBottom + 175) continue;
        spots.push([px, py]);
      }
  spots.sort((p, q) => p[1] - q[1]);
  let i = 0;
  for (const [x, y] of spots) {
    const pick = rnd();
    i++;
    if (pick < 0.34) at(x, y, 0.92, () => block(mix(['#c8805a', '#8a94b4', '#d8b48a', '#7a9a9c'][i % 4], theme.deep, 0.2), ['#8a3f3a', '#4a5278', '#6a5a4a'][i % 3], 96 + (i % 4) * 26));
    else if (pick < 0.42) at(x, y, 0.95, lamp);
    else at(x, y, 0.75 + rnd() * 0.5, tree);
  }
}
