import { Heart, Shield, ShieldPlus, ShoppingCart, Skull } from 'lucide-react';
import { TIJO_GRENADES, TIJO_SEAT_COLORS, TIJO_TEAMS, TIJO_WEAPONS, tijoTeamOf, type TijoMode, type TijoRoomState } from '@/contracts';
import { cn } from '@/lib/utils';
import { GunIcon, heldId } from './gun-icon';
import { clockText, money, weaponName, type Hud } from './hud-state';

export const seatColor = (seat: number, mode: TijoMode) => (mode === 'team' ? TIJO_TEAMS[tijoTeamOf(seat)].color : TIJO_SEAT_COLORS[seat]);
const chip = 'rounded-md border border-white/15 bg-slate-950/65';

export interface FeedItem {
  id: number;
  killer: number;
  victim: number;
  assist: number | null;
  weapon: number;
  head: boolean;
}

/** Placar do alto: times, ou eu contra o líder. */
export function ScoreBar({ hud, mode, mySeat, limit }: { hud: Hud; mode: TijoMode; mySeat: number; limit: number }) {
  const mine = hud.rows.find((r) => r[0] === mySeat)?.[1] ?? 0;
  const best = Math.max(0, ...hud.rows.filter((r) => r[0] !== mySeat).map((r) => r[1]));
  const [a, b] = mode === 'team' ? hud.score : [mine, best];
  const side = (n: number, color: string, label: string) => (
    <span className="grid min-w-11 place-items-center px-2 text-xl font-black tabular-nums" style={{ background: color }} aria-label={`${label}: ${n}`}>
      {n}
    </span>
  );
  return (
    <div role="group" aria-label="Placar" className="flex flex-col items-center gap-0.5">
      <div className="flex items-stretch overflow-hidden rounded-md border-2 border-slate-950/80">
        {side(a, mode === 'team' ? TIJO_TEAMS[0].dark : '#14532d', mode === 'team' ? TIJO_TEAMS[0].name : 'Você')}
        <span role="timer" aria-label={hud.overtime ? 'Prorrogação' : 'Tempo restante'} className={cn('grid min-w-16 place-items-center px-2 text-lg font-black tabular-nums', hud.overtime ? 'bg-amber-400 text-slate-950' : hud.clock <= 10 ? 'bg-red-600' : 'bg-slate-950/80')}>
          {hud.overtime ? `+${clockText(hud.clock)}` : clockText(hud.clock)}
        </span>
        {side(b, mode === 'team' ? TIJO_TEAMS[1].dark : '#3f3f46', mode === 'team' ? TIJO_TEAMS[1].name : 'Melhor rival')}
      </div>
      {limit > 0 && <span className="text-[11px] font-bold text-white/80 [text-shadow:0_1px_2px_#000]">até {limit}</span>}
    </div>
  );
}

export function KillFeed({ items, state, mySeat }: { items: FeedItem[]; state: TijoRoomState; mySeat: number }) {
  const name = (seat: number) => (
    <b className="max-w-24 truncate" style={{ color: seatColor(seat, state.rules.mode) }}>
      {state.seats[seat]?.nickname ?? '?'}
    </b>
  );
  return (
    <ul aria-label="Eliminações" className="flex flex-col items-end gap-1 text-xs">
      {items.map((k) => (
        <li key={k.id} className={cn(chip, 'flex max-w-full items-center gap-1.5 px-2 py-0.5', (k.killer === mySeat || k.victim === mySeat) && 'border-amber-300 bg-slate-950/85')}>
          {k.killer !== k.victim && name(k.killer)}
          {k.assist !== null && (
            <>
              <span>+</span>
              {name(k.assist)}
            </>
          )}
          <GunIcon id={heldId(k.weapon)} className="h-3.5 w-9" />
          <span className="sr-only">com {weaponName(k.weapon)}</span>
          {k.head && <Skull aria-label="na cabeça" className="size-3.5 text-amber-300" />}
          {name(k.victim)}
        </li>
      ))}
    </ul>
  );
}

export function Vitals({ hud, className }: { hud: Hud; className?: string }) {
  return (
    <div className={cn('flex items-end gap-1.5', className)}>
      <span aria-label={`Vida ${hud.hp}`} className={cn(chip, 'flex items-center gap-1 px-2 py-1 text-xl font-black tabular-nums', hud.hp <= 30 && 'border-red-400 bg-red-700/80')}>
        <Heart aria-hidden className="size-4 fill-red-500 text-red-500" />
        {hud.hp}
      </span>
      {hud.armor > 0 && (
        <span aria-label={`Colete ${hud.armor}${hud.helmet ? ', com capacete' : ''}`} className={cn(chip, 'flex items-center gap-1 px-2 py-1 text-xl font-black tabular-nums')}>
          {hud.helmet ? <ShieldPlus aria-hidden className="size-4 text-sky-300" /> : <Shield aria-hidden className="size-4 text-sky-300" />}
          {hud.armor}
        </span>
      )}
      <span aria-label={`Dinheiro ${hud.money}`} className={cn(chip, 'px-2 py-1.5 text-sm font-black text-emerald-300 tabular-nums')}>
        {money(hud.money)}
      </span>
    </div>
  );
}

