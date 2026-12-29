'use client';

import { useEffect, useMemo } from 'react';
import type { Socket } from 'socket.io-client';
import { toast } from 'sonner';
import {
  BRAWL_NAMESPACE,
  BrawlClientEvents,
  BrawlServerEvents,
  type Ack,
  type BrawlCreatePayload,
  type BrawlEvent,
  type BrawlHeroId,
  type BrawlInput,
  type BrawlJoined,
  type BrawlMatchEnd,
  type BrawlMatchStart,
  type BrawlMode,
  type BrawlRemovedReason,
  type BrawlRoomState,
  type BrawlSettingsPayload,
  type BrawlSnapshot,
  type BrawlTeamSize,
  type ErrorCode,
} from '@/contracts';
import { createSocket } from '@/lib/socket';
import type { ArenaBrawlBus } from './bus';
import { useArenaBrawlStore, type ArenaExit } from './store';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Listener = (...args: any[]) => void;

const ACK_TIMEOUT_MS = 5_000;
const CONNECT_TIMEOUT_MS = 8_000;

let shared: Socket | null = null;
/** Última sala que o servidor disse ser a minha, mesmo sem nenhuma tela de sala aberta. */
let seat: BrawlRoomState | null = null;
/** `match_start` da partida em curso em `seat`: o servidor só o manda ao conectar e ao começar. */
let seatMatch: BrawlMatchStart | null = null;

/**
 * A fila pública pode começar a partida enquanto a tela troca do hub para a sala, quando nenhum
 * componente está ouvindo. O que chegar nesse intervalo fica no store e a sala o encontra ao montar.
 */
function keepStoreInSync(socket: Socket): void {
  socket.on(BrawlServerEvents.ROOM_STATE, (room: BrawlRoomState) => {
    if (seat?.code !== room.code || room.phase === 'lobby') seatMatch = null;
    seat = room;
    const store = useArenaBrawlStore.getState();
    if (store.room?.code === room.code) store.applyRoomState(room);
  });
  socket.on(BrawlServerEvents.MATCH_START, (ms: BrawlMatchStart) => {
    seatMatch = ms;
    const store = useArenaBrawlStore.getState();
    if (store.room) store.applyMatchStart(ms);
  });
}

/** Socket singleton para todo o Arena Brawl (hub -> lobby -> arena). */
export function arenaBrawlSocket(): Socket {
  if (!shared) {
    shared = createSocket(BRAWL_NAMESPACE);
    keepStoreInSync(shared);
  }
  return shared;
}

/** Utilitário para testes resetarem o socket singleton. */
export function resetArenaBrawlSocket(next: Socket | null = null): void {
  shared = next;
  seat = null;
  seatMatch = null;
  if (next) keepStoreInSync(next);
}

export async function emitBrawl<R>(
  socket: Socket,
  event: string,
  payload: object = {},
): Promise<Ack<R>> {
  try {
    return (await socket.timeout(ACK_TIMEOUT_MS).emitWithAck(event, payload)) as Ack<R>;
  } catch {
    return { ok: false, error: { code: 'INTERNAL', message: 'Sem resposta do servidor' } };
  }
}

function ensureConnected(socket: Socket): Promise<boolean> {
  if (socket.connected) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      clearTimeout(timer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
      resolve(ok);
    };
    const onConnect = () => done(true);
    const onError = () => done(false);
    const timer = setTimeout(() => done(false), CONNECT_TIMEOUT_MS);
    socket.on('connect', onConnect);
    socket.on('connect_error', onError);
    socket.connect();
  });
}

/**
 * Executa create/join capturando eventos antecipados (`match_start` / `room_state`)
 * que podem chegar antes do ack em filas públicas que acabaram de encher.
 */
