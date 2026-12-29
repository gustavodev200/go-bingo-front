import { create } from 'zustand';
import type { TijoRoomState, TijoSnapshot } from '@/contracts';

export type TijoConnection = 'connecting' | 'online' | 'reconnecting';

export interface TijoExit {
  reason: 'not_found' | 'full' | 'in_progress' | 'error' | 'left';
  message: string;
}

interface TijoStore {
  connection: TijoConnection;
  state: TijoRoomState | null;
  mySeat: number | null;
  /** Entrei com a partida andando: esta não vale moedas nem ranking para mim. */
  late: boolean;
  /** Who I am in this room; my seat is looked up by it on every state. */
  myUserId: string | null;
  exit: TijoExit | null;
  /** Highest announcement sequence handled; anything at or below it is a duplicate. */
  lastSeq: number;
  reset(): void;
  setConnection(connection: TijoConnection): void;
  setExit(exit: TijoExit | null): void;
  applySnapshot(snapshot: TijoSnapshot): void;
  applyState(state: TijoRoomState): void;
  /** true the first time a sequence number is seen. */
  accept(seq: number): boolean;
}

const initial = {
  connection: 'connecting' as TijoConnection,
  state: null,
  mySeat: null,
  late: false,
  myUserId: null,
  exit: null,
  lastSeq: 0,
};

function seatOf(state: TijoRoomState, userId: string | null): number | null {
  const i = state.seats.findIndex((s) => s !== null && s.userId === userId);
  return i < 0 ? null : i;
}

/** Older or repeated room states never replace a newer one (the version only grows). */
const newer = (current: TijoRoomState | null, next: TijoRoomState) => !current || current.code !== next.code || next.version > current.version;

/**
 * Estado da sala (lobby, resultado). Os quadros da partida chegam 30 vezes por segundo
 * e passam longe do React de propósito: vão direto para o jogo.
 */
export const useTijoladaStore = create<TijoStore>((set, get) => ({
  ...initial,
  reset: () => set({ ...initial }),
  setConnection: (connection) => set({ connection }),
  setExit: (exit) => set({ exit }),
  applySnapshot: ({ state, mySeat, late }) =>
    set((s) => ({
      state: newer(s.state, state) ? state : s.state,
      lastSeq: s.state && s.state.code !== state.code ? 0 : s.lastSeq,
      mySeat,
      late,
      myUserId: state.seats[mySeat]?.userId ?? s.myUserId,
    })),
  applyState: (state) =>
    set((s) => {
      if (!newer(s.state, state)) return {};
      return { state, mySeat: s.myUserId ? seatOf(state, s.myUserId) : s.mySeat, late: s.late && state.phase !== 'LOBBY' };
    }),
  accept: (seq) => {
    if (seq <= get().lastSeq) return false;
    set({ lastSeq: seq });
    return true;
  },
}));
