import { create } from 'zustand';
import type { Quality } from './media/game';

const KEY = 'tijolada.settings';

export interface Settings {
  sensitivity: number;
  /** Só no toque: atira sozinho com o inimigo na mira. */
  autoFire: boolean;
  quality: Quality;
}
const DEFAULTS: Settings = { sensitivity: 1, autoFire: true, quality: 'auto' };

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      sensitivity: typeof raw.sensitivity === 'number' ? Math.min(3, Math.max(0.2, raw.sensitivity)) : 1,
      autoFire: raw.autoFire !== false,
      quality: raw.quality === 'low' || raw.quality === 'high' ? raw.quality : 'auto',
    };
  } catch {
    return DEFAULTS;
  }
}

/** Preferências deste aparelho. */
export const useSettings = create<Settings & { set(next: Partial<Settings>): void }>((set, get) => ({
  ...(typeof window === 'undefined' ? DEFAULTS : load()),
  set: (next) => {
    set(next);
    const { sensitivity, autoFire, quality } = get();
    try {
      localStorage.setItem(KEY, JSON.stringify({ sensitivity, autoFire, quality }));
    } catch {
      /* storage bloqueado */
    }
  },
}));