async function enterWithBuffer(
  event: string,
  payload: object,
): Promise<Ack<BrawlJoined>> {
  const socket = arenaBrawlSocket();
  if (!(await ensureConnected(socket))) {
    return { ok: false, error: { code: 'INTERNAL', message: 'Sem conexão com o servidor' } };
  }

  let earlyMatchStart: BrawlMatchStart | null = null;
  let earlyRoomState: BrawlRoomState | null = null;

  const onEarlyMatchStart = (ms: BrawlMatchStart) => {
    earlyMatchStart = ms;
  };
  const onEarlyRoomState = (room: BrawlRoomState) => {
    if (!earlyRoomState || room.version >= earlyRoomState.version) {
      earlyRoomState = room;
    }
  };

  socket.on(BrawlServerEvents.MATCH_START, onEarlyMatchStart);
  socket.on(BrawlServerEvents.ROOM_STATE, onEarlyRoomState);
  try {
    const res = await emitBrawl<BrawlJoined>(socket, event, payload);
    if (res.ok) {
      const store = useArenaBrawlStore.getState();
      const latestRoom =
        earlyRoomState &&
        (earlyRoomState as BrawlRoomState).code === res.data.room.code &&
        (earlyRoomState as BrawlRoomState).version > res.data.room.version
          ? (earlyRoomState as BrawlRoomState)
          : res.data.room;
      store.applyJoined({
        room: latestRoom,
        mySlot: res.data.mySlot,
        matchStart: earlyMatchStart ?? (seat?.code === latestRoom.code ? seatMatch : null),
      });
    }
    return res;
  } finally {
    socket.off(BrawlServerEvents.MATCH_START, onEarlyMatchStart);
    socket.off(BrawlServerEvents.ROOM_STATE, onEarlyRoomState);
  }
}

/**
 * Entrada pelo hub. Quem voltou ao menu sem sair ainda tem lugar na sala antiga e o servidor recusa
 * outra: com a partida rolando, volta para ela; senão, sai e tenta de novo.
 */
async function enterFromHub(event: string, payload: object): Promise<Ack<BrawlJoined>> {
  const res = await enterWithBuffer(event, payload);
  if (res.ok || res.error.code !== 'INVALID_STATE' || !seat) return res;
  if (seat.phase === 'playing') {
    toast.info('Você ainda está nesta partida');
    return enterWithBuffer(BrawlClientEvents.JOIN_ROOM, {
      roomCode: seat.code,
      heroId: useArenaBrawlStore.getState().selectedHero,
    });
  }
  await emitBrawl<null>(arenaBrawlSocket(), BrawlClientEvents.LEAVE_ROOM);
  return enterWithBuffer(event, payload);
}

export function createArenaRoom(payload: BrawlCreatePayload): Promise<Ack<BrawlJoined>> {
  return enterFromHub(BrawlClientEvents.CREATE_ROOM, payload);
}

export function joinPublicArena(
  mode: BrawlMode,
  teamSize: BrawlTeamSize,
  heroId: BrawlHeroId,
): Promise<Ack<BrawlJoined>> {
  return enterFromHub(BrawlClientEvents.JOIN_ROOM, { mode, teamSize, heroId });
}

export function joinArenaByCode(
  roomCode: string,
  heroId: BrawlHeroId,
): Promise<Ack<BrawlJoined>> {
  return enterFromHub(BrawlClientEvents.JOIN_ROOM, { roomCode, heroId });
}

const EXIT_BY_CODE: Partial<Record<ErrorCode, ArenaExit['reason']>> = {
  NOT_FOUND: 'not_found',
  ROOM_FULL: 'full',
  GAME_IN_PROGRESS: 'in_progress',
};

const REMOVED_EXIT: Record<BrawlRemovedReason, ArenaExit> = {
  left: { reason: 'left', message: 'Você saiu da sala' },
  expired: { reason: 'expired', message: 'Sua conexão expirou' },
  no_rematch: { reason: 'no_rematch', message: 'A sala voltou à fila sem você' },
};

export interface ArenaBrawlActions {
  leave(): Promise<boolean>;
  selectHero(heroId: BrawlHeroId): Promise<boolean>;
  switchTeam(team: 0 | 1, slotIndex?: number): Promise<boolean>;
  toggleBot(slotIndex: number, enabled: boolean): Promise<boolean>;
  updateSettings(payload: BrawlSettingsPayload): Promise<boolean>;
  startMatch(): Promise<boolean>;
  requestRematch(): Promise<boolean>;
  sendInput(input: BrawlInput): void;
}

