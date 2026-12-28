// Traço de iluminura: volume em degradê, contorno escuro da própria cor.
export const INK = '#15101c';
export const PAPER = '#f3e6c8';
export const TEAM = ['#3f7fe0', '#d63a3a'] as const;
export const TEAM_DARK = ['#1c3f86', '#7d1620'] as const;
export const C = {
  gold: '#e8b64c', steel: '#aeb9c9', iron: '#5d6679', leather: '#7a4a2b', wood: '#8a5a34', skin: '#e3aa80', tan: '#b87750', dark: '#7a4a35', pale: '#cfd6dc',
  bone: '#ece2c6', night: '#2b2547', cloak: '#33304a', leaf: '#4f8a4a', moss: '#38613d', blood: '#a3222f', fire: '#ff7a24', flame: '#ffd35c', frost: '#8fdcff', arcane: '#a071ff', white: '#fffaf0', black: '#211c2b', stone: '#8d90a0', fur: '#6b5a55',
} as const; // prettier-ignore

export type Pt = readonly [number, number];
export type Ctx = CanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mixed = new Map<string, string>();
/** Mistura duas cores `#rrggbb`; `k` = quanto da segunda. */
export function mix(a: string, b: string, k: number): string {
  if (a.length !== 7 || a[0] !== '#') return a;
  const key = a + b + k;
  let out = mixed.get(key);
  if (!out) {
    const [x, y] = [rgb(a), rgb(b)];
    out = `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
    mixed.set(key, out);
  }
  return out;
}

export class Brush {
  constructor(
    readonly c: Ctx,
    /** Espessura do contorno. */
    public pen = 2.6,
  ) {}
  /** Camada só de luzes, para o contorno não escurecer o brilho. */
  aura: Ctx | null = null;
  /** Força do volume (0 = cor chapada). */
  depth = 1;

  private trace(pts: readonly Pt[], round: boolean) {
    const { c } = this;
    c.beginPath();
    if (!round) {
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    } else {
      const n = pts.length;
      const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      c.moveTo(...mid(pts[n - 1], pts[0]));
      for (let i = 0; i < n; i++) c.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
    }
    c.closePath();
  }
  /** Luz vinda do alto à esquerda, dentro da caixa da forma. */
  private light(fill: string, x0: number, y0: number, x1: number, y1: number): string | CanvasGradient {
    if (!this.depth || fill.length !== 7) return fill;
    const g = this.c.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.55, y1);
    g.addColorStop(0, mix(fill, '#fff4d8', 0.3 * this.depth));
    g.addColorStop(0.42, fill);
    g.addColorStop(1, mix(fill, '#140a24', 0.42 * this.depth));
    return g;
  }
  private paint(fill: string, box: readonly [number, number, number, number]) {
    const { c } = this;
    c.fillStyle = this.light(fill, ...box);
    c.fill();
    if (this.pen > 0) {
      c.lineWidth = this.pen;
      c.strokeStyle = mix(fill, INK, 0.8);
      c.lineJoin = 'round';
      c.stroke();
    }
  }
  private box(pts: readonly Pt[]): [number, number, number, number] {
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  blob(pts: readonly Pt[], fill: string) {
    this.trace(pts, true);
    this.paint(fill, this.box(pts));
  }
  poly(pts: readonly Pt[], fill: string) {
    this.trace(pts, false);
    this.paint(fill, this.box(pts));
  }
  oval(x: number, y: number, rx: number, ry: number, fill: string, rot = 0) {
    this.c.beginPath();
    this.c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    this.paint(fill, [x - rx, y - ry, x + rx, y + ry]);
  }
  /** Risco com contorno; sem `fill`, só tinta. */
  line(pts: readonly Pt[], width: number, fill?: string) {
    const { c } = this;
    c.beginPath();
    c.moveTo(...pts[0]);
    if (pts.length < 3) c.lineTo(...pts[1]);
    else
      for (let i = 1; i < pts.length - 1; i++) {
        const [x, y] = pts[i];
        const [nx, ny] = pts[i + 1];
        const last = i === pts.length - 2;
        c.quadraticCurveTo(x, y, last ? nx : (x + nx) / 2, last ? ny : (y + ny) / 2);
      }
    c.lineCap = 'round';
    c.lineJoin = 'round';
    if (!fill || this.pen > 0) {
      c.lineWidth = fill ? width + this.pen * 1.8 : width;
      c.strokeStyle = fill ? mix(fill, INK, 0.8) : INK;
      c.stroke();
    }
    if (!fill) return;
    c.lineWidth = width;
    c.strokeStyle = fill.length === 7 && this.depth ? this.light(fill, ...this.box(pts.map(([x, y], i): Pt => [x + (i ? width / 2 : -width / 2), y + (i ? width / 2 : -width / 2)]))) : fill;
    c.stroke();
  }
  /** Cor chapada, sem contorno. */
  flat(run: () => void) {
    const { pen, depth } = this;
    this.pen = this.depth = 0;
    run();
    this.pen = pen;
    this.depth = depth;
  }
  dots(list: readonly Pt[], r: number, fill: string) {
    this.flat(() => list.forEach(([x, y]) => this.oval(x, y, r, r, fill)));
  }
  /** Mancha de luz que soma com o que está atrás. */
  glow(x: number, y: number, r: number, color: string, alpha = 0.8) {
    const c = this.aura ?? this.c;
    c.save();
    if (this.aura) c.setTransform(this.c.getTransform());
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha *= alpha;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.35, `${color}88`);
    g.addColorStop(1, `${color}00`);
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
    c.restore();
  }
  /** Labareda em camadas; `t` (radianos) faz dançar. */
  flame(x: number, y: number, w: number, h: number, t = 0, colors: readonly string[] = [C.fire, C.flame, '#fff3c4']) {
    const sway = Math.sin(t) * w * 0.16;
    const tall = 1 + Math.sin(t * 2 + 1) * 0.1;
    this.flat(() =>
      colors.forEach((fill, i) => {
        const k = 1 - i * 0.3;
        this.blob([[x - w * 0.5 * k, y], [x - w * 0.62 * k, y - h * 0.38 * k], [x - w * 0.2 * k + sway * 0.5, y - h * 0.6 * k], [x + sway, y - h * 1.15 * k * tall], [x + w * 0.24 * k + sway * 0.5, y - h * 0.58 * k], [x + w * 0.62 * k, y - h * 0.44 * k], [x + w * 0.5 * k, y]], fill); // prettier-ignore
      }),
    );
  }
}
