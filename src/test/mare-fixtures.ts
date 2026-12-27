import type { MareMe, MareSnapshot, MareWorldInfo } from '@/contracts';

export const mareInfo = (extra: Partial<MareWorldInfo> = {}): MareWorldInfo => ({ code: 'MAREAA', name: 'Ilha Oficial', owner: null, official: true, isPublic: true, pvp: true, rate: 2, wipeDays: 30, wipeAt: 1_800_000_000_000, online: 3, ...extra });

export const mareMe = (extra: Partial<MareMe> = {}): MareMe => ({
  bag: Array.from({ length: 30 }, () => null),
  wear: { head: null, body: null, back: null },
  held: 0,
  learned: [],
  queue: [],
  box: null,
  bench: 0,
  stats: { hp: 100, food: 70, water: 70, temp: 24, bleed: 0, poison: 0, rad: 0 },
  dead: false,
  beds: [],
  team: null,
  invite: null,
  owner: null,
  ...extra,
});

export const mareSnapshot = (extra: Partial<MareSnapshot> = {}): MareSnapshot => ({
  info: mareInfo(),
  seed: 7,
  pid: 1,
  now: 10_000,
  clock: 600,
  body: { x: 0, y: 60, z: 0, vx: 0, vy: 0, vz: 0, ground: false, swim: false, stamina: 100 },
  yaw: 0,
  seq: 0,
  me: mareMe(),
  players: [
    { pid: 1, name: 'Ana', online: true, team: 0 },
    { pid: 2, name: 'Beto', online: true, team: 0 },
  ],
  frames: [],
  pieces: [],
  deploys: [],
  bags: [],
  gone: [],
  empty: [],
  ...extra,
});
