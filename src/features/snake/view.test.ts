import { SNAKE_TICK_MS, type SnakeFrame, type SnakeFrameFoodIn, type SnakeFrameSnake } from '@/contracts';
import { headOf, INTERP_DELAY_MS, lerpAngle, SnakeView } from './view';

function snake(id: number, head: [number, number], extra: Partial<SnakeFrameSnake> = {}): SnakeFrameSnake {
  return { id, radius: 12, boost: false, angle: 0, total: 2, idx: Uint16Array.from([0, 1]), xy: Float32Array.from([head[0], head[1], head[0] - 5, head[1]]), ...extra };
}

function frame(tick: number, snakes: SnakeFrameSnake[], foods: SnakeFrameFoodIn[] = [], extra: Partial<SnakeFrame> = {}): SnakeFrame {
  return {
    tick,
    myId: 0,
    myMass: 0,
    camX: 0,
    camY: 0,
    snakes: new Map(snakes.map((s) => [s.id, s])),
    foods: new Map(foods.map((f) => [f.id, f])),
    ...extra,
  };
}

describe('SnakeView', () => {
  it('has nothing to show before the first frame', () => {
    expect(new SnakeView().scene(0, 0)).toBeNull();
  });

  it('interpolates between frames in the past and orders points tail to head', () => {
    const v = new SnakeView();
    v.setMeta([[1, 'Ana', 3]]);
    v.push(frame(10, [snake(1, [0, 0])], [], { camX: 0 }), 1000);
    v.push(frame(11, [snake(1, [10, 0])], [], { camX: 10 }), 1000 + SNAKE_TICK_MS);
    // halfway between the two frames once the delay is accounted for
    const s = v.scene(1000 + INTERP_DELAY_MS + SNAKE_TICK_MS / 2, 0)!;
    expect(s.snakes[0]).toMatchObject({
      id: 1,
      name: 'Ana',
      skin: 3,
      isMe: false,
    });
    const shown = s.snakes[0];
    expect(shown.n).toBe(2);
    // tail first: [idx, x, y]
    expect(shown.buf[0]).toBe(1);
    expect(shown.buf[1]).toBeCloseTo(0);
    expect(headOf(shown)![0]).toBeCloseTo(5);
    expect(s.cam[0]).toBeCloseTo(5);
  });

  it('marks my snake, makes it look at the input angle and draws it on top', () => {
    const v = new SnakeView();
    v.myId = 2;
    v.push(frame(1, [snake(2, [0, 0], { radius: 10 }), snake(1, [100, 0], { radius: 30 })], [], { myMass: 44 }), 0);
    const s = v.scene(INTERP_DELAY_MS, 1.5)!;
    expect(s.me?.id).toBe(2);
    expect(s.me?.look).toBe(1.5);
    expect(s.snakes.at(-1)?.id).toBe(2);
    expect(v.myMass).toBe(44);
  });

  it('reuses the same buffers frame after frame and lists the pellets once per frame', () => {
    const v = new SnakeView();
    const food = { id: 7, x: 400, y: 0, v: 2, c: 1 };
    v.push(frame(1, [snake(1, [0, 0])], [food]), 0);
    v.push(frame(2, [snake(1, [10, 0])], [food]), SNAKE_TICK_MS);
    const a = v.scene(SNAKE_TICK_MS + INTERP_DELAY_MS, 0)!;
    const buf = a.snakes[0].buf;
    const foods = a.foods;
    const b = v.scene(SNAKE_TICK_MS + INTERP_DELAY_MS + 5, 0)!;
    expect(b.snakes[0].buf).toBe(buf);
    expect(b.foods).toBe(foods);
    expect(b.foods).toEqual([food]);
  });

  it('keeps the last food list between lists and hides what a head swallows right away', () => {
    const v = new SnakeView();
    const near = { id: 1, x: 60, y: 0, v: 1, c: 0 };
    const far = { id: 2, x: 900, y: 0, v: 1, c: 0 };
    v.push(frame(1, [snake(1, [0, 0])], [near, far]), 0);
    let s = v.scene(INTERP_DELAY_MS, 0)!;
    expect(s.foods.map((f) => f.id)).toEqual([1, 2]);
    // No list in these frames: keep the old one; the head reaches the near pellet.
    v.push({ ...frame(2, [snake(1, [30, 0])]), foods: null }, SNAKE_TICK_MS);
    v.push({ ...frame(3, [snake(1, [60, 0])]), foods: null }, SNAKE_TICK_MS * 2);
    s = v.scene(SNAKE_TICK_MS * 2 + INTERP_DELAY_MS, 0)!;
    expect(s.foods.map((f) => f.id)).toEqual([2]);
    // The head moved on: the eaten pellet does not come back before the next list.
    v.push({ ...frame(4, [snake(1, [400, 0])]), foods: null }, SNAKE_TICK_MS * 3);
    s = v.scene(SNAKE_TICK_MS * 3 + INTERP_DELAY_MS, 0)!;
    expect(s.foods.map((f) => f.id)).toEqual([2]);
    // A fresh list replaces everything.
    v.push(frame(5, [snake(1, [400, 0])], [near]), SNAKE_TICK_MS * 4);
    s = v.scene(SNAKE_TICK_MS * 4 + INTERP_DELAY_MS, 0)!;
    expect(s.foods.map((f) => f.id)).toEqual([1]);
    v.reset();
    expect(v.scene(0, 0)).toBeNull();
  });

  it('fills the point the server skipped between two sent ones', () => {
    const v = new SnakeView();
    v.push(frame(1, [{ ...snake(1, [0, 0]), idx: Uint16Array.from([0, 2, 3]), xy: Float32Array.from([0, 0, -10, 0, -14, 0]), total: 4 }]), 0);
    const s = v.scene(INTERP_DELAY_MS, 0)!.snakes[0];
    expect(s.n).toBe(4);
    expect(Array.from(s.buf.subarray(0, 12))).toEqual([3, -14, 0, 2, -10, 0, 1, -5, 0, 0, 0, 0]);
  });

  it('pairs points by index when the visible part of the body changes, and grows buffers', () => {
    const v = new SnakeView();
    const long = (x: number, from: number, n: number) => ({
      ...snake(1, [0, 0]),
      idx: Uint16Array.from({ length: n }, (_, i) => from + i),
      xy: Float32Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 0 : x - (from + i / 2) * 5)),
      total: 200,
    });
    v.push(frame(1, [long(0, 3, 10)]), 0);
    v.push(frame(2, [long(10, 0, 40)]), SNAKE_TICK_MS);
    const s = v.scene(SNAKE_TICK_MS / 2 + INTERP_DELAY_MS, 0)!.snakes[0];
    expect(s.n).toBe(40);
    expect(s.buf.length).toBeGreaterThanOrEqual(120);
    // point 5 is in both frames: halfway between 0-25 and 10-25
    const at = (idx: number) => {
      for (let i = 0; i < s.n; i++) if (s.buf[i * 3] === idx) return s.buf[i * 3 + 1];
      return Number.NaN;
    };
    expect(at(5)).toBeCloseTo(-20);
    // the head was off screen before: shown where it is now
    expect(at(0)).toBeCloseTo(10);
    expect(headOf({ ...s, n: 0 })).toBeNull();
  });

  it('resets the clock and buffers', () => {
    const v = new SnakeView();
    v.push(frame(1, []), 0);
    expect(v.latest).not.toBeNull();
    v.reset();
    expect(v.latest).toBeNull();
    expect(v.scene(0, 0)).toBeNull();
  });

  it('keeps a bounded buffer', () => {
    const v = new SnakeView();
    for (let i = 0; i < 50; i++) v.push(frame(i, []), i * SNAKE_TICK_MS);
    v.scene(50 * SNAKE_TICK_MS, 0);
    expect(v.latest?.tick).toBe(49);
  });
});

