import { act, renderHook } from '@testing-library/react';
import { FakeSocket, flush } from '@/test/fake-socket';
import { frame, roomState } from '@/test/tijolada-fixtures';
import { createTijoladaRoom, startQuickTijolada, useTijoladaRoom, usePublicTijoladaRooms, type TijoListeners } from './connection';
import { useTijoladaStore } from './store';

const socket = new FakeSocket();
const toastError = vi.fn();
vi.mock('@/lib/socket', () => ({ createSocket: () => socket.asSocket() }));
vi.mock('sonner', () => ({ toast: { error: (msg: string) => toastError(msg) } }));

const snapshot = { state: roomState(), mySeat: 0, frame: null, late: false };

function listeners(): TijoListeners {
  return { onAnnouncement: vi.fn(), onFrame: vi.fn() };
}

async function mount(join: unknown = { ok: true, data: snapshot }, l = listeners()) {
  socket.acks.set('tijolada:join', join);
  const hook = renderHook(() => useTijoladaRoom('ABC234', l));
  await act(async () => {
    socket.fire('connect');
    await flush();
  });
  return { hook, l };
}

describe('useTijoladaRoom', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socket.removeAllListeners();
    socket.acks.clear();
    socket.emitted.length = 0;
    socket.connected = false;
  });

  it('joins on connect and applies the snapshot', async () => {
    const { l } = await mount();
    expect(socket.emitted[0]).toEqual({ event: 'tijolada:join', payload: { code: 'ABC234' } });
    expect(useTijoladaStore.getState()).toMatchObject({ connection: 'online', mySeat: 0 });
    expect(l.onFrame).not.toHaveBeenCalled();
  });

  it('routes states and frames, and each announcement once', async () => {
    const { l } = await mount();
    const msg = { seq: 3, killer: 0, victim: 5, assist: null, weapon: 1, head: true };
    act(() => {
      socket.fire('tijolada:state', roomState({ version: 5, stake: 60 }));
      socket.fire('tijolada:frame', frame({ score: [1, 0] }));
      socket.fire('tijolada:kill', msg);
      socket.fire('tijolada:kill', msg);
    });
    expect(useTijoladaStore.getState().state!.stake).toBe(60);
    expect(l.onFrame).toHaveBeenCalledTimes(1);
    expect(l.onAnnouncement).toHaveBeenCalledTimes(1);
    act(() => socket.fire('tijolada:room_closed', { reason: 'empty' }));
    expect(useTijoladaStore.getState().exit?.reason).toBe('not_found');
  });

  it('queues events that arrive before the join answer', async () => {
    socket.acks.set('tijolada:join', { ok: true, data: snapshot });
    const l = listeners();
    renderHook(() => useTijoladaRoom('ABC234', l));
    await act(async () => {
      socket.fire('connect');
      socket.fire('tijolada:frame', frame({ clock: 99 }));
      await flush();
    });
    expect(l.onFrame).toHaveBeenLastCalledWith(expect.objectContaining({ clock: 99 }));
  });

  it('exits on a refused join and retries on silence', async () => {
    await mount({ ok: false, error: { code: 'ROOM_FULL', message: 'A sala está cheia' } });
    expect(useTijoladaStore.getState().exit).toEqual({ reason: 'full', message: 'A sala está cheia' });

    vi.useFakeTimers();
    socket.removeAllListeners();
    socket.acks.clear();
    renderHook(() => useTijoladaRoom('ABC234', listeners()));
    await act(async () => {
      socket.fire('connect');
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(useTijoladaStore.getState().connection).toBe('reconnecting');
    socket.acks.set('tijolada:join', { ok: true, data: snapshot });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1_100);
    });
    expect(useTijoladaStore.getState().connection).toBe('online');
    vi.useRealTimers();
  });

  it('tracks disconnects and expired sessions', async () => {
    await mount();
    act(() => socket.fire('disconnect'));
    expect(useTijoladaStore.getState().connection).toBe('reconnecting');
    act(() => socket.fire('connect_error', new Error('boom')));
    expect(useTijoladaStore.getState().connection).toBe('reconnecting');
    act(() => socket.fire('connect_error', new Error('UNAUTHENTICATED')));
    expect(useTijoladaStore.getState().exit?.message).toMatch(/sessão expirou/);
  });

  it('actions emit with ack, toast errors and send inputs without ack', async () => {
    const { hook } = await mount();
    socket.connected = true;
    for (const event of ['tijolada:ready', 'tijolada:set_rules', 'tijolada:set_visibility', 'tijolada:set_team', 'tijolada:add_bot', 'tijolada:remove_bot', 'tijolada:buy', 'tijolada:set_stake', 'tijolada:start', 'tijolada:rematch', 'tijolada:leave'])
      socket.acks.set(event, { ok: true, data: null });
    const a = hook.result.current;
    await act(async () => {
      await a.ready(true);
      await a.setRules({ mode: 'ffa', minutes: 5, kills: 0, cpu: 'hard' });
      await a.setVisibility(false);
      await a.setTeam(1);
      await a.addBot();
      await a.addBot(0);
      await a.fillBots();
      await a.buy(['colete', 'vespa']);
      await a.setStake(60);
      await a.removeBot(3);
      await a.start();
      await a.rematch();
    });
    expect(socket.emitted.map((e) => e.event)).toEqual(expect.arrayContaining(['tijolada:set_team', 'tijolada:remove_bot']));
    expect(socket.emitted.filter((e) => e.event === 'tijolada:add_bot').map((e) => e.payload)).toEqual([{}, { team: 0 }, { fill: true }]);
    const input = { s: 9, mx: 0, mz: 1, yaw: 0, pitch: 0, b: 8, w: 1, t: 3.5 };
    a.input(input);
    expect(socket.emitted.at(-1)).toEqual({ event: 'tijolada:input', payload: input });
    socket.acks.set('tijolada:start', { ok: false, error: { code: 'NOT_HOST', message: 'Só o anfitrião' } });
    await act(async () => {
      expect(await a.start()).toBe(false);
    });
    expect(toastError).toHaveBeenCalledWith('Só o anfitrião');
    await act(async () => {
      await a.leave();
    });
    expect(useTijoladaStore.getState().exit?.reason).toBe('left');
    socket.connected = false;
    const before = socket.emitted.length;
    a.input({ ...input, s: 10 });
    expect(socket.emitted).toHaveLength(before);
    hook.unmount();
  });
});

