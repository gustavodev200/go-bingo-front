'use client';

import { Bot, LogOut, Share2, Shuffle, Swords, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import type { PelejaMe, PelejaParty } from '@/contracts';
import { cn } from '@/lib/utils';
import { usePeleja } from './store';
import { Btn, LevelTag, NightScene, Note, RankBadge, rankLabel, Row, Title, useQuery } from './ui';

/** Equipe das duplas: dois primeiros lugares são o time Azul; os outros, o Vermelho. */
export function PartyScreen({ me, party }: { me: PelejaMe; party: PelejaParty }) {
  const { run, friendsTick, cancelWait } = usePeleja();
  const { data: friends } = useQuery('friends', {}, friendsTick);
  const host = party.host === me.userId;
  const n = party.members.length;
  const inside = new Set(party.members.map((m) => m.userId));
  const free = friends?.filter((f) => f.status === 'FRIEND' && f.online && !f.busy && !inside.has(f.userId)) ?? [];
  const link = `${window.location.origin}/peleja?dupla=${party.code}`;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: 'Capas em Duelo', text: 'Entra na minha equipe para um 2x2:', url: link });
      else {
        await navigator.clipboard.writeText(link);
        toast.success('Link copiado');
      }
    } catch {
      /* cancelou o compartilhamento */
    }
  }
  const seat = (i: number) => {
    const m = party.members[i];
    return (
      <Row key={i} className={cn('min-h-15', !m && 'border-dashed opacity-70')}>
        {m ? (
          <>
            <RankBadge trophies={m.trophies} className="size-10" />
            <span className="min-w-0 flex-1 text-left leading-tight">
              <b className="flex items-center gap-1.5">
                <LevelTag level={m.level} />
                <span className="truncate">{m.name}</span>
              </b>
              <span className="text-xs text-[#474264]">
                {rankLabel(m.trophies)}
                {m.userId === party.host && ' · anfitrião'}
              </span>
            </span>
          </>
        ) : (
          <span className="flex-1 text-sm font-semibold">Lugar vago</span>
        )}
      </Row>
    );
  };
  return (
    <div role="dialog" aria-modal="true" aria-label="Equipe" className="fixed inset-0 z-50 overflow-y-auto bg-[#17123c] text-white">
      <NightScene className="fixed inset-0" />
      <div className="relative mx-auto flex min-h-full w-full max-w-md flex-col justify-center gap-4 p-4 text-center">
        <div>
          <Title className="text-3xl">Sua equipe</Title>
          <p className="mt-1 text-sm">Duas pessoas: dupla ranqueada. Quatro: amistoso 2x2 entre vocês.</p>
        </div>
        <button
          type="button"
          onClick={() => void share()}
          className="rounded-xl border-4 border-dashed border-[#ffd778] bg-[#1a1448]/80 py-3"
          aria-label={`Mandar o link da equipe, código ${party.code.split('').join(' ')}`}
        >
          <span className="block font-mono text-4xl font-black tracking-[.18em]">{party.code}</span>
          <span className="mt-1 flex items-center justify-center gap-1.5 text-sm font-bold text-[#ffd778]">
            <Share2 className="size-4" /> Mandar o link
          </span>
        </button>
        <div className="grid gap-3 text-[#1a1424] sm:grid-cols-2">
          {[
            ['Azul', 0, 'bg-[#2f62d0]'],
            ['Vermelho', 2, 'bg-[#d42a48]'],
          ].map(([name, from, tone]) => (
            <section key={name} className={cn('space-y-2 rounded-xl border-[3px] border-[#1a1424] p-2', tone)}>
              <Title as="h3" className="text-white">
                Time {name}
              </Title>
              {seat(from as number)}
              {seat((from as number) + 1)}
            </section>
          ))}
        </div>
        {n < 4 && (
          <div className="space-y-2 text-[#1a1424]">
            {free.map((f) => (
              <Row key={f.userId}>
                <span className="size-2.5 rounded-full border border-[#1a1424] bg-[#4fb04b]" />
                <b className="min-w-0 flex-1 truncate text-left">{f.name}</b>
                <Btn tone="green" onClick={() => void run('party_invite', { userId: f.userId }).then((ok) => ok !== undefined && toast.success(`Convite enviado para ${f.name}`))}>
                  <UserPlus className="size-5" /> Chamar
                </Btn>
              </Row>
            ))}
            {!free.length && <Note>Nenhum amigo livre agora. Mande o link: quem abrir entra direto na equipe.</Note>}
          </div>
        )}
        {party.searching ? (
          <p role="status" className="rounded-xl bg-[#1a1424]/80 p-3 font-bold">
            Procurando dupla rival…
          </p>
        ) : host ? (
          <div className="grid grid-cols-2 gap-3">
            {n <= 2 && (
              <Btn className="col-span-2 min-h-14 text-lg" onClick={() => void run('duo_queue', {})}>
                <Swords className="size-6" /> {n === 2 ? 'Duelar em dupla' : 'Buscar parceiro e rivais'}
              </Btn>
            )}
            {n === 4 && (
              <Btn className="col-span-2 min-h-14 text-lg" onClick={() => void run('party_start', {})}>
                <Swords className="size-6" /> Começar 2x2
              </Btn>
            )}
            {n > 1 && (
              <Btn tone="blue" className={cn(n === 4 && 'col-span-2')} onClick={() => void run('party_mix', {})}>
                <Shuffle className="size-5" /> Trocar times
              </Btn>
            )}
            {n < 4 && (
              <Btn tone="gold" className={cn(n === 1 && 'col-span-2')} onClick={() => void run('duo_bots', {})}>
                <Bot className="size-5" /> Com robôs
              </Btn>
            )}
          </div>
        ) : (
          <p role="status" className="rounded-xl bg-[#1a1424]/80 p-3 font-bold">
            Esperando o anfitrião começar…
          </p>
        )}
        <Btn tone="paper" onClick={cancelWait}>
          <LogOut className="size-5" /> {party.searching ? 'Parar a busca' : 'Sair da equipe'}
        </Btn>
      </div>
    </div>
  );
}
