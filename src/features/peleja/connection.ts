import type { Socket } from 'socket.io-client';
import {
  PELEJA_NAMESPACE,
  PelejaEvents,
  type Ack,
  type PelejaChallenge,
  type PelejaEnd,
  type PelejaHand,
  type PelejaInput,
  type PelejaLive,
  type PelejaMove,
  type PelejaOp,
  type PelejaOutput,
  type PelejaParty,
} from '@/contracts';
import { createSocket } from '@/lib/socket';
import { duel } from './duel';
import { usePeleja } from './store';

const TIMEOUT_MS = 10_000;
let socket: Socket | null = null;

export async function call<K extends PelejaOp>(op: K, data: PelejaInput<K>): Promise<Ack<PelejaOutput<K>>> {
  if (!socket?.connected) return { ok: false, error: { code: 'INTERNAL', message: 'Sem conexão. Reconectando…' } };
  try {
    return (await socket.timeout(TIMEOUT_MS).emitWithAck(PelejaEvents.CALL, { op, data })) as Ack<PelejaOutput<K>>;
  } catch {
    return { ok: false, error: { code: 'INTERNAL', message: 'O servidor demorou a responder' } };
  }
}

/** Abre a conexão do jogo; devolve a função que fecha. Ao reconectar, volta direto para a partida aberta. */
export function connectPeleja(): () => void {
  const s = createSocket(PELEJA_NAMESPACE);
  socket = s;
  const store = usePeleja.getState();
  s.on('connect', () => {
    store.setLink('online');
    void store.hello();
  });
  s.on('disconnect', () => store.setLink('offline'));
  s.on('connect_error', (error: Error) => store.setLink(error.message === 'NICKNAME_REQUIRED' ? 'denied' : 'offline'));
  s.on(PelejaEvents.MATCH, (live: PelejaLive) => store.enter(live));
  s.on(PelejaEvents.MOVE, (m: PelejaMove) => duel.onMove(m));
  s.on(PelejaEvents.TICK, (b: { t: number; h: number }) => duel.onBeat(b.t, b.h));
  s.on(PelejaEvents.HAND, (h: PelejaHand) => duel.onHand(h));
  s.on(PelejaEvents.EMOTE, (e: { seat: number; id: number }) => duel.onEmote(e.seat, e.id));
  s.on(PelejaEvents.LINK, (l: { seat: number; online: boolean }) => duel.onLink(l.seat, l.online));
  s.on(PelejaEvents.QUIT, (q: { seat: number }) => duel.onQuit(q.seat));
  s.on(PelejaEvents.PARTY, (p: PelejaParty | null) => store.partyNews(p));
  s.on(PelejaEvents.END, (end: PelejaEnd) => store.finish(end));
  s.on(PelejaEvents.CHALLENGE, (c: PelejaChallenge) => store.challenged(c));
  s.on(PelejaEvents.ROOM, (r: { refused?: boolean; failed?: boolean }) => store.roomNews(r));
  s.on(PelejaEvents.CHANGED, () => store.friendsChanged());
  s.connect();
  return () => {
    s.removeAllListeners();
    s.disconnect();
    if (socket === s) socket = null;
  };
}
