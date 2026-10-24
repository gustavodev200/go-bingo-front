import { SNAKE_MAGNET, SNAKE_TICK_MS, type SnakeFrame, type SnakeFrameFoodIn, type SnakeMeta } from '@/contracts';

export interface RenderSnake {
  id: number;
  radius: number;
  angle: number;
  boost: boolean;
  /** Points in `buf`. */
  n: number;
  /**
   * Points tail first, head last (drawn on top), as [index along the body (0 = head), x, y]
   * triples. The buffer is reused frame after frame: read it right away, never keep it.
   */
  buf: Float32Array;
  name: string;
  skin: number;
  isMe: boolean;
  /** Where the eyes look (my snake looks at the pointer). */
  look: number;
}

export interface Scene {
  snakes: RenderSnake[];
  foods: SnakeFrameFoodIn[];
  cam: [number, number];
  me: RenderSnake | undefined;
}

interface TimedFrame {
  time: number;
  frame: SnakeFrame;
}

/** Shortest time in the past the arena is shown at (with a perfect network). */
export const INTERP_DELAY_MS = SNAKE_TICK_MS * 2;
const MAX_DELAY_MS = 350;
/** When the next frame is late, keep moving along the last motion for at most this much of a tick. */
const MAX_EXTRAPOLATION = 0.6;
const MAX_FRAMES = 30;
const TAU = Math.PI * 2;

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export function lerpAngle(a: number, b: number, t: number) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return a + d * t;
}

/** Head (last triple) of a render snake, or null when the head is off screen. */
export function headOf(s: RenderSnake): [number, number] | null {
  const o = (s.n - 1) * 3;
  return s.n && s.buf[o] === 0 ? [s.buf[o + 1], s.buf[o + 2]] : null;
}

/**
 * Everything the canvas needs, kept outside React: frame buffer with a server clock estimate
 * and interpolation. Snakes and point buffers are pooled per snake id, so drawing 60 times a
 * second creates almost no garbage (garbage collection pauses were the main stutter).
 */
export class SnakeView {
  private frames: TimedFrame[] = [];
  private offset: number | null = null;
  /** How late frames arrive compared to the best one (network jitter), smoothed. */
  private jitter = 0;
  /** Current interpolation delay: grows fast when frames come late, shrinks slowly. */
  delay = INTERP_DELAY_MS;
  private meta = new Map<number, { name: string; skin: number }>();
  private pool = new Map<number, RenderSnake>();
  private snakes: RenderSnake[] = [];
  /** Last food list the server sent (it comes a few times a second, not every frame). */
  private foodMap: Map<number, SnakeFrameFoodIn> | null = null;
  /** Pellets a head already swallowed here, hidden until the next list arrives. */
  private eaten = new Set<number>();
  private foods: SnakeFrameFoodIn[] = [];
  private foodsDirty = false;
  /** Interpolated points of one snake, head first, before the in-between points are added. */
  private scratch = new Float32Array(512);
  myId = 0;
  /** Own mass from the latest frame (0 while not playing). */
  myMass = 0;

  get latest(): SnakeFrame | null {
    return this.frames[this.frames.length - 1]?.frame ?? null;
  }

  /** Which snake is mine (0 = none). */
  setMe(id: number): void {
    this.myId = id;
  }

  reset(): void {
    this.frames = [];
    this.offset = null;
    this.jitter = 0;
    this.delay = INTERP_DELAY_MS;
    this.foodMap = null;
    this.eaten.clear();
    this.foods.length = 0;
  }

  setMeta(list: SnakeMeta[]): void {
    this.meta.clear();
    this.addMeta(list);
  }

  addMeta(list: SnakeMeta[]): void {
    for (const [id, name, skin] of list) this.meta.set(id, { name, skin });
  }

  push(frame: SnakeFrame, now = performance.now()): void {
    // offset = local time - server time, tracking the earliest arrival (least delayed).
    const sample = now - frame.tick * SNAKE_TICK_MS;
    if (this.offset === null || sample < this.offset || sample - this.offset > 1000) this.offset = sample;
    else this.offset += (sample - this.offset) * 0.002;
    const late = sample - this.offset;
    this.jitter += (late - this.jitter) * (late > this.jitter ? 0.3 : 0.01);
    const target = Math.min(MAX_DELAY_MS, INTERP_DELAY_MS + this.jitter * 1.3);
    this.delay += (target - this.delay) * (target > this.delay ? 0.2 : 0.02);
    this.myMass = frame.myMass;
    if (frame.foods) {
      this.foodMap = frame.foods;
      this.eaten.clear();
      this.foodsDirty = true;
    }
    this.frames.push({ time: frame.tick * SNAKE_TICK_MS, frame });
    if (this.frames.length > MAX_FRAMES) this.frames.shift();
  }

  private renderSnake(id: number, n: number): RenderSnake {
    let s = this.pool.get(id);
    if (!s) {
      s = { id, radius: 0, angle: 0, boost: false, n: 0, buf: new Float32Array(Math.max(48, n * 3)), name: '', skin: 0, isMe: false, look: 0 };
      this.pool.set(id, s);
    }
    if (s.buf.length < n * 3) s.buf = new Float32Array(n * 6);
    return s;
  }

