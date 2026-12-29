'use client';

import { DoorOpen, RotateCcw, Trophy } from 'lucide-react';
import { useState } from 'react';
import {
  type BrawlMatchEnd,
  type BrawlPlacement,
  type BrawlPlayerStats,
  type BrawlRoomState,
} from '@/contracts';
import { Button } from '@/components/ui/button';
import { MatchRewardPanel } from '@/features/arena/reward-panel';
import { cn } from '@/lib/utils';
import { HeroAvatar } from './arena-brawl-art';
import type { ArenaBrawlActions } from './connection';

function mvpScore(stats: BrawlPlayerStats | undefined): number {
  if (!stats) return 0;
  return stats.kills * 300 + stats.goals * 800 + stats.damage * 0.15 + stats.healing * 0.12;
}

/** Calcula o slot MVP priorizando jogadores do time vencedor quando não há empate. */
export function computeMvpSlot(matchEnd: BrawlMatchEnd): number | null {
  if (matchEnd.placements.length === 0 && matchEnd.stats.length === 0) return null;

  const statsBySlot = new Map<number, BrawlPlayerStats>();
  for (const st of matchEnd.stats) {
    statsBySlot.set(st.slot, st);
  }

  let candidates: BrawlPlacement[] = matchEnd.placements;
  if (matchEnd.winner !== null) {
    const winning = matchEnd.placements.filter((p) => p.team === matchEnd.winner);
    if (winning.length > 0) candidates = winning;
  }

  if (candidates.length === 0) {
    let best: BrawlPlayerStats | null = null;
    for (const st of matchEnd.stats) {
      if (!best || mvpScore(st) > mvpScore(best)) best = st;
    }
    return best ? best.slot : null;
  }

  let bestSlot = candidates[0].slot;
  let bestScore = mvpScore(statsBySlot.get(bestSlot));
  for (let i = 1; i < candidates.length; i += 1) {
    const slot = candidates[i].slot;
    const score = mvpScore(statsBySlot.get(slot));
    if (score > bestScore) {
      bestScore = score;
      bestSlot = slot;
    }
  }
  return bestSlot;
}

const formatNum = (n: number): string => Math.round(n).toLocaleString('pt-BR');

