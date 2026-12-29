'use client';

import { Flag, HelpCircle, MessageCircle, Settings2, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PELEJA_BIG_LEVEL, PELEJA_CARDS, PELEJA_EMOTES, PELEJA_PACKS, pelejaLevel, type PelejaCardId, type PelejaEnd, type PelejaLive } from '@/contracts';
import { cn } from '@/lib/utils';
import { sfx, startMusic, stopMusic } from './audio';
import { duel, useDuel } from './duel';
import { Manual } from './manual';
import { SettingsPanel } from './panels';
import { mountStage, stageDrag } from './stage';
import { usePeleja } from './store';
import { Trim, Btn, CardFace, Coin, Chest, Cup, LevelBar, LevelTag, RankBadge, rankLabel, Title } from './ui';

/** Estrela conquistada. */
const Banner = ({ on, team }: { on: boolean; team: 'blue' | 'red' }) => (
  <svg viewBox="0 0 20 26" aria-hidden className={cn('h-6 w-[18px] transition-all', on ? 'scale-110' : 'opacity-35 grayscale')}>
    <path d="M2 2h16v21l-8-6-8 6Z" fill={team === 'blue' ? '#3f7fe0' : '#d63a3a'} stroke="#0e0a17" strokeWidth="2.500" strokeLinejoin="round" />
    <path d="m10 5 1.500 3.100 3.400.5-2.500 2.300.6 3.400-3-1.600-3 1.600.6-3.400-2.500-2.300 3.400-.5Z" fill="#ffd778" />
  </svg>
);

