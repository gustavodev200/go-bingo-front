import type { BrawlMatchEnd, BrawlMatchStart, BrawlRoomState } from '@/contracts';
import { BRAWL_HEROES, BRAWL_MAPS } from '@/contracts';
import { HERO_STORAGE_KEY, readSavedHero, saveHero, useArenaBrawlStore } from './store';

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

function makeMatchStart(mySlot = 0): BrawlMatchStart {
  return {
    mySlot,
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
      players: [],
      projectiles: [],
      turrets: [],
      powerCubes: [],
      ball: null,
      score: [0, 0],
      mapVersion: 0,
    },
  };
}

const matchEndFixture: BrawlMatchEnd = {
  winner: 0,
  score: [2, 0],
  placements: [],
  stats: [],
  rankedEligible: false,
};

describe('useArenaBrawlStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useArenaBrawlStore.getState().reset();
  });

  it('persists and reads saved hero safely with fallback', () => {
    expect(readSavedHero()).toBe('titan');
    saveHero('spark');
    expect(window.localStorage.getItem(HERO_STORAGE_KEY)).toBe('spark');
    expect(readSavedHero()).toBe('spark');
    window.localStorage.setItem(HERO_STORAGE_KEY, 'unknown_hero');
    expect(readSavedHero()).toBe('titan');
  });

  it('applies joined room and ignores stale room versions', () => {
    const store = useArenaBrawlStore.getState();
    store.applyJoined({ room: makeRoom({ version: 5 }), mySlot: 0 });
    expect(useArenaBrawlStore.getState().mySlot).toBe(0);
    expect(useArenaBrawlStore.getState().myUserId).toBe('u1');

    // Older version must be ignored
    store.applyRoomState(makeRoom({ version: 4, mapId: 'trincheira' }));
    expect(useArenaBrawlStore.getState().room?.mapId).toBe('canion');

    // Same version must be ignored
    store.applyRoomState(makeRoom({ version: 5, mapId: 'trincheira' }));
    expect(useArenaBrawlStore.getState().room?.mapId).toBe('canion');

    // Newer version updates map and tracks mySlot after team switch
    const moved = makeRoom({
      version: 6,
      mapId: 'trincheira',
      slots: [
        { slotIndex: 0, team: 0, player: null },
        { slotIndex: 1, team: 0, player: null },
        {
          slotIndex: 2,
          team: 1,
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
        { slotIndex: 3, team: 1, player: null },
      ],
    });
    store.applyRoomState(moved);
    expect(useArenaBrawlStore.getState().room?.mapId).toBe('trincheira');
    expect(useArenaBrawlStore.getState().mySlot).toBe(2);
  });

  it('tracks matchStart, matchEnd and clears both when returning to lobby', () => {
    const store = useArenaBrawlStore.getState();
    store.applyJoined({
      room: makeRoom({ phase: 'playing', version: 2 }),
      mySlot: 0,
      matchStart: makeMatchStart(0),
    });
    expect(useArenaBrawlStore.getState().matchStart).not.toBeNull();

    store.applyMatchEnd(matchEndFixture);
    expect(useArenaBrawlStore.getState().matchEnd).toEqual(matchEndFixture);

    // Next matchStart clears previous matchEnd
    store.applyMatchStart(makeMatchStart(1));
    expect(useArenaBrawlStore.getState().matchEnd).toBeNull();
    expect(useArenaBrawlStore.getState().mySlot).toBe(1);

    // Returning to lobby clears both matchStart and matchEnd
    store.applyRoomState(makeRoom({ phase: 'lobby', version: 3 }));
    expect(useArenaBrawlStore.getState().matchStart).toBeNull();
    expect(useArenaBrawlStore.getState().matchEnd).toBeNull();
  });

  it('accepts switching to a different room code even if version is lower', () => {
    const store = useArenaBrawlStore.getState();
    store.applyJoined({ room: makeRoom({ code: 'AB7K2', version: 10 }), mySlot: 0 });
    store.applyJoined({ room: makeRoom({ code: 'XY9M4', version: 1 }), mySlot: 0 });
    expect(useArenaBrawlStore.getState().room?.code).toBe('XY9M4');
  });

  it('updates selectedHero, connection and exit cleanly', () => {
    const store = useArenaBrawlStore.getState();
    store.setSelectedHero('bard');
    store.setConnection('reconnecting');
    store.setExit({ reason: 'expired', message: 'Sua conexão expirou' });
    expect(useArenaBrawlStore.getState().selectedHero).toBe('bard');
    expect(useArenaBrawlStore.getState().connection).toBe('reconnecting');
    expect(useArenaBrawlStore.getState().exit?.reason).toBe('expired');
  });
});
