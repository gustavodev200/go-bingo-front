import { toast } from 'sonner';
import { create } from 'zustand';
import type { PelejaChallenge, PelejaEnd, PelejaInput, PelejaLive, PelejaLoot, PelejaMe, PelejaOp, PelejaOutput, PelejaPack, PelejaParty } from '@/contracts';
import { sfx } from './audio';
import { call } from './connection';
import { duel } from './duel';

export type Panel = 'deck' | 'shop' | 'ranking' | 'friends' | 'manual' | 'settings' | 'history';
type MeOp = { [K in PelejaOp]: PelejaOutput<K> extends PelejaMe ? K : never }[PelejaOp];
/** Esperando rival: fila ranqueada, sala por código ou resposta de um amigo. */
export type Waiting = { kind: 'queue' | 'duo'; since: number } | { kind: 'room'; code: string } | { kind: 'challenge'; name: string } | null;

interface PelejaStore {
  link: 'connecting' | 'online' | 'offline' | 'denied';
  me: PelejaMe | null;
  live: PelejaLive | null;
  end: PelejaEnd | null;
  panel: Panel | null;
  waiting: Waiting;
  /** Equipe das duplas em que estou. */
  party: PelejaParty | null;
  challenge: PelejaChallenge | null;
  loot: { pack: PelejaPack; loot: PelejaLoot } | null;
  /** Muda quando a lista de amigos precisa recarregar. */
  friendsTick: number;
  busy: boolean;
  setLink(link: PelejaStore['link']): void;
  hello(): Promise<void>;
  /** Operação que devolve o jogador: mostra o erro e atualiza tudo. */
  act<K extends MeOp>(op: K, data: PelejaInput<K>): Promise<boolean>;
  openPack(pack: PelejaPack): Promise<void>;
  closeLoot(): void;
  /** Operação simples: só interessa se deu certo. */
  run<K extends PelejaOp>(op: K, data: PelejaInput<K>): Promise<PelejaOutput<K> | undefined>;
  open(panel: Panel | null): void;
  wait(waiting: Waiting): void;
  cancelWait(): void;
  enter(live: PelejaLive): void;
  finish(end: PelejaEnd): void;
  closeEnd(): void;
  challenged(c: PelejaChallenge): void;
  answer(accept: boolean): Promise<void>;
  roomNews(r: { refused?: boolean; failed?: boolean }): void;
  partyNews(party: PelejaParty | null): void;
  friendsChanged(): void;
  reset(): void;
}

const initial = {
  link: 'connecting' as const,
  me: null,
  live: null,
  end: null,
  panel: null,
  waiting: null,
  party: null,
  challenge: null,
  loot: null,
  friendsTick: 0,
  busy: false,
};
const fail = (message: string) => {
  sfx('error');
  toast.error(message);
};

export const usePeleja = create<PelejaStore>((set, get) => ({
  ...initial,
  setLink: (link) => set({ link }),
  async hello() {
    const res = await call('hello', {});
    if (!res.ok) return;
    const { me, live, queued, room, party } = res.data;
    const before = get().live;
    set({ me, party });
    if (live) {
      if (before?.id === live.id) duel.resync(live);
      else get().enter(live);
      return;
    }
    if (before && !get().end) {
      // Terminou enquanto a conexão estava fora (ou o servidor reiniciou).
      set({ live: null });
      toast('A peleja terminou enquanto você estava fora. Veja no histórico.');
    }
    const w = get().waiting;
    if (w && !queued && !room) set({ waiting: null });
    // Voltou de uma queda no meio da busca em dupla.
    if (!w && queued === 'duo' && !party) set({ waiting: { kind: 'duo', since: Date.now() } });
  },
  async act(op, data) {
    if (get().busy) return false;
    set({ busy: true });
    const res = await call(op, data);
    set({ busy: false });
    if (!res.ok) {
      fail(res.error.message);
      return false;
    }
    set({ me: res.data as PelejaMe });
    return true;
  },
  async openPack(pack) {
    if (get().busy) return;
    set({ busy: true });
    const res = await call('open', { pack });
    set({ busy: false });
    if (!res.ok) return fail(res.error.message);
    sfx('open');
    set({ me: res.data.me, loot: { pack, loot: res.data.loot } });
  },
  closeLoot: () => set({ loot: null }),
  async run(op, data) {
    const res = await call(op, data);
    if (res.ok) return res.data;
    fail(res.error.message);
    return undefined;
  },
  open: (panel) => {
    sfx('tap');
    set({ panel });
  },
  wait: (waiting) => set({ waiting }),
  cancelWait() {
    set({ waiting: null });
    void call('leave', {});
  },
  enter: (live) => set({ live, end: null, panel: null, waiting: null, challenge: null, loot: null }),
  finish(end) {
    if (get().live?.id !== end.id) return void get().hello();
    set({ end });
    void get().hello();
  },
  closeEnd: () => set({ live: null, end: null }),
  challenged: (challenge) => {
    if (get().live) return;
    sfx('yard');
    set({ challenge });
  },
  async answer(accept) {
    const c = get().challenge;
    set({ challenge: null });
    if (c) await get().run('challenge_answer', { from: c.from, accept });
  },
  roomNews(r) {
    set({ waiting: null });
    toast(r.refused ? 'Seu amigo não pode jogar agora' : 'Não deu para abrir a peleja. Tente de novo');
  },
  partyNews(party) {
    const before = get().party;
    if (before && !party) toast('A equipe foi desfeita');
    if (before && party && party.members.length > before.members.length) sfx('yard');
    set({ party, ...(party && !before ? { panel: null, waiting: null } : {}) });
  },
  friendsChanged() {
    set((s) => ({ friendsTick: s.friendsTick + 1 }));
    void get().hello();
  },
  reset: () => set({ ...initial }),
}));