  /**
   * Pellets on screen: the last list from the server minus what a head swallowed since
   * (the server only resends the list a few times a second).
   */
  private updateFoods(snakes: RenderSnake[]): void {
    if (this.foodsDirty) {
      this.foodsDirty = false;
      this.foods.length = 0;
      if (this.foodMap) for (const f of this.foodMap.values()) if (!this.eaten.has(f.id)) this.foods.push(f);
    }
    let gone = false;
    for (const s of snakes) {
      const head = headOf(s);
      if (!head) continue;
      const reach = s.radius + SNAKE_MAGNET;
      for (const f of this.foods) {
        const dx = f.x - head[0];
        const dy = f.y - head[1];
        if (dx * dx + dy * dy <= reach * reach) {
          this.eaten.add(f.id);
          gone = true;
        }
      }
    }
    if (gone) {
      let w = 0;
      for (const f of this.foods) if (!this.eaten.has(f.id)) this.foods[w++] = f;
      this.foods.length = w;
    }
  }

  /** Interpolated scene at local time `now`; null before the first frame. */
  scene(now: number, look: number): Scene | null {
    const frames = this.frames;
    if (!frames.length || this.offset === null) return null;
    const rt = now - this.offset - this.delay;
    let i = frames.length - 1;
    while (i > 0 && frames[i].time > rt) i--;
    // Past the newest frame: blend forward from the last two instead of freezing.
    if (i === frames.length - 1 && i > 0) i--;
    const f0 = frames[i];
    const f1 = frames[i + 1] ?? f0;
    const t = f1 === f0 ? 0 : Math.max(0, Math.min(1 + MAX_EXTRAPOLATION, (rt - f0.time) / (f1.time - f0.time)));
    if (i > 2) frames.splice(0, i - 2);
    const a0 = f0.frame;
    const a1 = f1.frame;

    const snakes = this.snakes;
    snakes.length = 0;
    let me: RenderSnake | undefined;
    for (const b of a1.snakes.values()) {
      const a = a0.snakes.get(b.id);
      const sent = b.idx.length;
      if (this.scratch.length < sent * 2) this.scratch = new Float32Array(sent * 4);
      const xy = this.scratch;
      // Both index lists grow along the body: walk them together to pair each point with its past self.
      let j = 0;
      let n = sent;
      for (let k = 0; k < sent; k++) {
        const idx = b.idx[k];
        const x1 = b.xy[k * 2];
        const y1 = b.xy[k * 2 + 1];
        let x0 = x1;
        let y0 = y1;
        if (a) {
          while (j < a.idx.length && a.idx[j] < idx) j++;
          if (j < a.idx.length && a.idx[j] === idx) {
            x0 = a.xy[j * 2];
            y0 = a.xy[j * 2 + 1];
          }
        }
        xy[k * 2] = x0 + (x1 - x0) * t;
        xy[k * 2 + 1] = y0 + (y1 - y0) * t;
        if (k && idx - b.idx[k - 1] === 2) n++;
      }
      // The server sends every other point: the one in between goes halfway.
      const s = this.renderSnake(b.id, n);
      const buf = s.buf;
      let o = 0;
      for (let k = sent - 1; k >= 0; k--) {
        buf[o] = b.idx[k];
        buf[o + 1] = xy[k * 2];
        buf[o + 2] = xy[k * 2 + 1];
        o += 3;
        if (k && b.idx[k] - b.idx[k - 1] === 2) {
          buf[o] = b.idx[k] - 1;
          buf[o + 1] = (xy[k * 2] + xy[k * 2 - 2]) / 2;
          buf[o + 2] = (xy[k * 2 + 1] + xy[k * 2 - 1]) / 2;
          o += 3;
        }
      }
      const meta = this.meta.get(b.id);
      s.n = n;
      s.radius = a ? lerp(a.radius, b.radius, t) : b.radius;
      s.angle = a ? lerpAngle(a.angle, b.angle, t) : b.angle;
      s.boost = b.boost;
      s.name = meta?.name ?? '';
      s.skin = meta?.skin ?? 0;
      s.isMe = b.id === this.myId;
      s.look = s.isMe ? look : s.angle;
      if (s.isMe) me = s;
      snakes.push(s);
    }
    // Snakes that left the screen give their buffers back.
    if (this.pool.size > snakes.length + 16) for (const id of this.pool.keys()) if (!a1.snakes.has(id)) this.pool.delete(id);
    // Bigger ones below, mine always on top.
    snakes.sort((x, y) => Number(x.isMe) - Number(y.isMe) || y.radius - x.radius);

    this.updateFoods(snakes);

    return {
      snakes,
      foods: this.foods,
      cam: [lerp(a0.camX, a1.camX, t), lerp(a0.camY, a1.camY, t)],
      me,
    };
  }
}