describe('SnakeView network smoothing', () => {
  it('keeps moving past the newest frame for a moment instead of freezing', () => {
    const v = new SnakeView();
    v.push(frame(1, [snake(1, [0, 0])]), 0);
    v.push(frame(2, [snake(1, [10, 0])]), SNAKE_TICK_MS);
    // half a tick after the newest frame should be shown: extrapolated to x = 15
    const head = headOf(v.scene(SNAKE_TICK_MS * 1.5 + INTERP_DELAY_MS, 0)!.snakes[0])!;
    expect(head[0]).toBeCloseTo(15);
    // never more than 0.6 of a tick ahead
    const far = headOf(v.scene(10_000, 0)!.snakes[0])!;
    expect(far[0]).toBeCloseTo(16);
  });

  it('shows the arena further in the past when frames arrive late, then recovers slowly', () => {
    const v = new SnakeView();
    let now = 0;
    for (let tick = 1; tick <= 40; tick++) {
      now = tick * SNAKE_TICK_MS + (tick % 2 ? 0 : 120); // every other frame 120 ms late
      v.push(frame(tick, []), now);
    }
    expect(v.delay).toBeGreaterThan(INTERP_DELAY_MS + 60);
    const high = v.delay;
    for (let tick = 41; tick <= 80; tick++) v.push(frame(tick, []), tick * SNAKE_TICK_MS);
    expect(v.delay).toBeLessThan(high);
    expect(v.delay).toBeGreaterThan(INTERP_DELAY_MS);
  });
});

describe('lerpAngle', () => {
  it('takes the short way around', () => {
    expect(lerpAngle(3, -3, 0.5)).toBeCloseTo(Math.PI, 1);
    expect(lerpAngle(-3, 3, 0.5)).toBeCloseTo(-Math.PI, 1);
  });
});
