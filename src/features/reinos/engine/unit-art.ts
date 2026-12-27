import type { ReinosUnitKind } from '@/contracts';
import { shade, type Ctx } from './brush';
import { makeSprite, type Sprite } from './building-art';

/** Quadro do bicho: 0 e 1 andando, 2 golpeando. */
export type Pose = 0 | 1 | 2;
const INK = '#2b1b16';

class Pen {
  constructor(readonly c: Ctx) {}
  oval(x: number, y: number, rx: number, ry: number, fill: string, rot = 0, ink = true) {
    const { c } = this;
    c.beginPath();
    c.ellipse(x, y, rx, ry, rot, 0, 7);
    c.fillStyle = fill;
    c.fill();
    if (ink) this.stroke();
  }
  stroke(w = 1.3) {
    this.c.lineWidth = w;
    this.c.strokeStyle = INK;
    this.c.lineJoin = 'round';
    this.c.stroke();
  }
  line(pts: number[], w: number, color: string) {
    const { c } = this;
    for (const [lw, s] of [
      [w + 2.2, INK],
      [w, color],
    ] as const) {
      c.beginPath();
      c.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.lineWidth = lw;
      c.strokeStyle = s;
      c.stroke();
    }
  }
  shape(pts: number[], fill: string) {
    const { c } = this;
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    this.stroke();
  }
  eye(x: number, y: number, r = 1.7) {
    this.oval(x, y, r, r, '#1a0f0c', 0, false);
    this.oval(x + 0.5, y - 0.6, r * 0.38, r * 0.38, '#fff', 0, false);
  }
}

/** Bicho em pé, virado para a direita. Chão em y = 0. */
function biped(p: Pen, pose: Pose, o: { fur: string; belly: string; vest: string; h?: number }, head: (y: number) => void) {
  const s = pose === 0 ? 2.5 : pose === 1 ? -2.5 : 0;
  const h = o.h ?? 17;
  p.line([-2, -6, -3 + s, 0], 3.2, shade(o.fur, -0.25));
  p.line([2, -6, 3 - s, 0], 3.2, shade(o.fur, -0.25));
  p.oval(0, -h * 0.55, 5.6, 7, o.fur);
  p.oval(1.6, -h * 0.5, 3.2, 4.8, o.belly, 0, false);
  p.shape([-5, -h * 0.72, 5, -h * 0.78, 5.4, -h * 0.5, -5.6, -h * 0.42], o.vest);
  head(-h - 1);
}
/** Quadrúpede, virado para a direita. */
function quad(p: Pen, pose: Pose, o: { fur: string; leg: number; len: number; thick: number; paw?: string }) {
  const s = pose === 0 ? 3 : pose === 1 ? -3 : 1;
  const y = -o.leg - o.thick * 0.7;
  for (const [x, d] of [
    [-o.len * 0.62, s],
    [-o.len * 0.4, -s],
    [o.len * 0.4, s],
    [o.len * 0.65, -s],
  ])
    p.line([x, y + 2, x + d, 0], o.thick * 0.42, o.paw ?? shade(o.fur, -0.3));
  p.oval(0, y, o.len, o.thick, o.fur);
  return y;
}
function bird(p: Pen, pose: Pose, o: { body: string; wing: string; tip: string; size: number }) {
  const k = o.size;
  const up = pose === 1 ? 0.9 : -1;
  p.shape([-6 * k, 0, -15 * k, 2 * k, -14 * k, 5 * k, -5 * k, 4 * k], o.tip);
  p.shape([-3 * k, -1 * k, -8 * k, up * 15 * k, 2 * k, up * 11 * k, 4 * k, 0], shade(o.wing, -0.25));
  p.oval(0, 0, 8 * k, 5 * k, o.body);
  p.shape([-4 * k, 1 * k, -13 * k, up * 14 * k, -4 * k, up * 15 * k, 4 * k, 1 * k], o.wing);
}

