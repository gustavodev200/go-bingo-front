'use client';

import { useState, type ReactNode } from 'react';
import {
  PELEJA_BREATH, PELEJA_CARD_IDS, PELEJA_CARDS, PELEJA_DECK_SIZE, PELEJA_FRIENDLY_LEVEL, PELEJA_MAX_LEVEL, PELEJA_NEW_CARD_EVERY, PELEJA_ODDS, PELEJA_PACKS, PELEJA_PRIZES, PELEJA_RANKS, PELEJA_RARITIES, PELEJA_RARITY_NAMES,
} from '@/contracts'; // prettier-ignore
import { CostTag, Envelope, Portrait, RarityName, Row, Sheet, Slab, Tabs } from './ui';

const PAGES = [
  ['jogo', 'O jogo'],
  ['jogar', 'Como jogar'],
  ['campo', 'O campo'],
  ['cartas', 'Cartas'],
  ['patentes', 'Patentes'],
  ['ganhar', 'Ganhar cartas'],
  ['amigos', 'Amigos'],
  ['dicas', 'Dicas'],
] as const;
type Page = (typeof PAGES)[number][0];

const P = ({ children }: { children: ReactNode }) => <p className="text-[15px] leading-relaxed">{children}</p>;
const Item = ({ art, title, children }: { art?: ReactNode; title: string; children: ReactNode }) => (
  <Row className="items-start">
    {art}
    <span className="text-sm leading-snug">
      <b className="block text-base">{title}</b>
      {children}
    </span>
  </Row>
);
const Step = ({ n }: { n: number }) => (
  <Slab as="span" className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#c62f22] text-lg text-white">
    {n}
  </Slab>
);

/** Manual do jogo. Os números saem das tabelas de balanceamento. */
export function Manual({ onClose }: { onClose(): void }) {
  const [page, setPage] = useState<Page>('jogo');
  return (
    <Sheet title="Manual" onClose={onClose} wide tabs={<Tabs value={page} options={PAGES} onChange={setPage} />}>
      <div className="space-y-3">{BODY[page]()}</div>
    </Sheet>
  );
}

