import { HH, HW } from './iso';

export type Ctx = CanvasRenderingContext2D;
const INK = 'rgba(38,24,20,0.55)';

/** Clareia (f > 0) ou escurece (f < 0) uma cor #rrggbb. */
export function shade(hex: string, f: number): string {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f));
  return `#${((mix(n >> 16) << 16) | (mix((n >> 8) & 255) << 8) | mix(n & 255)).toString(16).padStart(6, '0')}`;
}

/**
 * Pincel isométrico: recebe coordenadas em casas (x, y no chão e z para cima,
 * origem no centro da base) e desenha volumes simples com luz vinda da esquerda.
 */
export class Brush {
  constructor(readonly c: Ctx) {}

  p(x: number, y: number, z = 0): [number, number] {
    return [(x - y) * HW, (x + y) * HH - z * HW];
  }
  private ink(width = 1.4) {
    this.c.strokeStyle = INK;
    this.c.lineWidth = width;
    this.c.lineJoin = 'round';
    this.c.stroke();
  }
  /** Círculo deitado no chão. */
  disc(x: number, y: number, z: number, r: number, fill: string, ink = false) {
    const [px, py] = this.p(x, y, z);
    this.c.beginPath();
    this.c.ellipse(px, py, r * HW * 1.414, r * HH * 1.414, 0, 0, 7);
    this.c.fillStyle = fill;
    this.c.fill();
    if (ink) this.ink();
  }
  /** Tronco de cone: base r0 em z0, topo r1 em z1. */
  tube(x: number, y: number, z0: number, z1: number, r0: number, r1: number, color: string, top = shade(color, 0.22)) {
    const { c } = this;
    const [px, b] = this.p(x, y, z0);
    const t = this.p(x, y, z1)[1];
    const k = HW * 1.414;
    const g = c.createLinearGradient(px - r0 * k, 0, px + r0 * k, 0);
    g.addColorStop(0, shade(color, 0.18));
    g.addColorStop(0.35, color);
    g.addColorStop(1, shade(color, -0.42));
    c.beginPath();
    c.moveTo(px - r1 * k, t);
    c.lineTo(px - r0 * k, b);
    c.ellipse(px, b, r0 * k, (r0 * k) / 2, 0, Math.PI, 0, true);
    c.lineTo(px + r1 * k, t);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    this.ink();
    if (r1 > 0.02) this.disc(x, y, z1, r1, top, true);
  }
  /** Meia esfera achatada. */
  dome(x: number, y: number, z: number, r: number, h: number, color: string) {
    const { c } = this;
    const [px, b] = this.p(x, y, z);
    const k = r * HW * 1.414;
    const g = c.createRadialGradient(px - k * 0.4, b - h * HW * 0.8, k * 0.1, px, b - h * HW * 0.3, k * 1.25);
    g.addColorStop(0, shade(color, 0.38));
    g.addColorStop(0.45, color);
    g.addColorStop(1, shade(color, -0.45));
    c.beginPath();
    c.ellipse(px, b, k, h * HW, 0, Math.PI, 0);
    c.ellipse(px, b, k, k / 2, 0, 0, Math.PI);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    this.ink();
  }
  /** Bola na tela (raio em casas). */
  ball(x: number, y: number, z: number, r: number, color: string, ink = true) {
    const { c } = this;
    const [px, py] = this.p(x, y, z);
    const k = r * HW;
    const g = c.createRadialGradient(px - k * 0.35, py - k * 0.4, k * 0.1, px, py, k);
    g.addColorStop(0, shade(color, 0.4));
    g.addColorStop(0.5, color);
    g.addColorStop(1, shade(color, -0.35));
    c.beginPath();
    c.arc(px, py, k, 0, 7);
    c.fillStyle = g;
    c.fill();
    if (ink) this.ink(1.1);
  }
  /** Caixa com base w × d centrada em (x, y). */
  box(x: number, y: number, z: number, w: number, d: number, h: number, color: string) {
    const a = this.p(x - w / 2, y + d / 2, z);
    const b = this.p(x + w / 2, y + d / 2, z);
    const e = this.p(x + w / 2, y - d / 2, z);
    const up = h * HW;
    const face = (pts: [number, number][], fill: string) => {
      this.poly(pts, fill);
    };
    face([a, b, [b[0], b[1] - up], [a[0], a[1] - up]], shade(color, 0.06));
    face([b, e, [e[0], e[1] - up], [b[0], b[1] - up]], shade(color, -0.34));
    const n = this.p(x - w / 2, y - d / 2, z);
    face(
      [
        [a[0], a[1] - up],
        [b[0], b[1] - up],
        [e[0], e[1] - up],
        [n[0], n[1] - up],
      ],
      shade(color, 0.26),
    );
  }
  poly(pts: [number, number][], fill: string, ink = true) {
    const { c } = this;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (ink) this.ink();
  }
  /** Linha grossa entre dois pontos 3D. */
  limb(a: [number, number, number], b: [number, number, number], width: number, color: string) {
    const { c } = this;
    const [ax, ay] = this.p(...a);
    const [bx, by] = this.p(...b);
    for (const [w, s] of [
      [width + 2.4, INK],
      [width, color],
    ] as const) {
      c.beginPath();
      c.moveTo(ax, ay);
      c.lineTo(bx, by);
      c.lineCap = 'round';
      c.lineWidth = w;
      c.strokeStyle = s;
      c.stroke();
    }
  }
  /** Tufo de folhas: várias bolas sobrepostas. */
  leaves(x: number, y: number, z: number, r: number, color: string, seed = 1) {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + seed;
      this.ball(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z + (i % 3) * r * 0.12, r * 0.62, shade(color, i % 2 ? -0.12 : 0), false);
    }
    this.ball(x, y, z + r * 0.42, r * 0.8, color, false);
    this.ball(x - r * 0.2, y + r * 0.1, z + r * 0.66, r * 0.42, shade(color, 0.16), false);
  }
  /** Cristal facetado. */
  gem(x: number, y: number, z: number, w: number, h: number, color: string) {
    const [px, py] = this.p(x, y, z);
    const a = w * HW;
    const b = h * HW;
    this.poly(
      [
        [px - a, py - b * 0.35],
        [px - a * 0.3, py],
        [px, py - b],
      ],
      shade(color, 0.35),
    );
    this.poly(
      [
        [px + a, py - b * 0.35],
        [px - a * 0.3, py],
        [px, py - b],
      ],
      shade(color, -0.15),
    );
  }
  glow(x: number, y: number, z: number, r: number, color: string) {
    const [px, py] = this.p(x, y, z);
    const g = this.c.createRadialGradient(px, py, 0, px, py, r * HW);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    this.c.fillStyle = g;
    this.c.fillRect(px - r * HW, py - r * HW, r * HW * 2, r * HW * 2);
  }
  /** Bandeirola numa vara. */
  flag(x: number, y: number, z: number, color: string) {
    this.limb([x, y, z], [x, y, z + 0.9], 2, '#6b4a2f');
    const [px, py] = this.p(x, y, z + 0.9);
    this.poly(
      [
        [px, py],
        [px + 15, py + 5],
        [px, py + 11],
      ],
      color,
    );
  }
}
