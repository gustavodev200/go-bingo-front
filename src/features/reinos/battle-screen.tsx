'use client';

import { Flag, Home, Search, Swords } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { REINOS_HEROES, REINOS_SPELLS, REINOS_TROOPS, type ReinosLiveBattle, type ReinosLoot, type ReinosOpponent, type ReinosReplay, type ReinosVisit } from '@/contracts';
import { cn } from '@/lib/utils';
import { mountBattle, useBattle, type BattleCard, type BattleControl } from './battle';
import { call } from './connection';
import { mountShowcase } from './engine/village-scene';
import { amount, short } from './format';
import { SPELL_ICON } from './panels/army-panel';
import { useReinos } from './store';
import { Btn, Emblem, Portrait, ResIcon } from './ui';
import { findRival } from './village-screen';

const CANVAS = 'absolute inset-0 size-full touch-none';
const CHIP = 'rounded-[20px_6px_20px_6px] bg-[#1b2f1f]/85 text-white shadow-lg';

function Loot({ loot, className }: { loot: ReinosLoot; className?: string }) {
  return (
    <span className={cn('flex flex-wrap items-center gap-x-3 font-bold tabular-nums', className)}>
      {(['amber', 'sap', 'moon'] as const).map((r) => (r !== 'moon' || loot.moon > 0) && <span key={r}><ResIcon id={r} className="size-4.5" /> {short(loot[r])}</span>)}
    </span>
  );
}

