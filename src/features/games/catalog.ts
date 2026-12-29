import type { ComponentType } from 'react';
import { ArenaBrawlArt } from '@/features/arena-brawl/arena-brawl-art';
import { BlackjackArt } from '@/features/blackjack/blackjack-art';
import { BomberArt } from '@/features/bomber/bomber-art';
import { BotaoArt } from '@/features/botao/botao-art';
import { DamasArt } from '@/features/damas/damas-art';
import { TacadaArt } from '@/features/tacada/tacada-art';
import { DominoArt } from '@/features/domino/domino-art';
import { GauderioArt } from '@/features/gauderio/gauderio-art';
import { InfiltradoArt } from '@/features/infiltrado/infiltrado-art';
import { PelejaArt } from '@/features/peleja/peleja-art';
import { SnakeArt } from '@/features/snake/snake-art';
import { TrucoArt } from '@/features/truco/truco-art';
import { UnoArt } from '@/features/uno/uno-art';
import { BingoArt } from './bingo-art';

export type GameStatus = 'available' | 'coming-soon';

export interface Game {
  id: string;
  name: string;
  description: string;
  /** Entry route of the game (its lobby). */
  href: string;
  status: GameStatus;
  tags: readonly string[];
  /** Card glow color on hover/focus. */
  glow: string;
  /** Decorative illustration shown at the top of the card. */
  Art: ComponentType;
}

/** Every game on the platform. To add one: create its route and append an entry here. */
export const GAMES: readonly Game[] = [
  {
    id: 'bingo',
    name: 'Bingo',
    description: 'Globo girando, cartela na mão: marque os números e grite BINGO antes da galera.',
    href: '/bingo',
    status: 'available',
    tags: ['Multijogador', 'Salas públicas'],
    glow: '#f59e0b',
    Art: BingoArt,
  },
  {
    id: 'truco',
    name: 'Truco',
    description: 'Truco Mineiro ou Goiano, 2 contra 2 ao vivo: zap na mão, sinal pro parceiro e grite TRUCO na hora certa.',
    href: '/truco',
    status: 'available',
    tags: ['4 jogadores', 'Duplas', 'Tempo real'],
    glow: '#22c55e',
    Art: TrucoArt,
  },
  {
    id: 'gauderio',
    name: 'Truco Gaudério/Argentino',
    description: 'Baralho espanhol, envido e flor: mano a mano ou em duplas, cante truco, retruco e vale 4 ao vivo.',
    href: '/gauderio',
    status: 'available',
    tags: ['2 ou 4 jogadores', 'Envido e flor', 'Salas públicas'],
    glow: '#38bdf8',
    Art: GauderioArt,
  },
  {
    id: 'uno',
    name: 'UNO',
    description: 'De 2 a 6 na mesa: +4 na hora certa, desafie o blefe e não esqueça de gritar UNO!',
    href: '/uno',
    status: 'available',
    tags: ['2 a 6 jogadores', 'Salas públicas', 'Tempo real'],
    glow: '#ef4444',
    Art: UnoArt,
  },
  {
    id: 'domino',
    name: 'Dominó',
    description: 'Duplo-6 clássico de 2 a 4, sozinho ou em duplas: encaixe nas pontas, compre do monte e bata primeiro.',
    href: '/domino',
    status: 'available',
    tags: ['2 a 4 jogadores', 'Duplas', 'Salas públicas'],
    glow: '#10b981',
    Art: DominoArt,
  },
  {
    id: 'damas',
    name: 'Damas',
    description: 'Damas brasileiras 1 contra 1 ao vivo: captura obrigatória, lei da maioria e dama que voa pelo tabuleiro.',
    href: '/damas',
    status: 'available',
    tags: ['2 jogadores', 'Estratégia', 'Salas públicas'],
    glow: '#d97706',
    Art: DamasArt,
  },
  {
    id: 'tacada',
    name: 'Tacada',
    description: 'Bilhar bola 8 1 contra 1 com física de verdade: mire, dose a força, coloque efeito e cante a caçapa da 8.',
    href: '/tacada',
    status: 'available',
    tags: ['2 jogadores', 'Bilhar', 'Salas públicas'],
    glow: '#10b981',
    Art: TacadaArt,
  },
  {
    id: 'blackjack',
    name: 'Blackjack',
    description: 'Torneio de 21 contra o dealer, até 5 na mesa: peça, pare, dobre, divida ou faça seguro. Vence quem terminar com mais fichas.',
    href: '/blackjack',
    status: 'available',
    tags: ['1 a 5 jogadores', 'Cartas', 'Salas públicas'],
    glow: '#059669',
    Art: BlackjackArt,
  },
  {
    id: 'bomber',
    name: 'Bomberman',
    description: 'Batalha de 2 a 8 na arena: solte bombas, quebre blocos, pegue itens e seja o último de pé.',
    href: '/bomber',
    status: 'available',
    tags: ['2 a 8 jogadores', 'Salas públicas', 'CPU', 'Tempo real'],
    glow: '#f97316',
    Art: BomberArt,
  },
  {
    id: 'peleja',
    name: 'Capas em Duelo',
    description: 'Duelo de cartas ao vivo com super-heróis originais: jogue 1x1 ou 2x2 em dupla, derrube a base rival e suba de patente.',
    href: '/peleja',
    status: 'available',
    tags: ['1 contra 1', 'Cartas', 'Patentes', 'CPU'],
    glow: '#8a63f5',
    Art: PelejaArt,
  },
  {
    id: 'botao',
    name: 'Futebol de Botão',
    description: 'Racha de até 4 contra 4 ao vivo: corra, dispute a bola, toque de lado e solte a bomba no ângulo.',
    href: '/botao',
    status: 'available',
    tags: ['2 a 8 jogadores', 'Times', 'CPU', 'Tempo real'],
    glow: '#22c55e',
    Art: BotaoArt,
  },
  {
    id: 'snake',
    name: 'Snake.io',
    description: 'Salas de até 20 ao vivo: coma, cresça, use o impulso e faça as outras cobras baterem no seu corpo.',
    href: '/snake',
    status: 'available',
    tags: ['Até 20 jogadores', 'Salas públicas', 'Tempo real'],
    glow: '#3cf27a',
    Art: SnakeArt,
  },
  {
    id: 'infiltrado',
    name: 'Infiltrado',
    description: 'Até 15 na Estação Abissal: faça tarefas, descubra quem está sabotando a base e vote para ejetar o infiltrado.',
    href: '/infiltrado',
    status: 'available',
    tags: ['4 a 15 jogadores', 'Dedução', 'Salas públicas', 'Tempo real'],
    glow: '#22d3ee',
    Art: InfiltradoArt,
  },
  {
    id: 'arena-brawl',
    name: 'Arena Brawl',
    description: 'Batalha 3D rápida em tempo real: Combate Solo, Nocaute e Fute-Brawl com 4 heróis originais e salas privadas.',
    href: '/arena-brawl',
    status: 'available',
    tags: ['Solo · 2x2 · 3x3', 'Salas privadas', 'CPU', 'Tempo real'],
    glow: '#f59e0b',
    Art: ArenaBrawlArt,
  },
];
