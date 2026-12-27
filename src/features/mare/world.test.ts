import { MARE_INTERP_MS, marePackBody, MareMap, mareStep, type MareBody, type MareEntity, type MarePieceState } from '@/contracts';
import { mareSnapshot } from '@/test/mare-fixtures';
import { buildAct, ClientWorld } from './world';

const map = new MareMap(7);
/** Flat dry ground, away from ruins and trees. */
const FLAT = (() => {
  for (let x = -300; x < 300; x += 7)
    for (let z = -300; z < 300; z += 7) {
      const h = map.height(x, z);
      const flat = [-6, 0, 6].every((a) => [-6, 0, 6].every((b) => Math.abs(map.height(x + a, z + b) - h) < 0.5));
      if (h > map.water(x, z) + 2 && flat && !map.placeAt(x, z, 40) && !map.nodes.some((n) => Math.hypot(n.x - x, n.z - z) < 8)) return { x, z, y: h };
    }
  throw new Error('no flat ground');
})();
const body = (extra: Partial<MareBody> = {}): MareBody => ({ ...FLAT, y: FLAT.y + 0.02, vx: 0, vy: 0, vz: 0, ground: true, swim: false, stamina: 100, ...extra });
const world = (extra = {}) => new ClientWorld(mareSnapshot({ body: body(), ...extra }));
const DOWN = -0.45;
const frame = { id: 1, x: FLAT.x, y: FLAT.y + 0.4, z: FLAT.z - 4, yaw: 0 };
const piece = (id: number, k: MarePieceState['k'], extra: Partial<MarePieceState> = {}): MarePieceState => ({ id, f: 1, k, i: 0, j: 0, l: 0, e: 0, tier: 0, hp: 250, ...extra });

describe('ClientWorld movement', () => {
  it('predicts steps and sends them in order', () => {
    const w = world();
    for (let i = 0; i < 2; i++) w.step([0, 1, 0, 0]);
    expect(w.body.z).toBeLessThan(FLAT.z);
    expect(w.flush(0.2)).toEqual({ s: 0, m: [[0, 1, 0, 0], [0, 1, 0, 0]], p: 0.2 });
    expect(w.flush(0.2)).toBeNull();
    w.step([0, 0, 0, 0]);
    expect(w.flush(0)?.s).toBe(2);
  });

  it('agrees with the server without jumping when the prediction was right', () => {
    const w = world();
    const server = body();
    for (let i = 0; i < 10; i++) w.step([0, 1, 0, 0]);
    for (let i = 0; i < 6; i++) mareStep(server, { mx: 0, mz: 1, yaw: 0, run: false, jump: false, crouch: false }, w.space);
    const z = w.body.z;
    w.onFrame({ t: 10_100, s: 6, b: marePackBody(server), e: [] }, 0);
    expect(w.body.z).toBeCloseTo(z, 1);
    expect(Math.abs(w.drift.z)).toBeLessThan(0.05);
  });

  it('smooths small corrections and snaps on a teleport', () => {
    const w = world();
    w.onFrame({ t: 10_000, s: 0, b: marePackBody(body({ x: FLAT.x + 1 })), e: [] }, 0);
    expect(w.drift.x).toBeCloseTo(-1);
    w.settle(1);
    expect(Math.abs(w.drift.x)).toBeLessThan(0.01);
    w.onFrame({ t: 10_050, s: 0, b: marePackBody(body({ x: FLAT.x + 50 })), e: [] }, 50);
    expect([w.drift.x, w.prev.x]).toEqual([0, FLAT.x + 50]);
  });

  it('draws others between frames and forgets who left', () => {
    const w = world();
    const at = (x: number): MareEntity => [0, 2, x, 5, 0, 0, 0, 0, 0, '', '', ''];
    const b = marePackBody(body());
    w.onFrame({ t: 10_000, s: 0, b, e: [at(0)] }, 0);
    w.onFrame({ t: 10_100, s: 0, b, e: [at(1)] }, 100);
    expect(w.others(50 + MARE_INTERP_MS)[0]).toMatchObject({ key: '0:2', x: expect.closeTo(0.5, 5), speed: expect.closeTo(10, 5) });
    w.onFrame({ t: 10_600, s: 0, b, e: [] }, 600);
    expect(w.others(600 + MARE_INTERP_MS)).toEqual([]);
    expect(w.clock(600)).toBeCloseTo(600.6, 1);
  });
});

