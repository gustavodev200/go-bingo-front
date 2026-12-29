import {
  BRAWL_HEROES,
  BRAWL_MAPS,
  BRAWL_TILE,
  type BrawlMatchStart,
  type BrawlSnapshot,
} from '@/contracts';
import { ArenaBrawlBus } from './bus';

function makeSnapshot(overrides: Partial<BrawlSnapshot> = {}): BrawlSnapshot {
  return {
    tick: 1,
    phase: 'playing',
    timer: 60,
    overtime: false,
    round: 1,
    stormRadius: 12,
    lastProcessedSeq: 0,
    players: [
      {
        slot: 0,
        x: 0,
        z: 5,
        rot: 0,
        hp: 7100,
        maxHp: 7100,
        alive: true,
        inBush: false,
        leap: null,
        cubes: 0,
        respawnIn: 0,
        ammo: 3,
        super: 0,
      },
      {
        slot: 1,
        x: 2,
        z: -4,
        rot: Math.PI - 0.1,
        hp: 5900,
        maxHp: 5900,
        alive: true,
        inBush: false,
        leap: null,
        cubes: 0,
        respawnIn: 0,
      },
    ],
    projectiles: [{ id: 10, slot: 1, kind: 'pellet', x: 2, z: -2, vx: 0, vz: 10, r: 0.2 }],
    turrets: [{ id: 20, slot: 1, x: 3, z: -3, rot: -Math.PI + 0.1, hp: 3000, maxHp: 3000 }],
    powerCubes: [{ id: 1, x: 0, z: 0 }],
    ball: { x: 0, z: 0, vx: 1, vz: 0, holder: null },
    score: [0, 0],
    mapVersion: 0,
    ...overrides,
  };
}

function makeMatchStart(): BrawlMatchStart {
  return {
    mySlot: 0,
    mode: 'knockout',
    teamSize: 2,
    mapData: BRAWL_MAPS.canion,
    heroesConfig: BRAWL_HEROES,
    initialSnapshot: makeSnapshot({ tick: 1 }),
  };
}

