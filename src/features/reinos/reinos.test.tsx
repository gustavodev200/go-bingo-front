import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ReinosBattleSim, ReinosEvents, type ReinosLiveBattle, type ReinosSnapshot } from '@/contracts';
import { FakeSocket, flush } from '@/test/fake-socket';
import { mountBattle, useBattle } from './battle';
import { connectReinos } from './connection';
import { duration, short } from './format';
import { freeSpot } from './panels/build-panel';
import { ManualPanel } from './panels/manual';
import { useReinos } from './store';
import { Tutorial } from './tutorial';

const socket = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/lib/socket', () => ({ createSocket: () => socket.current }));
vi.mock('sonner', () => ({ toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }) }));

const snapshot = (over: Partial<ReinosSnapshot> = {}): ReinosSnapshot => ({
  now: Date.now(),
  userId: 'u1',
  name: 'Ana',
  tag: 'ABC1234',
  wallet: { amber: 1200, sap: 1200, moon: 0, crystals: 100 },
  caps: { amber: 3500, sap: 3500, moon: 0 },
  xp: 0,
  trophies: 0,
  best: 0,
  season: { key: '2026-12', points: 0, endsAt: Date.now() + 1000 },
  shieldUntil: null,
  clanId: null,
  state: {
    buildings: [{ id: 1, type: 'tree', level: 1, x: 19, y: 19 }],
    nextId: 2,
    troops: {},
    research: null,
    army: { quati: 10 },
    spells: {},
    queue: [],
    headEndsAt: null,
    heroes: {},
    garrison: [],
    stats: {},
    achievements: [],
    daily: { key: '', counts: {}, claimed: [] },
    weekly: { key: '', counts: {}, claimed: [] },
    themes: ['clareira'],
    theme: 'clareira',
    tutorialDone: false,
  },
  unread: 0,
  battleId: null,
  lockedUntil: null,
  ...over,
});

let fake: FakeSocket;
beforeEach(() => {
  fake = new FakeSocket();
  socket.current = fake;
  useReinos.getState().reset();
  // jsdom não desenha: o palco aceita não ter contexto 2D.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('conexão e estado', () => {
  it('loads the village on connect and reloads when the server says it changed', async () => {
    fake.acks.set(ReinosEvents.CALL, { ok: true, data: snapshot() });
    const close = connectReinos();
    fake.fire('connect');
    await flush();
    expect(useReinos.getState().snap?.name).toBe('Ana');
    fake.fire(ReinosEvents.VILLAGE);
    await flush();
    expect(fake.emitted.map((e) => (e.payload as { op: string }).op)).toEqual(['load', 'load']);
    close();
  });

  it('ignores an older snapshot that arrives late', () => {
    const now = Date.now();
    useReinos.getState().setSnap(snapshot({ now, trophies: 50 }));
    useReinos.getState().setSnap(snapshot({ now: now - 500, trophies: 10 }));
    expect(useReinos.getState().snap?.trophies).toBe(50);
  });

  it('keeps the village untouched when the server refuses an action', async () => {
    const close = connectReinos();
    useReinos.getState().setSnap(snapshot());
    fake.acks.set(ReinosEvents.CALL, { ok: false, error: { code: 'INVALID_STATE', message: 'Faltam recursos' } });
    await expect(useReinos.getState().act('upgrade', { id: 1 })).resolves.toBe(false);
    expect(useReinos.getState().snap?.wallet.amber).toBe(1200);
    close();
  });
});

describe('manual', () => {
  it('explains what the game is and how to play, page by page', () => {
    const onClose = vi.fn();
    render(<ManualPanel onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Manual do reino' });
    expect(within(dialog).getByText(/jogo de estratégia online/)).toBeInTheDocument();
    for (const [tab, text] of [
      ['Primeiros passos', 'Controles'],
      ['Recursos', /Não são vendidos por dinheiro/],
      ['Construções', /Árvore-Mãe\./],
      ['Guerreiros', /Quati Brigão/],
      ['Invasões', 'Como invadir'],
      ['Clã e guerra', 'Guerra de clãs'],
      ['Dicas', /Caititus abrem a cerca/],
    ] as const) {
      fireEvent.click(within(dialog).getByRole('tab', { name: tab }));
      expect(within(dialog).getAllByText(text).length).toBeGreaterThan(0);
    }
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

describe('guia inicial', () => {
  it('advances by what the server recorded', () => {
    const { rerender } = render(<Tutorial snap={snapshot()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vamos lá' }));
    expect(screen.getByText(/Toque no balão/)).toBeInTheDocument();
    const next = snapshot();
    next.state.stats = { collected: 10, hedges: 1, trained: 5, attacks: 1 };
    rerender(<Tutorial snap={next} />);
    expect(screen.getByRole('button', { name: 'Receber 50 cristais' })).toBeInTheDocument();
  });
});

describe('ajudantes', () => {
  it('formats time and amounts', () => {
    expect(duration(60_000)).toBe('1min');
    expect(duration(3_660_000)).toBe('1h 1min');
    expect(short(18_000)).toBe('18,0k');
  });
  it('suggests a free spot that does not overlap the tree', () => {
    const { buildings } = snapshot().state;
    const spot = freeSpot(buildings, 'hedge', { x: 20, y: 20 });
    expect(spot.x < 19 || spot.x > 22 || spot.y < 19 || spot.y > 22).toBe(true);
  });
});

describe('batalha', () => {
  const live = (): ReinosLiveBattle => ({
    id: 'b1',
    kind: 'RAID',
    commands: [],
    elapsed: 0,
    opponent: {
      userId: null,
      name: 'Toca',
      trophies: 0,
      tree: 1,
      clan: null,
      theme: 'clareira',
      loot: { amber: 0, sap: 0, moon: 0 },
      winTrophies: 24,
      loseTrophies: 16,
      setup: { buildings: [{ type: 'hut', level: 1, x: 20, y: 20 }], army: { quati: 5 }, spells: {}, spellLevel: 1, troopLevels: {}, heroes: {}, garrison: [], defenders: {} },
    },
  });

  it('shows the official result from the server, not the local one', async () => {
    const close = connectReinos();
    fake.connected = true;
    const result = { battleId: 'b1', kind: 'RAID', stars: 0, destruction: 7, loot: { amber: 0, sap: 0, moon: 0 }, bonus: { amber: 0, sap: 0, moon: 0 }, trophies: -3, used: {} };
    fake.acks.set(ReinosEvents.CALL, { ok: true, data: result });
    const canvas = document.createElement('canvas');
    const control = mountBattle(canvas, { live: live() });
    control.surrender();
    await act(() => new Promise((r) => setTimeout(r, 400)));
    expect(useBattle.getState()).toMatchObject({ phase: 'over', destruction: 7, result: { trophies: -3 } });
    const sent = fake.emitted.map((e) => e.payload as { op: string; data: { commands?: { k: string }[] } });
    expect(sent.map((s) => s.op)).toEqual(['battle_commands', 'battle_finish']);
    expect(sent[0].data.commands?.[0].k).toBe('end');
    control.stop();
    close();
  });

  it('replays to the same outcome every time', () => {
    const run = () => {
      const sim = new ReinosBattleSim(live().opponent.setup);
      for (let i = 0; i < 5; i++) sim.queue({ k: 'troop', t: 0, id: 'quati', x: 1500 + i * 30, y: 1500 });
      return sim.run();
    };
    const [a, b] = [run(), run()];
    expect(a.destruction).toBe(100);
    expect([a.tick, a.stars]).toEqual([b.tick, b.stars]);
  });
});