describe('ClientWorld building', () => {
  it('starts a new base on open ground and refuses it near ruins', () => {
    const w = world();
    const spot = w.buildSpot('foundation', 0, DOWN, false, 0)!;
    expect(spot).toMatchObject({ frameId: null, ok: true });
    expect(buildAct(spot)).toMatchObject({ t: 'build', frame: null, kind: 'foundation' });
    const place = map.places[0];
    const near = world({ body: body({ x: place.x, z: place.z, y: place.y }) });
    expect(near.buildSpot('foundation', 0, DOWN, false, 0)?.ok ?? false).toBe(false);
  });

  it('snaps walls to a foundation, fills the grid and empties it again', () => {
    const w = world();
    w.apply({ frames: [frame], pieces: [piece(5, 'foundation')] });
    expect(w.piecesOf(1)).toHaveLength(1);
    expect(w.changed.frames.has(1)).toBe(true);
    const wall = w.buildSpot('wall', 0, -0.1, false, 0)!;
    expect(wall).toMatchObject({ frameId: 1, ok: true, spot: { kind: 'wall', l: 0 } });
    expect(buildAct(wall)).toMatchObject({ t: 'build', frame: 1 });
    w.apply({ pieces: [piece(6, 'wall', { j: 1 })] });
    expect(w.aimedPiece(0, 0, false).piece?.id).toBe(6);
    w.apply({ unpieces: [6, 99] });
    expect(w.aimedPiece(0, 0, false).piece?.id).not.toBe(6);
  });

  it('finds the frame that lacks a door, then opens the door', () => {
    const w = world({ frames: [frame], pieces: [piece(5, 'foundation'), piece(7, 'doorway', { j: 1 })] });
    expect(w.doorway(0, 0, false)?.id).toBe(7);
    w.apply({ pieces: [piece(7, 'doorway', { j: 1, door: [0, 200, 0] })] });
    expect(w.doorway(0, 0, false)).toBeNull();
    expect(w.focus(0, 0, false)).toMatchObject({ label: 'Porta', verb: 'Abrir', act: { t: 'touch', kind: 'door', id: 7 } });
    w.apply({ pieces: [piece(7, 'doorway', { j: 1, door: [0, 200, 1] })] });
    expect(w.focus(0, 0, false)?.verb).not.toBe('Abrir');
  });
});

describe('ClientWorld focus', () => {
  const deploy = (k: string, extra = {}) => ({ id: 9, k, x: FLAT.x, y: FLAT.y, z: FLAT.z - 1.8, yaw: 0, hp: 100, o: 1, ...extra }) as never;

  it.each([
    ['chest', 'Abrir', undefined],
    ['bench1', 'Usar', 'bench'],
    ['study', 'Estudar', 'study'],
    ['planter', 'Cuidar', 'garden'],
    ['rain', 'Beber', undefined],
    ['gate', 'Abrir', undefined],
  ])('says what a %s does', (kind, verb, open) => {
    const w = world({ deploys: [deploy(kind)] });
    expect(w.focus(0, kind === 'gate' ? 0 : -0.55, false)).toMatchObject({ verb, ...(open ? { open } : {}) });
    w.apply({ undeploys: [9] });
    expect(w.focus(0, -0.55, false)).toBeNull();
  });

  it('opens bodies, crates and the trader, and drinks fresh water', () => {
    const w = world({ bags: [{ id: 3, x: FLAT.x, y: FLAT.y, z: FLAT.z - 1.5, name: 'Zé', kind: 'body' }] });
    expect(w.focus(0, -0.7, false)).toMatchObject({ label: 'Mochila de Zé', act: { kind: 'bag', id: 3 } });
    w.apply({ unbags: [3] });
    expect(w.focus(0, -0.7, false)).toBeNull();

    const crate = map.places.flatMap((p) => p.crates)[0];
    const c = world({ body: body({ x: crate.x, y: crate.y, z: crate.z }) });
    expect(c.focus(0, -1.2, false)).toMatchObject({ key: crate.id, verb: 'Abrir' });
    c.apply({ empty: [crate.id] });
    expect(c.focus(0, -1.2, false)).toMatchObject({ label: 'Caixa vazia', verb: '' });
    c.apply({ refill: [crate.id] });
    expect(c.empty.size).toBe(0);

    const lake = map.lakes[0];
    expect(world({ body: body({ x: lake.x, z: lake.z, y: map.water(lake.x, lake.z) - 1 }) }).focus(0, -0.8, false)).toMatchObject({ verb: 'Beber' });
  });

  it('places things on the ground ahead and tracks fallen trees', () => {
    const w = world();
    const at = w.deploySpot(0, DOWN, false, 2);
    expect(at.ok).toBe(true);
    expect(at.yaw).toBeCloseTo(Math.PI / 2);
    expect(at.y).toBeCloseTo(map.height(at.x, at.z), 1);
    w.apply({ gone: [map.nodes[0].id] });
    expect(w.gone.size).toBe(1);
    w.apply({ back: [map.nodes[0].id, 123_456] });
    expect(w.gone.size).toBe(0);
  });
});
