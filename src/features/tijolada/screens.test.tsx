import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TijoFlag, type TijoFrameMessage, type TijoMeEvent } from '@/contracts';
import { frame, framePlayer, me, roomState, seatPlayer, seatsWith, userId } from '@/test/tijolada-fixtures';
import type { TijoActions, TijoListeners } from './connection';
import { hudFrom } from './hud-state';
import type { TijoInputs } from './input';
import { MatchScreen } from './match-screen';
import { FrameBus } from './netcode';
import { PublicRooms } from './public-rooms';
import { RoomLobby } from './room-lobby';
import { TijoladaRoomScreen } from './room-screen';
import { useSettings } from './settings';
import { useTijoladaStore } from './store';
import { TijoladaHome } from './tijolada-home';

const push = vi.fn();
const replace = vi.fn();
const createRoom = vi.fn();
const quick = vi.fn();
const sfx = vi.fn();
let publicRooms: unknown = [];
let listeners: TijoListeners;
let actions: TijoActions;

interface Host {
  onView(v: { gap: number; scope: boolean; blind: number; smoke: number; target: boolean }): void;
  onHud(f: TijoFrameMessage, b: ReturnType<typeof bodyOf>): void;
  onEvent(e: TijoMeEvent, m: TijoFrameMessage['me']): void;
}
let host: Host;
let input: TijoInputs;
let broken = false;
const dispose = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace }) }));
vi.mock('next/dynamic', () => ({ default: () => () => <p>partida</p> }));
vi.mock('@/features/profile/profile-pill', () => ({ ProfilePill: () => null }));
vi.mock('@/features/arena/reward-panel', () => ({ MatchRewardPanel: () => <p>prêmio</p> }));
vi.mock('./connection', () => ({
  createTijoladaRoom: (isPublic: boolean) => createRoom(isPublic),
  startQuickTijolada: () => quick(),
  usePublicTijoladaRooms: () => publicRooms,
  useTijoladaRoom: (_code: string, l: TijoListeners) => {
    listeners = l;
    return actions;
  },
}));
vi.mock('./media/audio', () => ({ unlockAudio: vi.fn(), sfx: (name: string) => sfx(name), isMuted: () => false, toggleMute: () => true }));
vi.mock('./media/game', () => ({
  TijoGame: class {
    constructor(_c: unknown, _b: unknown, i: TijoInputs, h: Host) {
      if (broken) throw new Error('WebGL');
      host = h;
      input = i;
    }
    resize() {}
    dispose = dispose;
  },
}));

const bodyOf = (f: TijoFrameMessage) => f.me.b as never;
const show = (f: TijoFrameMessage) => act(() => host.onHud(f, undefined as never));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  publicRooms = [];
  broken = false;
  const ok = () => vi.fn().mockResolvedValue(true);
  actions = { leave: ok(), ready: ok(), setRules: ok(), setVisibility: ok(), setStake: ok(), setTeam: ok(), buy: ok(), addBot: ok(), fillBots: ok(), removeBot: ok(), start: ok(), rematch: ok(), input: vi.fn() };
  useTijoladaStore.getState().reset();
  useSettings.setState({ sensitivity: 1, autoFire: true, quality: 'auto' });
  document.exitPointerLock = vi.fn();
});

