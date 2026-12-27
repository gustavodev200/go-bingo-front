'use client';

import { useState } from 'react';
import {
  REINOS_BUILDING_TYPES,
  REINOS_BUILDINGS,
  REINOS_CLAN_PRICE,
  REINOS_HERO_IDS,
  REINOS_HEROES,
  REINOS_PRODUCER_HOURS,
  REINOS_SPELL_IDS,
  REINOS_SPELLS,
  REINOS_TROOP_IDS,
  REINOS_TROOPS,
  REINOS_WAR_ATTACKS,
  reinosUnlockTree,
} from '@/contracts';
import { amount } from '../format';
import { Portrait, ResIcon, Row, Sheet, Tabs } from '../ui';
import { SPELL_ICON } from './army-panel';

const PAGES = [
  ['about', 'O jogo'],
  ['start', 'Primeiros passos'],
  ['resources', 'Recursos'],
  ['buildings', 'Construções'],
  ['army', 'Guerreiros'],
  ['battle', 'Invasões'],
  ['clan', 'Clã e guerra'],
  ['tips', 'Dicas'],
] as const;
type Page = (typeof PAGES)[number][0];

const H = ({ children }: { children: React.ReactNode }) => <h3 className="font-display mt-4 mb-1 text-lg font-bold text-[#2c4f2c] first:mt-0">{children}</h3>;
const List = ({ items }: { items: React.ReactNode[] }) => (
  <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed marker:text-[#c4572f]">
    {items.map((x, i) => (
      <li key={i}>{x}</li>
    ))}
  </ul>
);
const P = ({ children }: { children: React.ReactNode }) => <p className="mb-2 text-sm leading-relaxed">{children}</p>;

/** Manual do jogo. Números e nomes vêm das tabelas de balanceamento, então nunca ficam desatualizados. */
export function ManualPanel({ onClose, start = 'about' }: { onClose(): void; start?: Page }) {
  const [page, setPage] = useState<Page>(start);
  return (
    <Sheet wide title="Manual do reino" onClose={onClose} tabs={<Tabs value={page} options={PAGES} onChange={setPage} />}>
      {page === 'about' && (
        <>
          <div className="mb-3 flex items-end justify-center gap-2 rounded-[26px_8px_26px_8px] bg-[#a9d17c] py-3">
            <Portrait unit="gaviao" size={72} />
            <Portrait building="tree" level={5} size={120} />
            <Portrait unit="capivara" size={84} />
          </div>
          <P>
            <b>Reinos da Mata</b> é um jogo de estratégia online. Você governa uma clareira encantada habitada por bichos da mata brasileira: constrói a vila, junta recursos, treina um exército e invade os reinos de outros jogadores. Enquanto você está fora, eles podem tentar invadir o seu.
          </P>
          <H>O ciclo do jogo</H>
          <List items={['Recolha âmbar e seiva dos coletores.', 'Construa e melhore a vila. A Árvore-Mãe libera tudo o que é novo.', 'Treine guerreiros e procure um rival.', 'Invada, conquiste estrelas, traga recursos e troféus.', 'Reforce as defesas, entre num clã e lute em guerras.']} />
          <H>Tudo fica salvo</H>
          <P>A vila mora no servidor: obras e treinos continuam com o jogo fechado, e você retoma de qualquer aparelho com a sua conta.</P>
        </>
      )}
      {page === 'start' && (
        <>
          <H>Controles</H>
          <List items={['Arraste com um dedo (ou o mouse) para passear pela vila.', 'Aproxime com dois dedos ou com a roda do mouse.', 'Toque numa construção para mover, melhorar ou abrir.', 'Balão com desenho em cima do coletor: toque para recolher.', 'Construir → escolha → arraste até o lugar → confirme no ✓.']} />
          <H>Sua primeira meia hora</H>
          <List items={['Recolha o que já foi produzido.', 'Plante cerca viva em volta da Árvore-Mãe e dos cofres.', 'Treine quatis e saguis até encher o Acampamento.', 'Faça sua primeira invasão no botão Invadir.', 'Melhore a Árvore-Mãe para o nível 2: abre a Oficina, o Poleiro e a Casa da Aliança.']} />
          <P>Reinos novos têm 24 horas de escudo. O escudo some se você atacar outro jogador.</P>
        </>
      )}
      {page === 'resources' && (
        <div className="space-y-2">
          {(
            [
              ['amber', 'Âmbar', 'Paga a Árvore-Mãe, as defesas, a cerca viva e o que mexe com seiva. Vem do Garimpo de Âmbar.'],
              ['sap', 'Seiva', 'Paga o exército, a Oficina, os encantos e o que mexe com âmbar. Vem do Poço de Seiva.'],
              ['moon', 'Luar', 'Essência rara para heróis e guerreiros especiais. Vem da Flor do Luar, a partir da Árvore-Mãe nível 4.'],
              ['crystals', 'Cristais', 'Terminam obras na hora, contratam mais joões-de-barro, compram paisagens e escudo. Vêm de missões, conquistas e temporadas. Não são vendidos por dinheiro.'],
            ] as const
          ).map(([id, name, text]) => (
            <Row key={id}>
              <ResIcon id={id} className="size-9" />
              <p className="text-sm">
                <b>{name}.</b> {text}
              </p>
            </Row>
          ))}
          <List items={[`Coletores enchem em ${REINOS_PRODUCER_HOURS} horas e param: passe para recolher.`, 'O limite que você guarda cresce com Cofres, Tonéis, Jarros e a Árvore-Mãe.', 'Os últimos 30 segundos de qualquer obra podem ser encerrados de graça.']} />
        </div>
      )}
      {page === 'buildings' && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {REINOS_BUILDING_TYPES.map((type) => (
            <li key={type}>
              <Row className="h-full">
                <Portrait building={type} level={3} size={56} />
                <p className="text-sm">
                  <b>{REINOS_BUILDINGS[type].name}.</b> {REINOS_BUILDINGS[type].description}
                  {reinosUnlockTree(type) > 1 && <span className="block text-xs font-bold text-[#a3431f]">Árvore-Mãe nível {reinosUnlockTree(type)}</span>}
                </p>
              </Row>
            </li>
          ))}
        </ul>
      )}
      {page === 'army' && (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {REINOS_TROOP_IDS.map((id) => (
              <li key={id}>
                <Row className="h-full">
                  <Portrait unit={id} size={52} />
                  <p className="text-sm">
                    <b>{REINOS_TROOPS[id].name}.</b> {REINOS_TROOPS[id].description}
                    <span className="block text-xs text-[#6b563d]">
                      Toca nível {REINOS_TROOPS[id].den} · {REINOS_TROOPS[id].space} {REINOS_TROOPS[id].space === 1 ? 'vaga' : 'vagas'}
                    </span>
                  </p>
                </Row>
              </li>
            ))}
          </ul>
          <H>Heróis</H>
          <div className="space-y-2">
            {REINOS_HERO_IDS.map((id) => (
              <Row key={id}>
                <Portrait unit={id} size={64} />
                <p className="text-sm">
                  <b>{REINOS_HEROES[id].name}.</b> {REINOS_HEROES[id].description} <b>{REINOS_HEROES[id].ability}:</b> {REINOS_HEROES[id].abilityText}
                </p>
              </Row>
            ))}
          </div>
          <P>Heróis não são gastos: feridos, descansam até 10 minutos. Também defendem a vila quando estão em casa.</P>
          <H>Encantos</H>
          <List items={REINOS_SPELL_IDS.map((id) => <span key={id}><b>{SPELL_ICON[id]} {REINOS_SPELLS[id].name}:</b> {REINOS_SPELLS[id].description}</span>)} />
        </>
      )}
      {page === 'battle' && (
        <>
          <H>Como invadir</H>
          <List items={['Toque em Invadir. Você vê a vila rival, o saque e os troféus em jogo; “Outro” procura de novo, de graça.', 'Ao começar, escolha um guerreiro na barra e toque no chão para soltar. Segure o dedo para soltar vários.', 'Não dá para soltar na área vermelha, colada nas construções.', 'Os bichos lutam sozinhos, cada um com seu alvo preferido. Encantos podem cair em qualquer lugar.', 'Depois de soltar um herói, toque no retrato dele para usar o poder (uma vez).', 'A invasão dura no máximo 3 minutos.']} />
          <H>Estrelas</H>
          <List items={['★ 40% da vila destruída', '★ 80% da vila destruída', '★ Árvore-Mãe derrubada', 'Uma estrela já é vitória: rende troféus e bônus. Sem estrela, você perde troféus.']} />
          <H>O que acontece com cada lado</H>
          <List items={['Guerreiros que foram para o campo não voltam; quem ficou na barra volta ao Acampamento.', 'O saque sai dos cofres e coletores do rival conforme eles caem.', 'Quem foi invadido ganha escudo: 4, 8 ou 12 horas para 1, 2 ou 3 estrelas.', 'Ninguém é invadido enquanto está jogando, e o mesmo reino só pode ser atacado por você de novo após 6 horas.', 'Sem rival disponível, aparece uma aldeia selvagem.']} />
          <P>O servidor refaz cada batalha antes de dar o resultado, então não adianta tentar trapacear. Em Batalhas você revê ataques e defesas.</P>
        </>
      )}
      {page === 'clan' && (
        <>
          <H>Clã</H>
          <List items={[`Fundar um clã custa ${amount(REINOS_CLAN_PRICE)} de âmbar. Entrar é de graça, direto ou por pedido.`, 'O líder escolhe anciões, que aceitam pedidos e chamam guerras.', 'Peça reforços: os guerreiros doados moram na Casa da Aliança e defendem sua vila.', 'Doar e guerrear dá XP ao clã, que sobe de nível.']} />
          <H>Guerra de clãs</H>
          <List items={['Líder ou ancião toca em Procurar guerra. Os dois lados entram com o mesmo número de vilas (até 10).', `Em 24 horas, cada escalado faz até ${REINOS_WAR_ATTACKS} ataques, em alvos diferentes.`, 'Vale o melhor ataque em cada vila. Ganha quem somar mais estrelas; empate decide na destruição.', 'As vilas da guerra são cópias: ninguém perde recursos nem troféus.', 'Sem clã rival, um bando selvagem aceita o desafio.']} />
          <H>Ranking e temporada</H>
          <P>Troféus definem sua liga e seus rivais. A temporada dura um mês e soma os troféus ganhos atacando; no fim, os dez primeiros ganham cristais. Seus troféus não são zerados.</P>
        </>
      )}
      {page === 'tips' && (
        <List
          items={[
            'Solte primeiro quem aguenta pancada (Tatu, Jabuti) e depois os atiradores atrás.',
            'Caititus abrem a cerca para o resto do bando passar.',
            'A Atiradeira não acerta o céu; o Vespeiro só acerta o céu. Olhe as defesas antes de levar Urubus.',
            'O Totem do Trovão castiga bandos: espalhe os guerreiros.',
            'Mãos-Peladas são baratas e ótimas para saquear coletores do lado de fora.',
            'Na defesa, ponha os cofres e a Árvore-Mãe no centro, dentro da cerca, e as defesas em volta.',
            'Mantenha os joões-de-barro ocupados: deixe obras longas para antes de dormir.',
            'Gaste antes de sair: recurso parado é saque para o vizinho.',
            'Toque numa defesa para ver o alcance dela, na sua vila e na do rival.',
          ]}
        />
      )}
    </Sheet>
  );
}