export function ScoutScreen({ opponent, warSlot }: { opponent: ReinosOpponent; warSlot?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useReinos((s) => s.show);
  const [busy, setBusy] = useState(false);
  useEffect(() => (canvas.current ? mountShowcase(canvas.current, opponent.setup.buildings, opponent.theme) : undefined), [opponent]);
  const start = async () => {
    setBusy(true);
    const res = await call('battle_start', warSlot === undefined ? {} : { warSlot });
    if (res.ok) return show({ kind: 'battle', live: res.data });
    toast.error(res.error.message);
    setBusy(false);
  };
  const next = async () => {
    setBusy(true);
    await findRival();
    setBusy(false);
  };
  return (
    <>
      <canvas ref={canvas} role="img" aria-label={`Vila de ${opponent.name}`} className={CANVAS} />
      <div className={cn(CHIP, 'absolute top-[max(.5rem,env(safe-area-inset-top))] left-2 z-10 max-w-[92%] px-4 py-2')}>
        <h1 className="font-display text-lg leading-tight font-bold">{opponent.name}</h1>
        <p className="text-xs text-white/80">
          {opponent.userId ? opponent.clan ?? 'Sem clã' : 'Aldeia selvagem'} · Árvore-Mãe {opponent.tree} · 🏆 {opponent.trophies}
        </p>
        {warSlot === undefined ? (
          <>
            <Loot loot={opponent.loot} className="mt-1 text-sm" />
            <p className="text-xs">
              Vitória <b className="text-[#a8f08a]">+{opponent.winTrophies}🏆</b> · Derrota <b className="text-[#ffb8a3]">−{opponent.loseTrophies}🏆</b>
            </p>
          </>
        ) : (
          <p className="mt-1 text-xs">Ataque de guerra: valem as estrelas</p>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 mx-auto flex max-w-lg gap-2 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <Btn tone="cream" className="h-14" onClick={() => show({ kind: 'home' })}>
          <Home className="size-5" /> Voltar
        </Btn>
        {warSlot === undefined && (
          <Btn tone="cream" className="h-14" disabled={busy} onClick={() => void next()}>
            <Search className="size-5" /> Outro
          </Btn>
        )}
        <Btn tone="clay" className="font-display h-14 flex-1 text-lg" disabled={busy} onClick={() => void start()}>
          <Swords className="size-6" /> Atacar
        </Btn>
      </div>
    </>
  );
}

const same = (a: BattleCard | null, b: BattleCard) => a?.k === b.k && a.id === b.id;
function Card({ card, label, left, children }: { card: BattleCard; label: string; left: number; children: React.ReactNode }) {
  const active = useBattle((s) => same(s.card, card));
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${label}: ${left}`}
      disabled={left === 0}
      onClick={() => useBattle.setState({ card })}
      className={cn('relative grid h-18 w-16 shrink-0 place-items-center rounded-[18px_5px_18px_5px] border-3 transition disabled:opacity-40 disabled:grayscale', active ? '-translate-y-1.5 border-[#ffd36b] bg-[#fff6d6]' : 'border-[#8a5a34] bg-[#efe0b8]')}
    >
      {children}
      <b className="absolute right-1 bottom-0 text-base text-[#33261a] [text-shadow:0_0_3px_#fff]">×{left}</b>
    </button>
  );
}

function Result({ title, onHome }: { title: string; onHome(): void }) {
  const { result, stars, destruction } = useBattle();
  return (
    <div role="dialog" aria-modal="true" aria-label="Resultado da invasão" className="absolute inset-0 z-30 grid place-items-center bg-[#0c1a10]/60 p-4">
      <div className="w-full max-w-sm rounded-[40px_12px_40px_12px] border-4 border-[#8a5a34] bg-[#fbf3dc] p-5 text-center text-[#33261a] motion-safe:animate-in motion-safe:zoom-in-90">
        <h2 className="font-display text-3xl font-bold text-[#2c4f2c]">{title}</h2>
        <p role="img" aria-label={`${stars} de 3 estrelas`} className="my-1 text-6xl leading-none">
          {[1, 2, 3].map((i) => (
            <span key={i} aria-hidden className={cn('inline-block', i <= stars ? 'text-[#e8a013] motion-safe:animate-in motion-safe:zoom-in-0 motion-safe:duration-500' : 'text-[#33261a]/20')}>
              ★
            </span>
          ))}
        </p>
        <p className="font-bold">{destruction}% destruído</p>
        {result && (
          <dl className="my-3 space-y-1.5 text-left text-sm">
            {result.kind === 'RAID' && (
              <div className="flex justify-between rounded-xl bg-[#f1e4bf] px-3 py-2">
                <dt>Saque</dt>
                <dd><Loot loot={result.loot} /></dd>
              </div>
            )}
            {result.bonus.amber + result.bonus.sap > 0 && (
              <div className="flex justify-between rounded-xl bg-[#f1e4bf] px-3 py-2">
                <dt>Bônus de vitória</dt>
                <dd><Loot loot={result.bonus} /></dd>
              </div>
            )}
            {result.kind === 'RAID' && (
              <div className="flex justify-between rounded-xl bg-[#f1e4bf] px-3 py-2">
                <dt>Troféus</dt>
                <dd className="font-bold">🏆 {result.trophies > 0 ? '+' : ''}{amount(result.trophies)}</dd>
              </div>
            )}
            {Object.keys(result.used).length > 0 && (
              <div className="flex flex-wrap justify-center gap-1">
                {(Object.entries(result.used) as [keyof typeof REINOS_TROOPS, number][]).map(([id, n]) => (
                  <span key={id} className="relative" title={REINOS_TROOPS[id].name}>
                    <Portrait unit={id} size={44} />
                    <b className="absolute right-0 bottom-0 text-xs">×{n}</b>
                  </span>
                ))}
              </div>
            )}
          </dl>
        )}
        <Btn className="mt-2 w-full" onClick={onHome}>
          Voltar para a vila
        </Btn>
      </div>
    </div>
  );
}

export function BattleScreen({ source }: { source: { live: ReinosLiveBattle } | { replay: ReinosReplay } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<BattleControl | null>(null);
  const hud = useBattle();
  const show = useReinos((s) => s.show);
  const [ask, setAsk] = useState(false);
  const live = 'live' in source;
  useEffect(() => {
    if (!canvas.current) return;
    const c = mountBattle(canvas.current, source);
    control.current = c;
    return () => {
      c.stop();
      control.current = null;
    };
  }, [source]);
  const home = () => {
    void useReinos.getState().refresh();
    show({ kind: 'home' });
  };
  const title = 'live' in source ? source.live.opponent.name : `${source.replay.attacker} × ${source.replay.defender}`;
  return (
    <>
      <canvas ref={canvas} role="img" aria-label={`Batalha: ${title}`} className={CANVAS} />
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-2 p-2 pt-[max(.5rem,env(safe-area-inset-top))]">
        <div className={cn(CHIP, 'px-3 py-1.5')}>
          <p className="max-w-40 truncate text-sm font-bold">{title}</p>
          <Loot loot={hud.loot} className="text-xs" />
        </div>
        <div className={cn(CHIP, 'px-4 py-1.5 text-center')}>
          <p role="timer" className={cn('font-display text-2xl leading-none font-bold tabular-nums', hud.seconds <= 30 && 'text-[#ffb35c]')}>
            {Math.floor(hud.seconds / 60)}:{String(hud.seconds % 60).padStart(2, '0')}
          </p>
        </div>
        <div className={cn(CHIP, 'px-3 py-1.5 text-center')}>
          <p role="img" aria-label={`${hud.stars} de 3 estrelas`} className="text-xl leading-none">
            {[1, 2, 3].map((i) => (
              <span key={i} aria-hidden className={i <= hud.stars ? 'text-[#ffd36b]' : 'text-white/25'}>★</span>
            ))}
          </p>
          <p className="text-sm font-bold tabular-nums">{hud.destruction}%</p>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 p-2 pb-[max(.6rem,env(safe-area-inset-bottom))]">
        {(hud.hint || hud.offline || hud.phase === 'finishing') && (
          <p role="status" className="mx-auto mb-2 w-fit rounded-full bg-[#1b2f1f]/90 px-4 py-1.5 text-sm font-bold text-white">
            {hud.offline ? 'Sem conexão: reenviando…' : hud.phase === 'finishing' ? 'O servidor está conferindo a batalha…' : hud.hint}
          </p>
        )}
        {live ? (
          <>
            <div className="pointer-events-auto mb-2 flex justify-between">
              <Btn tone="clay" disabled={hud.phase !== 'fighting'} onClick={() => setAsk(true)}>
                <Flag className="size-4" /> Encerrar
              </Btn>
              <div className="flex gap-2">
                {hud.heroes.map((h) =>
                  h.state === 'ready' ? null : (
                    <button key={h.id} type="button" disabled={h.state !== 'field'} onClick={() => control.current?.ability(h.id)} aria-label={`${REINOS_HEROES[h.id].ability} (${REINOS_HEROES[h.id].name})`} className="relative overflow-hidden rounded-full border-4 border-[#ffd36b] bg-[#1b2f1f] disabled:border-[#7a6446] disabled:grayscale motion-safe:enabled:animate-pulse">
                      <Portrait unit={h.id} size={56} />
                      <span aria-hidden className="absolute inset-x-1 bottom-1 h-1.5 overflow-hidden rounded bg-black/50">
                        <span className="block h-full bg-[#6fd3ff]" style={{ width: `${h.hp * 100}%` }} />
                      </span>
                    </button>
                  ),
                )}
              </div>
            </div>
            <div className="pointer-events-auto mx-auto flex w-fit max-w-full gap-1.5 overflow-x-auto pt-2">
              {hud.troops.map((t) => (
                <Card key={t.id} card={{ k: 'troop', id: t.id }} label={REINOS_TROOPS[t.id].name} left={t.left}>
                  <Portrait unit={t.id} size={54} />
                </Card>
              ))}
              {hud.heroes.filter((h) => h.state === 'ready').map((h) => (
                <Card key={h.id} card={{ k: 'hero', id: h.id }} label={REINOS_HEROES[h.id].name} left={1}>
                  <Portrait unit={h.id} size={56} />
                </Card>
              ))}
              {hud.spells.map((s) => (
                <Card key={s.id} card={{ k: 'spell', id: s.id }} label={REINOS_SPELLS[s.id].name} left={s.left}>
                  <span className="text-3xl">{SPELL_ICON[s.id]}</span>
                </Card>
              ))}
            </div>
          </>
        ) : (
          <div className="pointer-events-auto mx-auto flex w-fit gap-2">
            <Btn tone="cream" onClick={home}>
              <Home className="size-4" /> Sair
            </Btn>
            {[1, 2, 4].map((s) => (
              <Btn key={s} aria-pressed={hud.speed === s} tone={hud.speed === s ? 'leaf' : 'cream'} onClick={() => control.current?.setSpeed(s)}>
                {s}×
              </Btn>
            ))}
          </div>
        )}
      </div>
      {ask && hud.phase === 'fighting' && (
        <div role="alertdialog" aria-label="Encerrar a invasão?" className="absolute inset-0 z-20 grid place-items-center bg-[#0c1a10]/50 p-4">
          <div className="rounded-[30px_10px_30px_10px] border-4 border-[#8a5a34] bg-[#fbf3dc] p-5 text-center text-[#33261a]">
            <p className="font-display text-xl font-bold">Encerrar a invasão?</p>
            <p className="mb-4 text-sm">{hud.stars > 0 ? 'Você fica com o que já conquistou.' : 'Sem nenhuma estrela, conta como derrota.'}</p>
            <div className="flex justify-center gap-2">
              <Btn tone="cream" onClick={() => setAsk(false)}>
                Continuar lutando
              </Btn>
              <Btn
                tone="clay"
                onClick={() => {
                  control.current?.surrender();
                  setAsk(false);
                }}
              >
                Encerrar
              </Btn>
            </div>
          </div>
        </div>
      )}
      {hud.phase === 'over' && <Result title={!live ? 'Fim do replay' : hud.stars > 0 ? 'Vitória!' : 'Recuar!'} onHome={home} />}
    </>
  );
}

export function VisitScreen({ visit }: { visit: ReinosVisit }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const show = useReinos((s) => s.show);
  const { profile } = visit;
  useEffect(() => (canvas.current ? mountShowcase(canvas.current, visit.buildings, visit.theme) : undefined), [visit]);
  return (
    <>
      <canvas ref={canvas} role="img" aria-label={`Vila de ${profile.name}`} className={CANVAS} />
      <div className={cn(CHIP, 'absolute top-[max(.5rem,env(safe-area-inset-top))] left-2 z-10 flex items-center gap-3 px-4 py-2')}>
        {profile.clan && <Emblem emblem={profile.clan.emblem} />}
        <div>
          <h1 className="font-display text-lg leading-tight font-bold">{profile.name}</h1>
          <p className="text-xs">
            #{profile.tag} · 🏆 {profile.trophies} · Árvore-Mãe {profile.tree}
          </p>
          <p className="text-xs text-white/80">
            {profile.clan?.name ?? 'Sem clã'} · {profile.stats.wins ?? 0} vitórias
          </p>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <Btn tone="cream" className="h-14 px-8" onClick={() => show({ kind: 'home' })}>
          <Home className="size-5" /> Voltar para casa
        </Btn>
      </div>
    </>
  );
}
