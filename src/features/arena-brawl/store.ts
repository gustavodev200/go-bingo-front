import { create } from 'zustand';
import {
  BRAWL_HERO_IDS,
  type BrawlHeroId,
  type BrawlJoined,
  type BrawlMatchEnd,
  type BrawlMatchStart,
  type BrawlRoomState,
} from '@/contracts';

export type ArenaConnection = 'connecting' | 'online' | 'reconnecting';

export type ArenaExitReason =
  | 'not_found'
  | 'full'
  | 'in_progress'
  | 'left'
  | 'expired'
  | 'no_rematch'
  | 'error';

export interface ArenaExit {
  reason: ArenaExitReason;
  message: string;
}

export const HERO_STORAGE_KEY = 'arena-brawl.hero';

const isHeroId = (v: string | null): v is BrawlHeroId =>
  v !== null && (BRAWL_HERO_IDS as readonly string[]).includes(v);

export function readSavedHero(): BrawlHeroId {
  try {
    if (typeof window === 'undefined') return 'titan';
    const saved = window.localStorage.getItem(HERO_STORAGE_KEY);
    return isHeroId(saved) ? saved : 'titan';
  } catch {
    return 'titan';
  }
}

export function saveHero(heroId: BrawlHeroId): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(HERO_STORAGE_KEY, heroId);
  } catch {
    // Modo privado ou sem localStorage disponível.
  }
}

function findSlot(room: BrawlRoomState, userId: string | null): number | null {
  if (!userId) return null;
  const idx = room.slots.findIndex((s) => s.player !== null && s.player.userId === userId);
  return idx < 0 ? null : idx;
}

const isNewer = (current: BrawlRoomState | null, next: BrawlRoomState): boolean =>
  !current || current.code !== next.code || next.version > current.version;

interface ArenaBrawlStore {
  connection: ArenaConnection;
  room: BrawlRoomState | null;
  mySlot: number | null;
  myUserId: string | null;
  matchStart: BrawlMatchStart | null;
  matchEnd: BrawlMatchEnd | null;
  exit: ArenaExit | null;
  selectedHero: BrawlHeroId;
  applyJoined(
    joined: BrawlJoined & {
      matchStart?: BrawlMatchStart | null;
      matchEnd?: BrawlMatchEnd | null;
    },
  ): void;
  applyRoomState(next: BrawlRoomState): void;
  applyMatchStart(ms: BrawlMatchStart): void;
  applyMatchEnd(end: BrawlMatchEnd): void;
  setSelectedHero(heroId: BrawlHeroId): void;
  setConnection(connection: ArenaConnection): void;
  setExit(exit: ArenaExit | null): void;
  reset(): void;
}

const initial = {
  connection: 'connecting' as ArenaConnection,
  room: null as BrawlRoomState | null,
  mySlot: null as number | null,
  myUserId: null as string | null,
  matchStart: null as BrawlMatchStart | null,
  matchEnd: null as BrawlMatchEnd | null,
  exit: null as ArenaExit | null,
};

export const useArenaBrawlStore = create<ArenaBrawlStore>((set) => ({
  ...initial,
  selectedHero: 'titan',
  applyJoined: ({ room, mySlot, matchStart, matchEnd }) =>
    set((s) => {
      const sameRoom = s.room?.code === room.code;
      const roomAccepted = isNewer(s.room, room);
      const nextRoom = roomAccepted ? room : s.room!;
      const userId = room.slots[mySlot]?.player?.userId ?? s.myUserId;
      const resolvedSlot = findSlot(nextRoom, userId) ?? mySlot;
      const nextMatchStart =
        matchStart !== undefined
          ? matchStart
          : sameRoom
            ? s.matchStart
            : null;
      const nextMatchEnd =
        matchEnd !== undefined
          ? matchEnd
          : sameRoom
            ? s.matchEnd
            : null;
      return {
        room: nextRoom,
        mySlot: resolvedSlot,
        myUserId: userId,
        matchStart: nextRoom.phase === 'lobby' ? null : nextMatchStart,
        matchEnd: nextRoom.phase === 'lobby' ? null : nextMatchEnd,
        exit: null,
      };
    }),
  applyRoomState: (next) =>
    set((s) => {
      if (!isNewer(s.room, next)) return {};
      const mySlot = s.myUserId ? findSlot(next, s.myUserId) : s.mySlot;
      const backToLobby = next.phase === 'lobby';
      return {
        room: next,
        mySlot,
        matchStart: backToLobby ? null : s.matchStart,
        matchEnd: backToLobby ? null : s.matchEnd,
      };
    }),
  applyMatchStart: (ms) =>
    set((s) => ({
      matchStart: ms,
      mySlot: ms.mySlot,
      matchEnd: null,
      myUserId: s.myUserId ?? s.room?.slots[ms.mySlot]?.player?.userId ?? null,
    })),
  applyMatchEnd: (end) => set({ matchEnd: end }),
  setSelectedHero: (heroId) => {
    saveHero(heroId);
    set({ selectedHero: heroId });
  },
  setConnection: (connection) => set({ connection }),
  setExit: (exit) => set({ exit }),
  reset: () => set({ ...initial }),
}));
