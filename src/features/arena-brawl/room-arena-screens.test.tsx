import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  BRAWL_HEROES,
  BRAWL_MAPS,
  type BrawlMatchEnd,
  type BrawlMatchStart,
  type BrawlRoomState,
} from '@/contracts';
import type { ArenaBrawlActions } from './connection';
import { ArenaBrawlBus } from './bus';
import { ArenaScreen } from './arena-screen';
import { ArenaBrawlRoomScreen } from './room-screen';
import { useArenaBrawlStore } from './store';

const replace = vi.fn();
const mockHandleEvent = vi.fn();
const mockUpdate = vi.fn();
const mockResize = vi.fn();
const mockDispose = vi.fn();
const mockUpdateSlots = vi.fn();
const mockToggleMute = vi.fn(() => true);
const mockUnlockAudio = vi.fn();

const mockActions: ArenaBrawlActions = {
  leave: vi.fn().mockResolvedValue(true),
  selectHero: vi.fn().mockResolvedValue(true),
  switchTeam: vi.fn().mockResolvedValue(true),
  toggleBot: vi.fn().mockResolvedValue(true),
  updateSettings: vi.fn().mockResolvedValue(true),
  startMatch: vi.fn().mockResolvedValue(true),
  requestRematch: vi.fn().mockResolvedValue(true),
  sendInput: vi.fn(),
};

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace }) }));
vi.mock('@/features/arena/reward-panel', () => ({ MatchRewardPanel: () => <div data-testid="reward-panel" /> }));
vi.mock('./connection', () => ({
  useArenaBrawlRoom: () => mockActions,
}));
vi.mock('./media/audio', () => ({
  isMuted: () => false,
  toggleMute: () => mockToggleMute(),
  unlockAudio: () => mockUnlockAudio(),
}));
vi.mock('./media/arena-scene', () => ({
  ArenaScene: class {
    handleEvent = mockHandleEvent;
    update = mockUpdate;
    resize = mockResize;
    dispose = mockDispose;
    updateSlots = mockUpdateSlots;
    screenToWorld = () => ({ x: 0, z: 0 });
    getLocalWorldPos = () => ({ x: 0, z: 5 });
  },
}));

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
      {
        slotIndex: 1,
        team: 0,
        player: {
          userId: 'u2',
          name: 'Beto',
          character: 'c02',
          heroId: 'bard',
          isBot: false,
          connected: true,
          reconnectDeadline: null,
          wantsRematch: false,
        },
      },
      {
        slotIndex: 2,
        team: 1,
        player: {
          userId: 'cpu:1',
          name: 'Trovoada',
          character: null,
          heroId: 'blaster',
          isBot: true,
          connected: true,
          reconnectDeadline: null,
          wantsRematch: false,
        },
      },
      { slotIndex: 3, team: 1, player: null },
    ],
    canStart: true,
    autoStartAt: null,
    serverTime: 1000,
    ...overrides,
  };
}

function makeMatchStart(mode: BrawlMatchStart['mode'] = 'knockout'): BrawlMatchStart {
  return {
    mySlot: 0,
    mode,
    teamSize: mode === 'solo_showdown' ? 1 : 2,
    mapData: mode === 'solo_showdown' ? BRAWL_MAPS.clareira : BRAWL_MAPS.canion,
    heroesConfig: BRAWL_HEROES,
    initialSnapshot: {
      tick: 1,
      phase: 'playing',
      timer: 65,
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
          cubes: 2,
          respawnIn: 0,
          ammo: 3,
          super: 50,
        },
      ],
      projectiles: [],
      turrets: [],
      powerCubes: [],
      ball: null,
      score: [1, 0],
      mapVersion: 0,
    },
  };
}

const matchEndFixture: BrawlMatchEnd = {
  winner: 0,
  score: [2, 0],
  rankedEligible: false,
  placements: [
    { slot: 0, team: 0, placement: 1, userId: 'u1', name: 'Ana', heroId: 'titan', isBot: false },
    { slot: 2, team: 1, placement: 2, userId: 'cpu:1', name: 'Trovoada', heroId: 'blaster', isBot: true },
  ],
  stats: [
    { slot: 0, kills: 2, deaths: 0, damage: 2500, healing: 0, goals: 0, cubes: 0 },
    { slot: 2, kills: 0, deaths: 2, damage: 900, healing: 0, goals: 0, cubes: 0 },
  ],
};

