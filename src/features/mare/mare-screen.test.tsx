import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { MareMe, MareSnapshot } from '@/contracts';
import { FakeSocket, flush } from '@/test/fake-socket';
import { mareMe, mareSnapshot } from '@/test/mare-fixtures';
import { MareInputs } from './input';
import MareScreen from './mare-screen';
import { useMareStore } from './store';

const socket = new FakeSocket();
const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/socket', () => ({ createSocket: () => socket.asSocket() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

const acts = vi.fn();
const games: FakeGame[] = [];
/** The renderer needs WebGL; everything the interface asks of it is here. */
class FakeGame {
  input = new MareInputs();
  world = { body: { x: 0, y: 0, z: 0, stamina: 80 }, map: { places: [{ kind: 'forte', name: 'Forte Albatroz', x: 1, z: 1, tier: 3 }] }, bags: new Map([[1, { id: 1, kind: 'supply', x: 0, z: 0 }]]), deploys: new Map(), others: () => [{ e: [0, 2], x: 5, z: 5 }] };
  feedback: { hurt(a: number | null): void; mark(k: boolean, h: boolean): void } | null = null;
  act = acts;
  hold = vi.fn();
  interact = vi.fn();
  reload = vi.fn();
  paintMap = vi.fn();
  disposed = false;
  constructor() {
    games.push(this);
  }
  show = (panel: Parameters<ReturnType<typeof useMareStore.getState>['open']>[0]) => useMareStore.getState().open(panel);
  listen(f: FakeGame['feedback']) {
    this.feedback = f;
    return () => (this.feedback = null);
  }
  dispose() {
    this.disposed = true;
  }
  onFrame() {}
  onWorld() {}
  onFx() {}
}
vi.mock('./scene/game', () => ({ Game: function Game() { return new FakeGame(); } }));

const S = (i: string, n = 1, extra = {}) => ({ i, n, ...extra });
const bag = (...items: (ReturnType<typeof S> | null)[]) => [...items, ...Array.from({ length: 30 - items.length }, () => null)];
const game = () => games[games.length - 1];
const open = (panel: Parameters<ReturnType<typeof useMareStore.getState>['open']>[0], target?: number) => act(() => useMareStore.getState().open(panel, target));

async function mount(me: Partial<MareMe> = {}, extra: Partial<MareSnapshot> = {}, touch = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: touch }));
  socket.acks.set('mare:join', { ok: true, data: mareSnapshot({ me: mareMe(me), ...extra }) });
  const view = render(<MareScreen code="MAREAA" />);
  await act(async () => {
    socket.fire('connect');
    await flush();
  });
  return view;
}

beforeEach(() => {
  vi.clearAllMocks();
  games.length = 0;
  socket.removeAllListeners();
  socket.acks.clear();
  socket.acks.set('mare:act', { ok: true, data: null });
  socket.connected = false;
});
afterEach(() => vi.unstubAllGlobals());

