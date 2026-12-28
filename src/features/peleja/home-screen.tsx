'use client';

import { ArrowLeft, BookOpen, Bot, History, Layers, Settings2, Share2, Store, Swords, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { PELEJA_CARDS, PELEJA_PACKS, pelejaRank, pelejaUpgrade, type PelejaCardId, type PelejaMe, type PelejaPack } from '@/contracts';
import { cn } from '@/lib/utils';
import { sfx } from './audio';
import { Manual } from './manual';
import { DeckPanel, FriendsPanel, HistoryPanel, RankingPanel, SettingsPanel, ShopPanel } from './panels';
import { usePeleja, type Panel } from './store';
import { Btn, Bunting, CardFace, Coin, Envelope, Hat, Portrait, RankBadge, rankLabel, Slab } from './ui';

export function HomeScreen({ me }: { me: PelejaMe }) {
  const { panel, open, waiting, run, wait, act, openPack, busy, loot, challenge } = usePeleja();
  const rank = pelejaRank(me.trophies);
  const step = rank.next ? (me.trophies - rank.from) / (rank.next - rank.from) : 1;
  const { cards, packs, day } = me.state;
  const upgrades = Object.entries(cards).filter(([id, c]) => {
    const p = pelejaUpgrade(id as PelejaCardId, c.l);
    return p && c.n >= p.copies && me.coins >= p.coins;
  }).length;

  async function ranked() {
    wait({ kind: 'queue', since: Date.now() });
    if ((await run('queue', {})) === undefined) wait(null);
  }
  const nav: [Panel, string, typeof Layers, number][] = [
    ['deck', 'Baralho', Layers, upgrades],
    ['shop', 'Feira', Store, 0],
    ['ranking', 'Ranking', Trophy, 0],
    ['friends', 'Amigos', Users, me.requests],
  ];
  return (
    <div className="absolute inset-0 flex flex-col overflow-y-auto bg-[#e6c07a] bg-[repeating-linear-gradient(45deg,#deb469_0_18px,transparent_18px_36px)] text-[#1d1411]">
      <header className="border-b-[3px] border-[#1d1411] bg-[#f7e9c9] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 py-1.5">
          <Link href="/" aria-label="Voltar aos jogos" className="grid size-11 place-items-center">
            <ArrowLeft className="size-6" strokeWidth={3} />
          </Link>
          <p className="min-w-0 flex-1 leading-tight">
            <b className="block truncate">{me.name}</b>
            <span className="text-xs">#{me.tag}</span>
          </p>
          <span className="flex items-center gap-1 rounded-lg border-2 border-[#1d1411] bg-white px-2 py-1 font-extrabold tabular-nums" aria-label={`${me.coins} tostões`}>
            <Coin /> {me.coins}
          </span>
          <button type="button" aria-label="Últimas pelejas" onClick={() => open('history')} className="grid size-11 place-items-center">
            <History className="size-6" />
          </button>
          <button type="button" aria-label="Ajustes" onClick={() => open('settings')} className="grid size-11 place-items-center">
            <Settings2 className="size-6" />
          </button>
        </div>
        <Bunting className="h-5 translate-y-full" />
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-evenly gap-3.5 px-4 pt-7 pb-4">
        <div className="relative flex w-full items-end justify-center">
          <Portrait id="boitata" className="-mr-3 w-[27%] max-w-[min(9rem,15vh)] motion-safe:animate-[bounce_3.200s_ease-in-out_infinite]" />
          <div className="z-10 text-center">
            <Slab as="h1" className="text-[clamp(2.500rem,min(15vw,10vh),5.500rem)] text-[#c62f22] [paint-order:stroke] [text-shadow:0_5px_0_#1d1411,3px_0_0_#f7e9c9,-3px_0_0_#f7e9c9,0_-3px_0_#f7e9c9]">
              Peleja
            </Slab>
            <p className="mt-3 text-sm font-bold">Duelo de cartas do folclore, ao vivo</p>
          </div>
          <Portrait id="saci" side={1} className="-ml-3 w-[27%] max-w-[min(9rem,15vh)] motion-safe:animate-[bounce_2.700s_ease-in-out_infinite]" />
        </div>

        <button type="button" onClick={() => open('ranking')} className="flex w-full max-w-md items-center gap-3 rounded-2xl border-[3px] border-[#1d1411] bg-[#f7e9c9] p-3 text-left shadow-[0_4px_0_#1d1411]">
          <RankBadge trophies={me.trophies} className="size-18" />
          <span className="min-w-0 flex-1">
            <span className="text-xs font-bold text-[#5d4433]">Sua patente</span>
            <Slab as="span" className="block text-xl">
              {rankLabel(me.trophies)}
            </Slab>
            <span className="mt-2 block h-3.5 overflow-hidden rounded-full border-2 border-[#1d1411] bg-white">
              <span className="block h-full bg-[#c62f22]" style={{ width: `${step * 100}%` }} />
            </span>
            <span className="mt-1 flex items-center gap-1 text-xs font-bold tabular-nums">
              <Hat className="size-4" /> {me.trophies}
              {rank.next && ` / ${rank.next}`} · {me.wins} {me.wins === 1 ? 'vitória' : 'vitórias'}{me.streak >= 2 && ` · ${me.streak} seguidas`}
            </span>
          </span>
        </button>

        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          <Btn className="col-span-2 min-h-16 text-2xl" onClick={() => void ranked()}>
            <Swords className="size-7" strokeWidth={2.500} /> Pelejar
          </Btn>
          <Btn tone="blue" className="min-h-13 px-2 text-base whitespace-nowrap" onClick={() => open('friends')}>
            <Users className="size-5" /> Com amigos
          </Btn>
          <Btn tone="gold" className="min-h-13 text-base" onClick={() => void run('train', {})}>
            <Bot className="size-5" /> Treinar
          </Btn>
        </div>

        <div className="grid w-full max-w-md grid-cols-3 gap-2.5">
          {(['feira', 'diario', 'patente'] as PelejaPack[]).map((p) => {
            const claim = p === 'diario' && !day.daily;
            const n = packs[p];
            return (
              <button
                key={p}
                type="button"
                disabled={busy || (!n && !claim)}
                onClick={() => void (claim ? act('daily', {}).then((ok) => (ok ? openPack(p) : undefined)) : openPack(p))}
                className="relative flex flex-col items-center gap-1 rounded-xl border-[3px] border-[#1d1411] bg-[#f7e9c9] px-1 py-2 text-xs leading-tight font-bold shadow-[0_3px_0_#1d1411] disabled:opacity-60 disabled:grayscale-[.7]"
              >
                <Envelope pack={p} className={cn('w-14', (n > 0 || claim) && 'motion-safe:animate-[peleja-wiggle_1.600s_ease-in-out_infinite]')} />
                {PELEJA_PACKS[p].name}
                <span className="text-[#5d4433]">{claim ? 'Grátis hoje' : n ? 'Toque para abrir' : p === 'patente' ? 'Suba de patente' : p === 'diario' ? 'Volta amanhã' : 'Vença pelejas'}</span>
                {n > 0 && <Dot n={n} />}
              </button>
            );
          })}
        </div>
      </main>

      <nav aria-label="Peleja" className="sticky bottom-0 border-t-[3px] border-[#1d1411] bg-[#1d1411] pb-[env(safe-area-inset-bottom)] text-[#f7e9c9]">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {nav.map(([id, label, Icon, n]) => (
            <button key={id} type="button" onClick={() => open(id)} className="relative flex min-h-15 flex-col items-center justify-center gap-0.5 text-xs font-bold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#ffd25e]">
              <Icon className="size-6" />
              {label}
              {n > 0 && <Dot n={n} />}
            </button>
          ))}
          <button type="button" aria-label="Manual: como jogar" onClick={() => open('manual')} className="flex min-h-15 flex-col items-center justify-center gap-0.5 bg-[#f2b632] text-xs font-extrabold text-[#1d1411]">
            <BookOpen className="size-6" />
            Manual
          </button>
        </div>
      </nav>

      {panel === 'deck' && <DeckPanel me={me} />}
      {panel === 'shop' && <ShopPanel me={me} />}
      {panel === 'ranking' && <RankingPanel me={me} />}
      {panel === 'friends' && <FriendsPanel me={me} />}
      {panel === 'history' && <HistoryPanel />}
      {panel === 'settings' && <SettingsPanel />}
      {panel === 'manual' && <Manual onClose={() => open(null)} />}
      {waiting && <WaitingScreen />}
      {loot && <LootScreen />}
      {challenge && !waiting && <ChallengeCard />}
      {!me.state.tutorial && !panel && !waiting && <Welcome />}
    </div>
  );
}
const Dot = ({ n }: { n: number }) => <span className="absolute top-1 right-1 grid size-5.5 place-items-center rounded-full border-2 border-[#1d1411] bg-[#c62f22] text-[11px] font-black text-white">{n > 9 ? '9+' : n}</span>;

function WaitingScreen() {
  const { waiting, cancelWait, run } = usePeleja();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);
  if (!waiting) return null;
  const link = waiting.kind === 'room' ? `${window.location.origin}/peleja?sala=${waiting.code}` : '';
  async function share() {
    const text = 'Bora pelejar? Entra na minha sala:';
    try {
      if (navigator.share) await navigator.share({ title: 'Peleja', text, url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast.success('Link copiado');
      }
    } catch {
      /* cancelou o compartilhamento */
    }
  }
  return (
    <div role="dialog" aria-label="Esperando rival" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#1f66ad] p-6 text-center text-white">
      <div className="w-full max-w-sm space-y-5">
        <div className="flex justify-center">
          <Portrait id="lobisomem" className="w-32 motion-safe:animate-bounce" />
        </div>
        {waiting.kind === 'queue' && (
          <>
            <Slab className="text-3xl">Procurando rival…</Slab>
            <p className="font-display text-2xl tabular-nums">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </p>
            <p className="text-sm">{seconds < 15 ? 'Buscando alguém da sua altura.' : 'Pouca gente na fila agora. Chame um amigo ou treine enquanto isso.'}</p>
            {seconds >= 15 && (
              <Btn tone="gold" className="w-full" onClick={() => void run('train', {})}>
                <Bot className="size-5" /> Treinar contra a máquina
              </Btn>
            )}
          </>
        )}
        {waiting.kind === 'room' && (
          <>
            <Slab className="text-2xl">Sala aberta</Slab>
            <p>Mande o link ou o código. A peleja começa assim que alguém entrar.</p>
            <p className="rounded-xl border-4 border-dashed border-[#ffd25e] py-4 font-mono text-5xl font-black tracking-[.18em]" aria-label={`Código ${waiting.code.split('').join(' ')}`}>
              {waiting.code}
            </p>
            <Btn tone="gold" className="w-full text-base" onClick={() => void share()}>
              <Share2 className="size-5" /> Mandar o link
            </Btn>
          </>
        )}
        {waiting.kind === 'challenge' && (
          <>
            <Slab className="text-2xl">Desafio enviado</Slab>
            <p>Esperando {waiting.name} aceitar…</p>
          </>
        )}
        <Btn tone="paper" className="w-full" onClick={cancelWait}>
          Cancelar
        </Btn>
      </div>
    </div>
  );
}

function ChallengeCard() {
  const { challenge, answer } = usePeleja();
  if (!challenge) return null;
  return (
    <div role="alertdialog" aria-label={`${challenge.name} desafiou você`} className="fixed inset-x-3 top-3 z-[60] mx-auto max-w-sm rounded-2xl border-4 border-[#1d1411] bg-[#ffd25e] p-4 shadow-[0_6px_0_#1d1411] motion-safe:animate-in motion-safe:slide-in-from-top-10">
      <div className="mb-3 flex items-center gap-3">
        <RankBadge trophies={challenge.trophies} className="size-12" />
        <p className="leading-tight font-bold">
          <span className="block text-lg font-black">{challenge.name}</span>
          chamou você para a peleja!
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Btn tone="paper" onClick={() => void answer(false)}>
          Agora não
        </Btn>
        <Btn onClick={() => void answer(true)}>Aceitar</Btn>
      </div>
    </div>
  );
}

/** Abre o envelope carta por carta. */
function LootScreen() {
  const { loot, closeLoot } = usePeleja();
  const [shown, setShown] = useState(0);
  const total = loot?.loot.cards.length ?? 0;
  if (!loot) return null;
  const card = loot.loot.cards[shown - 1];
  const done = shown > total;
  const next = () => {
    if (done) return closeLoot();
    const coming = loot.loot.cards[shown];
    sfx(coming?.fresh ? 'fresh' : coming ? 'card' : 'coin');
    setShown(shown + 1);
  };
  return (
    <button type="button" aria-label={done ? 'Fechar' : 'Próxima carta'} onClick={next} className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-[repeating-conic-gradient(#c62f22_0_15deg,#a9241a_15deg_30deg)] p-6 text-[#f7e9c9]">
      {shown === 0 && (
        <span className="flex flex-col items-center gap-5">
          <Envelope pack={loot.pack} className="w-52 motion-safe:animate-[peleja-wiggle_.700s_ease-in-out_infinite]" />
          <Slab as="span" className="text-2xl">
            {PELEJA_PACKS[loot.pack].name}
          </Slab>
          <span className="font-bold">Toque para rasgar</span>
        </span>
      )}
      {card && (
        <span key={shown} className="flex w-48 flex-col items-center gap-4 text-lg motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:spin-in-6 motion-safe:duration-300">
          {card.fresh && (
            <Slab as="span" className="text-3xl text-[#ffd25e]">
              Carta nova!
            </Slab>
          )}
          <CardFace id={card.card} />
          <Slab as="span" className="text-4xl">
            ×{card.copies}
          </Slab>
          <span className="text-center text-sm font-semibold">{PELEJA_CARDS[card.card].text}</span>
        </span>
      )}
      {done && (
        <span className="flex w-full max-w-md flex-col items-center gap-6">
          <span className="grid w-full grid-cols-3 gap-4 text-xs">
            {loot.loot.cards.map((c) => (
              <CardFace key={c.card} id={c.card}>
                <span className="absolute right-1 bottom-1 rounded-md bg-[#1d1411] px-1.5 text-sm font-extrabold text-white">×{c.copies}</span>
              </CardFace>
            ))}
          </span>
          <span className="flex items-center gap-2 text-2xl font-black">
            +{loot.loot.coins + loot.loot.refund} <Coin className="size-8" />
          </span>
          <span className="font-bold">Toque para guardar</span>
        </span>
      )}
    </button>
  );
}

/** Primeira visita: o essencial em três quadros e um treino. */
function Welcome() {
  const { act, run } = usePeleja();
  const [step, setStep] = useState(0);
  const pages: { art: PelejaCardId[]; title: string; text: string }[] = [
    { art: ['boi', 'iara'], title: 'Bem-vindo à Peleja', text: 'Duelo ao vivo entre dois cordões, com as assombrações e os bichos do folclore. Derrube mais torres que o rival em 3 minutos.' },
    { art: ['barro', 'rendeira'], title: 'Arraste cartas para o campo', text: 'Cada carta gasta fôlego, que enche sozinho na sanfona. Solte do seu lado do riacho; elas andam e lutam por conta própria.' },
    { art: ['zabumba', 'vaqueiro'], title: 'Tome o terreiro', text: 'Uma tropa sua sozinha na roda do meio faz o fôlego encher mais rápido. O resto está no Manual, no canto da tela.' },
  ];
  const p = pages[step];
  const finish = async (train: boolean) => {
    if ((await act('tutorial_done', {})) && train) await run('train', {});
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={p.title} className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#1d1411]/70 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border-4 border-[#1d1411] bg-[#f7e9c9] text-center">
        <div className="flex justify-center gap-2 bg-[#1f66ad] pt-4 pb-1">
          {p.art.map((id) => (
            <Portrait key={id} id={id} className="w-32" />
          ))}
        </div>
        <Bunting className="h-5" />
        <div className="space-y-3 p-5 pt-2">
          <Slab className="text-2xl text-[#c62f22]">{p.title}</Slab>
          <p className="min-h-24 text-[15px] leading-relaxed">{p.text}</p>
          {step < pages.length - 1 ? (
            <Btn className="w-full text-base" onClick={() => setStep(step + 1)}>
              Próximo
            </Btn>
          ) : (
            <Btn className="w-full text-base" onClick={() => void finish(true)}>
              Fazer um treino
            </Btn>
          )}
          <button type="button" onClick={() => void finish(false)} className="min-h-11 px-4 text-sm font-bold underline">
            Pular
          </button>
        </div>
      </div>
    </div>
  );
}
