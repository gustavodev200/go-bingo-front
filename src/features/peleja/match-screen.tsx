'use client';

import { Flag, HelpCircle, MessageCircle, Settings2, WifiOff } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PELEJA_CARDS, PELEJA_EMOTES, type PelejaCardId, type PelejaEnd, type PelejaLive } from '@/contracts';
import { cn } from '@/lib/utils';
import { sfx, startMusic, stopMusic } from './audio';
import { duel, useDuel } from './duel';
import { Manual } from './manual';
import { SettingsPanel } from './panels';
import { mountStage, stageDrag } from './stage';
import { usePeleja } from './store';
import { Bunting, Btn, CardFace, Coin, Envelope, Hat, RankBadge, rankLabel, Slab } from './ui';

/** Estandarte tomado. */
const Banner = ({ on, team }: { on: boolean; team: 'blue' | 'red' }) => (
  <svg viewBox="0 0 20 26" aria-hidden className={cn('h-6 w-[18px] transition-all', on ? 'scale-110' : 'opacity-35 grayscale')}>
    <path d="M2 2h16v21l-8-6-8 6Z" fill={team === 'blue' ? '#1f66ad' : '#c62f22'} stroke="#1d1411" strokeWidth="2.500" strokeLinejoin="round" />
    <path d="m10 5 1.500 3.100 3.400.5-2.500 2.300.6 3.400-3-1.600-3 1.600.6-3.400-2.500-2.300 3.400-.5Z" fill="#ffd25e" />
  </svg>
);

