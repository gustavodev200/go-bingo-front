import { act, renderHook } from '@testing-library/react';
import {
  BRAWL_HEROES,
  BRAWL_MAPS,
  BrawlClientEvents,
  BrawlServerEvents,
  type BrawlMatchStart,
  type BrawlRoomState,
} from '@/contracts';
import { FakeSocket, flush } from '@/test/fake-socket';
import { ArenaBrawlBus } from './bus';
import {
  createArenaRoom,
  joinArenaByCode,
  joinPublicArena,
  resetArenaBrawlSocket,
  useArenaBrawlRoom,
} from './connection';
import { useArenaBrawlStore } from './store';

const socket = new FakeSocket();
const toastError = vi.fn();

vi.mock('@/lib/socket', () => ({ createSocket: () => socket.asSocket() }));
vi.mock('sonner', () => ({ toast: { error: (msg: string) => toastError(msg), info: vi.fn() } }));

function makeRoom(overrides: Partial<BrawlRoomState> = {}): BrawlRoomState {
  return {
    code: 'AB7K2',
    version: 1,
    visibility: 'private',
    hostId: 'u1',
    mode: 'knockout',
    teamSize: 2,
    mapId: 'canion',
    phase: 'lobby',
    slots: [
      {
        slotIndex: 0,
        team: 0,
        player: {
          userId: 'u1',
          name: 'Ana',
          character: 'c01',
          heroId: 'titan',
          isBot: false,
          connected: true,
          reconnectDeadline: null,
          wantsRematch: false,
        },
      },
      { slotIndex: 1, team: 0, player: null },
      { slotIndex: 2, team: 1, player: null },
      { slotIndex: 3, team: 1, player: null },
    ],
    canStart: false,
    autoStartAt: null,
    serverTime: 1000,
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
    initialSnapshot: {
      tick: 1,
      phase: 'countdown',
      timer: 3,
      overtime: false,
      round: 1,
      stormRadius: 15,
      lastProcessedSeq: 0,
      players: [
        {
          slot: 0,
          x: 0,
          z: 5,
          rot: Math.PI,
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
      ],
      projectiles: [],
      turrets: [],
      powerCubes: [],
      ball: null,
      score: [0, 0],
      mapVersion: 0,
    },
  };
}

describe('ArenaBrawl connection', () => {
  it('shows the running match again when coming back to it from the hub', async () => {
    const room = makeRoom({ phase: 'playing' });
    const ms = makeMatchStart();
    // O servidor manda os dois ao conectar; a primeira tentativa é recusada, a segunda volta à sala.
    socket.fire(BrawlServerEvents.ROOM_STATE, room);
    socket.fire(BrawlServerEvents.MATCH_START, ms);
    vi.spyOn(socket, 'emitWithAck')
      .mockResolvedValueOnce({ ok: false, error: { code: 'INVALID_STATE', message: 'x' } })
      .mockResolvedValueOnce({ ok: true, data: { room, mySlot: 0 } });
    expect((await joinPublicArena('brawl_ball', 2, 'titan')).ok).toBe(true);
    expect(useArenaBrawlStore.getState().matchStart).toBe(ms);
  });

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    socket.removeAllListeners();
    socket.acks.clear();
    socket.emitted.length = 0;
    socket.connected = true;
    resetArenaBrawlSocket(socket.asSocket());
    useArenaBrawlStore.getState().reset();
  });

  it('creates a private room and updates store', async () => {
    const room = makeRoom({ version: 2 });
    socket.acks.set(BrawlClientEvents.CREATE_ROOM, { ok: true, data: { room, mySlot: 0 } });
    const res = await createArenaRoom({
      mode: 'knockout',
      teamSize: 2,
      visibility: 'private',
      heroId: 'titan',
    });
    expect(res.ok).toBe(true);
    expect(useArenaBrawlStore.getState().room?.code).toBe('AB7K2');
    expect(useArenaBrawlStore.getState().mySlot).toBe(0);
  });

  it('buffers early match_start that arrives before joinPublicArena ack', async () => {
    const room = makeRoom({ code: 'PUB99', visibility: 'public', version: 2, phase: 'playing' });
    const ms = makeMatchStart();
    const origEmit = socket.emitWithAck.bind(socket);
    vi.spyOn(socket, 'emitWithAck').mockImplementation(async (event, payload) => {
      socket.fire(BrawlServerEvents.ROOM_STATE, makeRoom({ code: 'PUB99', visibility: 'public', version: 3, phase: 'playing' }));
      socket.fire(BrawlServerEvents.MATCH_START, ms);
      return origEmit(event, payload);
    });
    socket.acks.set(BrawlClientEvents.JOIN_ROOM, { ok: true, data: { room, mySlot: 0 } });

    const res = await joinPublicArena('knockout', 2, 'titan');
    expect(res.ok).toBe(true);
    expect(useArenaBrawlStore.getState().room?.version).toBe(3);
    expect(useArenaBrawlStore.getState().matchStart).toEqual(ms);
  });

  it('joins by room code cleanly', async () => {
    const room = makeRoom();
    socket.acks.set(BrawlClientEvents.JOIN_ROOM, { ok: true, data: { room, mySlot: 0 } });
    const res = await joinArenaByCode('AB7K2', 'spark');
    expect(res.ok).toBe(true);
    expect(socket.emitted[0]).toEqual({
      event: BrawlClientEvents.JOIN_ROOM,
      payload: { roomCode: 'AB7K2', heroId: 'spark' },
    });
  });

  it('useArenaBrawlRoom binds events, sends lobby actions and disconnects on unmount', async () => {
    const bus = new ArenaBrawlBus();
    const room = makeRoom();
    socket.acks.set(BrawlClientEvents.JOIN_ROOM, { ok: true, data: { room, mySlot: 0 } });
    socket.acks.set(BrawlClientEvents.TOGGLE_BOT, { ok: true, data: null });
    socket.acks.set(BrawlClientEvents.SWITCH_TEAM, { ok: true, data: null });
    socket.acks.set(BrawlClientEvents.SELECT_HERO, { ok: true, data: null });
    socket.acks.set(BrawlClientEvents.UPDATE_SETTINGS, { ok: true, data: null });
    socket.acks.set(BrawlClientEvents.START_MATCH, { ok: true, data: null });
    socket.acks.set(BrawlClientEvents.REQUEST_REMATCH, { ok: true, data: null });
    socket.acks.set(BrawlClientEvents.LEAVE_ROOM, { ok: true, data: null });

    const { result, unmount } = renderHook(() => useArenaBrawlRoom('AB7K2', bus));
    await act(async () => {
      await flush();
    });

    await act(async () => {
      await result.current.toggleBot(2, true);
      await result.current.switchTeam(1);
      await result.current.selectHero('bard');
      await result.current.updateSettings({ mapId: 'trincheira' });
      await result.current.startMatch();
      await result.current.requestRematch();
      result.current.sendInput({
        seq: 1,
        moveX: 0,
        moveZ: -1,
        aimX: 0,
        aimZ: -1,
        fire: true,
        super: false,
        autoAim: false,
      });
    });

    expect(socket.emitted.some((e) => e.event === BrawlClientEvents.TOGGLE_BOT)).toBe(true);
    expect(socket.emitted.some((e) => e.event === BrawlClientEvents.SWITCH_TEAM)).toBe(true);
    expect(socket.emitted.some((e) => e.event === BrawlClientEvents.SELECT_HERO)).toBe(true);
    expect(socket.emitted.some((e) => e.event === BrawlClientEvents.INPUT)).toBe(true);

    act(() => {
      socket.fire(BrawlServerEvents.ERROR, { code: 'ROOM_FULL', message: 'Sala cheia' });
    });
    expect(toastError).toHaveBeenCalledWith('Sala cheia');

    act(() => {
      socket.fire(BrawlServerEvents.REMOVED, { code: 'AB7K2', reason: 'expired' });
    });
    expect(useArenaBrawlStore.getState().exit?.reason).toBe('expired');

    unmount();
    expect(socket.connected).toBe(false);
    expect(socket.listenerCount(BrawlServerEvents.SNAPSHOT)).toBe(0);
  });

  it('handles disconnect and unauthorized connect_error', async () => {
    const bus = new ArenaBrawlBus();
    socket.acks.set(BrawlClientEvents.JOIN_ROOM, { ok: true, data: { room: makeRoom(), mySlot: 0 } });
    renderHook(() => useArenaBrawlRoom('AB7K2', bus));
    await act(async () => {
      await flush();
    });

    act(() => {
      socket.fire('disconnect');
    });
    expect(useArenaBrawlStore.getState().connection).toBe('reconnecting');

    act(() => {
      socket.fire('connect_error', new Error('UNAUTHENTICATED'));
    });
    expect(useArenaBrawlStore.getState().exit?.reason).toBe('error');
  });

  it('keeps a match that starts while the screen changes from the hub to the room', async () => {
    socket.connected = true;
    const room = makeRoom({ visibility: 'public' });
    socket.acks.set(BrawlClientEvents.JOIN_ROOM, { ok: true, data: { room, mySlot: 0 } });
    await joinPublicArena('knockout', 2, 'titan');

    // Ninguém montou a sala ainda.
    const ms = makeMatchStart();
    socket.fire(BrawlServerEvents.MATCH_START, ms);
    socket.fire(BrawlServerEvents.ROOM_STATE, { ...room, version: 2, phase: 'playing' });

    const bus = new ArenaBrawlBus();
    renderHook(() => useArenaBrawlRoom('AB7K2', bus));
    expect(useArenaBrawlStore.getState().room?.phase).toBe('playing');
    expect(bus.matchStart).toBe(ms);
  });

  it.each([
    ['playing', [BrawlClientEvents.JOIN_ROOM, BrawlClientEvents.JOIN_ROOM]],
    [
      'match_end',
      [BrawlClientEvents.JOIN_ROOM, BrawlClientEvents.LEAVE_ROOM, BrawlClientEvents.JOIN_ROOM],
    ],
  ] as const)('frees or resumes the old seat (%s) when playing from the hub', async (phase, calls) => {
    socket.connected = true;
    socket.fire(BrawlServerEvents.ROOM_STATE, makeRoom({ code: 'ZZ234', phase }));
    socket.acks.set(BrawlClientEvents.JOIN_ROOM, {
      ok: false,
      error: { code: 'INVALID_STATE', message: 'Você já está em outra sala' },
    });
    socket.acks.set(BrawlClientEvents.LEAVE_ROOM, { ok: true, data: null });
    await joinPublicArena('knockout', 2, 'titan');
    expect(socket.emitted.map((e) => e.event)).toEqual(calls);
    expect(socket.emitted.at(-1)!.payload).toMatchObject(
      phase === 'playing' ? { roomCode: 'ZZ234' } : { mode: 'knockout' },
    );
  });
});