export function MatchScreen({ live, end }: { live: PelejaLive; end: PelejaEnd | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [menu, setMenu] = useState<'emotes' | 'options' | 'manual' | 'settings' | 'giveup' | null>(null);
  const { clock, phase, crowns, yard, away, emotes, quitting, note, mateBreath } = useDuel();
  const me = live.side;
  const foe = me === 0 ? 1 : 0;
  const mate = live.duo ? (live.seat + 2) % 4 : null;
  /** Lugares de cada lado, comigo na frente. */
  const seats = (who: 0 | 1) => (live.duo ? (who === me ? [live.seat, (live.seat + 2) % 4] : [who, who + 2]) : [who]);
  const names = (who: 0 | 1) =>
    seats(who)
      .map((n) => live.players[n].name)
      .join(' e ');

  // A partida só recomeça quando troca de id; quedas passam por duel.resync.
  useEffect(() => {
    duel.start(live);
    startMusic();
    const off = canvas.current ? mountStage(canvas.current) : undefined;
    return () => {
      off?.();
      duel.stop();
      stopMusic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.id]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const slot = ['1', '2', '3', '4'].indexOf(e.key);
      const card = useDuel.getState().hand?.cards[slot];
      if (card) duel.pick(card);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (!end) return;
    stopMusic();
    sfx(end.verdict.winner === end.side ? 'win' : 'lose');
  }, [end]);

  const mm = phase === 'count' ? 180 : Math.max(0, clock);
  const side = (who: 0 | 1) => {
    const mine = who === me;
    const team = seats(who);
    return (
      <div className={cn('flex min-w-0 flex-1 items-center gap-2', !mine && 'flex-row-reverse text-right')}>
        {!live.duo && <RankBadge trophies={live.players[team[0]].trophies} className="size-9" />}
        <div className="min-w-0 flex-1">
          {team.map((n) => (
            <p key={n} className={cn('flex items-center gap-1 leading-tight font-extrabold', live.duo ? 'text-xs' : 'text-sm', !mine && 'flex-row-reverse', away.includes(n) && 'opacity-50')}>
              <LevelTag level={live.players[n].level} className="h-4 min-w-4 text-[9px]" />
              <span className="truncate">{live.players[n].name}</span>
              {away.includes(n) && <WifiOff className="size-3 shrink-0" aria-label="sem conexão" />}
            </p>
          ))}
          <span className={cn('flex gap-0.5', !mine && 'justify-end')} role="img" aria-label={`${crowns[who]} estrelas`}>
            {[1, 2, 3].map((n) => (
              <Banner key={n} on={crowns[who] >= n} team={mine ? 'blue' : 'red'} />
            ))}
          </span>
        </div>
      </div>
    );
  };
  return (
    <div className="absolute inset-0 flex flex-col bg-[#17123c]">
      <header className="relative z-10 border-b-2 border-[#ffc93c] bg-[linear-gradient(#33298a,#1a1448)] pt-[env(safe-area-inset-top)] text-[#f2f0ff]">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-2 py-1.5">
          {side(me)}
          <div className="w-19 shrink-0 overflow-hidden rounded-lg border-2 border-[#ffc93c] bg-[#f2f0ff] text-center text-[#1a1424]">
            <p role="timer" className={cn('font-display text-xl leading-6 font-bold tabular-nums', phase !== 'regular' && phase !== 'count' && 'text-[#d42a48]')}>
              {Math.floor(mm / 60)}:{String(mm % 60).padStart(2, '0')}
            </p>
            <p className="bg-[#1a1424] text-[9px] leading-3.5 font-bold text-[#ffd778] uppercase">
              {phase === 'overtime' ? 'desempate' : phase === 'double' ? 'mana ×2' : `${live.duo ? '2x2 ' : ''}${live.mode === 'ranked' ? 'ranqueada' : live.mode === 'cpu' ? 'treino' : 'amistoso'}`}
            </p>
          </div>
          {side(foe)}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <canvas ref={canvas} aria-label="Campo de batalha" className="absolute inset-0 size-full touch-none" />
        {seats(foe).map((n, i) => (
          <Emote key={n} text={emotes[n]} className={cn('right-3 bg-[#d42a48]', i ? 'top-14' : 'top-2')} />
        ))}
        {seats(me).map((n, i) => (
          <Emote key={n} text={emotes[n]} className={cn('left-3', i ? 'bottom-28 bg-[#1e7f9c]' : 'bottom-16 bg-[#2f62d0]')} />
        ))}
        {mate !== null && mateBreath !== null && phase !== 'over' && (
          <p
            className="pointer-events-none absolute bottom-3 left-3 sm:left-[max(.75rem,calc(50%-22rem))] flex items-center gap-1.5 rounded-lg border-2 border-[#1a1424] bg-[#1a1448]/90 px-2 py-1 text-xs font-bold text-white"
            aria-label={`Mana de ${live.players[mate].name}: ${mateBreath / 1000}`}
          >
            <span className="grid size-6 place-items-center rounded-md bg-[#6a45d6] font-black tabular-nums">{mateBreath / 1000}</span>
            <span className="max-w-20 truncate">{live.players[mate].name}</span>
          </p>
        )}
        {!live.duo && away.length > 0 && phase !== 'over' && (
          <p role="status" className="absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-[#1a1424]/85 px-3 py-1.5 text-sm font-bold whitespace-nowrap text-white">
            <WifiOff className="size-4" /> Rival caiu
          </p>
        )}
        {phase === 'count' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[radial-gradient(circle,#1a142433,#1a1424cc)]">
            <div className="text-center text-[#f2f0ff]">
              <p className="rounded-lg bg-[#1a1424] px-4 py-1.5 text-lg font-bold">
                {names(me)} × {names(foe)}
              </p>
              <Title key={clock} as="p" className="mt-3 text-8xl text-[#ffd778] [text-shadow:0_5px_0_#1a1424] motion-safe:animate-in motion-safe:zoom-in-150 motion-safe:duration-300">
                {Math.min(3, Math.max(1, -clock))}
              </Title>
            </div>
          </div>
        )}
        {note && (
          <p
            role="status"
            className="pointer-events-none absolute bottom-3 left-1/2 w-max max-w-[70%] -translate-x-1/2 rounded-lg border-[3px] border-[#1a1424] bg-[#ffd778] px-3 py-1 text-center text-sm font-extrabold text-[#1a1424] motion-safe:animate-in motion-safe:zoom-in-75"
          >
            {note}
          </p>
        )}
        <div className="absolute right-2 bottom-2 flex flex-col gap-2 sm:right-[max(.5rem,calc(50%-22rem))]">
          <button
            type="button"
            aria-label="Opções"
            onClick={() => setMenu(menu === 'options' ? null : 'options')}
            className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1a1424] bg-[#f2f0ff] text-[#1a1424]"
          >
            <Settings2 className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Mandar uma fala"
            onClick={() => setMenu(menu === 'emotes' ? null : 'emotes')}
            className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1a1424] bg-[#f2f0ff] text-[#1a1424]"
          >
            <MessageCircle className="size-5" />
          </button>
        </div>
        {menu === 'emotes' && (
          <div className="absolute right-15 bottom-2 sm:right-[max(3.75rem,calc(50%-18.7rem))] grid grid-cols-2 gap-1.5 rounded-xl border-[3px] border-[#1a1424] bg-[#f2f0ff] p-2 text-[#1a1424]">
            {PELEJA_EMOTES.map((text, id) => (
              <button
                key={text}
                type="button"
                onClick={() => {
                  setMenu(null);
                  void usePeleja.getState().run('emote', { id });
                }}
                className="min-h-11 rounded-lg bg-white px-3 text-sm font-bold"
              >
                {text}
              </button>
            ))}
          </div>
        )}
        {menu === 'options' && (
          <div className="absolute right-15 bottom-2 sm:right-[max(3.75rem,calc(50%-18.7rem))] flex w-52 flex-col gap-2 rounded-xl border-[3px] border-[#1a1424] bg-[#f2f0ff] p-2">
            <Btn tone="paper" onClick={() => setMenu('manual')}>
              <HelpCircle className="size-5" /> Manual
            </Btn>
            <Btn tone="paper" onClick={() => setMenu('settings')}>
              <Settings2 className="size-5" /> Sons
            </Btn>
            <Btn onClick={() => setMenu('giveup')}>
              <Flag className="size-5" /> Entregar
            </Btn>
          </div>
        )}
        {menu === 'giveup' && (
          <div
            role="alertdialog"
            aria-label="Entregar o duelo?"
            className="absolute inset-x-4 bottom-4 mx-auto max-w-sm rounded-xl border-[3px] border-[#1a1424] bg-[#f2f0ff] p-4 text-center text-[#1a1424]"
          >
            <p className="mb-3 font-bold">
              {live.duo && live.players[mate!].userId && quitting !== mate
                ? 'Entregar o duelo? Só vale se sua dupla também quiser. Conta como derrota.'
                : 'Entregar o duelo? Conta como derrota. No primeiro minuto, quem entrega não ganha moedas.'}
            </p>
            <div className="flex justify-center gap-3">
              <Btn tone="paper" onClick={() => setMenu(null)}>
                Continuar
              </Btn>
              <Btn
                onClick={() => {
                  setMenu(null);
                  void usePeleja.getState().run('surrender', {});
                }}
              >
                Entregar
              </Btn>
            </div>
          </div>
        )}
      </div>

      <HandBar bonus={yard === me} />
      {menu === 'manual' && <Manual onClose={() => setMenu(null)} />}
      {menu === 'settings' && <SettingsPanel onClose={() => setMenu(null)} />}
      {end && <Result end={end} />}
    </div>
  );
}

const Emote = ({ text, className }: { text: number | null; className: string }) =>
  text === null ? null : (
    <p
      className={cn(
        'pointer-events-none absolute z-10 rounded-xl border-[3px] border-[#1a1424] px-3 py-1.5 text-lg font-extrabold text-white motion-safe:animate-in motion-safe:zoom-in-50',
        className,
      )}
    >
      {PELEJA_EMOTES[text]}
    </p>
  );

function HandBar({ bonus }: { bonus: boolean }) {
  const { hand, breath, picked, phase } = useDuel();
  const [dragging, setDragging] = useState<{
    card: PelejaCardId;
    x: number;
    y: number;
  } | null>(null);
  const from = useRef<{
    card: PelejaCardId;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const levels = usePeleja((s) => s.me?.state.cards);
  const friend = usePeleja((s) => s.live?.mode === 'friend');
  const full = Math.floor(breath / 1000);

  const move = (e: React.PointerEvent) => {
    const f = from.current;
    if (!f) return;
    if (!f.moved && Math.hypot(e.clientX - f.x, e.clientY - f.y) < 10) return;
    f.moved = true;
    setDragging({ card: f.card, x: e.clientX, y: e.clientY });
    stageDrag?.over(f.card, e.clientX, e.clientY);
  };
  const up = (e: React.PointerEvent) => {
    const f = from.current;
    from.current = null;
    setDragging(null);
    if (!f) return;
    if (f.moved) stageDrag?.drop(f.card, e.clientX, e.clientY);
    else duel.pick(f.card);
  };
  return (
    <footer className="relative z-10 border-t-2 border-[#ffc93c] bg-[linear-gradient(#33298a,#17123c)] pb-[max(.5rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-xl px-2 pt-1.5 lg:max-w-md [@media(max-height:740px)]:max-w-[19rem]">
        <div className="flex items-end gap-2 pt-1.5">
          <div className="w-12 shrink-0 text-center text-[6.500px] [@media(max-height:740px)]:w-10 [@media(max-height:740px)]:text-[5.500px] text-[#f2f0ff]">
            <p className="mb-1 text-[10px] font-bold">Próxima</p>
            {hand && <CardFace key={hand.next} id={hand.next} />}
          </div>
          <div className="grid flex-1 grid-cols-4 gap-2 text-[9.500px] sm:text-xs lg:text-[10px] [@media(max-height:740px)]:gap-1.5 [@media(max-height:740px)]:text-[7.500px]">
            {hand?.cards.map((id, slot) => {
              const cost = PELEJA_CARDS[id].cost * 1000;
              const short = breath < cost;
              return (
                <button
                  key={`${slot}-${id}`}
                  type="button"
                  aria-pressed={picked === id}
                  aria-label={`${PELEJA_CARDS[id].name}, mana ${PELEJA_CARDS[id].cost}`}
                  disabled={phase === 'over'}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    from.current = {
                      card: id,
                      x: e.clientX,
                      y: e.clientY,
                      moved: false,
                    };
                  }}
                  onPointerMove={move}
                  onPointerUp={up}
                  onPointerCancel={() => {
                    from.current = null;
                    setDragging(null);
                    stageDrag?.cancel();
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') duel.pick(id);
                  }}
                  className={cn(
                    'touch-none transition-transform motion-safe:animate-in motion-safe:slide-in-from-left-4 focus-visible:outline-3 focus-visible:outline-[#ffd778]',
                    picked === id && '-translate-y-3',
                    dragging?.card === id && 'opacity-40',
                  )}
                >
                  <CardFace id={id} level={friend ? 5 : (levels?.[id]?.l ?? 1)} className={picked === id ? 'shadow-[0_0_0_4px_#ffd778]' : ''}>
                    {short && <span className="absolute inset-x-0 top-0 bg-[#1a1424]/60" style={{ height: `${(1 - breath / cost) * 100}%` }} />}
                  </CardFace>
                </button>
              );
            })}
          </div>
        </div>
        {/* Cristais de mana: acendem um a um. */}
        <div className="mt-2.5 flex items-center gap-2 [@media(max-height:740px)]:mt-1.5" role="meter" aria-label="Mana" aria-valuemin={0} aria-valuemax={10} aria-valuenow={full}>
          <span
            className={cn(
              'grid h-9 w-11 shrink-0 place-items-center rounded-xl border-[3px] border-[#0e0a17] text-lg font-black text-white',
              bonus ? 'bg-[#2f62d0] shadow-[0_0_12px_#6ea8ff]' : 'bg-[#6a45d6]',
            )}
          >
            {full}
          </span>
          <span className="flex h-7 flex-1 gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => {
              const k = Math.min(1, Math.max(0, breath / 1000 - i));
              return (
                <span key={i} className="relative flex-1 -skew-x-12 overflow-hidden rounded-[4px] border-2 border-[#0e0a17] bg-[#151022]">
                  <span className={cn('absolute inset-y-0 left-0', k === 1 ? 'bg-[linear-gradient(#d9c8ff,#8a63f5_45%,#5a35c0)]' : 'bg-[#4c3a94]')} style={{ width: `${k * 100}%` }} />
                </span>
              );
            })}
          </span>
        </div>
      </div>
    </footer>
  );
}

