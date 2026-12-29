import { bend, follow, footAt, reloadPose, Spring } from './anim';

it('spring settles on the target and does not depend on the frame rate', () => {
  const run = (fps: number) => {
    const s = new Spring(180, 16);
    s.hit(4);
    for (let i = 0; i < fps * 0.3; i++) s.to(1, 1 / fps);
    return s.x;
  };
  expect(run(60)).toBeCloseTo(run(120), 2);
  const s = new Spring(180, 16);
  for (let i = 0; i < 300; i++) s.to(1, 1 / 60);
  expect(s.x).toBeCloseTo(1, 3);
  // Aba parada por muito tempo: não explode.
  s.hit(50);
  s.to(1, 5);
  expect(Math.abs(s.x)).toBeLessThan(10);
});

it('follow reaches the same place in one or many steps', () => {
  let x = 0;
  for (let i = 0; i < 10; i++) x = follow(x, 1, 8, 0.01);
  expect(x).toBeCloseTo(follow(0, 1, 8, 0.1), 6);
});

it('reload starts and ends at rest, with the magazine out in the middle', () => {
  for (const k of [0, 1]) for (const v of Object.values(reloadPose(k))) expect(v).toBeCloseTo(0);
  expect(reloadPose(0.4)).toMatchObject({ tilt: 1, hand: 1, mag: 1, bolt: 0 });
  expect(reloadPose(0.78).bolt).toBeCloseTo(1);
});

it('bend keeps bone lengths, bends to the pole and never overstretches', () => {
  const { mid, end } = bend([0, 1, 0], [0, 0.5, 0], 0.3, 0.3, [0, 0, -1]);
  expect(Math.hypot(mid[0], mid[1] - 1, mid[2])).toBeCloseTo(0.3);
  expect(mid[2]).toBeLessThan(0);
  expect(end[1]).toBeCloseTo(0.5);
  expect(bend([0, 0, 0], [0, 0, -9], 0.3, 0.3, [0, -1, 0]).end[2]).toBeCloseTo(-0.598);
});

it('foot stays on the ground in stance and lifts on the way back', () => {
  expect(footAt(Math.PI / 2, 0.3, 0.2).up).toBe(0);
  expect(footAt(-Math.PI / 2, 0.3, 0.2).up).toBeCloseTo(0.2);
});