describe('lobby helpers', () => {
  beforeEach(() => {
    socket.removeAllListeners();
    socket.acks.clear();
    socket.emitted.length = 0;
    socket.connected = false;
  });

  it('createTijoladaRoom connects first and reports a dead server', async () => {
    socket.acks.set('tijolada:create', { ok: true, data: snapshot });
    const pending = createTijoladaRoom(false);
    socket.fire('connect');
    await expect(pending).resolves.toMatchObject({ ok: true });
    expect(socket.emitted.at(-1)).toEqual({ event: 'tijolada:create', payload: { isPublic: false } });
    socket.connected = false;
    socket.removeAllListeners();
    const failing = createTijoladaRoom(true);
    socket.fire('connect_error');
    await expect(failing).resolves.toMatchObject({ ok: false, error: { code: 'INTERNAL' } });
  });

  it('usePublicTijoladaRooms watches the list while mounted', async () => {
    socket.acks.set('tijolada:watch_rooms', { ok: true, data: [] });
    socket.acks.set('tijolada:unwatch_rooms', { ok: true, data: null });
    const hook = renderHook(() => usePublicTijoladaRooms());
    expect(hook.result.current).toBeNull();
    await act(async () => {
      socket.fire('connect');
      await flush();
    });
    expect(hook.result.current).toEqual([]);
    const room = { code: 'ABC234', hostNickname: 'Ana', hostCharacter: null, players: 2, rules: { winsToWin: 3 } };
    act(() => socket.fire('tijolada:rooms_updated', { rooms: [room] }));
    expect(hook.result.current).toEqual([room]);
    socket.connected = true;
    hook.unmount();
    await flush();
    expect(socket.emitted.at(-1)?.event).toBe('tijolada:unwatch_rooms');
  });
});

describe('startQuickTijolada', () => {
  beforeEach(() => {
    socket.acks.clear();
    socket.emitted.length = 0;
    socket.connected = true;
  });

  it('opens a public room, fills it with CPUs and starts', async () => {
    socket.acks.set('tijolada:create', { ok: true, data: snapshot });
    for (const e of ['tijolada:add_bot', 'tijolada:ready', 'tijolada:start']) socket.acks.set(e, { ok: true, data: null });
    await expect(startQuickTijolada()).resolves.toMatchObject({ ok: true });
    expect(socket.emitted.map((e) => e.event)).toEqual(['tijolada:create', 'tijolada:add_bot', 'tijolada:ready', 'tijolada:start']);
    expect(socket.emitted[1].payload).toEqual({ fill: true });
  });

  it('stops at the first refusal and reports a failed creation', async () => {
    socket.acks.set('tijolada:create', { ok: true, data: snapshot });
    socket.acks.set('tijolada:add_bot', { ok: false, error: { code: 'INTERNAL', message: 'x' } });
    await expect(startQuickTijolada()).resolves.toMatchObject({ ok: true });
    expect(socket.emitted).toHaveLength(2);
    socket.acks.set('tijolada:create', { ok: false, error: { code: 'INVALID_STATE', message: 'Você já está em uma sala' } });
    await expect(startQuickTijolada()).resolves.toMatchObject({ ok: false });
  });
});

describe('useTijoladaStore', () => {
  it('ignores stale states and follows my seat by user id', () => {
    const s = useTijoladaStore.getState();
    s.reset();
    s.applySnapshot({ state: roomState({ version: 3 }), mySeat: 5, frame: null, late: true });
    s.applyState(roomState({ version: 2, stake: 99 }));
    expect(useTijoladaStore.getState().state!.stake).toBe(30);
    const moved = roomState({ version: 4 });
    moved.seats = [moved.seats[5], ...moved.seats.slice(1, 5), null, null, null, null, null];
    s.applyState(moved);
    expect(useTijoladaStore.getState()).toMatchObject({ mySeat: 0, late: true });
    s.applyState({ ...moved, version: 5, phase: 'LOBBY' });
    expect(useTijoladaStore.getState().late).toBe(false);
    expect(s.accept(1)).toBe(true);
    expect(s.accept(1)).toBe(false);
    s.applySnapshot({ state: roomState({ code: 'ZZZ999' }), mySeat: 0, frame: null, late: false });
    expect(useTijoladaStore.getState().lastSeq).toBe(0);
  });
});