describe('ArenaBrawlRoomScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useArenaBrawlStore.getState().reset();
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows loading state while connecting and redirects when left', () => {
    const { rerender } = render(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(screen.getByRole('status')).toHaveTextContent(/Entrando na sala/i);

    act(() => {
      useArenaBrawlStore.getState().setConnection('reconnecting');
    });
    rerender(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(screen.getByRole('status')).toHaveTextContent(/Reconectando/i);

    act(() => {
      useArenaBrawlStore.getState().setExit({ reason: 'left', message: 'Você saiu' });
    });
    rerender(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(replace).toHaveBeenCalledWith('/arena-brawl');
  });

  it('renders ExitScreen for expired and error exits', () => {
    useArenaBrawlStore.getState().setExit({ reason: 'expired', message: 'Sua conexão expirou' });
    render(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Conexão expirada');
    expect(screen.getByRole('link', { name: /Voltar ao Arena Brawl/i })).toHaveAttribute('href', '/arena-brawl');
  });

  it('switches between RoomLobby, ArenaScreen and MatchResultModal overlay', () => {
    useArenaBrawlStore.getState().applyJoined({ room: makeRoom({ phase: 'lobby' }), mySlot: 0 });
    const { rerender } = render(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(screen.getByRole('button', { name: /Iniciar Partida/i })).toBeInTheDocument();

    act(() => {
      useArenaBrawlStore.getState().applyJoined({
        room: makeRoom({ phase: 'playing', version: 2 }),
        mySlot: 0,
        matchStart: makeMatchStart('knockout'),
      });
    });
    rerender(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(screen.getByRole('button', { name: /Sair da partida/i })).toBeInTheDocument();

    act(() => {
      useArenaBrawlStore.getState().applyMatchEnd(matchEndFixture);
    });
    rerender(<ArenaBrawlRoomScreen code="AB7K2" />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('ArenaScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders team HUD, handles mute, fullscreen, exit confirm, banners, kill feed and reconnect overlay', async () => {
    const bus = new ArenaBrawlBus();
    const ms = makeMatchStart('knockout');
    bus.startMatch(ms);

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(
      <ArenaScreen
        room={makeRoom({ phase: 'playing' })}
        mySlot={0}
        matchStart={ms}
        bus={bus}
        connection="reconnecting"
        actions={mockActions}
      />,
    );

    expect(screen.getByText(/Reconectando…/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Silenciar som/i }));
    expect(mockToggleMute).toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /Tela cheia em paisagem/i }));
    expect(mockUnlockAudio).toHaveBeenCalled();

    act(() => {
      bus.pushEvent({ type: 'goal', team: 0, by: 0, score: [1, 0] });
      bus.pushEvent({ type: 'kill', by: 0, slot: 2, x: 0, z: 0 });
    });
    expect(screen.getByText('GOOOL!')).toBeInTheDocument();
    expect(screen.getByText(/Ana eliminou Trovoada/i)).toBeInTheDocument();

    act(() => {
      bus.pushEvent({ type: 'overtime' });
    });
    expect(screen.getByText('PRORROGAÇÃO!')).toBeInTheDocument();

    act(() => {
      bus.pushEvent({ type: 'round_end', round: 1, winner: 0, score: [1, 0] });
    });
    expect(screen.getByText('RODADA VENCIDA!')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Sair da partida/i }));
    expect(confirmSpy).toHaveBeenCalled();
    expect(mockActions.leave).toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it('renders solo showdown HUD with survivors count and power cubes', () => {
    const bus = new ArenaBrawlBus();
    const ms = makeMatchStart('solo_showdown');
    bus.startMatch(ms);

    render(
      <ArenaScreen
        room={makeRoom({ mode: 'solo_showdown', teamSize: 1, phase: 'playing' })}
        mySlot={0}
        matchStart={ms}
        bus={bus}
        connection="online"
        actions={mockActions}
      />,
    );

    expect(screen.getByText(/vivos/i)).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
  });
});
