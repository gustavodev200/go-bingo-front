import { create } from 'zustand';
import type { MareChatMsg, MareMe, MarePieceKind, MarePlayerInfo, MareSnapshot, MareWorldInfo } from '@/contracts';
import type { Focus } from './world';

export type MareConnection = 'connecting' | 'online' | 'reconnecting';
export type Panel = 'bag' | 'craft' | 'tech' | 'map' | 'team' | 'settings' | 'trade' | 'garden' | 'study' | 'hammer' | 'chat';
export type HammerMode = MarePieceKind | 'upgrade1' | 'upgrade2' | 'upgrade3' | 'repair' | 'demolish';

export interface MareSettings {
  sensitivity: number;
  volume: number;
  quality: 'auto' | 'low' | 'medium' | 'high';
  invertY: boolean;
}

export interface ChatLine extends MareChatMsg {
  key: number;
  at: number;
}
export interface Gain {
  key: number;
  item: string;
  n: number;
}

interface MareStore {
  connection: MareConnection;
  exit: string | null;
  info: MareWorldInfo | null;
  pid: number;
  me: MareMe | null;
  players: Map<number, MarePlayerInfo>;
  chat: ChatLine[];
  gains: Gain[];
  dead: { by: string; until: number } | null;
  panel: Panel | null;
  /** Deployable the open panel is about (planter). */
  target: number;
  focus: Focus | null;
  hammer: HammerMode;
  turn: number;
  settings: MareSettings;
  /** Item id → picture made from its model. */
  pictures: Record<string, string>;
  reset(): void;
  joined(s: MareSnapshot): void;
  patchMe(part: Partial<MareMe>): void;
  applyPlayers(list: MarePlayerInfo[]): void;
  say(msg: MareChatMsg): void;
  gain(item: string, n: number): void;
  open(panel: Panel | null, target?: number): void;
  setSettings(s: Partial<MareSettings>): void;
}

const KEY = 'mare:settings';
const DEFAULTS: MareSettings = { sensitivity: 1, volume: 0.7, quality: 'auto', invertY: false };

export function loadSettings(): MareSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<MareSettings>;
    return {
      sensitivity: typeof saved.sensitivity === 'number' ? Math.min(3, Math.max(0.2, saved.sensitivity)) : 1,
      volume: typeof saved.volume === 'number' ? Math.min(1, Math.max(0, saved.volume)) : 0.7,
      quality: saved.quality && ['auto', 'low', 'medium', 'high'].includes(saved.quality) ? saved.quality : 'auto',
      invertY: saved.invertY === true,
    };
  } catch {
    return DEFAULTS;
  }
}

let key = 0;
const initial = {
  connection: 'connecting' as MareConnection,
  exit: null,
  info: null,
  pid: 0,
  me: null,
  players: new Map<number, MarePlayerInfo>(),
  chat: [] as ChatLine[],
  gains: [] as Gain[],
  dead: null,
  panel: null,
  target: 0,
  focus: null,
  hammer: 'foundation' as HammerMode,
  turn: 0,
};

/** Interface state only: positions and frames never pass through here. */
export const useMareStore = create<MareStore>((set, get) => ({
  ...initial,
  settings: DEFAULTS,
  pictures: {},
  reset: () => set({ ...initial, players: new Map(), settings: loadSettings() }),
  joined: (s) =>
    set({
      connection: 'online',
      info: s.info,
      pid: s.pid,
      me: s.me,
      players: new Map(s.players.map((p) => [p.pid, p])),
      dead: s.me.dead ? { by: 'a ilha', until: Date.now() } : null,
      panel: null,
      focus: null,
    }),
  patchMe: (part) =>
    set((s) => {
      if (!s.me) return {};
      const me = { ...s.me, ...part };
      // The server opened a container (or closed it): the backpack follows.
      const panel = part.box ? 'bag' : part.box === null && s.me.box && s.panel === 'bag' ? null : s.panel;
      return { me, panel: me.dead ? null : panel, dead: part.dead === false ? null : s.dead };
    }),
  applyPlayers: (list) =>
    set((s) => {
      const players = new Map(s.players);
      for (const p of list) players.set(p.pid, p);
      return { players };
    }),
  say: (msg) => set((s) => ({ chat: [...s.chat, { ...msg, key: ++key, at: Date.now() }].slice(-60) })),
  gain: (item, n) => {
    const { gains } = get();
    const last = gains.find((g) => g.item === item);
    const id = ++key;
    set({ gains: [...gains.filter((g) => g !== last), { key: id, item, n: n + (last?.n ?? 0) }].slice(-5) });
    setTimeout(() => set((s) => ({ gains: s.gains.filter((g) => g.key !== id) })), 2600);
  },
  open: (panel, target = 0) => set({ panel, target }),
  setSettings: (part) => {
    const settings = { ...get().settings, ...part };
    set({ settings });
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      // Private mode: the choice lasts until the page closes.
    }
  },
}));
