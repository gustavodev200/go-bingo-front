'use client';

import { ArrowLeft, BookOpen, Bot, History, Layers, Settings2, Share2, Store, Swords, Trophy, Users } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { PELEJA_CARDS, PELEJA_PACKS, pelejaLevel, pelejaRank, pelejaUpgrade, type PelejaCardId, type PelejaMe, type PelejaPack } from '@/contracts';
import { cn } from '@/lib/utils';
import { sfx } from './audio';
import { Manual } from './manual';
import { DeckPanel, FriendsPanel, HistoryPanel, RankingPanel, SettingsPanel, ShopPanel } from './panels';
import { PartyScreen } from './party-screen';
import { usePeleja, type Panel } from './store';
import { Btn, Trim, CardFace, Coin, Chest, Cup, LevelBar, LevelTag, Logo, NightScene, Portrait, RankBadge, rankLabel, Title } from './ui';

export function HomeScreen({ me }: { me: PelejaMe }) {
  const { panel, open, waiting, run, wait, act, openPack, busy, loot, challenge, party } = usePeleja();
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
  async function duo() {
    wait({ kind: 'duo', since: Date.now() });
    if ((await run('duo_queue', {})) === undefined) wait(null);
  }
  const nav: [Panel, string, typeof Layers, number][] = [
    ['deck', 'Baralho', Layers, upgrades],
    ['shop', 'Mercado', Store, 0],
    ['ranking', 'Ranking', Trophy, 0],
    ['friends', 'Amigos', Users, me.requests],
  ];
  return (
    <div className="absolute inset-0 flex flex-col overflow-y-auto bg-[#17123c] text-[#1a1424]">
      <NightScene className="fixed inset-0" />
      <header className="relative border-b-2 border-[#ffc93c] bg-[linear-gradient(#33298a,#1a1448)] text-[#f2f0ff] pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 py-1.5">
          <Link href="/" aria-label="Voltar aos jogos" className="grid size-11 place-items-center">
            <ArrowLeft className="size-6" strokeWidth={3} />
          </Link>
          <p className="min-w-0 flex-1 leading-tight">
            <b className="flex items-center gap-1.5">
              <LevelTag level={pelejaLevel(me.xp).level} />
              <span className="truncate">{me.name}</span>
            </b>
            <span className="text-xs">#{me.tag}</span>
          </p>
          <span className="flex items-center gap-1 rounded-lg border-2 border-[#ffc93c] bg-[#120e34] px-2 py-1 font-extrabold tabular-nums" aria-label={`${me.coins} florins`}>
            <Coin /> {me.coins}
          </span>
          <button type="button" aria-label="Últimos duelos" onClick={() => open('history')} className="grid size-11 place-items-center">
            <History className="size-6" />
          </button>
          <button type="button" aria-label="Ajustes" onClick={() => open('settings')} className="grid size-11 place-items-center">
            <Settings2 className="size-6" />
          </button>
        </div>
      </header>

      <main className="relative mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-evenly gap-3.5 px-4 pt-3 pb-4">
        <div className="relative flex w-full items-end justify-center">
          <Portrait id="zenite" live className="-mr-4 w-[31%] max-w-[min(11rem,18vh)]" />
          <div className="z-10 text-center">
            <Logo className="text-[clamp(2.2rem,min(12.5vw,8vh),4.6rem)]" />
            <p className="mt-4 inline-block rounded-full bg-[#1a1448]/85 px-3 py-1 text-xs font-semibold whitespace-nowrap text-[#f2f0ff]">Duelo de cartas ao vivo, 1x1 e 2x2</p>
          </div>
          <Portrait id="chefona" side={1} live mirror className="-ml-4 w-[31%] max-w-[min(11rem,18vh)]" />
        </div>

        <button
          type="button"
          onClick={() => open('ranking')}
          className="flex w-full max-w-md items-center gap-3 rounded-2xl border-[3px] border-[#1a1424] bg-[#f2f0ff] p-3 text-left shadow-[0_4px_0_#1a1424]"
        >
          <RankBadge trophies={me.trophies} className="size-18" />
          <span className="min-w-0 flex-1">
            <span className="text-xs font-bold text-[#474264]">Sua patente</span>
            <Title as="span" className="block text-xl">
              {rankLabel(me.trophies)}
            </Title>
            <span className="mt-2 block h-3.5 overflow-hidden rounded-full border-2 border-[#1a1424] bg-white">
              <span className="block h-full bg-[#d42a48]" style={{ width: `${step * 100}%` }} />
            </span>
            <span className="mt-1 flex items-center gap-1 text-xs font-bold tabular-nums">
              <Cup className="size-4" /> {me.trophies}
              {rank.next && ` / ${rank.next}`} · {me.wins} {me.wins === 1 ? 'vitória' : 'vitórias'}
              {me.streak >= 2 && ` · ${me.streak} seguidas`}
            </span>
          </span>
        </button>

        <LevelBar xp={me.xp} className="w-full max-w-md rounded-full border-2 border-[#1a1424] bg-[#f2f0ff] px-2 py-1" />

        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          <Btn className="min-h-16 px-2 text-xl" onClick={() => void ranked()}>
            <Swords className="size-6 shrink-0" strokeWidth={2.5} />
            <span className="text-left leading-none">
              Duelar<span className="mt-1 block text-xs font-bold">1 contra 1</span>
            </span>
          </Btn>
          <Btn tone="green" className="min-h-16 px-2 text-xl" onClick={() => void duo()}>
            <Users className="size-6 shrink-0" strokeWidth={2.5} />
            <span className="text-left leading-none">
              Em dupla<span className="mt-1 block text-xs font-bold">2 contra 2</span>
            </span>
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
                className="relative flex flex-col items-center gap-1 rounded-xl border-[3px] border-[#1a1424] bg-[#f2f0ff] px-1 py-2 text-xs leading-tight font-bold shadow-[0_3px_0_#1a1424] disabled:opacity-60 disabled:grayscale-[.7]"
              >
                <Chest pack={p} className={cn('w-14', (n > 0 || claim) && 'motion-safe:animate-[peleja-wiggle_1.600s_ease-in-out_infinite]')} />
                {PELEJA_PACKS[p].name}
                <span className="text-[#474264]">{claim ? 'Grátis hoje' : n ? 'Toque para abrir' : p === 'patente' ? 'Suba de patente' : p === 'diario' ? 'Volta amanhã' : 'Vença duelos'}</span>
                {n > 0 && <Dot n={n} />}
              </button>
            );
          })}
        </div>
      </main>

      <nav aria-label="Capas em Duelo" className="sticky bottom-0 border-t-2 border-[#ffc93c] bg-[#1a1448] pb-[env(safe-area-inset-bottom)] text-[#f2f0ff]">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {nav.map(([id, label, Icon, n]) => (
            <button
              key={id}
              type="button"
              onClick={() => open(id)}
              className="relative flex min-h-15 flex-col items-center justify-center gap-0.5 text-xs font-bold focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-[#ffd778]"
            >
              <Icon className="size-6" />
              {label}
              {n > 0 && <Dot n={n} />}
            </button>
          ))}
          <button
            type="button"
            aria-label="Manual: como jogar"
            onClick={() => open('manual')}
            className="flex min-h-15 flex-col items-center justify-center gap-0.5 bg-[#ffc93c] text-xs font-extrabold text-[#1a1424]"
          >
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
      {party && !waiting && !panel && <PartyScreen me={me} party={party} />}
      {waiting && <WaitingScreen />}
      {loot && <LootScreen />}
      {challenge && !waiting && <ChallengeCard />}
      {!me.state.tutorial && !panel && !waiting && !party && <Welcome />}
    </div>
  );
}
const Dot = ({ n }: { n: number }) => (
  <span className="absolute top-1 right-1 grid size-5.5 place-items-center rounded-full border-2 border-[#1a1424] bg-[#d42a48] text-[11px] font-black text-white">{n > 9 ? '9+' : n}</span>
);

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
    const text = 'Aceita um duelo? Entre na minha sala:';
    try {
      if (navigator.share) await navigator.share({ title: 'Capas em Duelo', text, url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast.success('Link copiado');
      }
    } catch {
      /* cancelou o compartilhamento */
    }
  }
  return (
    <div role="dialog" aria-label="Esperando rival" className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#17123c] p-6 text-center text-white">
      <NightScene className="absolute inset-0" />
      <div className="relative w-full max-w-sm space-y-5">
        <div className="flex justify-center">
          <Portrait id="telhado" live className="w-40" />
        </div>
        {(waiting.kind === 'queue' || waiting.kind === 'duo') && (
          <>
            <Title className="text-3xl">{waiting.kind === 'duo' ? 'Montando as duplas…' : 'Procurando rival…'}</Title>
            <p className="font-display text-2xl tabular-nums">
              {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
            </p>
            <p className="text-sm">
              {seconds >= 15
                ? 'Pouca gente na fila agora. Chame amigos ou treine enquanto isso.'
                : waiting.kind === 'duo'
                  ? 'Buscando um parceiro e dois rivais da sua altura.'
                  : 'Buscando alguém da sua altura.'}
            </p>
            {seconds >= 15 && (
              <Btn tone="gold" className="w-full" onClick={() => void run(waiting.kind === 'duo' ? 'duo_bots' : 'train', {})}>
                <Bot className="size-5" /> {waiting.kind === 'duo' ? 'Treinar 2x2 com robôs' : 'Treinar contra a máquina'}
              </Btn>
            )}
          </>
        )}
        {waiting.kind === 'room' && (
          <>
            <Title className="text-2xl">Sala aberta</Title>
            <p>Mande o link ou o código. O duelo começa assim que alguém entrar.</p>
            <p className="rounded-xl border-4 border-dashed border-[#ffd778] py-4 font-mono text-5xl font-black tracking-[.18em]" aria-label={`Código ${waiting.code.split('').join(' ')}`}>
              {waiting.code}
            </p>
            <Btn tone="gold" className="w-full text-base" onClick={() => void share()}>
              <Share2 className="size-5" /> Mandar o link
            </Btn>
          </>
        )}
        {waiting.kind === 'challenge' && (
          <>
            <Title className="text-2xl">Desafio enviado</Title>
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
    <div
      role="alertdialog"
      aria-label={challenge.party ? `${challenge.name} chamou você para a equipe` : `${challenge.name} desafiou você`}
      className="fixed inset-x-3 top-3 z-[60] mx-auto max-w-sm rounded-2xl border-4 border-[#1a1424] bg-[#ffd778] p-4 shadow-[0_6px_0_#1a1424] motion-safe:animate-in motion-safe:slide-in-from-top-10"
    >
      <div className="mb-3 flex items-center gap-3">
        <RankBadge trophies={challenge.trophies} className="size-12" />
        <p className="leading-tight font-bold">
          <span className="block text-lg font-black">{challenge.name}</span>
          {challenge.party ? 'chama você para um 2x2!' : 'desafia você para um duelo!'}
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

/** Abre a cápsula carta por carta. */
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
    <button
      type="button"
      aria-label={done ? 'Fechar' : 'Próxima carta'}
      onClick={next}
      className="fixed inset-0 z-50 grid place-items-center overflow-hidden bg-[radial-gradient(circle,#5b3aa8,#1a1230_70%)] p-6 text-[#f2f0ff]"
    >
      {shown === 0 && (
        <span className="flex flex-col items-center gap-5">
          <Chest pack={loot.pack} className="w-52 motion-safe:animate-[peleja-wiggle_.700s_ease-in-out_infinite]" />
          <Title as="span" className="text-2xl">
            {PELEJA_PACKS[loot.pack].name}
          </Title>
          <span className="font-bold">Toque para abrir</span>
        </span>
      )}
      {shown > 0 && (
        <span
          aria-hidden
          className="absolute size-[150vmax] bg-[repeating-conic-gradient(#ffd77826_0_9deg,transparent_9deg_24deg)] [mask-image:radial-gradient(circle,#000,transparent_45%)] motion-safe:animate-[spin_40s_linear_infinite]"
        />
      )}
      {card && (
        <span
          key={shown}
          className="relative flex w-48 flex-col items-center gap-4 text-lg motion-safe:animate-in motion-safe:zoom-in-50 motion-safe:slide-in-from-bottom-24 motion-safe:spin-in-12 motion-safe:duration-500"
        >
          {card.fresh && (
            <Title as="span" className="text-3xl text-[#ffd778]">
              Carta nova!
            </Title>
          )}
          <CardFace id={card.card} live />
          <Title as="span" className="text-4xl">
            ×{card.copies}
          </Title>
          <span className="text-center text-sm font-semibold">{PELEJA_CARDS[card.card].text}</span>
        </span>
      )}
      {done && (
        <span className="relative flex w-full max-w-md flex-col items-center gap-6">
          <span className="grid w-full grid-cols-3 gap-4 text-xs">
            {loot.loot.cards.map((c) => (
              <CardFace key={c.card} id={c.card}>
                <span className="absolute right-1 bottom-1 rounded-md bg-[#1a1424] px-1.5 text-sm font-extrabold text-white">×{c.copies}</span>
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
    {
      art: ['arrancada', 'nocaute'],
      title: 'Dois universos, um portal',
      text: 'Heróis e vilões de dez equipes se encontram no mesmo campo. É um duelo ao vivo, sozinho ou em dupla: derrube mais torres que o rival em 3 minutos.',
    },
    {
      art: ['pararraio', 'vulcanica'],
      title: 'Arraste cartas para o campo',
      text: 'Cada carta gasta mana, que enche sozinha embaixo. Solte do seu lado do rio; os personagens andam e lutam por conta própria.',
    },
    {
      art: ['prumo', 'ninguem'],
      title: 'Tome o portal',
      text: 'Uma tropa sua sozinha no portal do meio faz a mana encher mais rápido. O resto está no Manual, no canto da tela.',
    },
  ];
  const p = pages[step];
  const finish = async (train: boolean) => {
    if ((await act('tutorial_done', {})) && train) await run('train', {});
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={p.title} className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-[#1a1424]/70 p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border-4 border-[#1a1424] bg-[#f2f0ff] text-center">
        <div className="relative flex justify-center gap-2 overflow-hidden pt-4 pb-1">
          <NightScene className="absolute inset-0" />
          {p.art.map((id) => (
            <Portrait key={id} id={id} live className="relative w-36" />
          ))}
        </div>
        <Trim className="h-5" />
        <div className="space-y-3 p-5 pt-2">
          <Title className="text-2xl text-[#d42a48]">{p.title}</Title>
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
