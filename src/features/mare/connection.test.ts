import { act, renderHook, waitFor } from '@testing-library/react';
import { FakeSocket, flush } from '@/test/fake-socket';
import { mareInfo, mareSnapshot } from '@/test/mare-fixtures';
import { createMareWorld, useMareWorld, useMareWorlds } from './connection';
import { useMareStore } from './store';

const socket = new FakeSocket();
const toastError = vi.fn();
vi.mock('@/lib/socket', () => ({ createSocket: () => socket.asSocket() }));
vi.mock('sonner', () => ({ toast: { error: (...a: unknown[]) => toastError(...a) } }));

const listener = { start: vi.fn(), frame: vi.fn(), world: vi.fn(), fx: vi.fn() };
const store = () => useMareStore.getState();
const refuse = (code: string, message = 'Não deu') => ({ ok: false, error: { code, message } });

async function mount(join: unknown = { ok: true, data: mareSnapshot() }) {
  socket.acks.set('mare:join', join);
  const hook = renderHook(() => useMareWorld('MAREAA', listener));
  await act(async () => {
    socket.fire('connect');
    await flush();
  });
  return hook;
}

beforeEach(() => {
  vi.clearAllMocks();
  socket.removeAllListeners();
  socket.acks.clear();
  socket.emitted.length = 0;
  socket.connected = false;
});

describe('useMareWorld', () => {
  it('ignores events until the snapshot, then forwards them', async () => {
    socket.acks.set('mare:join', { ok: true, data: mareSnapshot() });
    const hook = renderHook(() => useMareWorld('MAREAA', listener));
    act(() => socket.fire('mare:frame', { t: 1 }));
    expect(listener.frame).not.toHaveBeenCalled();
    await act(async () => {
      socket.fire('connect');
      await flush();
    });
    expect(listener.start).toHaveBeenCalledOnce();
    act(() => {
      socket.fire('mare:frame', { t: 2 });
      socket.fire('mare:world', { players: [{ pid: 9, name: 'Caio', online: true, team: 0 }] });
      socket.fire('mare:fx', [{ k: 'gain', item: 'wood', n: 5 }]);
      socket.fire('mare:me', { bench: 3 });
      socket.fire('mare:chat', { from: 'Ana', to: 'all', text: 'oi' });
      socket.fire('mare:dead', { by: 'Onça', seconds: 5 });
    });
    expect(listener.frame).toHaveBeenCalledWith({ t: 2 });
    expect(listener.world).toHaveBeenCalled();
    expect(listener.fx).toHaveBeenCalled();
    expect(store().players.get(9)?.name).toBe('Caio');
    expect(store().gains[0]).toMatchObject({ item: 'wood', n: 5 });
    expect(store()).toMatchObject({ me: { bench: 3 }, dead: { by: 'Onça' } });
    expect(store().chat[0].text).toBe('oi');
    hook.unmount();
    expect(socket.connected).toBe(false);
  });

  it('joins again after losing the connection', async () => {
    await mount();
    act(() => socket.fire('disconnect'));
    expect(store().connection).toBe('reconnecting');
    await act(async () => {
      socket.fire('connect');
      await flush();
    });
    expect(store().connection).toBe('online');
    expect(listener.start).toHaveBeenCalledTimes(2);
  });

  it('shows why it cannot enter and does not insist', async () => {
    await mount(refuse('ROOM_FULL', 'Ilha cheia'));
    expect(store().exit).toBe('Ilha cheia');
    await act(async () => {
      socket.fire('connect');
      await flush();
    });
    expect(listener.start).not.toHaveBeenCalled();
  });

  it('ends when the island starts over or the session expires', async () => {
    const hook = await mount();
    act(() => socket.fire('mare:reset', { message: 'A ilha recomeçou' }));
    expect(store().exit).toBe('A ilha recomeçou');
    hook.unmount();
    await mount();
    act(() => socket.fire('connect_error', new Error('timeout')));
    expect(store().connection).toBe('reconnecting');
    act(() => socket.fire('connect_error', new Error('UNAUTHENTICATED')));
    expect(store().exit).toMatch(/sessão expirou/);
  });

  it('shows refusals once and keeps quiet about the rate limit', async () => {
    const { result } = await mount();
    socket.acks.set('mare:act', refuse('INVALID', 'Falta madeira'));
    await act(async () => {
      result.current.act({ t: 'close' });
      await flush();
    });
    expect(toastError).toHaveBeenCalledWith('Falta madeira', expect.objectContaining({ id: 'mare' }));
    socket.acks.set('mare:act', refuse('RATE_LIMITED'));
    await act(async () => {
      result.current.act({ t: 'close' });
      await flush();
    });
    expect(toastError).toHaveBeenCalledOnce();
    socket.connected = true;
    result.current.input({ s: 0, m: [], p: 0 } as never);
    expect(socket.emitted.at(-1)?.event).toBe('mare:input');
    socket.connected = false;
    const n = socket.emitted.length;
    result.current.input({ s: 0, m: [], p: 0 } as never);
    expect(socket.emitted).toHaveLength(n);
  });
});

describe('lobby', () => {
  it('lists the islands', async () => {
    socket.connected = true;
    socket.acks.set('mare:list', { ok: true, data: [mareInfo()] });
    const { result } = renderHook(() => useMareWorlds());
    await waitFor(() => expect(result.current.worlds).toHaveLength(1));
  });

  it('reports when the server is out of reach', async () => {
    const { result } = renderHook(() => useMareWorlds());
    await act(async () => {
      socket.fire('connect_error', new Error('x'));
      await flush();
    });
    expect(result.current.error).toBe('Sem conexão com o servidor');
  });

  it('creates an island', async () => {
    socket.connected = true;
    socket.acks.set('mare:create', { ok: true, data: { code: 'ABC234' } });
    const input = { name: 'Minha', pvp: true, rate: 2, wipeDays: 0, isPublic: true } as const;
    expect(await createMareWorld(input)).toEqual({ ok: true, data: { code: 'ABC234' } });
    expect(socket.emitted[0]).toEqual({ event: 'mare:create', payload: input });
  });
});