describe('ArenaBrawlBus', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('initializes grid on startMatch and notifies subscribers', () => {
    const bus = new ArenaBrawlBus();
    const received: string[] = [];
    const unsubscribe = bus.subscribe((msg) => received.push(msg.type));

    const ms = makeMatchStart();
    bus.startMatch(ms);

    expect(bus.matchStart).toBe(ms);
    expect(bus.grid).not.toBeNull();
    expect(bus.latest?.tick).toBe(1);
    expect(received).toEqual(['match_start']);

    unsubscribe();
    bus.pushSnapshot(makeSnapshot({ tick: 2 }));
    expect(received).toEqual(['match_start']);
  });

  it('ignores out-of-order snapshots and caps snapshot ring buffer at 8', () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const bus = new ArenaBrawlBus();
    bus.startMatch(makeMatchStart());

    bus.pushSnapshot(makeSnapshot({ tick: 5 }));
    bus.pushSnapshot(makeSnapshot({ tick: 3 }));
    expect(bus.latest?.tick).toBe(5);

    for (let i = 6; i <= 16; i++) {
      now += 50;
      bus.pushSnapshot(makeSnapshot({ tick: i }));
    }
    expect(bus.snapshots.length).toBe(8);
    expect(bus.latest?.tick).toBe(16);
  });

  it('updates grid cells on wall_break and replaces grid on round_start', () => {
    const bus = new ArenaBrawlBus();
    const ms = makeMatchStart();
    bus.startMatch(ms);

    const breakableIndex = bus.grid!.cells.findIndex((c) => c === BRAWL_TILE.BREAKABLE);
    expect(breakableIndex).toBeGreaterThanOrEqual(0);

    bus.pushEvent({ type: 'wall_break', tiles: [breakableIndex], mapVersion: 1 });
    expect(bus.grid!.cells[breakableIndex]).toBe(BRAWL_TILE.FLOOR);

    const freshRows = ms.mapData.rows.map((r) => r.replaceAll('x', '#'));
    bus.pushEvent({ type: 'round_start', round: 2, rows: freshRows, mapVersion: 2 });
    expect(bus.grid!.cells[breakableIndex]).toBe(BRAWL_TILE.WALL);
  });

  it('interpolates remote entities with shortest-angle rot, leap, projectiles, turrets, ball and storm', () => {
    let now = 100;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    const bus = new ArenaBrawlBus();
    expect(bus.sampleView(now, 0.016)).toBeNull();

    bus.startMatch(makeMatchStart());
    now = 200;
    bus.pushSnapshot(
      makeSnapshot({
        tick: 2,
        stormRadius: 10,
        players: [
          {
            slot: 0,
            x: 0.5,
            z: 5,
            rot: 0,
            hp: 7100,
            maxHp: 7100,
            alive: true,
            inBush: false,
            leap: null,
            cubes: 0,
            respawnIn: 0,
            ammo: 3,
            super: 20,
          },
          {
            slot: 1,
            x: 4,
            z: -2,
            rot: -Math.PI + 0.1,
            hp: 5900,
            maxHp: 5900,
            alive: true,
            inBush: false,
            leap: 0.8,
            cubes: 0,
            respawnIn: 0,
          },
        ],
        projectiles: [{ id: 10, slot: 1, kind: 'pellet', x: 2, z: 0, vx: 0, vz: 10, r: 0.2 }],
        turrets: [{ id: 20, slot: 1, x: 3, z: -3, rot: Math.PI - 0.1, hp: 3000, maxHp: 3000 }],
        ball: { x: 2, z: 0, vx: 1, vz: 0, holder: null },
      }),
    );

    // At now = 240, renderTime = 150 -> halfway (t = 0.5) between 100 and 200
    const view = bus.sampleView(240, 0.016)!;
    const remote = view.players.find((p) => p.slot === 1)!;
    expect(remote.x).toBeCloseTo(3, 2);
    expect(remote.z).toBeCloseTo(-3, 2);
    // Shortest angle across +-PI stays close to PI / -PI rather than crossing 0
    expect(Math.abs(remote.rot)).toBeGreaterThan(2.9);
    expect(view.projectiles[0].z).toBeCloseTo(-1, 2);
    expect(view.ball?.x).toBeCloseTo(1, 2);
    expect(view.stormRadius).toBeCloseTo(11, 2);
    expect(Math.abs(view.turrets[0].rot)).toBeGreaterThan(2.9);
  });

  it('snaps remote players on teleport (> 4 units) or alive change and uses latest when caught up', () => {
    let now = 100;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const bus = new ArenaBrawlBus();
    bus.startMatch(makeMatchStart());

    now = 200;
    bus.pushSnapshot(
      makeSnapshot({
        tick: 2,
        players: [
          {
            slot: 0,
            x: 0,
            z: 5,
            rot: 0,
            hp: 0,
            maxHp: 7100,
            alive: false,
            inBush: false,
            leap: null,
            cubes: 0,
            respawnIn: 3,
          },
          {
            slot: 1,
            x: 10,
            z: -4,
            rot: 0,
            hp: 5900,
            maxHp: 5900,
            alive: true,
            inBush: false,
            leap: null,
            cubes: 0,
            respawnIn: 0,
          },
        ],
        projectiles: [{ id: 99, slot: 1, kind: 'spark', x: 1, z: 1, vx: 0, vz: 0, r: 0.2 }],
        turrets: [{ id: 99, slot: 1, x: 2, z: 2, rot: 0, hp: 3000, maxHp: 3000 }],
        ball: { x: 10, z: 10, vx: 0, vz: 0, holder: null },
      }),
    );

    const mid = bus.sampleView(240, 0.016)!;
    expect(mid.players.find((p) => p.slot === 1)?.x).toBe(10);
    expect(mid.ball?.x).toBe(10);

    const caughtUp = bus.sampleView(400, 0.016)!;
    expect(caughtUp.players.find((p) => p.slot === 0)?.alive).toBe(false);
    expect(caughtUp.players.find((p) => p.slot === 1)?.x).toBe(10);
  });
});