export function MatchResultModal({
  matchEnd,
  room,
  mySlot,
  actions,
}: {
  matchEnd: BrawlMatchEnd;
  room: BrawlRoomState;
  mySlot: number;
  actions: ArenaBrawlActions;
}) {
  const [rematchPending, setRematchPending] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const isSolo = room.mode === 'solo_showdown';
  const isBall = room.mode === 'brawl_ball';
  const myPlacement = matchEnd.placements.find((p) => p.slot === mySlot);
  const myTeam = room.slots[mySlot]?.team ?? myPlacement?.team ?? 0;

  const mvpSlot = computeMvpSlot(matchEnd);
  const statsBySlot = new Map(matchEnd.stats.map((s) => [s.slot, s]));

  const sortedPlacements = [...matchEnd.placements].sort((a, b) => {
    if (a.placement !== b.placement) return a.placement - b.placement;
    if (a.team !== b.team) return a.team - b.team;
    return mvpScore(statsBySlot.get(b.slot)) - mvpScore(statsBySlot.get(a.slot));
  });

  const humans = room.slots.filter((s) => s.player !== null && !s.player.isBot);
  const readyCount = humans.filter((s) => s.player!.wantsRematch).length;
  const myWantsRematch = Boolean(room.slots[mySlot]?.player?.wantsRematch);

  let headline = 'Fim de partida';
  let headlineTone = 'text-marquee';
  if (isSolo) {
    const rank = myPlacement?.placement ?? 1;
    headline = rank === 1 ? '1º Lugar!' : `${rank}º Lugar`;
    headlineTone = rank === 1 ? 'text-marquee' : 'text-violet-100';
  } else if (matchEnd.winner === null) {
    headline = 'Empate';
    headlineTone = 'text-violet-100';
  } else if (matchEnd.winner === myTeam) {
    headline = 'Vitória!';
    headlineTone = 'text-marquee';
  } else {
    headline = 'Derrota';
    headlineTone = 'text-rose-300';
  }

  const handleRematch = async () => {
    if (rematchPending || myWantsRematch) return;
    setRematchPending(true);
    try {
      await actions.requestRematch();
    } finally {
      setRematchPending(false);
    }
  };

  const handleLeave = async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await actions.leave();
    } finally {
      setLeaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="arena-brawl-result-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm [@media(max-height:520px)]:p-2"
    >
      <div className="glass flex max-h-[92dvh] w-full max-w-2xl flex-col gap-4 overflow-y-auto p-4 text-center sm:p-6 [@media(max-height:520px)]:gap-2.5 [@media(max-height:520px)]:p-3.5">
        {/* Cabeçalho */}
        <header className="flex flex-col items-center gap-1.5 [@media(max-height:520px)]:gap-1">
          {isSolo && myPlacement?.placement === 1 && (
            <span aria-hidden className="text-4xl leading-none [@media(max-height:520px)]:text-3xl">
              🏆
            </span>
          )}
          {!isSolo && matchEnd.winner === myTeam && (
            <Trophy aria-hidden className="size-8 text-amber-300 drop-shadow-[0_0_12px_rgb(251_191_36/0.55)] [@media(max-height:520px)]:size-6" />
          )}

          <h2
            id="arena-brawl-result-title"
            className={cn(
              'font-display text-3xl font-black tracking-tight sm:text-4xl [@media(max-height:520px)]:text-2xl',
              headlineTone,
            )}
          >
            {headline}
          </h2>

          {!isSolo && (
            <div className="flex items-center justify-center gap-3 pt-0.5 font-display text-2xl font-extrabold tabular-nums sm:text-3xl [@media(max-height:520px)]:text-xl">
              <span className="text-sky-300">{matchEnd.score[0]}</span>
              <span className="text-sm font-bold text-white/40">×</span>
              <span className="text-rose-300">{matchEnd.score[1]}</span>
            </div>
          )}

          {/* Indicador de ranking */}
          {matchEnd.rankedEligible ? (
            <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-300/40">
              <span aria-hidden className="size-2 rounded-full bg-emerald-400" />
              Vale Ranking e Moedas
            </span>
          ) : (
            <span className="mt-1 inline-flex items-center rounded-full bg-violet-950/70 px-3 py-1 text-xs font-medium text-violet-200/85 ring-1 ring-white/15">
              Sala privada · Partida amistosa (não vale ranking)
            </span>
          )}
        </header>

        {/* Tabela compacta de estatísticas */}
        <div className="overflow-x-auto rounded-2xl bg-black/25 ring-1 ring-white/10">
          <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/10 text-[11px] font-semibold tracking-wider text-violet-200/70 uppercase">
                <th className="py-2 pr-2 pl-3">Jogador</th>
                <th className="px-2 py-2 text-center">Abates</th>
                <th className="px-2 py-2 text-right">Dano</th>
                <th className="px-2 py-2 text-right">Cura</th>
                {(isBall || isSolo) && (
                  <th className="py-2 pr-3 pl-2 text-center">
                    {isBall ? 'Gols' : 'Cubos'}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {sortedPlacements.map((p) => {
                const st = statsBySlot.get(p.slot);
                const isMe = p.slot === mySlot;
                const isMvp = p.slot === mvpSlot;
                const teamTone = isSolo
                  ? ''
                  : p.team === 0
                    ? 'border-l-2 border-l-sky-400/70'
                    : 'border-l-2 border-l-rose-400/70';

                return (
                  <tr
                    key={p.slot}
                    className={cn(
                      teamTone,
                      isMe ? 'bg-amber-300/12' : 'hover:bg-white/4',
                    )}
                  >
                    <td className="py-2 pr-2 pl-3 [@media(max-height:520px)]:py-1.5">
                      <div className="flex items-center gap-2">
                        {isSolo && (
                          <span className="w-5 shrink-0 font-display text-xs font-bold text-amber-200 tabular-nums">
                            {p.placement}º
                          </span>
                        )}
                        <HeroAvatar
                          heroId={p.heroId}
                          className="size-8 shrink-0 rounded-full ring-1 ring-white/20 [@media(max-height:520px)]:size-7"
                        />
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'max-w-[140px] truncate font-semibold',
                              isMe ? 'text-amber-100' : 'text-white',
                            )}
                          >
                            {p.name}
                          </span>
                          {isMe && (
                            <span className="text-[11px] font-semibold text-amber-200/90">
                              (Você)
                            </span>
                          )}
                          {p.isBot && (
                            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-violet-200 uppercase">
                              CPU
                            </span>
                          )}
                          {isMvp && (
                            <span className="rounded-full bg-gradient-to-b from-amber-200 to-amber-500 px-2 py-0.5 text-[10px] font-black tracking-wide text-[#2b1400] shadow-sm">
                              MVP
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-2 text-center font-bold tabular-nums text-white [@media(max-height:520px)]:py-1.5">
                      {st?.kills ?? 0}
                    </td>
                    <td className="px-2 py-2 text-right font-medium tabular-nums text-violet-100 [@media(max-height:520px)]:py-1.5">
                      {formatNum(st?.damage ?? 0)}
                    </td>
                    <td className="px-2 py-2 text-right font-medium tabular-nums text-emerald-200 [@media(max-height:520px)]:py-1.5">
                      {formatNum(st?.healing ?? 0)}
                    </td>
                    {(isBall || isSolo) && (
                      <td className="py-2 pr-3 pl-2 text-center font-bold tabular-nums text-amber-200 [@media(max-height:520px)]:py-1.5">
                        {isBall ? (st?.goals ?? 0) : (st?.cubes ?? 0)}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Painel de recompensas quando vale ranking */}
        {matchEnd.rankedEligible && <MatchRewardPanel />}

        {/* Ações */}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={leaving}
            onClick={() => void handleLeave()}
            className="h-12 flex-1 gap-2 rounded-xl font-bold"
          >
            <DoorOpen aria-hidden className="size-4" />
            Voltar ao Lobby
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={myWantsRematch || rematchPending}
            onClick={() => void handleRematch()}
            className="bg-primary text-primary-foreground h-12 flex-1 gap-2 rounded-xl font-extrabold shadow-[0_4px_0_var(--primary-shadow)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-75 disabled:shadow-none"
          >
            <RotateCcw aria-hidden className="size-4" />
            {myWantsRematch
              ? `Aguardando jogadores (${readyCount}/${Math.max(1, humans.length)})…`
              : 'Revanche'}
          </Button>
        </div>
      </div>
    </div>
  );
}
