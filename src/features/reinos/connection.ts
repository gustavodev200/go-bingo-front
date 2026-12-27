import type { Socket } from 'socket.io-client';
import { REINOS_NAMESPACE, ReinosEvents, type Ack, type ReinosChatMessage, type ReinosInput, type ReinosNotice, type ReinosOp, type ReinosOutput } from '@/contracts';
import { createSocket } from '@/lib/socket';
import { useReinos } from './store';

const TIMEOUT_MS = 12_000;
let socket: Socket | null = null;

export async function call<K extends ReinosOp>(op: K, data: ReinosInput<K>): Promise<Ack<ReinosOutput<K>>> {
  if (!socket?.connected) return { ok: false, error: { code: 'INTERNAL', message: 'Sem conexão com a mata. Reconectando…' } };
  try {
    return (await socket.timeout(TIMEOUT_MS).emitWithAck(ReinosEvents.CALL, { op, data })) as Ack<ReinosOutput<K>>;
  } catch {
    return { ok: false, error: { code: 'INTERNAL', message: 'O servidor demorou a responder' } };
  }
}

/** Abre a conexão do jogo; devolve a função que fecha. Reconecta sozinha e recarrega a vila. */
export function connectReinos(): () => void {
  const s = createSocket(REINOS_NAMESPACE);
  socket = s;
  const { setLink, refresh, addChat, addNotice, bumpClan } = useReinos.getState();
  s.on('connect', () => {
    setLink('online');
    void refresh();
  });
  s.on('disconnect', () => setLink('offline'));
  s.on('connect_error', (error: Error) => setLink(error.message === 'NICKNAME_REQUIRED' ? 'denied' : 'offline'));
  s.on(ReinosEvents.CHAT, (m: ReinosChatMessage) => addChat(m));
  s.on(ReinosEvents.NOTICE, (n: ReinosNotice) => addNotice(n));
  s.on(ReinosEvents.VILLAGE, () => void refresh());
  s.on(ReinosEvents.CLAN, () => bumpClan());
  s.connect();
  return () => {
    s.removeAllListeners();
    s.disconnect();
    if (socket === s) socket = null;
  };
}
