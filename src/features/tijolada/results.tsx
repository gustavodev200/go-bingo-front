import { DoorOpen, RotateCcw } from 'lucide-react';
import { TIJO_TEAMS, tijoTeamOf, type TijoRoomState } from '@/contracts';
import { Button } from '@/components/ui/button';
import { MatchRewardPanel } from '@/features/arena/reward-panel';
import { cn } from '@/lib/utils';
import type { TijoActions } from './connection';
import { seatColor } from './hud';

export function Results({ state, mySeat, late, actions }: { state: TijoRoomState; mySeat: number; late: boolean; actions: TijoActions }) {
  const r = state.result!;
  const won = r.mode === 'team' ? r.winner === tijoTeamOf(mySeat) : r.winner === mySeat;
  const champion = r.mode === 'team' ? `Time ${TIJO_TEAMS[r.winner].name} venceu` : `${r.table.find((t) => t.seat === r.winner)?.nickname ?? 'Alguém'} venceu`;
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="tijolada-result" className="pointer-events-auto absolute inset-0 z-40 flex overflow-y-auto bg-slate-950/75 p-3">
      <div className="glass m-auto flex max-h-full w-full max-w-lg flex-col items-center gap-3 p-4 text-center">
        <h2 id="tijolada-result" className="font-display text-marquee text-3xl font-bold">
          {won ? 'Vitória!' : 'Derrota'}
        </h2>
        <p className="text-sm font-semibold">
          {champion}
          {r.walkover ? ' por W.O.' : ''}
          {r.mode === 'team' && (
            <span className="ml-2 text-lg font-black tabular-nums">
              <span style={{ color: TIJO_TEAMS[0].color }}>{r.score[0]}</span> × <span style={{ color: TIJO_TEAMS[1].color }}>{r.score[1]}</span>
            </span>
          )}
        </p>
        <div className="min-h-20 w-full overflow-y-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Desempenho</caption>
          <thead className="text-xs text-white/65">
            <tr>
              <th className="text-left font-semibold">Jogador</th>
              <th className="w-11 text-right font-semibold">Elim.</th>
              <th className="w-13 text-right font-semibold">Mortes</th>
              <th className="w-11 text-right font-semibold">Assist.</th>
              <th className="w-13 text-right font-semibold">Dano</th>
            </tr>
          </thead>
          <tbody>
            {r.table.map((t) => (
              <tr key={t.seat} className={cn('border-t border-white/10', t.seat === mySeat && 'bg-amber-300/20')}>
                <td className="max-w-28 truncate py-1 text-left font-semibold">
                  <span aria-hidden className="mr-1.5 inline-block size-2.5 rounded-xs" style={{ background: seatColor(t.seat, r.mode) }} />
                  {t.nickname}
                </td>
                <td className="text-right font-black tabular-nums">{t.kills}</td>
                <td className="text-right tabular-nums">{t.deaths}</td>
                <td className="text-right tabular-nums">{t.assists}</td>
                <td className="text-right tabular-nums">{t.damage}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {late ? <p className="text-sm text-white/75">Você entrou no meio: esta não vale moedas nem ranking.</p> : r.table.filter((t) => !t.bot).length >= 2 && r.table.every((t) => !t.bot) && <MatchRewardPanel />}
        <div className="flex w-full gap-2">
          <Button variant="secondary" className="h-12 flex-1 gap-2 rounded-xl" onClick={() => void actions.leave()}>
            <DoorOpen aria-hidden /> Sair
          </Button>
          <Button className="h-12 flex-1 gap-2 rounded-xl" onClick={() => void actions.rematch()}>
            <RotateCcw aria-hidden /> Jogar de novo
          </Button>
        </div>
      </div>
    </div>
  );
}
