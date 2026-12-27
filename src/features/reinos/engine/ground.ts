import { REINOS_BORDER, REINOS_MAP, type ReinosThemeId } from '@/contracts';
import { Brush, shade } from './brush';
import { makeSprite } from './building-art';
import { HH, HW } from './iso';

interface Palette {
  void: string;
  grass: string;
  field: string;
  tree: readonly string[];
  bark: string;
}
export const PALETTES: Record<ReinosThemeId, Palette> = {
  clareira: { void: '#2f5a34', grass: '#5f9a48', field: '#86bd5a', tree: ['#3d7a3a', '#4b8c40', '#356b3c'], bark: '#7a5336' },
  ipe: { void: '#5a4a24', grass: '#8a9a3f', field: '#b3b858', tree: ['#f2c230', '#e8a92a', '#6f8c35'], bark: '#6b4a30' },
  igarape: { void: '#1f5f6b', grass: '#3f9478', field: '#74bf8c', tree: ['#2f8a6b', '#3d9a5a', '#28705f'], bark: '#6b5a44' },
  noite: { void: '#141d3a', grass: '#2c4a5c', field: '#3f6a6c', tree: ['#24455a', '#2c5560', '#1f3a4e'], bark: '#3a3550' },
};
const MARGIN = 260;
const SCALE = 0.75;

/** Chão pré-desenhado (uma imagem por tema): clareira quadriculada cercada de mata. */
export function groundImage(theme: ReinosThemeId) {
  const w = REINOS_MAP * HW * 2 + MARGIN * 2;
  const h = REINOS_MAP * HH * 2 + MARGIN * 2;
  const ox = w / 2;
  return {
    ox,
    oy: MARGIN,
    w,
    h,
    image: paintGround(theme, w, h, ox),
  };
}
let last: { theme: ReinosThemeId; image: HTMLCanvasElement } | null = null;

function paintGround(theme: ReinosThemeId, w: number, h: number, ox: number): HTMLCanvasElement {
  if (last?.theme === theme) return last.image;
  const image = document.createElement('canvas');
  image.width = w * SCALE;
  image.height = h * SCALE;
  const c = image.getContext('2d');
  if (!c) return image;
  const pal = PALETTES[theme];
  c.scale(SCALE, SCALE);
  c.fillStyle = pal.void;
  c.fillRect(0, 0, w, h);
  c.translate(ox, MARGIN);
  const b = new Brush(c);
  const diamond = (a: number, z: number, color: string) => b.poly([b.p(a, a), b.p(z, a), b.p(z, z), b.p(a, z)], color, false);
  diamond(-1.2, REINOS_MAP + 1.2, shade(pal.grass, -0.18));
  diamond(0, REINOS_MAP, pal.grass);
  const lo = REINOS_BORDER;
  const hi = REINOS_MAP - REINOS_BORDER;
  diamond(lo, hi, pal.field);
  for (let y = lo; y < hi; y++)
    for (let x = lo; x < hi; x++)
      if ((x + y) % 2) b.poly([b.p(x, y), b.p(x + 1, y), b.p(x + 1, y + 1), b.p(x, y + 1)], shade(pal.field, 0.07), false);
  // Capim e florzinhas em pontos fixos.
  for (let i = 0; i < 420; i++) {
    const [px, py] = b.p((i * 17.37) % REINOS_MAP, (i * 29.71) % REINOS_MAP);
    c.fillStyle = i % 9 === 0 ? pal.tree[0] : shade(pal.grass, i % 2 ? -0.22 : 0.18);
    c.fillRect(px, py, 2, 5);
    c.fillRect(px + 4, py + 1, 2, 4);
  }
  if (theme === 'igarape') {
    c.lineWidth = 34;
    c.strokeStyle = '#54c3d6';
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(...b.p(-1, 14));
    c.quadraticCurveTo(...b.p(3, 34), ...b.p(20, REINOS_MAP + 0.6));
    c.stroke();
    c.lineWidth = 5;
    c.strokeStyle = 'rgba(255,255,255,0.4)';
    c.stroke();
  }
  // Mata em volta, de trás para a frente.
  const trees: [number, number, number][] = [];
  for (let i = 0; i < 190; i++) {
    const along = (i * 7.31) % (REINOS_MAP + 8);
    const off = 1.9 + ((i * 3.77) % 5);
    const side = i % 4;
    const a = along - 4;
    if (side === 0) trees.push([a, -off, i]);
    else if (side === 1) trees.push([-off, a, i]);
    else if (side === 2) trees.push([a, REINOS_MAP + off, i]);
    else trees.push([REINOS_MAP + off, a, i]);
  }
  trees.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
  for (const [x, y, i] of trees) {
    const s = makeSprite(`wood:${theme}:${i % 6}`, 120, 130, 60, 112, (q) => {
      const tall = 0.7 + (i % 3) * 0.25;
      q.disc(0, 0, 0, 0.7, 'rgba(0,0,0,0.22)');
      q.tube(0, 0, 0, tall, 0.17, 0.12, pal.bark);
      q.leaves(0, 0, tall + 0.35, 0.8 + (i % 2) * 0.2, pal.tree[i % pal.tree.length], i);
    });
    const [px, py] = b.p(x, y);
    c.drawImage(s.image, px - s.ox, py - s.oy, s.w, s.h);
  }
  last = { theme, image };
  return image;
}
