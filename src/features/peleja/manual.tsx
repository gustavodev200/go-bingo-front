'use client';

import { useState, type ReactNode } from 'react';
import {
  PELEJA_BREATH, PELEJA_CARD_IDS, PELEJA_CARDS, PELEJA_DECK_SIZE, PELEJA_FRIENDLY_LEVEL, PELEJA_MAX_LEVEL, PELEJA_NEW_CARD_EVERY, PELEJA_ODDS, PELEJA_PACKS, PELEJA_PRIZES, PELEJA_RANKS, PELEJA_RARITIES, PELEJA_RARITY_NAMES, PELEJA_WORLDS, type PelejaWorld,
} from '@/contracts'; // prettier-ignore
import { CostTag, Chest, Portrait, RarityName, Row, Sheet, Title, Tabs } from './ui';

const PAGES = [
  ['jogo', 'O jogo'],
  ['jogar', 'Como jogar'],
  ['campo', 'O campo'],
  ['cartas', 'Cartas'],
  ['poderes', 'Poderes'],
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
  <Title as="span" className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#d42a48] text-lg text-white">
    {n}
  </Title>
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

const LOCKED = PELEJA_CARD_IDS.filter((id) => PELEJA_CARDS[id].unlock);
const total = PELEJA_RARITIES.reduce((n, r) => n + PELEJA_ODDS[r].weight, 0);
const BODY: Record<Page, () => ReactNode> = {
  jogo: () => (
    <>
      <div className="flex justify-center gap-1">
        {(['nilo', 'zenite', 'meianoite'] as const).map((id) => (
          <Portrait key={id} id={id} live className="w-28" />
        ))}
      </div>
      <P>
        <b>Dez Mundos</b> é um duelo de cartas ao vivo, um contra um. Um portal rachou o céu e juntou dez mundos no mesmo campo. Cada um mandou seus heróis; cada um tem seu vilão. No alto de todos
        brilha Zênite, a Última Estrela, a carta mais forte e mais cara do jogo.
      </P>
      <P>
        Você comanda o time <b className="text-[#2f62d0]">Azul</b>; o rival, o <b className="text-[#d42a48]">Vermelho</b>. Cada um tem duas torres e um castelo. Vence quem derrubar mais, em 3 minutos.
      </P>
      <P>Tudo se ganha jogando. Não existe compra com dinheiro de verdade.</P>
    </>
  ),
  jogar: () => (
    <>
      <Item art={<Step n={1} />} title="Olhe a mana">
        Os cristais embaixo enchem sozinhos até {PELEJA_BREATH.max / 1000}. Cada carta gasta o número do cristal roxo no canto dela.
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
        Cada torre vale 1 estrela. Derrubar o castelo vale 3 e acaba na hora. No último minuto a mana dobra. Empatou? Mais 1 minuto: a primeira torre decide; se ninguém derrubar, perde quem tiver a
        torre mais machucada.
      </Item>
    </>
  ),
  campo: () => (
    <>
      <Item art={<Portrait id="torre" className="w-16 shrink-0" />} title="Torres">
        Uma de cada lado. Derrubar uma abre aquele pedaço do campo rival para você soltar cartas.
      </Item>
      <Item art={<Portrait id="castelo" className="w-16 shrink-0" />} title="Castelo">
        No fundo do campo, com um cristal que dispara energia. Caiu, acabou.
      </Item>
      <Item title="Rio e três passagens">Quem anda por terra atravessa pela ponte de pedra, pelo portal ou pela ponte de tábuas. Quem voa, nada ou salta até o alvo vai direto.</Item>
      <Item title="Portal: o meio do campo">
        Fique sozinho no centro por um segundo e meio e ele é seu: a mana enche {Math.round((PELEJA_BREATH.yardBonus / PELEJA_BREATH.regen) * 100)}% mais rápido até o rival tomar de volta.
      </Item>
    </>
  ),
  cartas: () => (
    <>
      <P>
        São {PELEJA_CARD_IDS.length} cartas de dez mundos: tropas, construções e magias. Cada nível dá +8% de vida e dano, até o {PELEJA_MAX_LEVEL}. {LOCKED.length} delas só aparecem a partir de certa
        patente.
      </P>
      {(Object.keys(PELEJA_WORLDS) as PelejaWorld[]).map((world) => (
        <section key={world} className="space-y-2">
          <Title as="h3" className="pt-2 text-lg text-[#2f62d0]">
            {PELEJA_WORLDS[world]}
          </Title>
          <div className="grid gap-2 sm:grid-cols-2">
            {PELEJA_CARD_IDS.filter((id) => PELEJA_CARDS[id].world === world).map((id) => {
              const c = PELEJA_CARDS[id];
              return (
                <Row key={id} className="items-start">
                  <Portrait id={id} className="w-14 shrink-0" />
                  <span className="min-w-0 flex-1 text-sm leading-snug">
                    <b className="block text-base">{c.name}</b>
                    <RarityName rarity={c.rarity} />
                    {c.villain && <b className="ml-1.5 text-xs text-[#d42a48]">Vilão</b>}
                    <span className="mt-1 block">{c.tip}</span>
                    {c.unlock && <b className="mt-1 block text-xs">Libera na patente {PELEJA_RANKS[c.unlock].name}</b>}
                  </span>
                  <CostTag cost={c.cost} />
                </Row>
              );
            })}
          </div>
        </section>
      ))}
    </>
  ),
  poderes: () => (
    <>
      <P>Toque numa carta no Baralho para ver os poderes dela. Os principais:</P>
      <Item title="Escudo">A bolha azul apanha antes da vida. Quebrou, não volta.</Item>
      <Item title="Raio em cadeia">Salta do alvo para os vizinhos, com 60% do dano. Bom contra bando.</Item>
      <Item title="Sequência">Cada golpe seguido no mesmo alvo dói mais, até 4 vezes. Troque o alvo e recomeça.</Item>
      <Item title="Salto">Surge ao lado do inimigo num piscar, até do outro lado do rio.</Item>
      <Item title="Paralisia">Estrelinhas em volta: o alvo não anda nem bate.</Item>
      <Item title="Cura">O anel verde devolve vida a quem estiver perto. Derrube quem cura primeiro.</Item>
      <Item title="Explosão">Pancada em volta ao entrar em campo ou ao cair. Não junte sua tropa ali.</Item>
    </>
  ),
  patentes: () => (
    <>
      <P>
        Só o duelo <b>ranqueado</b> dá troféus: perto de +30 na vitória e −20 na derrota, mais se o rival for mais forte e menos se for mais fraco. São {PELEJA_RANKS.length} patentes, de{' '}
        {PELEJA_RANKS[0].name} a {PELEJA_RANKS.at(-1)!.name}.
      </P>
      <P>
        <b>Patente alcançada não se perde:</b> a derrota pode baixar a divisão (I, II, III), nunca a patente. Cada patente nova rende uma {PELEJA_PACKS.patente.name}, pode liberar cartas novas e, mais
        para cima, o campo muda: ilha verde, forja acesa e noite de neve.
      </P>
      <P>O ranking tem três listas: geral, temporada (troféus ganhos no mês) e só entre amigos.</P>
    </>
  ),
  ganhar: () => (
    <>
      <Item art={<Chest pack="feira" className="w-14 shrink-0" />} title={PELEJA_PACKS.feira.name}>
        Vitória ranqueada (as {PELEJA_PRIZES.ranked.packsPerDay} primeiras do dia) e no treino (as {PELEJA_PRIZES.cpu.packsPerDay} primeiras). {PELEJA_PACKS.feira.draws} cartas.
      </Item>
      <Item art={<Chest pack="diario" className="w-14 shrink-0" />} title={PELEJA_PACKS.diario.name}>
        Uma grátis por dia. {PELEJA_PACKS.diario.draws} cartas.
      </Item>
      <Item art={<Chest pack="patente" className="w-14 shrink-0" />} title={PELEJA_PACKS.patente.name}>
        Ao subir de patente. {PELEJA_PACKS.patente.draws} cartas.
      </Item>
      <P>A cada {PELEJA_NEW_CARD_EVERY} cápsulas sem novidade, vem uma carta inédita garantida, enquanto faltar alguma liberada para você. Chance de cada raridade por carta, com todas liberadas:</P>
      <ul className="grid grid-cols-2 gap-2 text-sm">
        {PELEJA_RARITIES.map((r) => (
          <li key={r} className="rounded-md bg-white/60 px-2.5 py-1.5">
            <b>{PELEJA_RARITY_NAMES[r]}</b>: {((PELEJA_ODDS[r].weight / total) * 100).toLocaleString('pt-BR')}%
            {PELEJA_ODDS[r].tier > 0 && <span className="block text-xs">desde {PELEJA_RANKS[PELEJA_ODDS[r].tier].name}</span>}
          </li>
        ))}
      </ul>
      <P>Cópias repetidas servem para melhorar a carta, junto com florins. No mercado há quatro ofertas novas por dia.</P>
    </>
  ),
  amigos: () => (
    <>
      <Item art={<Step n={1} />} title="Sala com link">
        Em Amigos, toque em Criar sala e mande o link ou o código. Quem abrir cai direto no duelo.
      </Item>
      <Item art={<Step n={2} />} title="Selo e desafio">
        Troque selos (#ABC2345) para virar amigos. Quem estiver online aparece com o botão Desafiar.
      </Item>
      <P>No amistoso todas as cartas jogam no nível {PELEJA_FRIENDLY_LEVEL}: ganha quem jogar melhor. Não vale troféu nem prêmio.</P>
      <P>Caiu a internet? Abra o jogo de novo: você volta para o mesmo duelo. Depois de 1 minuto fora, ele é entregue ao rival.</P>
    </>
  ),
  dicas: () => (
    <>
      <Item title="Não gaste tudo de uma vez">Mana zerada é convite para o contra-ataque.</Item>
      <Item title="Resistente na frente, atirador atrás">
        {PELEJA_CARDS.bolinho.name} abre caminho, {PELEJA_CARDS.astra.name} limpa de longe.
      </Item>
      <Item title="Tenha resposta para o ar">
        Muita tropa só bate no chão. Leve {PELEJA_CARDS.garoa.name}, {PELEJA_CARDS.nina.name}, {PELEJA_CARDS.trovao.name} ou {PELEJA_CARDS.origamis.name}.
      </Item>
      <Item title="Construção no meio chama atenção">Quem só bate em construção desvia para ela: uma {PELEJA_CARDS.torreta.name} tira esse ataque da rota das torres.</Item>
      <Item title="Dispute o portal">Uma tropa barata no centro, na hora certa, vale mana a partida inteira.</Item>
      <Item title="Segure Zênite até a hora certa">Ela vence qualquer um sozinha, mas custa a mana inteira. Cercada por muitos, ou parada por magia, também cai.</Item>
      <Item title="Troque bem">Pare um ataque de 6 com uma carta de 3 e ataque com a sobra.</Item>
    </>
  ),
};