const total = PELEJA_RARITIES.reduce((n, r) => n + PELEJA_ODDS[r].weight, 0);
const BODY: Record<Page, () => ReactNode> = {
  jogo: () => (
    <>
      <div className="flex justify-center gap-1">
        {(['saci', 'boi', 'iara'] as const).map((id) => (
          <Portrait key={id} id={id} className="w-24" />
        ))}
      </div>
      <P>
        <b>Peleja</b> é um duelo de cartas ao vivo, um contra um. Em cordel, peleja é a disputa entre dois cantadores; aqui, quem disputa são as assombrações, os bichos e a gente do folclore brasileiro, recortados em papel.
      </P>
      <P>
        Você é o cordão <b className="text-[#1f66ad]">Azul</b>, o rival é o <b className="text-[#c62f22]">Encarnado</b>. Cada um tem duas torres de violeiro e um coreto. Vence quem derrubar mais, em 3 minutos.
      </P>
      <P>Tudo se ganha jogando. Não existe compra com dinheiro de verdade.</P>
    </>
  ),
  jogar: () => (
    <>
      <Item art={<Step n={1} />} title="Olhe o fôlego">
        A sanfona embaixo enche sozinha até {PELEJA_BREATH.max / 1000}. Cada carta gasta o número azul do canto.
      </Item>
      <Item art={<Step n={2} />} title="Solte uma carta">
        Arraste da mão até o campo, ou toque na carta e depois no lugar. No teclado, 1 a 4 escolhem a carta.
      </Item>
      <Item art={<Step n={3} />} title="Elas lutam sozinhas">
        Cada carta anda, escolhe o alvo e bate por conta própria. O seu trabalho é a hora e o lugar.
      </Item>
      <Item art={<Step n={4} />} title="A mão gira">
        Você leva {PELEJA_DECK_SIZE} cartas e vê 4. A que saiu vai para o fim da fila; a próxima aparece ao lado.
      </Item>
      <Item art={<Step n={5} />} title="Feche a conta">
        Cada torre vale 1 estandarte. Derrubar o coreto vale 3 e acaba na hora. No último minuto o fôlego dobra. Empatou? Mais 1 minuto: a primeira torre decide; se ninguém derrubar, perde quem tiver a torre mais machucada.
      </Item>
    </>
  ),
  campo: () => (
    <>
      <Item art={<Portrait id="violeiro" className="w-16 shrink-0" />} title="Torres de violeiro">
        Uma de cada lado. Derrubar uma abre aquele pedaço do campo rival para você soltar cartas.
      </Item>
      <Item art={<Portrait id="coreto" className="w-16 shrink-0" />} title="Coreto">
        A casa do mestre sanfoneiro, no fundo. Caiu, acabou.
      </Item>
      <Item title="Riacho e três passagens">Quem anda por terra atravessa pelo vau das pedras, pelo terreiro ou pela pinguela. Quem voa, nada ou pula vai direto.</Item>
      <Item title="Terreiro: a roda do meio">
        Fique sozinho no centro por um segundo e meio e ele é seu: o fôlego enche {Math.round((PELEJA_BREATH.yardBonus / PELEJA_BREATH.regen) * 100)}% mais rápido até o rival tomar de volta.
      </Item>
    </>
  ),
  cartas: () => (
    <>
      <P>São {PELEJA_CARD_IDS.length} cartas: tropas, construções e magias. Cada nível dá +8% de vida e dano, até o {PELEJA_MAX_LEVEL}.</P>
      <div className="grid gap-2 sm:grid-cols-2">
        {PELEJA_CARD_IDS.map((id) => {
          const c = PELEJA_CARDS[id];
          return (
            <Row key={id} className="items-start">
              <Portrait id={id} className="w-14 shrink-0" />
              <span className="min-w-0 flex-1 text-sm leading-snug">
                <b className="block text-base">{c.name}</b>
                <RarityName rarity={c.rarity} />
                <span className="mt-1 block">{c.tip}</span>
              </span>
              <CostTag cost={c.cost} />
            </Row>
          );
        })}
      </div>
    </>
  ),
  patentes: () => (
    <>
      <P>
        Só a peleja <b>ranqueada</b> dá troféus: perto de +30 na vitória e −20 na derrota, mais se o rival for mais forte e menos se for mais fraco. São {PELEJA_RANKS.length} patentes, de {PELEJA_RANKS[0].name} a {PELEJA_RANKS.at(-1)!.name}.
      </P>
      <P>
        <b>Patente alcançada não se perde:</b> a derrota pode baixar a divisão (I, II, III), nunca a patente. Cada patente nova rende um envelope especial e, mais para cima, o campo muda de hora.
      </P>
      <P>O ranking tem três listas: geral, temporada (troféus ganhos no mês) e só entre amigos.</P>
    </>
  ),
  ganhar: () => (
    <>
      <Item art={<Envelope pack="feira" className="w-14 shrink-0" />} title={PELEJA_PACKS.feira.name}>
        Vitória ranqueada (as {PELEJA_PRIZES.ranked.packsPerDay} primeiras do dia) e no treino (as {PELEJA_PRIZES.cpu.packsPerDay} primeiras). {PELEJA_PACKS.feira.draws} cartas.
      </Item>
      <Item art={<Envelope pack="diario" className="w-14 shrink-0" />} title={PELEJA_PACKS.diario.name}>
        Um grátis por dia. {PELEJA_PACKS.diario.draws} cartas.
      </Item>
      <Item art={<Envelope pack="patente" className="w-14 shrink-0" />} title={PELEJA_PACKS.patente.name}>
        Ao subir de patente. {PELEJA_PACKS.patente.draws} cartas.
      </Item>
      <P>
        A cada {PELEJA_NEW_CARD_EVERY} envelopes sem novidade, vem uma carta inédita garantida, enquanto faltar alguma liberada para você. Chance de cada raridade por carta, com todas liberadas:
      </P>
      <ul className="grid grid-cols-2 gap-2 text-sm">
        {PELEJA_RARITIES.map((r) => (
          <li key={r} className="rounded-md bg-white/60 px-2.5 py-1.5">
            <b>{PELEJA_RARITY_NAMES[r]}</b>: {((PELEJA_ODDS[r].weight / total) * 100).toLocaleString('pt-BR')}%
            {PELEJA_ODDS[r].tier > 0 && <span className="block text-xs">desde {PELEJA_RANKS[PELEJA_ODDS[r].tier].name}</span>}
          </li>
        ))}
      </ul>
      <P>Cópias repetidas servem para melhorar a carta, junto com tostões. Na feira há quatro ofertas novas por dia.</P>
    </>
  ),
  amigos: () => (
    <>
      <Item art={<Step n={1} />} title="Sala com link">
        Em Amigos, toque em Criar sala e mande o link ou o código. Quem abrir cai direto na peleja.
      </Item>
      <Item art={<Step n={2} />} title="Etiqueta e desafio">
        Troque etiquetas (#ABC2345) para virar amigos. Quem estiver online aparece com o botão Desafiar.
      </Item>
      <P>No amistoso todas as cartas jogam no nível {PELEJA_FRIENDLY_LEVEL}: ganha quem jogar melhor. Não vale troféu nem prêmio.</P>
      <P>Caiu a internet? Abra o jogo de novo: você volta para a mesma peleja. Depois de 1 minuto fora, ela é entregue ao rival.</P>
    </>
  ),
  dicas: () => (
    <>
      <Item title="Não gaste tudo de uma vez">Fôlego zerado é convite para o contra-ataque.</Item>
      <Item title="Resistente na frente, atirador atrás">Zabumbeiro abre caminho, Rendeira limpa.</Item>
      <Item title="Tenha resposta para o ar">Muita tropa só bate no chão. Leve Rendeira, Fulozinha, Curupira ou Urubus.</Item>
      <Item title="Construção no meio chama atenção">Bode e Boi só querem parede: uma Carranca os tira da rota das torres.</Item>
      <Item title="Dispute o terreiro">Uma tropa barata no centro, na hora certa, vale fôlego a partida inteira.</Item>
      <Item title="Troque bem">Pare um ataque de 6 com uma carta de 3 e ataque com a sobra.</Item>
    </>
  ),
};