describe('MareScreen', () => {
  it('loads, shows the vitals and warnings, and cleans up on the way out', async () => {
    const view = await mount({ stats: { hp: 20, food: 50, water: 40, temp: 2, bleed: 1, poison: 1, rad: 30 }, owner: 'other', queue: [{ item: 'bandage', n: 1, left: 3.2, total: 5 }] });
    expect(screen.getByRole('meter', { name: 'Vida' })).toHaveAttribute('aria-valuenow', '20');
    for (const text of ['Sangrando', 'Veneno', 'Território alheio']) expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByText(/Bandagem · 4s/)).toBeInTheDocument();
    view.unmount();
    expect(game().disposed).toBe(true);
  });

  it('shows gains, chat, wounds and hits', async () => {
    const { container } = await mount({ bag: bag(S('revolver', 1, { a: 4, d: 50 }), S('bullet', 30)), owner: 'mine' });
    expect(screen.getByText('4 / 30')).toBeInTheDocument();
    act(() => {
      useMareStore.getState().gain('wood', 12);
      useMareStore.getState().say({ from: 'Beto', to: 'team', text: 'corre!' });
      game().feedback!.hurt(1);
      game().feedback!.hurt(null);
      game().feedback!.mark(true, false);
      useMareStore.setState({ focus: { key: 'x1', label: 'Baú', verb: 'Abrir' } });
    });
    expect(screen.getByText(/\+12/)).toBeInTheDocument();
    expect(screen.getByText('corre!')).toBeInTheDocument();
    expect(container.querySelector('[style*="rotate"]')).not.toBeNull();
    expect(screen.getByText(/Abrir · Baú/)).toBeInTheDocument();
    fireEvent.pointerDown(within(screen.getByRole('toolbar')).getAllByRole('button')[1]);
    expect(game().hold).toHaveBeenCalledWith(1);
  });

  it('answers a clan invite', async () => {
    await mount({ invite: { team: 1, from: 'Beto' } });
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }));
    expect(acts.mock.calls).toEqual([[{ t: 'team', do: 'accept' }], [{ t: 'team', do: 'refuse' }]]);
  });

  it('waits before returning and offers the beds', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    await mount({ beds: [{ id: 8, x: 0, z: 0, readyIn: 0 }, { id: 9, x: 0, z: 0, readyIn: 30 }] });
    act(() => {
      socket.fire('mare:dead', { by: 'Onça', seconds: 5 });
      socket.fire('mare:me', { dead: true });
    });
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Causa: Onça');
    expect(screen.getByRole('button', { name: /Acordar em 5s/ })).toBeDisabled();
    act(() => vi.advanceTimersByTime(5200));
    fireEvent.click(screen.getByRole('button', { name: 'Acordar numa praia' }));
    fireEvent.click(screen.getByRole('button', { name: /Esteira 1/ }));
    expect(screen.getByRole('button', { name: /Esteira 2/ })).toBeDisabled();
    expect(acts.mock.calls).toEqual([[{ t: 'respawn', bed: null }], [{ t: 'respawn', bed: 8 }]]);
    vi.useRealTimers();
  });

  it('says when it is reconnecting and when it is over', async () => {
    await mount();
    act(() => socket.fire('disconnect'));
    expect(screen.getByRole('status')).toHaveTextContent('Reconectando');
    act(() => socket.fire('mare:reset', { message: 'A ilha recomeçou' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('A ilha recomeçou');
    fireEvent.click(screen.getByRole('button', { name: 'Ver outros servidores' }));
    expect(push).toHaveBeenCalledWith('/mare');
  });

  it('plays with touch: stick, look, attack, jump, crouch and context buttons', async () => {
    await mount({ bag: bag(S('hammer'), S('revolver', 1, { a: 1 })) }, {}, true);
    const { input } = game();
    const at = (el: Element, type: 'pointerDown' | 'pointerMove' | 'pointerUp', x: number, y: number, pointerId = 1) => fireEvent[type](el, { pointerId, clientX: x, clientY: y });
    const stick = screen.getByTestId('stick');
    at(stick, 'pointerDown', 100, 300);
    at(stick, 'pointerMove', 100, 200);
    expect(input.command()[1]).toBe(1);
    at(stick, 'pointerUp', 100, 200);
    expect(input.command()[1]).toBe(0);
    const look = screen.getByTestId('look');
    at(look, 'pointerDown', 500, 100, 2);
    at(look, 'pointerMove', 520, 110, 2);
    at(look, 'pointerUp', 520, 110, 2);
    expect(input.yaw).toBeLessThan(0);
    const attack = screen.getByRole('button', { name: 'Agir' });
    at(attack, 'pointerDown', 0, 0, 3);
    expect(input.firing).toBe(true);
    at(attack, 'pointerUp', 0, 0, 3);
    expect(input.firing).toBe(false);
    const jump = screen.getByRole('button', { name: 'Pular' });
    fireEvent.pointerDown(jump);
    expect(input.command()[3]).toBeGreaterThan(0);
    fireEvent.pointerUp(jump);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Agachar' }));
    expect(input.crouch).toBe(true);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Girar peça' }));
    expect(useMareStore.getState().turn).toBe(1);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Escolher peça' }));
    expect(useMareStore.getState().panel).toBe('hammer');
    act(() => {
      useMareStore.getState().patchMe({ held: 1 });
      useMareStore.setState({ panel: null, focus: { key: 'x1', label: 'Baú', verb: 'Abrir' } });
    });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Recarregar' }));
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Abrir' }));
    expect(game().reload).toHaveBeenCalled();
    expect(game().interact).toHaveBeenCalled();
    for (const [name, panel] of [['Chat', 'chat'], ['Mapa', 'map'], ['Mochila', 'bag']]) {
      fireEvent.pointerDown(screen.getByRole('button', { name }));
      expect(useMareStore.getState().panel).toBe(panel);
      open(null);
    }
  });
});

describe('Panels', () => {
  const dialog = () => within(screen.getByRole('dialog'));
  const slot = (place: string, i: number) => document.querySelector(`[data-slot-place="${place}"][data-slot-i="${i}"]`)!;
  const tap = (el: Element, init = {}) => {
    fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 5, clientY: 5, ...init });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 5, clientY: 5 });
  };

  it('uses, splits, sends and drops items', async () => {
    await mount({ bag: bag(S('bandage', 4), S('wood', 100)) });
    open('bag');
    tap(slot('bag', 0));
    fireEvent.click(dialog().getByRole('button', { name: 'Usar' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Dividir' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Para a mochila' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Largar' }));
    tap(slot('bag', 1), { shiftKey: true });
    expect(acts.mock.calls.map(([a]) => a)).toEqual([
      { t: 'consume', slot: 0 },
      { t: 'move', from: 'bag', a: 0, to: 'bag', b: 2, n: 2 },
      { t: 'send', from: 'bag', a: 0 },
      { t: 'drop', from: 'bag', a: 0 },
      { t: 'send', from: 'bag', a: 1 },
    ]);
  });

  it('moves by dragging and sends with a double tap', async () => {
    await mount({ bag: bag(S('wood', 100)), box: { kind: 'chest', id: 4, title: 'Baú', slots: [null, S('stone', 5)] } });
    open('bag');
    document.elementFromPoint = () => slot('box', 0);
    fireEvent.pointerDown(slot('bag', 0), { button: 0, pointerId: 1, clientX: 5, clientY: 5 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 90, clientY: 5 });
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 90, clientY: 5 });
    expect(acts).toHaveBeenLastCalledWith({ t: 'move', from: 'bag', a: 0, to: 'box', b: 0 });
    tap(slot('box', 1));
    tap(slot('box', 1));
    expect(acts).toHaveBeenLastCalledWith({ t: 'send', from: 'box', a: 1 });
    acts.mockClear();
    fireEvent.click(dialog().getByRole('button', { name: 'Pegar tudo' }));
    expect(acts.mock.calls).toEqual([[{ t: 'send', from: 'box', a: 1 }]]);
    tap(slot('bag', 9));
    expect(dialog().queryByRole('button', { name: 'Largar' })).not.toBeInTheDocument();
  });

  it('lights the fire and manages the cabinet', async () => {
    await mount({ box: { kind: 'campfire', id: 5, title: 'Fogueira', slots: [], on: false } });
    open('bag');
    fireEvent.click(dialog().getByRole('button', { name: 'Acender' }));
    expect(acts).toHaveBeenLastCalledWith({ t: 'fire', id: 5, on: true });
    act(() => useMareStore.getState().patchMe({ box: { kind: 'cabinet', id: 6, title: 'Armário', slots: [], allowed: [{ pid: 1, name: 'Ana' }], upkeepHours: 12, upkeepCost: { wood: 40 } } }));
    expect(dialog().getByText(/40 madeira/)).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Remover minha autorização' }));
    expect(acts).toHaveBeenLastCalledWith({ t: 'allow', id: 6, on: false });
  });

  it('crafts several, respects the missing recipe and cancels the queue', async () => {
    await mount({ bag: bag(S('wood', 1000), S('stone', 1000), S('fiber', 100)), queue: [{ item: 'hammer', n: 2, left: 4, total: 5 }] });
    open('craft');
    fireEvent.click(dialog().getByRole('button', { name: 'Mais' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Mais' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Menos' }));
    // The first one is the tab.
    fireEvent.click(dialog().getAllByRole('button', { name: 'Fabricar' })[1]);
    expect(acts).toHaveBeenLastCalledWith({ t: 'craft', item: 'axe_stone', n: 2 });
    fireEvent.click(dialog().getByRole('button', { name: 'Machado de metal' }));
    expect(dialog().getByText(/Receita desconhecida/)).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('tab', { name: 'Armas' }));
    fireEvent.click(dialog().getByRole('button', { name: /Cancelar Martelo/ }));
    expect(acts).toHaveBeenLastCalledWith({ t: 'uncraft', i: 0 });
  });

  it('researches near a bench and studies found items', async () => {
    await mount({ bench: 3, learned: ['axe_metal'], bag: bag(S('lumen', 999), S('sword'), S('axe_metal')) });
    open('tech');
    fireEvent.click(dialog().getByRole('button', { name: /Aprender/ }));
    expect(acts).toHaveBeenLastCalledWith({ t: 'research', item: 'bullet' });
    fireEvent.click(dialog().getByRole('button', { name: 'Machado de metal' }));
    expect(dialog().getByText('Aprendido')).toBeInTheDocument();
    open('study');
    fireEvent.click(dialog().getByRole('button', { name: 'Desmontar e aprender' }));
    expect(acts).toHaveBeenLastCalledWith({ t: 'study', slot: 1 });
    expect(dialog().getByText('Já aprendido')).toBeInTheDocument();
    act(() => useMareStore.getState().patchMe({ bag: bag() }));
    expect(dialog().getByText(/Nada na mochila/)).toBeInTheDocument();
  });

  it('picks what the hammer does', async () => {
    await mount({ bag: bag(null, S('hammer')) });
    open('hammer');
    fireEvent.click(dialog().getByRole('button', { name: /Escada/ }));
    expect(useMareStore.getState()).toMatchObject({ hammer: 'stairs', panel: null });
    expect(game().hold).toHaveBeenCalledWith(1);
    for (const [name, label] of [[/Metal/, 'Melhorar: Metal'], [/Consertar/, 'Consertar'], [/Desmontar/, 'Desmontar']] as const) {
      open('hammer');
      fireEvent.click(dialog().getByRole('button', { name }));
      act(() => useMareStore.getState().patchMe({ held: 1 }));
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('plants, waters and harvests', async () => {
    await mount({ bag: bag(S('seed_manioc', 3), S('bottle_full', 2)) });
    open('garden', 7);
    expect(dialog().getByText(/não existe mais/)).toBeInTheDocument();
    game().world.deploys.set(7, { id: 7, k: 'planter', water: 5000 });
    open(null);
    open('garden', 7);
    fireEvent.click(dialog().getByRole('button', { name: /Plantar/ }));
    fireEvent.click(dialog().getByRole('button', { name: /Regar/ }));
    game().world.deploys.set(7, { id: 7, k: 'planter', water: 9000, crop: 'manioc', grow: 1 });
    open(null);
    open('garden', 7);
    expect(dialog().getByText(/encharcado/)).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Colher' }));
    expect(acts.mock.calls.map(([a]) => a.what)).toEqual(['plant', 'water', 'harvest']);
  });

  it('trades, and opens the map', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await mount({ bag: bag(S('wood', 5000), S('stone', 5000), S('hide', 500), S('lumen', 500), S('metal', 5000)), team: { id: 1, members: [1, 2], leader: 1 }, beds: [{ id: 1, x: 0, z: 0, readyIn: 0 }] });
    open('trade');
    fireEvent.click(dialog().getAllByRole('button', { name: 'Trocar' }).find((b) => !(b as HTMLButtonElement).disabled)!);
    expect(acts).toHaveBeenLastCalledWith(expect.objectContaining({ t: 'trade' }));
    open('map');
    act(() => vi.advanceTimersByTime(800));
    expect(game().paintMap).toHaveBeenCalled();
    expect(dialog().getByText('Forte Albatroz')).toBeInTheDocument();
    expect(dialog().getByLabelText('Balão de suprimentos')).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    vi.useRealTimers();
  });

  it('invites, whispers, removes and leaves the clan', async () => {
    await mount();
    open('team');
    fireEvent.click(dialog().getByRole('button', { name: 'Convidar' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Mensagem' }));
    const field = dialog().getByLabelText('Mensagem para Beto');
    fireEvent.submit(field.closest('form')!);
    fireEvent.change(field, { target: { value: ' oi ' } });
    fireEvent.submit(field.closest('form')!);
    act(() => useMareStore.getState().patchMe({ team: { id: 1, members: [1, 2], leader: 1 } }));
    fireEvent.click(dialog().getByRole('button', { name: 'Remover' }));
    fireEvent.click(dialog().getByRole('button', { name: 'Sair do clã' }));
    expect(acts.mock.calls.map(([a]) => a)).toEqual([
      { t: 'team', do: 'invite', pid: 2 },
      { t: 'whisper', pid: 2, text: 'oi' },
      { t: 'team', do: 'kick', pid: 2 },
      { t: 'team', do: 'leave' },
    ]);
    act(() => useMareStore.setState({ players: new Map(), me: mareMe() }));
    expect(dialog().getByText(/Ninguém mais na ilha/)).toBeInTheDocument();
  });

  it('chats with everyone or only the clan', async () => {
    await mount({ team: { id: 1, members: [1, 2], leader: 1 } });
    act(() => {
      for (const to of ['all', 'team', 'me', 'system'] as const) useMareStore.getState().say({ from: to, to, text: `para ${to}` });
    });
    open('chat');
    expect(dialog().getByText('para system')).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Todos' }));
    fireEvent.change(dialog().getByLabelText('Mensagem'), { target: { value: 'juntos' } });
    fireEvent.click(dialog().getByRole('button', { name: 'Enviar' }));
    expect(acts).toHaveBeenLastCalledWith({ t: 'chat', to: 'team', text: 'juntos' });
    expect(useMareStore.getState().panel).toBeNull();
  });

  it('changes settings and leaves the island', async () => {
    await mount();
    open('bag');
    fireEvent.click(dialog().getByRole('button', { name: 'Ajustes' }));
    fireEvent.change(dialog().getByLabelText(/Volume/), { target: { value: '0.3' } });
    fireEvent.click(dialog().getByRole('button', { name: 'Leve' }));
    fireEvent.click(dialog().getByRole('checkbox'));
    expect(useMareStore.getState().settings).toMatchObject({ volume: 0.3, quality: 'low', invertY: true });
    expect(dialog().getByText('MAREAA')).toBeInTheDocument();
    fireEvent.click(dialog().getByRole('button', { name: 'Sair da ilha' }));
    expect(push).toHaveBeenCalledWith('/mare');
  });
});
