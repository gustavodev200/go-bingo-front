import { SNAKE_SKINS, snakeFoodColor, type SnakeFrameFoodIn } from '@/contracts';
import { headOf, type RenderSnake } from '../view';

const TAU = Math.PI * 2;
const STRIPE = 3;
/** Sprite caches are rebuilt from scratch when they grow past this (zoom changes create new sizes). */
const MAX_SPRITES = 400;
/** World units between floor grid lines. */
const GRID = 100;

export type QualityLevel = 0 | 1 | 2;

export interface Quality {
  /** Canvas pixels per CSS pixel (below 1 = rendered smaller and stretched). */
  dpr: number;
  /** Draw every Nth body point of long snakes (circles still overlap at 2). */
  bodyStep: number;
  /** Target frame interval; 0 = every animation frame. */
  frameMs: number;
}

/** 0 = weak phones, 1 = most phones, 2 = desktop/strong devices. */
export function qualityFor(level: QualityLevel): Quality {
  const native = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
  if (level === 2) return { dpr: Math.min(native, 1.5), bodyStep: 1, frameMs: 0 };
  if (level === 1) return { dpr: Math.min(native, 1), bodyStep: 1, frameMs: 0 };
  return { dpr: Math.min(native, 0.75), bodyStep: 2, frameMs: 1000 / 32 };
}

/** Starting level from what the device tells about itself; the frame-time governor adjusts it later. */
export function initialQuality(): QualityLevel {
  if (typeof navigator === 'undefined') return 1;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const coarse = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  if (cores <= 4 || memory <= 2) return 0;
  return coarse ? 1 : 2;
}

/**
 * Watches frame intervals and the time each frame takes to draw. Steps the
 * quality down quickly when frames are late or heavy, and back up slowly
 * when drawing is cheap (the interval alone can't tell: low quality caps it).
 */
export class QualityGovernor {
  private interval = 16;
  private work = 4;
  private slowFor = 0;
  private fastFor = 0;
  /** Smooth time needed before going up; doubles on every drop so it never flip-flops. */
  private upAfter = 8000;

  constructor(public level: QualityLevel) {}

  /** Feeds one frame; returns true when the level changed. */
  sample(intervalMs: number, workMs: number): boolean {
    this.interval += (Math.min(intervalMs, 100) - this.interval) * 0.1;
    this.work += (Math.min(workMs, 100) - this.work) * 0.1;
    const budget = qualityFor(this.level).frameMs || 1000 / 60;
    if (this.interval > budget * 1.35 || this.work > 12) {
      this.slowFor += intervalMs;
      this.fastFor = 0;
    } else if (this.work < 5 && this.interval < budget * 1.1) {
      this.fastFor += intervalMs;
      this.slowFor = 0;
    } else this.slowFor = this.fastFor = 0;
    if (this.slowFor > 1500 && this.level > 0) {
      this.upAfter = Math.min(this.upAfter * 2, 120_000);
      return this.set((this.level - 1) as QualityLevel);
    }
    if (this.fastFor > this.upAfter && this.level < 2) return this.set((this.level + 1) as QualityLevel);
    return false;
  }

  private set(level: QualityLevel): boolean {
    this.level = level;
    this.slowFor = this.fastFor = 0;
    this.interval = 16;
    this.work = 4;
    return true;
  }
}

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

const skinOf = (skin: number) => SNAKE_SKINS[skin] ?? SNAKE_SKINS[0];
const pelletRadius = (v: number) => 3.2 + Math.sqrt(v) * 3;

/** World → canvas pixels: x * k + ox. */
interface ToPx {
  k: number;
  ox: number;
  oy: number;
}

export interface DrawInput {
  cam: [number, number];
  /** CSS pixels per world unit. */
  scale: number;
  arenaR: number;
  snakes: RenderSnake[];
  foods: SnakeFrameFoodIn[];
}

/**
 * Flat, light arena on a 2D canvas: plain floor with a grid, flat round pellets and body
 * segments. Every round thing is a tiny cached sprite blitted 1:1 at whole canvas pixels (the
 * fastest drawImage path), so a frame is just a few hundred copies even on weak phones.
 */
