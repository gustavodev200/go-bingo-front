import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { BrawlMatchEnd, BrawlRoomState } from '@/contracts';
import { ArenaBrawlHome } from './arena-brawl-home';
import type { ArenaBrawlActions } from './connection';
import { computeMvpSlot, MatchResultModal } from './match-result-modal';
import { RoomLobby } from './room-lobby';
import { useArenaBrawlStore } from './store';

const push = vi.fn();
const createArenaRoom = vi.fn();
const joinPublicArena = vi.fn();
const joinArenaByCode = vi.fn();

vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock('@/features/profile/profile-pill', () => ({ ProfilePill: () => null }));
vi.mock('@/features/arena/reward-panel', () => ({ MatchRewardPanel: () => <div data-testid="reward-panel" /> }));
vi.mock('./connection', () => ({
  createArenaRoom: (p: unknown) => createArenaRoom(p),
  joinPublicArena: (m: unknown, t: unknown, h: unknown) => joinPublicArena(m, t, h),
  joinArenaByCode: (c: unknown, h: unknown) => joinArenaByCode(c, h),
}));

function makeActions(): ArenaBrawlActions {
  const ok = () => vi.fn().mockResolvedValue(true);
  return {
    leave: ok(),
    selectHero: ok(),
    switchTeam: ok(),
    toggleBot: ok(),
    updateSettings: ok(),
    startMatch: ok(),
    requestRematch: ok(),
    sendInput: vi.fn(),
  };
}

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

describe('ArenaBrawlHome', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    useArenaBrawlStore.getState().reset();
  });

  it('starts a public match with selected mode and hero', async () => {
    joinPublicArena.mockResolvedValue({ ok: true, data: { room: makeRoom({ code: 'PUB22' }), mySlot: 0 } });
    render(<ArenaBrawlHome />);
    await userEvent.click(screen.getByRole('button', { name: /Nocaute/i }));
    await userEvent.click(screen.getByRole('button', { name: /Faísca/i }));
    await userEvent.click(screen.getByRole('button', { name: /Partida Pública/i }));
    expect(joinPublicArena).toHaveBeenCalledWith('knockout', 2, 'spark');
    expect(push).toHaveBeenCalledWith('/arena-brawl/PUB22');
  });

  it('creates a private room and validates 5-char invite code', async () => {
    createArenaRoom.mockResolvedValue({ ok: true, data: { room: makeRoom({ code: 'PRV77' }), mySlot: 0 } });
    joinArenaByCode.mockResolvedValue({ ok: true, data: { room: makeRoom({ code: 'ZXC23' }), mySlot: 1 } });
    const first = render(<ArenaBrawlHome />);

    await userEvent.click(screen.getByRole('button', { name: /Criar Sala Privada/i }));
    expect(createArenaRoom).toHaveBeenCalled();
    expect(push).toHaveBeenCalledWith('/arena-brawl/PRV77');

    first.unmount();
    render(<ArenaBrawlHome />);

    const input = screen.getByPlaceholderText('AB7K2');
    await userEvent.type(input, 'ab');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await userEvent.clear(input);
    await userEvent.type(input, 'zxc23');
    await userEvent.click(screen.getByRole('button', { name: /Entrar/i }));
    expect(joinArenaByCode).toHaveBeenCalledWith('ZXC23', 'titan');
    expect(push).toHaveBeenCalledWith('/arena-brawl/ZXC23');
  });
});

describe('RoomLobby', () => {
  it('lets host toggle CPU bots, switch team, select hero and start match', async () => {
    const actions = makeActions();
    render(<RoomLobby room={makeRoom()} mySlot={0} actions={actions} />);

    expect(screen.getByText(/AB7K2/)).toBeInTheDocument();

    // Turn CPU off on slot 2
    const cpuOffBtn = screen.getByRole('button', { name: /Remover CPU da vaga 3/i });
    await userEvent.click(cpuOffBtn);
    expect(actions.toggleBot).toHaveBeenCalledWith(2, false);

    // Switch team
    await userEvent.click(screen.getByRole('button', { name: /Mudar de Time/i }));
    expect(actions.switchTeam).toHaveBeenCalledWith(1);

    // Start match
    await userEvent.click(screen.getByRole('button', { name: /Iniciar Partida/i }));
    expect(actions.startMatch).toHaveBeenCalled();
  });

  it('hides start button for non-host players in private room', () => {
    const actions = makeActions();
    const room = makeRoom({
      slots: [
        makeRoom().slots[0],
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
        makeRoom().slots[2],
        makeRoom().slots[3],
      ],
    });
    render(<RoomLobby room={room} mySlot={1} actions={actions} />);
    expect(screen.queryByRole('button', { name: /Iniciar Partida/i })).not.toBeInTheDocument();
    expect(screen.getByText(/Aguardando o anfitrião/i)).toBeInTheDocument();
  });
});

describe('MatchResultModal', () => {
  const matchEnd: BrawlMatchEnd = {
    winner: 0,
    score: [2, 1],
    rankedEligible: true,
    placements: [
      { slot: 0, team: 0, placement: 1, userId: 'u1', name: 'Ana', heroId: 'titan', isBot: false },
      { slot: 1, team: 0, placement: 1, userId: 'u2', name: 'Beto', heroId: 'bard', isBot: false },
      { slot: 2, team: 1, placement: 2, userId: 'cpu:1', name: 'Trovoada', heroId: 'blaster', isBot: true },
    ],
    stats: [
      { slot: 0, kills: 3, deaths: 0, damage: 4000, healing: 0, goals: 0, cubes: 0 },
      { slot: 1, kills: 1, deaths: 1, damage: 1500, healing: 3000, goals: 0, cubes: 0 },
      { slot: 2, kills: 2, deaths: 2, damage: 5000, healing: 0, goals: 0, cubes: 0 },
    ],
  };

  it('computes MVP from winning team with highest score', () => {
    expect(computeMvpSlot(matchEnd)).toBe(0);
  });

  it('shows ranked reward panel for public match and rematch trigger', async () => {
    const actions = makeActions();
    render(<MatchResultModal matchEnd={matchEnd} room={makeRoom({ visibility: 'public' })} mySlot={0} actions={actions} />);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Vitória!/i)).toBeInTheDocument();
    expect(within(dialog).getByText('MVP')).toBeInTheDocument();
    expect(within(dialog).getByTestId('reward-panel')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: /Revanche/i }));
    expect(actions.requestRematch).toHaveBeenCalled();
  });

  it('shows friendly badge when match is not rankedEligible', () => {
    const actions = makeActions();
    render(<MatchResultModal matchEnd={{ ...matchEnd, rankedEligible: false }} room={makeRoom()} mySlot={0} actions={actions} />);
    expect(screen.getByText(/não vale ranking/i)).toBeInTheDocument();
    expect(screen.queryByTestId('reward-panel')).not.toBeInTheDocument();
  });
});
