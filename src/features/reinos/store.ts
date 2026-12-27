import { toast } from 'sonner';
import { create } from 'zustand';
import type { ReinosBuildingType, ReinosChatChannel, ReinosChatMessage, ReinosInput, ReinosLiveBattle, ReinosNotice, ReinosOp, ReinosOpponent, ReinosOutput, ReinosReplay, ReinosSnapshot, ReinosVisit } from '@/contracts';
import { sfx } from './audio';
import { call } from './connection';

export type Panel = 'build' | 'army' | 'lab' | 'heroes' | 'clan' | 'war' | 'goals' | 'ranking' | 'friends' | 'shop' | 'notices' | 'history' | 'settings' | 'manual' | 'chat' | 'more' | 'profile';
export type View =
  | { kind: 'home' }
  | { kind: 'scout'; opponent: ReinosOpponent; warSlot?: number }
  | { kind: 'battle'; live: ReinosLiveBattle }
  | { kind: 'replay'; replay: ReinosReplay }
  | { kind: 'visit'; visit: ReinosVisit };
/** Construção sendo posicionada: nova (`id` null) ou mudando de lugar. */
export interface Placing {
  id: number | null;
  type: ReinosBuildingType;
  level: number;
  x: number;
  y: number;
}
type SnapOp = { [K in ReinosOp]: ReinosOutput<K> extends ReinosSnapshot ? (ReinosSnapshot extends ReinosOutput<K> ? K : never) : never }[ReinosOp];

interface ReinosStore {
  link: 'connecting' | 'online' | 'offline' | 'denied';
  snap: ReinosSnapshot | null;
  /** Relógio do servidor − relógio local. */
  skew: number;
  view: View;
  panel: Panel | null;
  selected: number | null;
  placing: Placing | null;
  chat: Record<ReinosChatChannel, ReinosChatMessage[]>;
  unreadChat: boolean;
  /** Muda quando algo do clã ou da guerra muda: os painéis recarregam. */
  clanTick: number;
  busy: boolean;
  setLink(link: ReinosStore['link']): void;
  setSnap(snap: ReinosSnapshot): void;
  refresh(): Promise<void>;
  /** Operação que devolve a vila: mostra erro, atualiza o estado e diz se deu certo. */
  act<K extends SnapOp>(op: K, data: ReinosInput<K>): Promise<boolean>;
  open(panel: Panel | null): void;
  show(view: View): void;
  select(id: number | null): void;
  place(placing: Placing | null): void;
  addChat(message: ReinosChatMessage): void;
  setChat(channel: ReinosChatChannel, messages: ReinosChatMessage[]): void;
  addNotice(notice: ReinosNotice): void;
  bumpClan(): void;
  reset(): void;
}

const initial = {
  link: 'connecting' as const,
  snap: null,
  skew: 0,
  view: { kind: 'home' } as View,
  panel: null,
  selected: null,
  placing: null,
  chat: { global: [], clan: [] },
  unreadChat: false,
  clanTick: 0,
  busy: false,
};

export const useReinos = create<ReinosStore>((set, get) => ({
  ...initial,
  setLink: (link) => set({ link }),
  setSnap: (snap) =>
    // Resposta atrasada nunca volta o relógio da vila.
    set((s) => (s.snap && snap.now < s.snap.now ? s : { snap, skew: snap.now - Date.now() })),
  async refresh() {
    const res = await call('load', {});
    if (res.ok) get().setSnap(res.data);
  },
  async act(op, data) {
    set({ busy: true });
    const res = await call(op, data);
    set({ busy: false });
    if (!res.ok) {
      sfx('error');
      toast.error(res.error.message);
      return false;
    }
    get().setSnap(res.data as ReinosSnapshot);
    return true;
  },
  open: (panel) => set({ panel, ...(panel ? { selected: null, placing: null } : {}), ...(panel === 'chat' ? { unreadChat: false } : {}) }),
  show: (view) => set({ view, panel: null, selected: null, placing: null }),
  select: (selected) => set({ selected }),
  place: (placing) => set({ placing, selected: null, ...(placing ? { panel: null } : {}) }),
  addChat: (m) =>
    set((s) => ({
      chat: { ...s.chat, [m.channel]: [...s.chat[m.channel].filter((o) => o.id !== m.id), m].slice(-80) },
      unreadChat: s.unreadChat || (s.panel !== 'chat' && m.channel === 'clan' && m.userId !== s.snap?.userId),
    })),
  setChat: (channel, messages) => set((s) => ({ chat: { ...s.chat, [channel]: messages } })),
  addNotice: (n) => {
    toast(n.text);
    if (n.kind === 'BUILD_DONE' || n.kind === 'RESEARCH_DONE') sfx('done');
    set((s) => (s.snap ? { snap: { ...s.snap, unread: s.snap.unread + 1 } } : s));
  },
  bumpClan: () => set((s) => ({ clanTick: s.clanTick + 1 })),
  reset: () => set(initial),
}));

/** Agora, no relógio do servidor. */
export const serverNow = () => Date.now() + useReinos.getState().skew;