function Result({ end }: { end: PelejaEnd }) {
  const { verdict, side } = end;
  const won = verdict.winner === side;
  const draw = verdict.winner === -1;
  const { closeEnd, me } = usePeleja();
  const rivals = end.rivals.map((r) => r.name).join(' e ');
  const cap = end.leveled !== null && end.leveled % PELEJA_BIG_LEVEL === 0 ? 'patente' : 'feira';
  return (
    <div className="absolute inset-0 z-40 grid place-items-center overflow-y-auto bg-[#1a1424]/70 p-4">
      <div
        role="dialog"
        aria-label="Resultado"
        className="w-full max-w-sm overflow-hidden rounded-2xl border-4 border-[#1a1424] bg-[#f2f0ff] text-center text-[#1a1424] motion-safe:animate-in motion-safe:zoom-in-90"
      >
        <Trim className="h-5" />
        <div className="space-y-4 p-5 pt-3">
          <Title className={cn('text-5xl', won ? 'text-[#2f62d0]' : draw ? 'text-[#5d586a]' : 'text-[#d42a48]')}>{won ? 'Vitória!' : draw ? 'Empate' : 'Derrota'}</Title>
          <p className="font-bold">
            {end.gaveUp ? (won ? `${rivals} ${end.duo ? 'entregaram' : 'entregou'} o duelo` : 'O duelo foi entregue') : `contra ${rivals}`}
            {end.mate && <span className="block text-sm font-semibold text-[#474264]">Sua dupla: {end.mate.name}</span>}
          </p>
          <p className="flex items-center justify-center gap-4" aria-label={`Placar ${verdict.crowns[side]} a ${verdict.crowns[1 - side]}`}>
            <span className="flex gap-1">
              {[1, 2, 3].map((n) => (
                <Banner key={n} on={verdict.crowns[side] >= n} team="blue" />
              ))}
            </span>
            <Title as="span" className="text-2xl">
              {verdict.crowns[side]} × {verdict.crowns[1 - side]}
            </Title>
            <span className="flex gap-1">
              {[1, 2, 3].map((n) => (
                <Banner key={n} on={verdict.crowns[1 - side] >= n} team="red" />
              ))}
            </span>
          </p>
          <div className="flex items-center justify-center gap-4 text-lg font-extrabold tabular-nums">
            {end.mode === 'ranked' && (
              <span className="flex items-center gap-1">
                {end.trophies > 0 ? '+' : ''}
                {end.trophies} <Cup />
              </span>
            )}
            <span className="flex items-center gap-1">
              +{end.coins} <Coin />
            </span>
            <span className="text-[#14756b]">+{end.xp} XP</span>
            {end.pack && <Chest pack={end.pack} className="w-12" />}
          </div>
          {end.mode !== 'cpu' && end.coins > 0 && (
            <p className="text-xs text-[#474264]">
              Todos os jogadores ganham as mesmas {end.coins} moedas. A vitória rende mais XP{end.mode === 'ranked' ? ' e troféus' : ''}.
            </p>
          )}
          {end.mode !== 'cpu' && end.coins === 0 && <p className="text-xs text-[#474264]">Sem moedas nesta: duelo curto demais, ausência ou limite diário de amistosos.</p>}
          <LevelBar xp={end.xpTotal} />
          {end.leveled !== null && (
            <div className="flex items-center justify-center gap-3 rounded-xl border-[3px] border-[#1a1424] bg-[#bff5ea] p-3 text-left motion-safe:animate-in motion-safe:zoom-in-75">
              <Chest pack={cap} className="w-12" />
              <p className="leading-tight font-bold">
                Nível {pelejaLevel(end.xpTotal).level}!<span className="block text-xs">+1 {PELEJA_PACKS[cap].name}</span>
              </p>
            </div>
          )}
          {end.promoted && me && (
            <div className="flex items-center justify-center gap-3 rounded-xl border-[3px] border-[#1a1424] bg-[#ffd778] p-3 text-left">
              <RankBadge trophies={me.trophies} />
              <p className="leading-tight font-bold">
                Patente nova!
                <span className="block text-xl font-black">{rankLabel(me.trophies)}</span>
                <span className="text-xs">+1 {PELEJA_PACKS.patente.name}</span>
              </p>
            </div>
          )}
          <Btn className="w-full text-lg" onClick={closeEnd}>
            Continuar
          </Btn>
        </div>
      </div>
    </div>
  );
}