describe('TijoladaHome', () => {
  const room = { code: 'ABC234', hostNickname: 'Ana', hostCharacter: null, stake: 30, playing: true, humans: 3, bots: 7, rules: roomState().rules };

  it('quick play enters the busiest running match', async () => {
    publicRooms = [{ ...room, code: 'LOB234', playing: false, humans: 5 }, room, { ...room, code: 'FUL234', humans: 10 }];
    render(<TijoladaHome />);
    await userEvent.click(screen.getByRole('button', { name: 'Jogar agora' }));
    expect(push).toHaveBeenCalledWith('/tijolada/ABC234');
    expect(quick).not.toHaveBeenCalled();
  });

  it('quick play opens a match when there is none and shows failures', async () => {
    quick.mockResolvedValueOnce({ ok: false, error: { code: 'INVALID_STATE', message: 'Você já está em outra sala' } });
    render(<TijoladaHome />);
    await userEvent.click(screen.getByRole('button', { name: 'Jogar agora' }));
    expect(screen.getByRole('alert')).toHaveTextContent('outra sala');
    quick.mockResolvedValueOnce({ ok: true, data: { state: roomState({ code: 'QWE234' }) } });
    await userEvent.click(screen.getByRole('button', { name: 'Jogar agora' }));
    expect(push).toHaveBeenCalledWith('/tijolada/QWE234');
  });

  it('creates a private room, joins by code and opens the manual', async () => {
    createRoom.mockResolvedValue({ ok: true, data: { state: roomState({ code: 'QWE234' }) } });
    const { unmount } = render(<TijoladaHome />);
    await userEvent.click(screen.getByRole('radio', { name: /Privada/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Criar sala' }));
    expect(createRoom).toHaveBeenCalledWith(false);
    expect(push).toHaveBeenCalledWith('/tijolada/QWE234');
    unmount();
    render(<TijoladaHome />);
    await userEvent.type(screen.getByLabelText('Código da sala'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('6 letras');
    await userEvent.type(screen.getByLabelText('Código da sala'), '234');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(push).toHaveBeenLastCalledWith('/tijolada/ABC234');
    await userEvent.click(screen.getByRole('button', { name: 'Manual completo' }));
    expect(screen.getByRole('dialog', { name: 'Manual da Tijolada' })).toHaveTextContent('Gavião');
  });

  it('lists public rooms', () => {
    const { rerender } = render(<PublicRooms rooms={null} />);
    expect(screen.getByText('Procurando salas…')).toBeInTheDocument();
    rerender(<PublicRooms rooms={[room]} />);
    expect(screen.getByRole('link', { name: 'Entrar na sala de Ana, 3 de 10 jogadores, partida andando' })).toHaveAttribute('href', '/tijolada/ABC234');
    expect(screen.getByText('7 CPU')).toBeInTheDocument();
  });
});

describe('RoomLobby', () => {
  const cpu = seatPlayer(6, { bot: true, ready: true, userId: 'cpu:1', nickname: 'Rebite' });
  const lobby = (over = {}) => roomState({ phase: 'LOBBY', lobbyStatus: 'WAITING_PLAYERS', seats: seatsWith(seatPlayer(0, { ready: true }), seatPlayer(5), cpu), ...over });

  it('host sets every rule, manages CPUs and starts', async () => {
    render(<RoomLobby state={lobby({ lobbyStatus: 'READY_TO_START' })} mySeat={0} actions={actions} />);
    const blue = screen.getByRole('list', { name: 'Time Azul' });
    await userEvent.click(screen.getByRole('radio', { name: 'Todos contra todos' }));
    expect(actions.setRules).toHaveBeenLastCalledWith({ ...roomState().rules, mode: 'ffa' });
    await userEvent.click(screen.getByRole('radio', { name: "10'" }));
    expect(actions.setRules).toHaveBeenLastCalledWith({ ...roomState().rules, minutes: 10 });
    await userEvent.click(screen.getByRole('radio', { name: '∞' }));
    expect(actions.setRules).toHaveBeenLastCalledWith({ ...roomState().rules, kills: 0 });
    await userEvent.click(screen.getByRole('radio', { name: 'Difícil' }));
    expect(actions.setRules).toHaveBeenLastCalledWith({ ...roomState().rules, cpu: 'hard' });
    await userEvent.click(within(blue).getByRole('button', { name: /\+ CPU/ }));
    expect(actions.addBot).toHaveBeenCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: 'Completar com CPU' }));
    expect(actions.fillBots).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Tirar Rebite' }));
    expect(actions.removeBot).toHaveBeenCalledWith(6);
    await userEvent.click(screen.getByRole('button', { name: /Entrar/ }));
    expect(actions.setTeam).toHaveBeenCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: /Começar/ }));
    expect(actions.start).toHaveBeenCalled();
  });

  it('free for all is a single list and guests cannot change anything', () => {
    render(<RoomLobby state={lobby({ rules: { ...roomState().rules, mode: 'ffa' } })} mySeat={5} actions={actions} />);
    expect(within(screen.getByRole('list', { name: 'Jogadores' })).getByText('Rebite')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: "3'" })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Começar/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Confirme que está pronto');
  });

  it('asks for an opponent', () => {
    render(<RoomLobby state={lobby({ seats: seatsWith(seatPlayer(0)) })} mySeat={0} actions={actions} />);
    expect(screen.getByRole('status')).toHaveTextContent('Falta adversário');
  });
});

