// Traço de xilogravura: contorno grosso, cor chapada e cortes de goiva.
export const INK = '#1d1411';
export const PAPER = '#f7e9c9';
export const TEAM = ['#1f66ad', '#c62f22'] as const;
export const TEAM_DARK = ['#123e70', '#7c1710'] as const;
export const C = {
  ochre: '#e3a32c', clay: '#c4562f', leaf: '#4f8a3c', teal: '#2a8f88', brown: '#7b4627', skin: '#a8663c', dark: '#5d3521',
  bone: '#efdfba', night: '#322a5c', pink: '#d8577c', gray: '#6d675f', fire: '#ef6a1f', flame: '#ffc53d', white: '#fffaf0', black: '#2a211d',
} as const; // prettier-ignore

export type Pt = readonly [number, number];
export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export class Brush {
  constructor(
    readonly c: Ctx,
    /** Espessura do contorno. */
    public pen = 3.2,
  ) {}

  private trace(pts: readonly Pt[], round: boolean) {
    const { c } = this;
    c.beginPath();
    if (!round) {
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    } else {
      const n = pts.length;
      const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const start = mid(pts[n - 1], pts[0]);
      c.moveTo(...start);
      for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
    }
    c.closePath();
  }
  private paint(fill: string, cuts: number) {
    const { c } = this;
    c.fillStyle = fill;
    c.fill();
    if (cuts) this.cuts(cuts);
    if (this.pen > 0) {
      c.lineWidth = this.pen;
      c.strokeStyle = INK;
      c.lineJoin = 'round';
      c.stroke();
    }
  }
  /** Cortes afilados na sombra (lado direito/baixo da forma recortada). */
  private cuts(size: number) {
    const { c } = this;
    c.save();
    c.clip();
    c.fillStyle = INK;
    c.globalAlpha = 0.72;
    // A forma vive em torno da origem: cobre a área toda e deixa o recorte agir.
    for (let y = -170; y < 60; y += size) {
      c.beginPath();
      const x = this.shade;
      c.moveTo(x + 60, y);
      c.lineTo(x, y + 5);
      c.lineTo(x + 60, y + size * 0.42);
      c.fill();
    }
    c.restore();
  }
  /** Onde a sombra começa, em x. */
  shade = 8;

  /** Forma arredondada; `cuts` liga a hachura. */
  blob(pts: readonly Pt[], fill: string, cuts = 0) {
    this.trace(pts, true);
    this.paint(fill, cuts);
  }
  poly(pts: readonly Pt[], fill: string, cuts = 0) {
    this.trace(pts, false);
    this.paint(fill, cuts);
  }
  oval(x: number, y: number, rx: number, ry: number, fill: string, rot = 0, cuts = 0) {
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    this.paint(fill, cuts);
  }
  /** Risco: contorno de tinta com miolo colorido (ou só tinta). */
  line(pts: readonly Pt[], width: number, fill?: string) {
    const { c } = this;
    const go = (w: number, color: string) => {
      c.beginPath();
      if (pts.length < 3) pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      else {
        c.moveTo(...pts[0]);
        for (let i = 1; i < pts.length - 1; i++) {
          const [x, y] = pts[i];
          const [nx, ny] = pts[i + 1];
          const last = i === pts.length - 2;
          c.quadraticCurveTo(x, y, last ? nx : (x + nx) / 2, last ? ny : (y + ny) / 2);
        }
      }
      c.lineWidth = w;
      c.strokeStyle = color;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.stroke();
    };
    go(fill ? width + this.pen * 1.9 : width, INK);
    if (fill) go(width, fill);
  }
  eye(x: number, y: number, r = 5, look = 1.4, iris: string = INK) {
    const pen = this.pen;
    this.pen = 2;
    this.oval(x, y, r, r * 1.12, C.white);
    this.pen = 0;
    this.oval(x + look, y, r * 0.5, r * 0.6, iris);
    this.pen = pen;
  }
  dots(list: readonly Pt[], r: number, fill: string) {
    const pen = this.pen;
    this.pen = 0;
    for (const [x, y] of list) this.oval(x, y, r, r, fill);
    this.pen = pen;
  }
  /** Labareda em camadas. */
  flame(x: number, y: number, w: number, h: number) {
    const f = (k: number, fill: string) =>
      this.blob(
        [
          [x - w * 0.5 * k, y],
          [x - w * 0.62 * k, y - h * 0.4 * k],
          [x - w * 0.22 * k, y - h * 0.55 * k],
          [x - w * 0.1 * k, y - h * 1.1 * k],
          [x + w * 0.3 * k, y - h * 0.6 * k],
          [x + w * 0.62 * k, y - h * 0.62 * k],
          [x + w * 0.5 * k, y],
        ],
        fill,
      );
    f(1, C.fire);
    const pen = this.pen;
    this.pen = 0;
    f(0.62, C.flame);
    this.pen = pen;
  }
}
