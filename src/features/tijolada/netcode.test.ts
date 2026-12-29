import { TIJO_TICK_MS, tijoArm, tijoMove, tijoNewBody, tijoPack, type TijoCommand } from '@/contracts';
import { frame, framePlayer, me } from '@/test/tijolada-fixtures';
import { FrameBus, Predictor, Timeline } from './netcode';

const walk: Omit<TijoCommand, 's'> = { mx: 0, mz: 1, yaw: -Math.PI / 2, pitch: 0, b: 0, w: 1 };

describe('Predictor', () => {
  it('matches the server exactly when nothing is lost', () => {
    const server = tijoNewBody(-20, 0);
    const p = new Predictor();
    p.reconcile(me(), false);
    const sent: TijoCommand[] = [];
    for (let i = 0; i < 12; i++) sent.push(p.step(walk, false)!.cmd);
    // O servidor só processou 8: os outros 4 são repetidos por cima.
    for (const c of sent.slice(0, 8)) {
      tijoMove(server, c);
      tijoArm(server, c);
    }
    const x = p.body!.x;
    p.reconcile(me({ seq: 8, b: tijoPack(server) }), false);
    expect(p.waiting).toBe(4);
    expect(p.body!.x).toBeCloseTo(x, 3);
    expect(x).toBeGreaterThan(-20);
  });

  it('eases small corrections, snaps big ones and follows the server while dead', () => {
    const p = new Predictor();
    expect(p.step(walk, false)).toBeNull();
    expect(p.view(1, 0.01)).toBeNull();
    p.reconcile(me(), false);
    p.reconcile(me({}, { x: -19.5 }), false);
    expect(p.body!.x).toBeCloseTo(-19.5);
    expect(p.view(1, 0)!.x).toBeCloseTo(-20);
    expect(p.view(1, 1)!.x).toBeCloseTo(-19.5, 3);
    p.reconcile(me({}, { x: 5 }), false);
    expect(p.view(1, 0)!.x).toBeCloseTo(5);
    p.reconcile(me({ dead: 2 }, { x: 5.2 }), false);
    expect(p.view(1, 0)!.x).toBeCloseTo(5.2);
  });
});

describe('Timeline', () => {
  it('interpolates between frames and never slides through a respawn', () => {
    const t = new Timeline();
    expect(t.tickAt(0)).toBe(0);
    for (let i = 1; i <= 5; i++) t.push(frame({ tick: i, p: [framePlayer(5, { x: i })] }), i * TIJO_TICK_MS);
    const [a] = t.actors(2.5);
    expect(a.x).toBeCloseTo(2.5);
    expect(a.speed).toBeCloseTo(30);
    expect(t.tickAt(5 * TIJO_TICK_MS)).toBeCloseTo(3.4);
    t.push(frame({ tick: 6, p: [framePlayer(5, { x: 20 })] }), 6 * TIJO_TICK_MS);
    expect(t.actors(5.5)[0].x).toBeCloseTo(20);
    expect(t.actors(99)).toEqual([]);
  });

  it('drops late frames and restarts with a new match', () => {
    const t = new Timeline();
    t.push(frame({ tick: 500 }), 0);
    t.push(frame({ tick: 499 }), 1);
    expect(t.latest!.tick).toBe(500);
    t.push(frame({ tick: 1 }), 2);
    expect(t.latest!.tick).toBe(1);
  });
});

it('FrameBus delivers frames and announcements, and forgets the last match', () => {
  const bus = new FrameBus();
  const onFrame = vi.fn();
  const onSay = vi.fn();
  const off = [bus.subscribe(onFrame), bus.onAnnounce(onSay)];
  bus.push(frame());
  expect(onFrame).toHaveBeenCalledTimes(1);
  bus.announce({ event: 'tijolada:match_started', payload: { seq: 1 } });
  expect(bus.latest).toBeNull();
  off.forEach((f) => f());
  bus.push(frame());
  bus.announce({ event: 'tijolada:match_started', payload: { seq: 2 } });
  expect(onFrame).toHaveBeenCalledTimes(1);
  expect(onSay).toHaveBeenCalledTimes(1);
});