describe('TijoladaRoomScreen', () => {
  it('shows loading, lobby, match and exits', () => {
    render(<TijoladaRoomScreen code="ABC234" />);
    expect(screen.getByRole('status')).toHaveTextContent('Entrando na sala');
    act(() => useTijoladaStore.getState().applySnapshot({ state: roomState({ phase: 'LOBBY', lobbyStatus: 'WAITING_PLAYERS' }), mySeat: 0, frame: null, late: false }));
    expect(screen.getByRole('heading', { name: 'Tijolada' })).toBeInTheDocument();
    act(() => useTijoladaStore.getState().applyState(roomState({ version: 2 })));
    expect(screen.getByText('partida')).toBeInTheDocument();
    act(() => listeners.onFrame(frame()));
    act(() => listeners.onAnnouncement({ event: 'tijolada:match_started', payload: { seq: 1 } }));
    act(() => useTijoladaStore.getState().applyState(roomState({ version: 3, seats: seatsWith(seatPlayer(5)) })));
    expect(screen.getByRole('alert')).toHaveTextContent('não está mais nesta sala');
    act(() => useTijoladaStore.getState().setExit({ reason: 'left', message: '' }));
    expect(replace).toHaveBeenCalledWith('/tijolada');
  });
});

describe('MatchScreen', () => {
  const bus = () => {
    const b = new FrameBus();
    b.push(frame());
    return b;
  };
  const mount = (over = {}, b = bus()) => {
    const props = { state: roomState(), mySeat: 0, late: false, actions, bus: b, ...over };
    return { b, props, ...render(<MatchScreen {...props} />) };
  };

  it('shows life, ammo, money and score, and redraws only on change', () => {
    mount();
    show(frame({ score: [3, 4], clock: 65, me: me({ hp: 24.2, armor: 50, helmet: true, money: 2500 }) }));
    expect(screen.getByLabelText('Vida 25')).toBeInTheDocument();
    expect(screen.getByLabelText('Colete 50, com capacete')).toBeInTheDocument();
    expect(screen.getByText('$2.500')).toBeInTheDocument();
    expect(screen.getByLabelText('15 balas, 90 de reserva')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('1:05');
    expect(screen.getByLabelText('Azul: 4')).toBeInTheDocument();
    act(() => host.onView({ gap: 20, scope: true, blind: 0.5, smoke: 0.2, target: true }));
  });

  it('opens the shop in the first countdown, buys by click and key, and closes when time is up', async () => {
    const b = new FrameBus();
    b.push(frame({ phase: 'countdown', left: 5, me: me({ money: 3000 }) }));
    mount({}, b);
    show(b.latest!);
    const shop = screen.getByRole('dialog', { name: 'Loja' });
    expect(input.blocked).toBe(true);
    await userEvent.click(within(shop).getByRole('button', { name: /Tijolão 47/ }));
    expect(actions.buy).toHaveBeenCalledWith(['tijolao']);
    expect(sfx).toHaveBeenCalledWith('buy');
    expect(input.want).toBe(0);
    fireEvent.keyDown(window, { code: 'ArrowRight' });
    fireEvent.keyDown(window, { code: 'Digit1' });
    expect(actions.buy).toHaveBeenLastCalledWith(['bemtevi']);
    await userEvent.click(within(shop).getByRole('tab', { name: 'Pesadas' }));
    expect(within(shop).getByRole('button', { name: /Britadeira/ })).toBeDisabled();
    await userEvent.click(within(shop).getByRole('button', { name: /Repetir última/ }));
    expect(actions.buy).toHaveBeenLastCalledWith(['tijolao', 'bemtevi']);
    show(frame({ me: me({ buy: 0 }) }));
    expect(screen.queryByRole('dialog', { name: 'Loja' })).not.toBeInTheDocument();
    // Na vida seguinte não reabre sozinha.
    show(frame({ me: me({ dead: 3, buy: 0 }) }));
    expect(screen.queryByRole('dialog', { name: 'Loja' })).not.toBeInTheDocument();
    fireEvent.keyDown(window, { code: 'KeyB' });
    expect(screen.getByRole('dialog', { name: 'Loja' })).toBeInTheDocument();
    fireEvent.keyDown(window, { code: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Loja' })).not.toBeInTheDocument();
  });

  it('tells who got me, feeds the kill list and marks hits', () => {
    const { b, container } = mount();
    show(frame());
    act(() => b.announce({ event: 'tijolada:kill', payload: { seq: 1, killer: 5, victim: 0, assist: null, weapon: 11, head: true } }));
    show(frame({ me: me({ dead: 2.4, hp: 0 }), p: [framePlayer(0, { flags: 0, deaths: 1 }), framePlayer(5, { kills: 1 })] }));
    expect(screen.getByText('Volta em 3')).toBeInTheDocument();
    expect(screen.getByText('Fê te pegou com Gavião, na cabeça')).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Eliminações' })).getByLabelText('na cabeça')).toBeInTheDocument();
    act(() => host.onEvent({ k: 'hit', dmg: 20, head: false, kill: true }, me()));
    expect(container.querySelector('.text-red-500')).toBeInTheDocument();
    act(() => host.onEvent({ k: 'hurt', dmg: 20, x: 0, z: 0 }, me()));
    act(() => host.onEvent({ k: 'spawn', yaw: 0 }, me()));
  });

  it('menu keeps settings, opens the manual and leaves', async () => {
    mount({ late: true });
    show(frame());
    expect(screen.getByText(/Você entrou no meio/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Menu' }));
    fireEvent.change(screen.getByRole('slider'), { target: { value: '2' } });
    expect(input.sensitivity).toBe(2);
    await userEvent.click(screen.getByRole('radio', { name: 'Leve' }));
    expect(JSON.parse(localStorage.getItem('tijolada.settings')!)).toMatchObject({ sensitivity: 2, quality: 'low' });
    expect(dispose).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Desligar som' }));
    expect(screen.getByRole('button', { name: 'Ligar som' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Manual' }));
    expect(screen.getByRole('dialog', { name: 'Manual da Tijolada' })).toBeInTheDocument();
    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Manual da Tijolada' }), { key: 'Escape' });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await userEvent.click(screen.getByRole('button', { name: 'Sair' }));
    expect(actions.leave).toHaveBeenCalled();
  });

  it('touch screens get stick, look, fire and weapon buttons', () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as unknown as typeof window.matchMedia;
    mount();
    show(frame({ me: me({}, { primary: 9, ammo0: 30, res0: 90, he: 1, slot: 0 }) }));
    const stick = screen.getByLabelText('Andar');
    fireEvent.pointerDown(stick, { pointerId: 1, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(stick, { pointerId: 1, clientX: 50, clientY: -50 });
    expect(input.command().mz).toBe(1);
    fireEvent.pointerUp(stick, { pointerId: 1 });
    expect(input.command().mz).toBe(0);
    const fire = screen.getByRole('button', { name: 'Atirar' });
    fireEvent.pointerDown(fire, { pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(fire, { pointerId: 2, clientX: 30, clientY: 0 });
    expect(input.yaw).toBeLessThan(0);
    expect(input.command().b & 8).toBe(8);
    fireEvent.pointerUp(fire, { pointerId: 2 });
    expect(input.command().b & 8).toBe(0);
    for (const [name, bit] of [['Agachar', 2], ['Luneta', 32], ['Pular', 1], ['Recarregar', 16]] as const) {
      fireEvent.pointerDown(screen.getByRole('button', { name }), { pointerId: 3 });
      expect(input.command().b & bit).toBe(bit);
    }
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Sacar granada' }));
    expect(input.want).toBe(3);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Tabela' }), { pointerId: 4 });
    expect(screen.getByRole('table', { name: /Vermelho/ })).toHaveTextContent('Ana');
    // @ts-expect-error limpeza do stub
    delete window.matchMedia;
  });

  it('shows the result with the reward only for real players who started', () => {
    const table = [
      { seat: 0, nickname: 'Ana', bot: false, kills: 9, deaths: 2, assists: 1, damage: 900 },
      { seat: 5, nickname: 'Fê', bot: false, kills: 2, deaths: 9, assists: 0, damage: 250 },
    ];
    const state = roomState({ phase: 'FINISHED', result: { mode: 'team', winner: 0, score: [9, 2], table, walkover: true } });
    const { rerender, props } = mount({ state });
    expect(screen.getByRole('heading', { name: 'Vitória!' })).toBeInTheDocument();
    expect(screen.getByText(/por W\.O\./)).toBeInTheDocument();
    expect(screen.getByText('prêmio')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Jogar de novo/ }));
    expect(actions.rematch).toHaveBeenCalled();
    rerender(<MatchScreen {...props} late />);
    expect(screen.queryByText('prêmio')).not.toBeInTheDocument();
    rerender(<MatchScreen {...props} state={{ ...state, result: { ...state.result!, mode: 'ffa', winner: 5 } }} />);
    expect(screen.getByRole('heading', { name: 'Derrota' })).toBeInTheDocument();
    expect(screen.getByText(/^Fê venceu/)).toBeInTheDocument();
  });

  it('explains when the device has no 3D', async () => {
    broken = true;
    mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('não conseguiu abrir o 3D');
  });
});

it('hudFrom: free for all, overtime and armed state', () => {
  const h = hudFrom(frame({ overtime: true, clock: 12.9, p: [framePlayer(0, { flags: TijoFlag.ALIVE, kills: 2 })], me: me({ buy: 0 }, { slot: 2 }) }));
  expect(h).toMatchObject({ clock: 12, ammo: null, buy: null, rows: [[0, 2, 0, true]] });
  expect(hudFrom(frame({ phase: 'over' })).buy).toBeNull();
  expect(userId(0)).toHaveLength(36);
});