export class SnakeRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private quality = qualityFor(1);
  w = 0;
  h = 0;
  private readonly sprites = new Map<string, HTMLCanvasElement>();

  constructor(private readonly cv: HTMLCanvasElement) {
    this.ctx = cv.getContext('2d', { alpha: false })!;
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.resize(this.w, this.h);
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.cv.width = Math.max(1, Math.round(w * this.quality.dpr));
    this.cv.height = Math.max(1, Math.round(h * this.quality.dpr));
  }

  /** Flat disc (with a darker rim for body segments), `px` canvas pixels of radius. */
  private sprite(color: string, px: number, rim: boolean): HTMLCanvasElement {
    const key = `${color}|${px}|${rim ? 1 : 0}`;
    let sp = this.sprites.get(key);
    if (sp) return sp;
    if (this.sprites.size > MAX_SPRITES) this.sprites.clear();
    sp = document.createElement('canvas');
    sp.width = sp.height = px * 2 + 2;
    const g = sp.getContext('2d')!;
    const c = px + 1;
    g.fillStyle = rim ? shade(color, 0.6) : color;
    g.beginPath();
    g.arc(c, c, px, 0, TAU);
    g.fill();
    if (rim) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(c, c, px * 0.78, 0, TAU);
      g.fill();
    }
    this.sprites.set(key, sp);
    return sp;
  }

  draw(v: DrawInput): void {
    const { ctx, w, h } = this;
    const dpr = this.quality.dpr;
    const sc = v.scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10172b';
    ctx.fillRect(0, 0, this.cv.width, this.cv.height);

    const tx = w / 2 - v.cam[0] * sc;
    const ty = h / 2 - v.cam[1] * sc;
    const vx0 = v.cam[0] - w / 2 / sc;
    const vy0 = v.cam[1] - h / 2 / sc;
    const vw = w / sc;
    const vh = h / sc;
    const toPx: ToPx = { k: sc * dpr, ox: dpr * tx, oy: dpr * ty };

    this.drawGrid(toPx, vx0, vy0, vw, vh);
    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * tx, dpr * ty);
    this.drawBorder(v.arenaR, vx0, vy0, vw, vh, sc);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.drawFood(v.foods, toPx, vx0, vy0, vw, vh);
    for (const s of v.snakes) this.drawSnake(s, toPx, vx0, vy0, vw, vh);

    ctx.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * tx, dpr * ty);
    ctx.font = `700 ${12 / sc}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const s of v.snakes) if (!s.isMe && s.name) this.drawName(s, sc);
  }

  /** Grid lines in one path, snapped to whole pixels. */
  private drawGrid(toPx: ToPx, vx0: number, vy0: number, vw: number, vh: number) {
    const ctx = this.ctx;
    ctx.beginPath();
    for (let x = Math.ceil(vx0 / GRID) * GRID; x <= vx0 + vw; x += GRID) {
      const px = Math.round(x * toPx.k + toPx.ox) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, this.cv.height);
    }
    for (let y = Math.ceil(vy0 / GRID) * GRID; y <= vy0 + vh; y += GRID) {
      const py = Math.round(y * toPx.k + toPx.oy) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(this.cv.width, py);
    }
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#1b2542';
    ctx.stroke();
  }

  private drawBorder(R: number, vx0: number, vy0: number, vw: number, vh: number, sc: number) {
    // Nothing to draw while the whole screen is inside the arena.
    if (Math.hypot(vx0 + vw / 2, vy0 + vh / 2) + Math.hypot(vw, vh) / 2 < R - 20) return;
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.rect(vx0, vy0, vw, vh);
    ctx.arc(0, 0, R, 0, TAU, true);
    ctx.fillStyle = 'rgba(120, 10, 30, 0.55)';
    ctx.fill('evenodd');
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, TAU);
    ctx.lineWidth = Math.max(6, 3 / sc);
    ctx.strokeStyle = '#ff3355';
    ctx.stroke();
  }

  private drawFood(foods: SnakeFrameFoodIn[], toPx: ToPx, vx0: number, vy0: number, vw: number, vh: number) {
    const ctx = this.ctx;
    for (const f of foods) {
      if (f.x < vx0 - 20 || f.x > vx0 + vw + 20 || f.y < vy0 - 20 || f.y > vy0 + vh + 20) continue;
      const px = Math.max(1, Math.round(pelletRadius(f.v) * toPx.k));
      const sp = this.sprite(snakeFoodColor(f.c, f.id), px, false);
      ctx.drawImage(sp, Math.round(f.x * toPx.k + toPx.ox) - px - 1, Math.round(f.y * toPx.k + toPx.oy) - px - 1);
    }
  }

  private drawSnake(s: RenderSnake, toPx: ToPx, vx0: number, vy0: number, vw: number, vh: number) {
    const n = s.n;
    if (!n) return;
    const ctx = this.ctx;
    const buf = s.buf;
    const colors = skinOf(s.skin);
    const r = s.radius;
    // Sprite sizes snap to 2 px steps so zooming keeps reusing them.
    const px = Math.max(2, Math.round((r * toPx.k) / 2) * 2);
    const half = px + 1;
    const step = n > 40 ? this.quality.bodyStep : 1;
    const m = r * 2;
    const x0 = vx0 - m;
    const x1 = vx0 + vw + m;
    const y0 = vy0 - m;
    const y1 = vy0 + vh + m;

    // Tail first so the head ends on top; the head is always drawn.
    const last = n - 1;
    for (let i = last % step; i <= last; i += step) {
      const o = i * 3;
      const x = buf[o + 1];
      const y = buf[o + 2];
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const sp = this.sprite(colors[Math.floor(buf[o] / STRIPE) % colors.length], px, true);
      ctx.drawImage(sp, Math.round(x * toPx.k + toPx.ox) - half, Math.round(y * toPx.k + toPx.oy) - half);
    }

    const head = headOf(s);
    if (!head) return;
    // Eyes in canvas pixels: two white dots with pupils looking at `look`.
    const a = s.angle;
    const k = toPx.k;
    const hx = head[0] * k + toPx.ox;
    const hy = head[1] * k + toPx.oy;
    const ex = Math.cos(a + Math.PI / 2) * r * 0.45 * k;
    const ey = Math.sin(a + Math.PI / 2) * r * 0.45 * k;
    const fx = hx + Math.cos(a) * r * 0.35 * k;
    const fy = hy + Math.sin(a) * r * 0.35 * k;
    const er = Math.max(1.5, r * 0.36 * k);
    const lx = Math.cos(s.look) * er * 0.4;
    const ly = Math.sin(s.look) * er * 0.4;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(fx + ex + er, fy + ey);
    ctx.arc(fx + ex, fy + ey, er, 0, TAU);
    ctx.moveTo(fx - ex + er, fy - ey);
    ctx.arc(fx - ex, fy - ey, er, 0, TAU);
    ctx.fill();
    const pr = er * 0.55;
    ctx.fillStyle = '#10131f';
    ctx.beginPath();
    ctx.moveTo(fx + ex + lx + pr, fy + ey + ly);
    ctx.arc(fx + ex + lx, fy + ey + ly, pr, 0, TAU);
    ctx.moveTo(fx - ex + lx + pr, fy - ey + ly);
    ctx.arc(fx - ex + lx, fy - ey + ly, pr, 0, TAU);
    ctx.fill();
  }

  private drawName(s: RenderSnake, sc: number) {
    const head = headOf(s);
    if (head) this.ctx.fillText(s.name, head[0], head[1] - s.radius - 8 / sc);
  }
}

/** Wavy preview snake for the skin picker. */
export function drawSkinPreview(canvas: HTMLCanvasElement, skin: number, t: number): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  g.clearRect(0, 0, W, H);
  const colors = skinOf(skin);
  const r = 14;
  const pts: [number, number, number][] = [];
  for (let i = 0; i < 30; i++) pts.push([29 - i, 30 + i * 7, H / 2 + Math.sin(i * 0.35 - t * 0.004) * 12]);
  g.fillStyle = 'rgba(0,0,0,0.4)';
  for (const p of pts) {
    g.beginPath();
    g.arc(p[1], p[2] + 2, r + 2, 0, TAU);
    g.fill();
  }
  for (const p of pts) {
    const ci = Math.floor(p[0] / STRIPE) % colors.length;
    g.fillStyle = shade(colors[ci], 0.72);
    g.beginPath();
    g.arc(p[1], p[2], r, 0, TAU);
    g.fill();
    g.fillStyle = colors[ci];
    g.beginPath();
    g.arc(p[1] - 2, p[2] - 2, r * 0.82, 0, TAU);
    g.fill();
  }
  const hd = pts[pts.length - 1];
  for (const side of [-1, 1]) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(hd[1] + 4, hd[2] + side * 6, 5.5, 0, TAU);
    g.fill();
    g.fillStyle = '#10131f';
    g.beginPath();
    g.arc(hd[1] + 6, hd[2] + side * 6, 3, 0, TAU);
    g.fill();
  }
}

export function drawMinimap(canvas: HTMLCanvasElement, arenaR: number, dots: [number, number][], me: [number, number] | null): void {
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width;
  const c = W / 2;
  const k = (c - 6) / arenaR;
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.arc(c, c, c - 2, 0, TAU);
  g.fill();
  g.strokeStyle = '#ff3355';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(c, c, c - 4, 0, TAU);
  g.stroke();
  g.fillStyle = '#ffd23f';
  for (const [x, y] of dots) {
    g.beginPath();
    g.arc(c + x * k, c + y * k, 3.5, 0, TAU);
    g.fill();
  }
  if (me) {
    g.fillStyle = '#3cf27a';
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(c + me[0] * k, c + me[1] * k, 6, 0, TAU);
    g.fill();
    g.stroke();
  }
}