export function Ammo({ hud, className }: { hud: Hud; className?: string }) {
  const low = hud.ammo !== null && hud.ammo <= Math.ceil((TIJO_WEAPONS[hud.held]?.mag ?? 0) * 0.25);
  return (
    <div className={cn(chip, 'flex items-center gap-2 px-2.5 py-1', className)}>
      <GunIcon id={heldId(hud.held)} className="h-6 w-14" />
      {hud.ammo !== null && (
        <span aria-label={`${hud.ammo} balas, ${hud.reserve} de reserva`} className="text-xl font-black tabular-nums">
          <span className={cn(low && 'text-red-400')}>{hud.reloading ? '…' : hud.ammo}</span>
          <span className="text-sm text-white/65"> / {hud.reserve}</span>
        </span>
      )}
    </div>
  );
}

/** O que está na mochila. Toque (ou tecla 1 a 6) para sacar. */
export function Slots({ hud, onPick, vertical }: { hud: Hud; onPick(slot: number): void; vertical?: boolean }) {
  const items: [number, string][] = [
    ...(hud.primary >= 0 ? [[0, heldId(hud.primary)] as [number, string]] : []),
    [1, heldId(hud.pistol)],
    [2, 'faca'],
    ...TIJO_GRENADES.flatMap((g, i) => (hud[g] ? [[3 + i, g] as [number, string]] : [])),
  ];
  return (
    <div className={cn('flex gap-1', vertical ? 'flex-col items-end' : 'flex-row')}>
      {items.map(([slot, id]) => (
        <button
          key={slot}
          type="button"
          aria-label={`Sacar ${id === 'he' ? 'granada' : id === 'flash' ? 'clarão' : id === 'smoke' ? 'fumaça' : weaponName(TIJO_WEAPONS.findIndex((w) => w.id === id))}`}
          aria-pressed={hud.slot === slot}
          onPointerDown={(e) => {
            e.preventDefault();
            onPick(slot);
          }}
          className={cn(chip, 'pointer-events-auto relative grid h-10 touch-none place-items-center', slot < 2 ? 'w-16' : 'w-11', hud.slot === slot && 'border-amber-300 bg-amber-400/35')}
        >
          <GunIcon id={id} className="h-6 w-[80%]" />
          {!vertical && <span className="absolute top-0 left-1 text-[10px] font-bold text-white/65">{slot + 1}</span>}
        </button>
      ))}
    </div>
  );
}

export function BuyPrompt({ hud, touch, onOpen }: { hud: Hud; touch: boolean; onOpen(): void }) {
  if (hud.buy === null) return null;
  return (
    <button type="button" onClick={onOpen} className="pointer-events-auto flex min-h-11 items-center gap-2 rounded-md border-2 border-slate-950 bg-emerald-400 px-3 text-sm font-black text-slate-950">
      <ShoppingCart aria-hidden className="size-4" />
      Comprar{touch ? '' : ' (B)'}
      <span className="tabular-nums">{hud.buy}s</span>
    </button>
  );
}

/** Tabela da partida (Tab no teclado). */
export function Scoreboard({ hud, state, mySeat }: { hud: Hud; state: TijoRoomState; mySeat: number }) {
  const { mode } = state.rules;
  const sorted = [...hud.rows].sort((a, b) => b[1] - a[1] || a[2] - b[2]);
  const groups = mode === 'team' ? [sorted.filter((r) => tijoTeamOf(r[0]) === 0), sorted.filter((r) => tijoTeamOf(r[0]) === 1)] : [sorted];
  return (
    <div className={cn('grid w-full gap-x-6 gap-y-2 rounded-xl border border-white/20 bg-slate-950/90 p-3', mode === 'team' ? 'max-w-2xl landscape:grid-cols-2' : 'max-w-md')}>
      {groups.map((rows, i) => (
        <table key={i} className="w-full text-sm">
          <caption className="pb-1 text-left font-black" style={{ color: mode === 'team' ? TIJO_TEAMS[i].color : undefined }}>
            {mode === 'team' ? `${TIJO_TEAMS[i].name} · ${hud.score[i]}` : 'Todos contra todos'}
          </caption>
          <thead className="text-left text-xs text-white/60">
            <tr>
              <th className="font-semibold">Jogador</th>
              <th className="w-10 text-right font-semibold">Elim.</th>
              <th className="w-12 text-right font-semibold">Mortes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([seat, kills, deaths, alive]) => (
              <tr key={seat} className={cn('border-t border-white/10', seat === mySeat && 'bg-amber-300/20', !alive && 'opacity-55')}>
                <td className="max-w-32 truncate py-1 font-semibold">
                  <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-xs" style={{ background: seatColor(seat, mode) }} />
                  {state.seats[seat]?.nickname ?? '?'}
                </td>
                <td className="text-right font-black tabular-nums">{kills}</td>
                <td className="text-right tabular-nums">{deaths}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
}
