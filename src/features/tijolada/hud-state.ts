import { TIJO_KNIFE, TIJO_WEAPONS, tijoHeldIndex, tijoUnpack, type TijoBody, type TijoFrameMessage, type TijoMatchPhase, type TijoWallet } from '@/contracts';

/** O que a tela mostra durante a partida, já arredondado: só redesenha quando muda. */
export interface Hud {
  phase: TijoMatchPhase;
  left: number;
  clock: number;
  overtime: boolean;
  score: [number, number];
  hp: number;
  armor: number;
  helmet: boolean;
  money: number;
  /** Segundos para renascer; 0 vivo. */
  dead: number;
  /** Segundos de compra que faltam; null = não dá para comprar agora. */
  buy: number | null;
  slot: number;
  held: number;
  /** null = faca ou granada. */
  ammo: number | null;
  reserve: number;
  reloading: boolean;
  primary: number;
  pistol: number;
  he: number;
  flash: number;
  smoke: number;
  /** [lugar, eliminações, mortes, vivo] */
  rows: [number, number, number, boolean][];
}

export function hudFrom(f: TijoFrameMessage, b: TijoBody = tijoUnpack(f.me.b)): Hud {
  const me = f.me;
  const held = tijoHeldIndex(b);
  const gun = held > TIJO_KNIFE;
  const open = f.phase === 'countdown' || f.phase === 'play';
  const free = me.dead > 0 || f.phase === 'countdown';
  return {
    phase: f.phase,
    left: Math.ceil(f.left),
    clock: Math.max(0, f.overtime ? Math.floor(f.clock) : Math.ceil(f.clock)),
    overtime: f.overtime,
    score: f.score,
    hp: Math.max(0, Math.ceil(me.hp)),
    armor: Math.ceil(me.armor),
    helmet: me.helmet,
    money: me.money,
    dead: Math.ceil(me.dead),
    buy: !open ? null : free ? Math.ceil(me.dead > 0 ? me.dead : f.left) : me.buy > 0 ? Math.ceil(me.buy) : null,
    slot: b.slot,
    held,
    ammo: gun ? (b.slot === 0 ? b.ammo0 : b.ammo1) : null,
    reserve: gun ? (b.slot === 0 ? b.res0 : b.res1) : 0,
    reloading: b.reload > 0,
    primary: b.primary,
    pistol: b.pistol,
    he: b.he,
    flash: b.flash,
    smoke: b.smoke,
    rows: f.p.map((p) => [p[0], p[9], p[10], (p[7] & 1) !== 0]),
  };
}

/** Carteira para a loja usar a mesma regra do servidor. */
export const walletOf = (f: TijoFrameMessage): TijoWallet => ({ body: tijoUnpack(f.me.b), money: f.me.money, armor: f.me.armor, helmet: f.me.helmet });

export const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const money = (n: number) => `$${n.toLocaleString('pt-BR')}`;
export const weaponName = (i: number) => (i === -2 ? 'Granada' : (TIJO_WEAPONS[i]?.name ?? '?'));