const PAINT: Record<ReinosUnitKind, (p: Pen, pose: Pose) => void> = {
  quati(p, pose) {
    p.line([-5, -7, -11, -12, -10, -20], 4, '#8a5a38');
    p.line([-11, -12, -10.6, -15], 4, '#3a251a');
    biped(p, pose, { fur: '#a06a42', belly: '#e5c79a', vest: '#c9443a' }, (y) => {
      p.oval(1, y, 5.6, 5, '#8c5a38');
      p.line([5, y + 1, 11, y - 1], 2.6, '#6b452e');
      p.oval(12, y - 1.4, 1.5, 1.3, '#1a0f0c', 0, false);
      p.oval(-2.5, y - 4.6, 2, 2, '#e5c79a');
      p.eye(3.2, y - 1);
    });
    p.line(pose === 2 ? [4, -11, 13, -13] : [4, -10, 8, -20], 2.6, '#c79a5b');
  },
  sagui(p, pose) {
    p.line([-4, -5, -12, -4, -14, -12, -9, -15], 2.4, '#5d5d66');
    biped(p, pose, { fur: '#77777f', belly: '#d8d4c8', vest: '#3f9a5a', h: 14 }, (y) => {
      p.oval(-3.4, y - 1, 3.2, 3.8, '#f7f4ea');
      p.oval(5.4, y - 1, 2.6, 3.6, '#f7f4ea');
      p.oval(1, y, 4.8, 4.8, '#6b6b73');
      p.oval(2.2, y + 1.2, 2.8, 2.6, '#f0cfae', 0, false);
      p.eye(3.4, y - 0.6, 1.4);
    });
    p.line([5, -8, 9, -9], 2.2, '#7a5233');
    p.line([9, -9, 13, -14], 2, '#7a5233');
    p.line([9, -9, 13, -5], 2, '#7a5233');
    if (pose !== 2) p.oval(6, -9.5, 1.6, 1.6, '#d9443a', 0, false);
  },
  tatu(p, pose) {
    const y = quad(p, pose, { fur: '#c79a6a', leg: 4, len: 11, thick: 7 });
    p.c.beginPath();
    p.c.arc(-1, y + 2, 13, Math.PI, 0);
    p.c.closePath();
    p.c.fillStyle = '#9a7248';
    p.c.fill();
    p.stroke(1.6);
    for (let i = -2; i <= 2; i++) {
      p.c.beginPath();
      p.c.ellipse(-1 + i * 4.6, y + 2, 2.4, 12 - Math.abs(i) * 2, 0, Math.PI, 0);
      p.stroke(1);
    }
    p.oval(12, y + 2, 5, 3.8, '#d9b283', 0.25);
    p.line([10, y - 2, 10, y - 6], 2.2, '#d9b283');
    p.eye(12.6, y + 0.6, 1.4);
  },
  guaxinim(p, pose) {
    p.line([-5, -6, -12, -8, -14, -13], 5, '#8f8a84');
    p.line([-11, -7.6, -12.4, -9], 5, '#33302e');
    biped(p, pose, { fur: '#8f8a84', belly: '#d9d3c6', vest: '#4c5aa8', h: 15 }, (y) => {
      p.oval(-2.8, y - 4, 2.2, 2.4, '#8f8a84');
      p.oval(4.4, y - 4, 2.2, 2.4, '#8f8a84');
      p.oval(1, y, 5.6, 4.8, '#a39d95');
      p.oval(3, y - 0.4, 4, 1.9, '#2a2725', 0, false);
      p.eye(4.2, y - 0.6, 1.3);
      p.oval(6.6, y + 1.8, 1.3, 1.1, '#1a0f0c', 0, false);
    });
    p.oval(-6, -11, 5, 5.4, '#c79a4c');
    p.line([-6, -17, -6, -15], 2.4, '#8a5a2f');
  },
  caititu(p, pose) {
    const y = quad(p, pose, { fur: '#5b4b47', leg: 5, len: 11, thick: 6.6 });
    p.shape([-9, y - 4, -6, y - 10, -2, y - 6, 1, y - 11, 5, y - 5], '#3a2e2c');
    p.oval(11, y, 6, 5, '#6b5954');
    p.oval(17, y + 1.4, 2.2, 2.6, '#c98f80');
    p.line([14, y + 4, 17, y - 1], 1.6, '#fff6df');
    p.line([6, y + 4, 8, y - 5], 2.4, '#d8d0c4');
    p.eye(12, y - 1.6, 1.4);
    p.shape([4, y - 5, 13, y - 6, 9, y - 10], '#e2a13a');
  },
  urubu(p, pose) {
    bird(p, pose, { body: '#2b2b33', wing: '#3a3a45', tip: '#1d1d24', size: 1.05 });
    p.oval(10, -3, 3.6, 3.4, '#8f4a48');
    p.line([13, -3, 16.5, -1.6], 2, '#e8dcc0');
    p.eye(11, -4, 1.3);
    p.oval(0, 11, 5, 5.4, '#c9853f');
    p.line([-2, 5, -1, 7], 1.6, '#e8dcc0');
    p.oval(0, 7, 2, 1.4, '#7a4c22');
  },
  sapo(p, pose) {
    const j = pose === 1 ? -2 : 0;
    p.oval(-6, -3 + j, 5, 3.4, '#3f8a44');
    p.oval(6, -2.6 + j, 4, 3, '#3f8a44');
    p.oval(0, -8 + j, 8.6, 7.6, '#58a94f');
    p.oval(2, -6 + j, 5.6, 5, '#d9e8a0', 0, false);
    p.oval(-1, -15 + j, 3.2, 3.2, '#58a94f');
    p.oval(5, -15 + j, 3.2, 3.2, '#58a94f');
    p.eye(-0.4, -15 + j, 1.7);
    p.eye(5.8, -15 + j, 1.7);
    p.shape([-6, -16 + j, 9, -17 + j, 4, -20 + j, -1, -30 + j, -3, -19 + j], '#6a4bb0');
    p.oval(1, -21 + j, 1.4, 1.4, '#ffd75a', 0, false);
    p.line([10, -2, 11, -20], 2.2, '#7a5233');
    p.oval(11, -22, pose === 2 ? 4.4 : 3, pose === 2 ? 4.4 : 3, '#9df07a');
  },
  beijaflor(p, pose) {
    bird(p, pose, { body: '#1fa08a', wing: '#7fe0d0', tip: '#2456a8', size: 0.95 });
    p.oval(3, 1.6, 4.4, 3, '#eafcf4', 0, false);
    p.oval(9, -4, 4.2, 4, '#1b8fa0');
    p.line([12.5, -4, 22, -5.5], 1.4, '#33302e');
    p.eye(10, -4.8, 1.4);
    p.oval(0, -11, 6, 2, 'rgba(255,240,150,0.85)', 0, false);
  },
  lobo(p, pose) {
    const y = quad(p, pose, { fur: '#c9652f', leg: 13, len: 10, thick: 5, paw: '#2b1b16' });
    p.line([-9, y, -17, y + 2], 5, '#c9652f');
    p.line([-16, y + 1.6, -18, y + 2.4], 4, '#fff1dc');
    p.shape([2, y - 4, 10, y - 5, 8, y - 10], '#2b1b16');
    p.line([8, y - 2, 11, y - 9], 5, '#c9652f');
    p.oval(12, y - 11, 5, 4, '#d4733a');
    p.shape([15, y - 13, 21, y - 9, 15, y - 8], '#e8b088');
    p.shape([8, y - 13, 9, y - 22, 12.6, y - 14], '#c9652f');
    p.shape([11, y - 14, 14, y - 22, 15.6, y - 13], '#c9652f');
    p.eye(13.4, y - 12, 1.4);
  },
  arara(p, pose) {
    p.shape([-6, 1, -32, 10, -30, 14, -5, 7], '#ffb52e');
    bird(p, pose, { body: '#e0382e', wing: '#2f7de0', tip: '#f07a2a', size: 1.6 });
    p.oval(14, -5, 7, 6.6, '#e0382e');
    p.oval(16, -4.4, 3.8, 3.6, '#fff3e0', 0, false);
    p.shape([19, -8, 27, -4, 23, 3, 19, 0], '#33302e');
    p.eye(16, -6, 1.8);
    p.shape([8, -10, 12, -18, 14, -11, 18, -18, 18, -10], '#ffcf3e');
    if (pose === 2) p.oval(30, 1, 5, 3.6, '#ffab2e');
  },
  onca(p, pose) {
    p.line([-15, -14, -23, -18, -22, -25], 4, '#e0a136');
    const y = quad(p, pose, { fur: '#e6ab40', leg: 8, len: 16, thick: 8.6 });
    for (const [x, d] of [
      [-10, 0],
      [-5, 5],
      [-12, 5],
      [1, 6],
    ])
      p.oval(x, y - 2 + d * 0.7, 2, 1.7, '#5b3817', 0, false);
    p.shape([-7, y - 8, 9, y - 9, 10, y + 2, -6, y + 1], '#8d97a4');
    p.oval(1, y - 4, 2.4, 2.4, '#ffd75a');
    p.oval(17, y - 5, 8, 7.2, '#e6ab40');
    p.oval(12.6, y - 11, 2.6, 2.6, '#e6ab40');
    p.oval(20, y - 11, 2.6, 2.6, '#e6ab40');
    p.shape([10, y - 9, 23, y - 10, 21, y - 14, 12, y - 13], '#8d97a4');
    p.oval(21, y - 2.4, 4, 3, '#fff1dc');
    p.oval(23, y - 4, 1.4, 1, '#1a0f0c', 0, false);
    p.eye(18.4, y - 6, 1.7);
    if (pose === 2) p.line([12, y + 4, 25, y + 1], 4.6, '#e6ab40');
  },
  jabuti(p, pose) {
    tortoise(p, pose, 1.35, true);
  },
  jabutinho(p, pose) {
    tortoise(p, pose, 0.75, false);
  },
  morcega(p, pose) {
    const u = pose === 1 ? 3 : 0;
    p.shape([-3, -14, -15, -20 + u, -13, -6, -4, -6], '#5b3a6e');
    p.shape([3, -14, 14, -20 + u, 13, -6, 4, -6], '#6d4784');
    biped(p, pose, { fur: '#4d3a5a', belly: '#8f78a3', vest: '#2f8a72', h: 16 }, (y) => {
      p.shape([-5, y - 2, -5, y - 12, 0, y - 4], '#4d3a5a');
      p.shape([2, y - 4, 6, y - 12, 6.4, y - 2], '#4d3a5a');
      p.oval(1, y, 5.4, 4.8, '#5e476e');
      p.eye(-0.6, y - 0.6, 1.5);
      p.eye(4, y - 0.6, 1.5);
      p.shape([1, y + 2.6, 2.6, y + 2.6, 1.8, y + 5], '#fff');
    });
    p.line([9, 0, 10, -22], 2.2, '#7a5233');
    p.oval(10, -25, 3.6, 3.6, pose === 2 ? '#f3b0ff' : '#b98cff');
  },
  morceguinho(p, pose) {
    const u = pose === 1 ? 6 : -6;
    p.shape([-1, 0, -10, u, -7, 3], '#5b3a6e');
    p.shape([1, 0, 10, u, 7, 3], '#6d4784');
    p.oval(0, 0, 3.6, 3.6, '#4d3a5a');
    p.eye(1.2, -0.6, 1.2);
  },
  capivara(p, pose) {
    const y = quad(p, pose, { fur: '#9a6a43', leg: 7, len: 17, thick: 10, paw: '#5b3d28' });
    p.shape([-15, y - 6, 4, y - 11, 6, y + 3, -14, y + 5], '#2f7a68');
    p.line([-14, y - 1, 6, y - 5], 2, '#ffd75a');
    p.oval(17, y - 7, 9, 8, '#a87750');
    p.shape([18, y - 13, 27, y - 11, 28, y - 1, 18, y], '#b5845a');
    p.oval(26.6, y - 9, 1.4, 1.8, '#3a251a', 0, false);
    p.oval(11, y - 14, 2.6, 2.4, '#8a5d3b');
    p.eye(18, y - 9, 1.7);
    // Capacete de cuia com pena.
    p.c.beginPath();
    p.c.arc(16, y - 13, 7.6, Math.PI, 0);
    p.c.closePath();
    p.c.fillStyle = '#d98a35';
    p.c.fill();
    p.stroke(1.5);
    p.line([14, y - 20, 9, y - 28], 3, '#e2553d');
    p.oval(3, y + 2, 7, 8, pose === 2 ? '#ffe08a' : '#c79a4c');
    p.oval(3, y + 2, 2.6, 3, '#2f7a68');
  },
  gaviao(p, pose) {
    p.shape([-4, -8, -12, -2, -9, 1, -2, -3], '#4d4d57');
    biped(p, pose, { fur: '#f0ece0', belly: '#ffffff', vest: '#4a5564', h: 20 }, (y) => {
      p.shape([-6, y - 2, -11, y - 10, -4, y - 6, -4, y - 13, 1, y - 5], '#3d3d47');
      p.oval(1, y, 5.8, 5.4, '#8a8d98');
      p.shape([5, y - 2, 11, y + 1, 6, y + 4], '#ffc23e');
      p.eye(3.4, y - 1.2, 1.7);
    });
    p.shape([-6, -17, -1, -18, -3, -4, -10, -3], '#5b5f6e');
    p.c.beginPath();
    p.c.arc(6, -12, 11, -1.25, 1.25);
    p.c.lineWidth = 4.4;
    p.c.strokeStyle = INK;
    p.c.stroke();
    p.c.lineWidth = 2.4;
    p.c.strokeStyle = '#e2a13a';
    p.c.stroke();
    if (pose !== 2) p.line([2, -12, 18, -12], 1.4, '#fff6df');
  },
};
function tortoise(p: Pen, pose: Pose, k: number, elder: boolean) {
  const y = quad(p, pose, { fur: '#8b8a55', leg: 4 * k, len: 13 * k, thick: 5 * k, paw: '#6f7042' });
  p.oval(17 * k, y - 3 * k, 5 * k, 4.4 * k, '#a5a466');
  p.eye(18.6 * k, y - 4 * k, 1.5 * k);
  p.c.beginPath();
  p.c.ellipse(-1 * k, y + 1 * k, 15 * k, 16 * k, 0, Math.PI, 0);
  p.c.closePath();
  p.c.fillStyle = '#6a5030';
  p.c.fill();
  p.stroke(1.8);
  for (const [x, dy] of [
    [-8, -5],
    [0, -8],
    [7, -5],
  ])
    p.oval(x * k, y + dy * k, 3.2 * k, 3 * k, '#d9a441');
  if (elder) {
    p.oval(-4 * k, y - 15 * k, 5 * k, 3 * k, '#5fae4a');
    p.oval(2 * k, y - 16 * k, 4 * k, 3 * k, '#74bf55');
    p.line([18 * k, y, 17 * k, y + 5 * k], 2.4, '#f3efe2');
  }
}

export const unitSprite = (kind: ReinosUnitKind, pose: Pose): Sprite => makeSprite(`u:${kind}:${pose}`, 80, 76, 38, 50, (b) => PAINT[kind](new Pen(b.c), pose));