export function MatchScreen({ live, end }: { live: PelejaLive; end: PelejaEnd | null }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [menu, setMenu] = useState<'emotes' | 'options' | 'manual' | 'settings' | 'giveup' | null>(null);
  const { clock, phase, crowns, yard, rivalOnline, emotes, note } = useDuel();
  const me = live.side;
  const foe = me === 0 ? 1 : 0;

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
    const p = live.players[who];
    const mine = who === me;
    return (
      <div className={cn('flex min-w-0 flex-1 items-center gap-2', !mine && 'flex-row-reverse text-right')}>
        <RankBadge trophies={p.trophies} className="size-9" />
        <div className="min-w-0">
          <p className="truncate text-sm leading-tight font-extrabold">{p.name}</p>
          <span className={cn('flex gap-0.5', !mine && 'justify-end')} role="img" aria-label={`${crowns[who]} estandartes`}>
            {[1, 2, 3].map((n) => (
              <Banner key={n} on={crowns[who] >= n} team={mine ? 'blue' : 'red'} />
            ))}
          </span>
        </div>
      </div>
    );
  };
  return (
    <div className="absolute inset-0 flex flex-col bg-[#5d3521]">
      <header className="relative z-10 border-b-[3px] border-[#1d1411] bg-[#f7e9c9] pt-[env(safe-area-inset-top)] text-[#1d1411]">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-2 py-1.5">
          {side(me)}
          <div className="w-19 shrink-0 rounded-lg border-[3px] border-[#1d1411] bg-white text-center">
            <p role="timer" className={cn('font-display text-xl leading-6 font-bold tabular-nums', phase !== 'regular' && phase !== 'count' && 'text-[#c62f22]')}>
              {Math.floor(mm / 60)}:{String(mm % 60).padStart(2, '0')}
            </p>
            <p className="bg-[#1d1411] text-[9px] leading-3.5 font-bold text-[#ffd25e] uppercase">{phase === 'overtime' ? 'desempate' : phase === 'double' ? 'fôlego ×2' : live.mode === 'ranked' ? 'ranqueada' : live.mode === 'cpu' ? 'treino' : 'amistoso'}</p>
          </div>
          {side(foe)}
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <canvas ref={canvas} aria-label="Campo da peleja" className="absolute inset-0 size-full touch-none" />
        <Emote text={emotes[foe]} className="top-2 right-3 bg-[#c62f22]" />
        <Emote text={emotes[me]} className="bottom-3 left-3 bg-[#1f66ad]" />
        {!rivalOnline && phase !== 'over' && (
          <p role="status" className="absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-[#1d1411]/85 px-3 py-1.5 text-sm font-bold whitespace-nowrap text-white">
            <WifiOff className="size-4" /> Rival caiu
          </p>
        )}
        {phase === 'count' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[#1d1411]/45">
            <div className="text-center text-[#f7e9c9]">
              <p className="rounded-lg bg-[#1d1411] px-4 py-1.5 text-lg font-bold">
                {live.players[me].name} × {live.players[foe].name}
              </p>
              <Slab as="p" className="mt-3 text-8xl text-[#ffd25e] [text-shadow:0_5px_0_#1d1411]">
                {Math.min(3, Math.max(1, -clock))}
              </Slab>
            </div>
          </div>
        )}
        {note && (
          <p role="status" className="pointer-events-none absolute bottom-3 left-1/2 w-max max-w-[70%] -translate-x-1/2 rounded-lg border-[3px] border-[#1d1411] bg-[#ffd25e] px-4 py-2 text-center font-extrabold text-[#1d1411] motion-safe:animate-in motion-safe:zoom-in-75">
            {note}
          </p>
        )}
        <div className="absolute right-2 bottom-2 flex flex-col gap-2 sm:right-[max(.5rem,calc(50%-22rem))]">
          <button type="button" aria-label="Opções" onClick={() => setMenu(menu === 'options' ? null : 'options')} className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1d1411] bg-[#f7e9c9] text-[#1d1411]">
            <Settings2 className="size-5" />
          </button>
          <button type="button" aria-label="Mandar um grito" onClick={() => setMenu(menu === 'emotes' ? null : 'emotes')} className="grid size-11 place-items-center rounded-lg border-[3px] border-[#1d1411] bg-[#f7e9c9] text-[#1d1411]">
            <MessageCircle className="size-5" />
          </button>
        </div>
        {menu === 'emotes' && (
          <div className="absolute right-15 bottom-2 sm:right-[max(3.75rem,calc(50%-18.7rem))] grid grid-cols-2 gap-1.5 rounded-xl border-[3px] border-[#1d1411] bg-[#f7e9c9] p-2 text-[#1d1411]">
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
          <div className="absolute right-15 bottom-2 sm:right-[max(3.75rem,calc(50%-18.7rem))] flex w-52 flex-col gap-2 rounded-xl border-[3px] border-[#1d1411] bg-[#f7e9c9] p-2">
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
          <div role="alertdialog" aria-label="Entregar a peleja?" className="absolute inset-x-4 bottom-4 mx-auto max-w-sm rounded-xl border-[3px] border-[#1d1411] bg-[#f7e9c9] p-4 text-center text-[#1d1411]">
            <p className="mb-3 font-bold">Entregar a peleja? Conta como derrota.</p>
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
  text === null ? null : <p className={cn('pointer-events-none absolute z-10 rounded-xl border-[3px] border-[#1d1411] px-3 py-1.5 text-lg font-extrabold text-white motion-safe:animate-in motion-safe:zoom-in-50', className)}>{PELEJA_EMOTES[text]}</p>;

function HandBar({ bonus }: { bonus: boolean }) {
  const { hand, breath, picked, phase } = useDuel();
  const [dragging, setDragging] = useState<{ card: PelejaCardId; x: number; y: number } | null>(null);
  const from = useRef<{ card: PelejaCardId; x: number; y: number; moved: boolean } | null>(null);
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
    <footer className="relative z-10 border-t-[3px] border-[#1d1411] bg-[#7b4627] pb-[max(.5rem,env(safe-area-inset-bottom))]">
      <Bunting className="h-3.5" />
      <div className="mx-auto max-w-xl px-2 lg:max-w-md [@media(max-height:740px)]:max-w-[19rem]">
        <div className="flex items-end gap-2 pt-1.5">
          <div className="w-12 shrink-0 text-center text-[6.500px] [@media(max-height:740px)]:w-10 [@media(max-height:740px)]:text-[5.500px] text-[#f7e9c9]">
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
                  aria-label={`${PELEJA_CARDS[id].name}, fôlego ${PELEJA_CARDS[id].cost}`}
                  disabled={phase === 'over'}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    from.current = { card: id, x: e.clientX, y: e.clientY, moved: false };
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
                  className={cn('touch-none transition-transform motion-safe:animate-in motion-safe:slide-in-from-left-4 focus-visible:outline-3 focus-visible:outline-[#ffd25e]', picked === id && '-translate-y-3', dragging?.card === id && 'opacity-40')}
                >
                  <CardFace id={id} level={friend ? 5 : (levels?.[id]?.l ?? 1)} className={picked === id ? 'shadow-[0_0_0_4px_#ffd25e]' : ''}>
                    {short && <span className="absolute inset-x-0 top-0 bg-[#1d1411]/60" style={{ height: `${(1 - breath / cost) * 100}%` }} />}
                  </CardFace>
                </button>
              );
            })}
          </div>
        </div>
        {/* Sanfona: as dobras abrem conforme o fôlego enche. */}
        <div className="mt-2.5 flex items-center gap-2 [@media(max-height:740px)]:mt-1.5" role="meter" aria-label="Fôlego" aria-valuemin={0} aria-valuemax={10} aria-valuenow={full}>
          <span className={cn('grid h-9 w-11 shrink-0 place-items-center rounded-l-xl rounded-r-md border-[3px] border-[#1d1411] text-lg font-black text-white', bonus ? 'bg-[#3f8a3c]' : 'bg-[#1f66ad]')}>{full}</span>
          <span className="flex h-7 flex-1 gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => {
              const k = Math.min(1, Math.max(0, breath / 1000 - i));
              return (
                <span key={i} className="relative flex-1 -skew-x-6 overflow-hidden rounded-[4px] border-2 border-[#1d1411] bg-[#3c2114]">
                  <span className={cn('absolute inset-y-0 left-0', k === 1 ? (i % 2 ? 'bg-[#f7e9c9]' : 'bg-[#ffd25e]') : 'bg-[#c99a4a]')} style={{ width: `${k * 100}%` }} />
                </span>
              );
            })}
          </span>
          <span className="h-9 w-4 shrink-0 rounded-l-md rounded-r-xl border-[3px] border-[#1d1411] bg-[#1f66ad]" />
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
  return (
    <div className="absolute inset-0 z-40 grid place-items-center overflow-y-auto bg-[#1d1411]/70 p-4">
      <div role="dialog" aria-label="Resultado" className="w-full max-w-sm overflow-hidden rounded-2xl border-4 border-[#1d1411] bg-[#f7e9c9] text-center text-[#1d1411] motion-safe:animate-in motion-safe:zoom-in-90">
        <Bunting className="h-5" />
        <div className="space-y-4 p-5 pt-3">
          <Slab className={cn('text-5xl', won ? 'text-[#1f66ad]' : draw ? 'text-[#6d675f]' : 'text-[#c62f22]')}>{won ? 'Vitória!' : draw ? 'Empate' : 'Derrota'}</Slab>
          <p className="font-bold">
            {end.gaveUp ? (won ? `${end.rival.name} entregou a peleja` : 'A peleja foi entregue') : `contra ${end.rival.name}`}
          </p>
          <p className="flex items-center justify-center gap-4" aria-label={`Placar ${verdict.crowns[side]} a ${verdict.crowns[1 - side]}`}>
            <span className="flex gap-1">
              {[1, 2, 3].map((n) => (
                <Banner key={n} on={verdict.crowns[side] >= n} team="blue" />
              ))}
            </span>
            <Slab as="span" className="text-2xl">
              {verdict.crowns[side]} × {verdict.crowns[1 - side]}
            </Slab>
            <span className="flex gap-1">
              {[1, 2, 3].map((n) => (
                <Banner key={n} on={verdict.crowns[1 - side] >= n} team="red" />
              ))}
            </span>
          </p>
          {end.mode === 'friend' ? (
            <p className="text-sm">Amistoso: vale só a honra.</p>
          ) : (
            <div className="flex items-center justify-center gap-4 text-lg font-extrabold tabular-nums">
              {end.mode === 'ranked' && (
                <span className="flex items-center gap-1">
                  {end.trophies > 0 ? '+' : ''}
                  {end.trophies} <Hat />
                </span>
              )}
              <span className="flex items-center gap-1">
                +{end.coins} <Coin />
              </span>
              {end.pack && <Envelope pack={end.pack} className="w-12" />}
            </div>
          )}
          {end.promoted && me && (
            <div className="flex items-center justify-center gap-3 rounded-xl border-[3px] border-[#1d1411] bg-[#ffd25e] p-3 text-left">
              <RankBadge trophies={me.trophies} />
              <p className="leading-tight font-bold">
                Patente nova!
                <span className="block text-xl font-black">{rankLabel(me.trophies)}</span>
                <span className="text-xs">+1 Envelope de Patente</span>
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