export function useArenaBrawlRoom(code: string, bus: ArenaBrawlBus): ArenaBrawlActions {
  useEffect(() => {
    let active = true;
    const socket = arenaBrawlSocket();
    const bound: [string, Listener][] = [];
    const on = (event: string, fn: Listener) => {
      socket.on(event, fn);
      bound.push([event, fn]);
    };

    const store = useArenaBrawlStore.getState();
    store.setExit(null);

    if (store.room?.code === code && store.matchStart) {
      bus.startMatch(store.matchStart);
    }

    const joinRoom = () => {
      const current = useArenaBrawlStore.getState();
      if (current.exit) return;
      void enterWithBuffer(BrawlClientEvents.JOIN_ROOM, {
        roomCode: code,
        heroId: current.selectedHero,
      }).then((res) => {
        if (!active || useArenaBrawlStore.getState().exit) return;
        const s = useArenaBrawlStore.getState();
        if (res.ok) {
          s.setConnection('online');
          const after = useArenaBrawlStore.getState();
          if (after.matchStart && bus.matchStart !== after.matchStart) {
            bus.startMatch(after.matchStart);
          }
        } else {
          s.setExit({
            reason: EXIT_BY_CODE[res.error.code] ?? 'error',
            message: res.error.message,
          });
        }
      });
    };

    on(BrawlServerEvents.ROOM_STATE, (room: BrawlRoomState) => {
      if (room.code !== code) return;
      useArenaBrawlStore.getState().applyRoomState(room);
    });

    on(BrawlServerEvents.MATCH_START, (ms: BrawlMatchStart) => {
      useArenaBrawlStore.getState().applyMatchStart(ms);
      bus.startMatch(ms);
    });

    on(BrawlServerEvents.SNAPSHOT, (snap: BrawlSnapshot) => {
      bus.pushSnapshot(snap);
    });

    on(BrawlServerEvents.EVENT, (ev: BrawlEvent) => {
      bus.pushEvent(ev);
    });

    on(BrawlServerEvents.MATCH_END, (end: BrawlMatchEnd) => {
      useArenaBrawlStore.getState().applyMatchEnd(end);
    });

    on(BrawlServerEvents.REMOVED, (payload: { code: string; reason: BrawlRemovedReason }) => {
      if (payload.code !== code) return;
      const exit = REMOVED_EXIT[payload.reason] ?? REMOVED_EXIT.left;
      useArenaBrawlStore.getState().setExit(exit);
    });

    on(BrawlServerEvents.ERROR, (err: { code?: string; message?: string }) => {
      if (err?.message) toast.error(err.message);
    });

    on('connect', () => {
      useArenaBrawlStore.getState().setConnection('online');
      const current = useArenaBrawlStore.getState();
      if (!current.exit) {
        joinRoom();
      }
    });

    on('disconnect', () => {
      if (!useArenaBrawlStore.getState().exit) {
        useArenaBrawlStore.getState().setConnection('reconnecting');
      }
    });

    on('connect_error', (error: Error) => {
      if (error.message === 'UNAUTHENTICATED') {
        useArenaBrawlStore.getState().setExit({
          reason: 'error',
          message: 'Sua sessão expirou. Entre de novo.',
        });
      } else {
        useArenaBrawlStore.getState().setConnection('reconnecting');
      }
    });

    const latestState = useArenaBrawlStore.getState();
    if (socket.connected) {
      latestState.setConnection('online');
      if (latestState.room?.code !== code) {
        joinRoom();
      }
    } else {
      latestState.setConnection('connecting');
      socket.connect();
    }

    return () => {
      active = false;
      for (const [event, fn] of bound) socket.off(event, fn);
      socket.disconnect();
    };
  }, [code, bus]);

  return useMemo<ArenaBrawlActions>(() => {
    const call = async (event: string, payload: object = {}): Promise<boolean> => {
      const res = await emitBrawl<null>(arenaBrawlSocket(), event, payload);
      if (!res.ok) toast.error(res.error.message);
      return res.ok;
    };
    return {
      leave: async () => {
        const res = await emitBrawl<null>(arenaBrawlSocket(), BrawlClientEvents.LEAVE_ROOM, {});
        useArenaBrawlStore.getState().setExit({ reason: 'left', message: 'Você saiu da sala' });
        if (!res.ok && res.error.code !== 'NOT_FOUND') {
          toast.error(res.error.message);
        }
        return res.ok;
      },
      selectHero: (heroId) => {
        useArenaBrawlStore.getState().setSelectedHero(heroId);
        return call(BrawlClientEvents.SELECT_HERO, { heroId });
      },
      switchTeam: (team, slotIndex) =>
        call(
          BrawlClientEvents.SWITCH_TEAM,
          slotIndex === undefined ? { team } : { team, slotIndex },
        ),
      toggleBot: (slotIndex, enabled) => call(BrawlClientEvents.TOGGLE_BOT, { slotIndex, enabled }),
      updateSettings: (payload) => call(BrawlClientEvents.UPDATE_SETTINGS, payload),
      startMatch: () => call(BrawlClientEvents.START_MATCH, {}),
      requestRematch: () => call(BrawlClientEvents.REQUEST_REMATCH, {}),
      sendInput: (input) => {
        const socket = arenaBrawlSocket();
        if (socket.connected) socket.emit(BrawlClientEvents.INPUT, input);
      },
    };
  }, []);
}
