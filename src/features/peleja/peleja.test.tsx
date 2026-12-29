import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PELEJA_CARD_IDS, PELEJA_CARDS, PELEJA_TICK_MS, PelejaEvents, PelejaSim, type PelejaCardId, type PelejaEnd, type PelejaLive, type PelejaMe } from '@/contracts';
import { FakeSocket, flush } from '@/test/fake-socket';
import { duel, useDuel } from './duel';
import { Manual } from './manual';
import { PelejaGame } from './peleja-game';
import { usePeleja } from './store';

const socket = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('@/lib/socket', () => ({ createSocket: () => socket.current }));
vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

const DECK: PelejaCardId[] = ['faiscas', 'ponteiros', 'goteiras', 'cuco', 'bolinho', 'confete', 'nilo', 'torreta'];
const me = (over: Partial<PelejaMe> = {}): PelejaMe =>
  ({
    now: Date.now(),
    userId: 'u1',
    name: 'Ana',
    tag: 'ABC2345',
    coins: 100,
    trophies: 0,
    best: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    season: { key: '2026-12', points: 0, endsAt: Date.now() + 1000 },
    offers: [],
    requests: 0,
    state: {
      cards: Object.fromEntries([...DECK, 'forcudo'].map((c) => [c, { l: 1, n: 0 }])),
      decks: [DECK, DECK, DECK],
      deck: 0,
      packs: { feira: 1, diario: 0, patente: 0 },
      day: { daily: false },
      tutorial: true,
    },
    ...over,
  }) as unknown as PelejaMe;
const live = (over: Partial<PelejaLive> = {}): PelejaLive => ({
  id: 'm1',
  mode: 'friend',
  side: 0,
  players: [
    { userId: 'u1', name: 'Ana', trophies: 0, towers: 5 },
    { userId: 'u2', name: 'Bia', trophies: 0, towers: 5 },
  ],
  tick: 0,
  log: [],
  hand: {
    cards: ['faiscas', 'ponteiros', 'goteiras', 'cuco'],
    next: 'bolinho',
  },
  ...over,
});

let fake: FakeSocket;
beforeEach(() => {
  fake = new FakeSocket();
  socket.current = fake;
  usePeleja.getState().reset();
  // jsdom não desenha: retratos e palco aceitam não ter contexto 2D.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  fake.acks.set(PelejaEvents.CALL, {
    ok: true,
    data: { me: me(), live: null, queued: false, room: null },
  });
});
afterEach(() => {
  duel.stop();
  vi.restoreAllMocks();
});
async function start() {
  render(<PelejaGame />);
  await act(async () => {
    fake.fire('connect');
    await flush();
  });
}
const ops = () => fake.emitted.map((e) => (e.payload as { op: string }).op);

describe('Dez Mundos', () => {
  it('shows the home with rank, packs, the ways to play and the manual', async () => {
    await start();
    expect(screen.getByText('Novato III')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Duelar/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cápsula de Batalha/ })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: /Manual/ }));
    expect(screen.getByRole('dialog', { name: 'Manual' })).toHaveTextContent('duelo de cartas ao vivo');
  });

  it('explains every card in the manual', () => {
    render(<Manual onClose={() => {}} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Cartas' }));
    for (const id of PELEJA_CARD_IDS) expect(screen.getAllByText(PELEJA_CARDS[id].name).length).toBeGreaterThan(0);
  });

  it('joins the room from the link once and cleans the address', async () => {
    window.history.replaceState(null, '', '/peleja?sala=ABCDE');
    await start();
    expect(fake.emitted.map((e) => e.payload)).toContainEqual({
      op: 'room_join',
      data: { code: 'ABCDE' },
    });
    expect(window.location.search).toBe('');
  });

  it('leaves the queue when the player cancels', async () => {
    await start();
    fireEvent.click(screen.getByRole('button', { name: /Duelar/ }));
    const wait = await screen.findByRole('dialog', { name: 'Esperando rival' });
    fireEvent.click(within(wait).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(ops()).toEqual(expect.arrayContaining(['queue', 'leave'])));
    expect(screen.queryByRole('dialog', { name: 'Esperando rival' })).toBeNull();
  });

  it('answers a challenge', async () => {
    await start();
    act(() =>
      fake.fire(PelejaEvents.CHALLENGE, {
        from: 'u2',
        name: 'Bia',
        trophies: 0,
      }),
    );
    fireEvent.click(within(screen.getByRole('alertdialog', { name: 'Bia desafiou você' })).getByRole('button', { name: 'Aceitar' }));
    await waitFor(() =>
      expect(fake.emitted.map((e) => e.payload)).toContainEqual({
        op: 'challenge_answer',
        data: { from: 'u2', accept: true },
      }),
    );
  });

  it('enters the match, shows the hand and then the result', async () => {
    await start();
    act(() => fake.fire(PelejaEvents.MATCH, live()));
    expect(
      screen.getByRole('button', {
        name: `${PELEJA_CARDS.ponteiros.name}, mana ${PELEJA_CARDS.ponteiros.cost}`,
      }),
    ).toBeInTheDocument();
    const end: PelejaEnd = {
      id: 'm1',
      mode: 'friend',
      side: 0,
      verdict: { winner: 0, crowns: [3, 0], tick: 10 } as PelejaEnd['verdict'],
      gaveUp: false,
      rival: live().players[1],
      trophies: 0,
      coins: 0,
      pack: null,
      promoted: null,
    };
    act(() => fake.fire(PelejaEvents.END, end));
    expect(screen.getByRole('dialog', { name: 'Resultado' })).toHaveTextContent('Vitória!');
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByRole('button', { name: /Duelar/ })).toBeInTheDocument();
  });
});

describe('partida no aparelho', () => {
  let now = 1000;
  const at = (tick: number) => (now = 1000 + tick * PELEJA_TICK_MS + 1);
  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  /** O que o servidor teria no mesmo tique. */
  const server = (tick: number, log: PelejaLive['log']) => {
    const sim = new PelejaSim([5, 5]);
    for (const m of log) sim.add(m);
    while (sim.tick < tick) sim.step();
    return sim.hash();
  };
  const move = {
    t: 30,
    side: 1 as const,
    card: 'faiscas' as const,
    level: 5,
    x: 400,
    y: 900,
  };

  it('matches the server even when a move arrives late', () => {
    duel.start(live());
    at(60);
    duel.advance();
    duel.onMove(move);
    at(200);
    duel.advance();
    expect(duel.sim!.tick).toBe(200);
    expect(duel.sim!.hash()).toBe(server(200, [move]));
  });

  it('rebuilds from the log after a reconnection', () => {
    duel.start(live({ tick: 150, log: [move] }));
    expect(duel.sim!.hash()).toBe(server(150, [move]));
  });

  it('asks for the full state when the fingerprint differs', async () => {
    fake.connected = true;
    render(<PelejaGame />);
    duel.start(live());
    at(20);
    duel.advance();
    duel.onBeat(20, 12345);
    await flush();
    expect(ops()).toContain('hello');
  });

  it('refuses to play without mana or outside the allowed side', () => {
    duel.start(live());
    at(5);
    duel.advance();
    expect(duel.play('faiscas', 400, 300)).toBe(false);
    expect(useDuel.getState().note).toBe('Aí não dá!');
    expect(duel.play('faiscas', 400, 2000)).toBe(true);
    // A mana da primeira já ficou reservada.
    expect(duel.play('ponteiros', 400, 2000)).toBe(false);
    expect(useDuel.getState().note).toBe('Falta mana!');
  });
});
