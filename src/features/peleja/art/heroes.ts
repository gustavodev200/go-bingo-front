import type { PelejaBodyId } from '@/contracts';
import { apron, blow, buttons, gear, goggles, hero, jacket, orb, pan, pole, ribbon, sash, scarf, SKIN, star, turn, umbrella } from './anime';
import { dagger, sword } from './arms';
import { C, mix } from './brush';
import type { Draw } from './rig';

/** Gente dos dez mundos. Todos originais: nome, roupa, cabelo e poder próprios. */
export const HEROES = {
  // ----- Rota dos Cometas
  faiscas: hero((t) => ({
    skin: SKIN.tan,
    iris: '#e08a2a',
    mood: 'fierce',
    mouth: 'grin',
    brow: '#7a2f5a',
    hair: { color: '#e0559a', crown: 'tufts', bangs: 'side' },
    top: '#f4e3b8',
    legs: '#3b4a86',
    boots: '#ffcf4a',
    sleeve: '#3b4a86',
    glove: '#ffcf4a',
    bulk: 0.9,
    move: 'claw',
    chest: (d) => {
      scarf(d, t);
      star(d, 5, -16, 7, '#ffcf4a');
    },
    behind: (d) =>
      d.blob(
        [
          [-28, -72],
          [-12, -76],
          [-8, -44],
          [-26, -42],
        ],
        '#8a4f2f',
      ),
    weapon: (d, p) => orb(d, 6, 0, 6, '#ffd35c', 2.5 + blow(p) * 3),
  })),
  astra: hero((t) => ({
    skin: SKIN.brown,
    iris: '#58d6c4',
    hair: { color: '#2b2f6b', tail: 'puffs', tip: '#ffd35c', bangs: 'part' },
    top: '#4a4f9c',
    legs: '#252a57',
    boots: '#d9dcf2',
    sleeve: '#d9dcf2',
    glove: '#252a57',
    bulk: 0.86,
    move: 'thrust',
    cape: t,
    chest: (d) => buttons(d, '#ffd35c'),
    hat: (d) => goggles(d, -35, '#9df3ff'),
    weapon: (d, p) => {
      pole(d, -20, 20, 8, '#6d5230');
      d.poly([[12, -6], [40, -7], [40, 7], [12, 6]], '#d8a640'); // prettier-ignore
      d.poly([[38, -10], [62, -11], [62, 11], [38, 10]], '#4a4f9c'); // prettier-ignore
      d.glow(64, 0, 12 + blow(p) * 34, '#9df3ff', 0.8);
    },
  })),
  nilo: hero((t) => ({
    skin: SKIN.warm,
    iris: '#36b37a',
    mood: 'fierce',
    mouth: 'open',
    hair: { color: '#5fd0c0', crown: 'swept', bangs: 'side' },
    top: '#fff2d0',
    legs: '#e8683a',
    boots: '#fff2d0',
    sleeve: '#e8683a',
    glove: '#333a5c',
    move: 'thrust',
    chest: (d) => { sash(d, t); d.line([[-14, -34], [13, -10]], 5, '#e8683a'); }, // prettier-ignore
    under: (d, p) => {
      const go = p.k === 'walk' ? 1 : 0.35;
      for (const y of [-6, -18, -30]) d.glow(-34 - go * 22 + y * 0.4, y, 20 * go + 8, '#5fe0ff', 0.55);
      for (const x of [-10, 12]) d.oval(x, 1, 10, 3.6, '#5fe0ff');
    },
    weapon: (d, p) => {
      pole(d, -22, 42, 4.4, '#d9dcf2');
      star(d, 50, 0, 13, '#ffcf4a');
      d.glow(50, 0, 18 + blow(p) * 26, '#ffcf4a', 0.7);
    },
  })),
  vega: hero((t) => ({
    skin: SKIN.fair,
    iris: '#8a5cff',
    mood: 'calm',
    mouth: 'flat',
    brow: '#5a4a8c',
    hair: { color: '#c9b6f2', tail: 'bob', bangs: 'blunt', tip: '#8a5cff' },
    top: '#35264f',
    robe: '#35264f',
    hem: 6,
    sleeve: '#6b4fa8',
    move: 'cast',
    float: 10,
    bulk: 0.86,
    chest: (d) => { d.poly([[-3, -34], [8, -34], [6, 6], [-1, 6]], t); orb(d, 3, -30, 4, '#ffd35c'); }, // prettier-ignore
    over: (d, p) => {
      for (let i = 0; i < 5; i++) {
        const a = turn(p) + (i / 5) * Math.PI * 2;
        d.blob([[Math.cos(a) * 46 - 6, -54 + Math.sin(a) * 14 - 5], [Math.cos(a) * 46 + 6, -54 + Math.sin(a) * 14 - 4], [Math.cos(a) * 46 + 3, -54 + Math.sin(a) * 14 + 6]], '#8f86a8'); // prettier-ignore
      }
    },
    weapon: (d, p) => orb(d, 10, 0, 7, '#8a5cff', 2.6 + blow(p) * 3),
  })),
  eclipse: hero((t) => ({
    skin: SKIN.deep,
    iris: '#ff8a2a',
    mood: 'sly',
    mouth: 'grin',
    brow: '#f2e8d0',
    hair: { color: '#f2e8d0', crown: 'flat', bangs: 'back' },
    top: '#3a1530',
    legs: '#1f1226',
    boots: '#e09a2a',
    sleeve: '#3a1530',
    glove: '#e09a2a',
    cape: '#1f1226',
    bulk: 1.08,
    move: 'throw',
    chest: (d) => { jacket(d, '#3a1530', t, '#e09a2a'); d.line([[-14, -36], [14, -36]], 6, '#e09a2a'); }, // prettier-ignore
    under: (d, p) => {
      d.glow(-2, -92, 62, '#ff8a2a', 0.55);
      d.oval(-6, -94, 36, 36, '#ffb03a');
      d.oval(-10 + Math.sin(turn(p)) * 2, -96, 32, 32, '#170c20');
    },
    weapon: (d, p) => {
      if (p.k !== 'hit' || p.f < 0.55) orb(d, 9, -6, 10 + blow(p) * 5, '#ff9a2a', 3);
    },
  })),
  zenite: hero((t) => ({
    skin: '#3d3a78',
    iris: '#fff0a0',
    lit: '#fff3b8',
    mood: 'fierce',
    mouth: 'flat',
    brow: '#dffcff',
    hair: {
      color: '#e9fbff',
      crown: 'swept',
      bangs: 'part',
      tail: 'comet',
      tip: '#59e6d8',
    },
    top: '#191a44',
    legs: '#191a44',
    boots: '#d8a640',
    sleeve: '#26286a',
    glove: '#d8a640',
    cape: '#26286a',
    bulk: 1.14,
    move: 'smash',
    chest: (d) => {
      jacket(d, '#26286a', '#11122e', '#d8a640');
      d.dots([[-10, -26], [-7, -14], [-12, -6], [12, -24], [10, -12]], 1.5, '#fff3b8'); // prettier-ignore
      star(d, 4, -20, 9, '#fff3b8');
      sash(d, t);
    },
    hat: (d) => { d.dots([[-4, -10], [0, -8], [17, -9]], 1.2, '#fff3b8'); star(d, 8, -31, 6, '#59e6d8'); }, // prettier-ignore
    under: (d, p) => {
      d.glow(0, -58, 96 + Math.sin(turn(p)) * 6, '#59e6d8', 0.42);
      d.glow(0, -58, 58, '#fff3b8', 0.35 + blow(p) * 0.4);
    },
    over: (d, p) => {
      for (let i = 0; i < 6; i++) {
        const a = turn(p) + (i / 6) * Math.PI * 2;
        d.flat(() => star(d, Math.cos(a) * 58, -58 + Math.sin(a) * 26, 6, i % 2 ? '#59e6d8' : '#fff3b8'));
      }
    },
    // Malho feito de um pedaço de cometa.
    weapon: (d, p) => {
      pole(d, -30, 44, 5.4, '#d8a640');
      d.poly([[36, -24], [58, -20], [70, 0], [58, 20], [36, 24], [46, 0]], '#dffcff'); // prettier-ignore
      d.poly([[40, -12], [54, -8], [58, 6], [44, 12]], '#59e6d8'); // prettier-ignore
      d.glow(54, 0, 32 + blow(p) * 40, '#59e6d8', 0.85);
    },
  })),
  // ----- Cidade da Chuva
  garoa: hero((t) => ({
    skin: SKIN.fair,
    iris: '#2f9ac0',
    mood: 'sweet',
    cheeks: true,
    hair: { color: '#365a78', tail: 'bob', bangs: 'blunt' },
    top: '#ffd04a',
    robe: '#ffd04a',
    hem: 22,
    legs: '#365a78',
    boots: '#e2574c',
    sleeve: '#f0b92e',
    move: 'thrust',
    bulk: 0.94,
    chest: (d) => buttons(d, '#365a78'),
    hat: (d) =>
      d.blob(
        [
          [-24, -18],
          [-22, -44],
          [0, -54],
          [22, -42],
          [24, -30],
          [4, -36],
          [-10, -30],
          [-16, -8],
        ],
        '#ffd04a',
      ),
    weapon: (d) => umbrella(d, true, t, '#ffffff'),
  })),
  trovao: hero((t) => ({
    skin: SKIN.brown,
    iris: '#ffe14a',
    mood: 'sweet',
    mouth: 'open',
    hair: { color: '#f4e04a', crown: 'tall', bangs: 'back' },
    top: '#4c5a7a',
    legs: '#2c3450',
    boots: '#f4e04a',
    sleeve: '#4c5a7a',
    glove: '#f4e04a',
    move: 'cast',
    bulk: 0.94,
    chest: (d) => { sash(d, t); d.poly([[4, -34], [-3, -20], [3, -20], [-1, -8], [10, -24], [4, -24], [9, -34]], '#f4e04a'); }, // prettier-ignore
    over: (d, p) => {
      if (Math.floor(p.f * 6) % 2 && p.k !== 'hit') return;
      d.flat(() => d.line([[-20, -96], [-10, -108], [-6, -98], [6, -114]], 2.6, '#fff6b0')); // prettier-ignore
      d.glow(-6, -104, 22, '#ffe14a', 0.7);
    },
    weapon: (d, p) => orb(d, 9, 0, 6 + blow(p) * 6, '#ffe14a', 3.4),
  })),
  neon: hero((t) => ({
    skin: SKIN.fair,
    lit: '#ff4fd0',
    mood: 'sly',
    mouth: 'flat',
    hair: { color: '#1b2036', bangs: 'side', tail: 'pony', tip: '#38f0ff' },
    top: '#1f2440',
    legs: '#151930',
    boots: '#38f0ff',
    sleeve: '#1f2440',
    glove: '#ff4fd0',
    cape: '#151930',
    bulk: 0.88,
    move: 'thrust',
    chest: (d) => { d.flat(() => { d.line([[-13, -30], [2, -14], [13, -30]], 2.6, '#38f0ff'); d.line([[-13, -4], [13, -4]], 3, '#ff4fd0'); }); d.poly([[-14, -40], [14, -40], [12, -31], [-12, -31]], t); }, // prettier-ignore
    weapon: (d, p) => {
      umbrella(d, false, '#2b3160', '#38f0ff');
      d.glow(52, 0, 10 + blow(p) * 30, '#38f0ff', 0.9);
    },
  })),
  moncao: hero((t) => ({
    skin: SKIN.brown,
    iris: '#7fe6ff',
    mood: 'sly',
    mouth: 'smile',
    brow: '#24506a',
    hair: { color: '#24506a', tail: 'long', bangs: 'part', tip: '#9fe8ff' },
    top: '#1f6f7c',
    robe: '#1f6f7c',
    sleeve: '#2f94a0',
    move: 'cast',
    bulk: 0.98,
    cape: '#17455a',
    chest: (d) => {
      sash(d, t);
      orb(d, 4, -28, 4.4, '#9fe8ff');
    },
    hat: (d, p) => {
      // Uma nuvem particular, sempre chovendo.
      const s = Math.sin(turn(p)) * 3;
      d.flat(() => { for (const x of [-18, -4, 10, 22]) d.line([[x + s, -50], [x + s - 3, -40]], 2, '#9fe8ff'); }); // prettier-ignore
      d.blob([[-34 + s, -52], [-28 + s, -68], [-8 + s, -76], [14 + s, -74], [32 + s, -62], [30 + s, -50], [0 + s, -48]], '#6d7f9c'); // prettier-ignore
    },
    weapon: (d, p) => {
      orb(d, 10, 0, 7, '#7fe6ff', 2.6 + blow(p) * 3);
    },
  })),
  // ----- Academia dos Relógios
  ponteiros: hero((t) => ({
    skin: SKIN.warm,
    iris: '#7a4fd0',
    hair: { color: '#6a3f2a', bangs: 'side', tail: 'twin', tip: t },
    top: '#2f4a5c',
    legs: '#c9a878',
    boots: '#5a3a2a',
    sleeve: '#f4ead2',
    bulk: 0.84,
    move: 'throw',
    chest: (d) => { jacket(d, '#2f4a5c', '#f4ead2', '#d8a640'); d.blob([[-2, -36], [9, -36], [6, -24], [1, -24]], t); }, // prettier-ignore
    aside: (d, _, h) => { d.oval(h[0], h[1], 11, 11, '#d8a640'); d.oval(h[0], h[1], 8, 8, '#fff8e6'); d.line([[h[0], h[1]], [h[0], h[1] - 6]], 1.6); d.line([[h[0], h[1]], [h[0] + 4, h[1]]], 1.6); }, // prettier-ignore
    weapon: (d, p) => { if (p.k !== 'hit' || p.f < 0.55) d.poly([[-4, -2.6], [18, -4], [32, 0], [18, 4], [-4, 2.6]], '#d8a640'); }, // prettier-ignore
  })),
  tique: hero((t) => ({
    skin: SKIN.tan,
    iris: '#d0452f',
    mood: 'fierce',
    mouth: 'open',
    hair: {
      color: '#b5392e',
      bangs: 'zig',
      crown: 'swept',
      tail: 'braid',
      tip: t,
    },
    top: '#f4ead2',
    legs: '#2f4a5c',
    boots: '#d0452f',
    sleeve: '#f4ead2',
    glove: '#2f4a5c',
    bulk: 0.86,
    move: 'claw',
    behind: (d) =>
      d.blob(
        [
          [-30, -70],
          [-10, -74],
          [-6, -42],
          [-28, -40],
        ],
        '#d8a640',
      ),
    chest: (d) => scarf(d, t),
    // Torrada na mão, sino no pulso: já vai, já vai.
    weapon: (d) => {
      gear(d, 11, 0, 9, '#d8a640');
    },
  })),
  iris: hero((t) => ({
    skin: SKIN.fair,
    iris: '#d8a640',
    mood: 'fierce',
    mouth: 'flat',
    brow: '#1f2a44',
    hair: { color: '#1f2a44', bangs: 'blunt', tail: 'bun', tip: '#d8a640' },
    top: '#5b3a78',
    legs: '#2a1f3c',
    boots: '#d8a640',
    sleeve: '#5b3a78',
    glove: '#f4ead2',
    bulk: 0.9,
    move: 'thrust',
    chest: (d) => {
      sash(d, t);
      buttons(d);
    },
    over: (d, p) => { if (p.k === 'hit') d.flat(() => { d.c.globalAlpha *= 0.5; for (const y of [-14, 12]) d.line([[24, -56 + y], [92, -54 + y * 1.4]], 3, '#ffe9a8'); }); }, // prettier-ignore
    // Ponteiro de torre no lugar da espada.
    weapon: (d) => { pole(d, -14, 30, 3.4, '#d8a640'); d.oval(30, 0, 6, 6, '#d8a640'); d.poly([[34, -5], [66, 0], [34, 5]], '#f4ead2'); }, // prettier-ignore
  })),
  ampulheta: hero((t) => ({
    skin: SKIN.warm,
    iris: '#c08a3a',
    mood: 'sly',
    mouth: 'flat',
    brow: '#f4f0e6',
    hair: {
      color: '#f4f0e6',
      crown: 'round',
      bangs: 'back',
      tail: 'long',
      tip: '#d8c08a',
    },
    top: '#7a5a34',
    robe: '#7a5a34',
    sleeve: '#5c4226',
    move: 'smash',
    bulk: 1.16,
    cape: t,
    chest: (d) => sash(d, '#d8a640'),
    hat: (d) =>
      d.blob(
        [
          [2, -6],
          [15, -7],
          [16, 8],
          [9, 22],
          [2, 10],
        ],
        '#f4f0e6',
      ),
    weapon: (d, p) => {
      pole(d, -34, 30, 5, '#5c4226');
      for (const x of [28, 66]) d.poly([[x, -17], [x + 6, -17], [x + 6, 17], [x, 17]], '#d8a640'); // prettier-ignore
      d.poly([[34, -14], [66, 14], [66, -14], [34, 14]], '#d9f0f4'); // prettier-ignore
      d.flat(() => d.poly([[36, -9], [49, 0], [36, 9]], '#e8b64c')); // prettier-ignore
      d.glow(50, 0, 14 + blow(p) * 34, '#ffd35c', 0.7);
    },
  })),
  meianoite: hero((t) => ({
    skin: '#d9cfe6',
    lit: '#fff3a8',
    mood: 'fierce',
    mouth: 'flat',
    hair: {
      color: '#221a3a',
      crown: 'tall',
      bangs: 'part',
      tail: 'long',
      tip: '#7a6ad0',
    },
    top: '#1c1636',
    robe: '#1c1636',
    sleeve: '#2d2456',
    cape: '#2d2456',
    move: 'cast',
    bulk: 0.96,
    chest: (d) => { d.poly([[-3, -36], [8, -36], [6, 8], [-1, 8]], t); d.oval(3, -20, 9, 9, '#d8a640'); d.oval(3, -20, 6.4, 6.4, '#fff8e6'); d.line([[3, -20], [3, -25]], 1.6); d.line([[3, -20], [4, -24]], 1.6); }, // prettier-ignore
    under: (d, p) => {
      // Mostrador atrás dela, com o ponteiro correndo.
      d.glow(0, -78, 66, '#7a6ad0', 0.4);
      d.oval(0, -80, 44, 44, '#d8a640');
      d.oval(0, -80, 38, 38, '#2d2456');
      d.flat(() => { for (let i = 0; i < 12; i++) d.oval(Math.cos((i / 6) * Math.PI) * 32, -80 + Math.sin((i / 6) * Math.PI) * 32, 2, 2, '#fff3a8'); d.line([[0, -80], [Math.cos(turn(p)) * 30, -80 + Math.sin(turn(p)) * 30]], 3, '#fff3a8'); }); // prettier-ignore
    },
    weapon: (d, p) => { pole(d, -8, 10, 4, C.wood); d.blob([[8, -5], [18, -9], [32, -17], [34, 0], [32, 17], [18, 9], [8, 5]], '#d8a640'); d.glow(32, 0, 14 + blow(p) * 44, '#fff3a8', 0.7); }, // prettier-ignore
  })),
  // ----- Mar de Nuvens
  brisa: hero((t) => ({
    skin: SKIN.tan,
    iris: '#3ab56a',
    mood: 'sweet',
    mouth: 'open',
    cheeks: true,
    hair: { color: '#a8e0b8', tail: 'twin', tip: '#ffffff', bangs: 'side' },
    top: '#ffffff',
    robe: '#e6f7ee',
    hem: 16,
    sleeve: '#a8e0b8',
    move: 'cast',
    bulk: 0.8,
    chest: (d) => sash(d, t),
    under: (d, p) => { d.blob([[-34, 2], [-26, -10], [-6, -14], [16, -12], [32, -4], [28, 6], [-20, 8]], '#ffffff'); d.glow(0, -40, 46 + Math.sin(turn(p)) * 4, '#a8ffc8', 0.3); }, // prettier-ignore
    weapon: (d, p) => {
      pole(d, -20, 28, 3.6, '#c9a878');
      d.c.save();
      d.c.translate(32, 0);
      d.c.rotate(turn(p) * (p.k === 'hit' ? 3 : 1));
      for (let i = 0; i < 4; i++) { d.c.rotate(Math.PI / 2); d.poly([[0, 0], [16, -3], [13, -13]], i % 2 ? '#ff8a9a' : '#7fd0ff'); } // prettier-ignore
      d.c.restore();
      d.oval(32, 0, 3, 3, C.gold);
    },
  })),
  arpao: hero((t) => ({
    skin: SKIN.brown,
    iris: '#3fd0d0',
    mood: 'fierce',
    mouth: 'grin',
    hair: {
      color: '#e8764a',
      bangs: 'side',
      crown: 'round',
      tail: 'braid',
      tip: '#fff2d0',
    },
    top: '#2f6f86',
    legs: '#fff2d0',
    boots: '#24485a',
    sleeve: SKIN.brown,
    glove: '#24485a',
    move: 'thrust',
    chest: (d) => { d.line([[-14, -32], [13, -8]], 6, '#fff2d0'); sash(d, t); }, // prettier-ignore
    weapon: (d) => { pole(d, -34, 44, 4.4, '#8a5a34'); d.poly([[42, -4], [72, 0], [42, 4]], C.steel); d.poly([[52, -2], [42, -14], [46, -2]], C.steel); d.poly([[52, 2], [42, 14], [46, 2]], C.steel); d.line([[-34, 0], [-46, 10], [-40, 22]], 2.4, '#fff2d0'); }, // prettier-ignore
  })),
  ciro: hero((t) => ({
    skin: SKIN.warm,
    iris: '#4a8fe0',
    mood: 'fierce',
    mouth: 'grin',
    hair: { color: '#7a5a3a', crown: 'swept', bangs: 'zig' },
    top: '#e0a03a',
    legs: '#5a6a4a',
    boots: '#4a3326',
    sleeve: '#e0a03a',
    glove: '#4a3326',
    move: 'smash',
    bulk: 1.04,
    chest: (d) => { for (const x of [-9, 11]) d.line([[x, -36], [x, 4]], 4.4, '#4a3326'); sash(d, t); }, // prettier-ignore
    hat: (d) => goggles(d, -34, '#ffb05a'),
    behind: (d, p) =>
      d.blob(
        [
          [-14, -76],
          [-44, -84 + Math.sin(turn(p)) * 5],
          [-58, -60],
          [-44, -40 + Math.sin(turn(p)) * 5],
          [-14, -48],
        ],
        t,
      ),
    weapon: (d) => { pole(d, -20, 34, 5); d.blob([[30, -4], [38, -26], [50, -8], [48, 8], [38, 26], [30, 4]], C.iron); }, // prettier-ignore
  })),
  nimbo: hero((t) => ({
    skin: SKIN.fair,
    iris: '#4a4f7a',
    mood: 'sly',
    mouth: 'grin',
    brow: '#e6ebf7',
    hair: { color: '#e6ebf7', crown: 'round', bangs: 'back' },
    top: '#4a4f7a',
    legs: '#e6ebf7',
    boots: '#2b2f52',
    sleeve: '#4a4f7a',
    glove: '#ffffff',
    bulk: 1.34,
    move: 'throw',
    chest: (d) => { jacket(d, '#4a4f7a', '#ffffff', '#d8a640'); d.poly([[-14, -4], [14, -4], [14, 2], [-14, 2]], t); }, // prettier-ignore
    hat: (d) => { d.poly([[-15, -42], [-12, -72], [14, -72], [16, -42]], '#2b2f52'); d.poly([[-15, -48], [16, -48], [16, -42], [-15, -42]], t); d.line([[-26, -41], [27, -41]], 5, '#2b2f52'); d.flat(() => d.blob([[0, -8], [8, -10], [18, -8], [24, -12], [16, -3], [8, -6], [-4, -3]], '#e6ebf7')); }, // prettier-ignore
    under: (d, p) => { const s = Math.sin(turn(p)) * 2; d.blob([[-58, 8], [-52, -12 + s], [-28, -22], [4, -18 - s], [34, -22], [56, -8], [54, 10], [10, 16], [-30, 14]], '#7d86ad'); d.flat(() => d.line([[-6, 14], [-12, 26], [-4, 26], [-10, 38]], 3, '#ffe14a')); }, // prettier-ignore
    weapon: (d, p) => {
      if (p.k !== 'hit' || p.f < 0.55) orb(d, 9, 0, 9, '#a9c4ff', 2.4);
    },
  })),
  // ----- Circo da Meia-Lua
  forcudo: hero((t) => ({
    skin: SKIN.tan,
    iris: '#6a4a2a',
    mood: 'calm',
    mouth: 'smile',
    hair: { color: '#3a2418', crown: 'flat', bangs: 'back' },
    top: '#e2574c',
    legs: '#e2574c',
    boots: '#3a2418',
    sleeve: SKIN.tan,
    bulk: 1.42,
    move: 'smash',
    chest: (d) => { for (const y of [-30, -20]) d.poly([[-15, y], [15, y], [15, y + 5], [-15, y + 5]], '#fff2d0'); d.poly([[-15, -7], [15, -7], [14, 3], [-14, 3]], t); d.oval(3, -2, 6, 6, C.gold); }, // prettier-ignore
    hat: (d) =>
      d.blob(
        [
          [7, -8],
          [0, -5],
          [-8, -10],
          [-4, -3],
          [8, -4],
          [20, -4],
          [24, -11],
          [15, -5],
        ],
        '#3a2418',
      ),
    weapon: (d) => {
      pole(d, -34, 44, 5, C.iron);
      for (const x of [-38, 48]) {
        d.oval(x, 0, 19, 19, '#3f4458');
        d.flat(() => d.oval(x - 5, -6, 5, 4, '#8a92ac'));
      }
    },
  })),
  malabar: hero((t) => ({
    skin: SKIN.fair,
    iris: '#e05a9a',
    mood: 'sweet',
    mouth: 'open',
    cheeks: true,
    hair: { color: '#4ab5a0', bangs: 'zig', tail: 'puffs' },
    top: '#ffd04a',
    legs: '#7a4fd0',
    boots: '#e2574c',
    sleeve: '#7a4fd0',
    bulk: 0.84,
    move: 'throw',
    chest: (d) => { d.poly([[0, -38], [15, -36], [14, 4], [0, 4]], '#7a4fd0'); scarf(d, t); }, // prettier-ignore
    over: (d, p) => {
      for (let i = 0; i < 3; i++) {
        const f = (p.f + i / 3) % 1;
        const [x, y] = [-22 + f * 50, -104 - Math.sin(f * Math.PI) * 38];
        d.c.save();
        d.c.translate(x, y);
        d.c.rotate(f * 12);
        d.blob([[-3, -14], [3, -14], [3, -4], [7, 6], [0, 14], [-7, 6], [-3, -4]], ['#e2574c', '#fff2d0', '#4a9ae0'][i]); // prettier-ignore
        d.c.restore();
      }
    },
  })),
  lola: hero((t) => ({
    skin: SKIN.deep,
    iris: '#ffb03a',
    mood: 'sly',
    mouth: 'smile',
    hair: { color: '#d04a8a', bangs: 'back', tail: 'bun', tip: C.gold },
    top: '#ff8a5a',
    robe: '#ffb08a',
    hem: 26,
    legs: SKIN.deep,
    boots: '#d04a8a',
    sleeve: SKIN.deep,
    bulk: 0.84,
    move: 'spin',
    chest: (d) => sash(d, t),
    weapon: (d, p) => ribbon(d, '#d04a8a', p),
    aside: (d, p, h) => {
      d.c.save();
      d.c.translate(h[0], h[1]);
      d.c.scale(-1, 1);
      ribbon(d, '#ffd04a', p);
      d.c.restore();
    },
  })),
  mascara: hero((t) => ({
    top: '#5a1f4a',
    legs: '#241026',
    boots: '#241026',
    sleeve: '#5a1f4a',
    glove: '#ffffff',
    cape: '#7a2a5c',
    move: 'cast',
    bulk: 0.94,
    chest: (d) => { jacket(d, '#5a1f4a', '#fff2d0'); d.blob([[-5, -36], [4, -31], [13, -36], [12, -27], [4, -30], [-4, -27]], t); }, // prettier-ignore
    mask: (d) => {
      d.blob([[-17, -31], [-4, -38], [14, -36], [21, -24], [17, -8], [8, 4], [-10, -4], [-18, -18]], '#fffaf0'); // prettier-ignore
      d.flat(() => {
        d.poly([[4, -37], [20, -28], [18, -10], [8, 2], [6, -18]], '#e8b64c'); // prettier-ignore
        for (const x of [1, 14]) d.blob([[x - 5, -17], [x, -21], [x + 5, -17], [x, -14]], '#241026'); // prettier-ignore
        d.line([[0, -8], [8, -3], [16, -9]], 2.4, '#a3222f'); // prettier-ignore
        d.poly([[-1, -12], [3, -12], [1, -5]], '#5a7fd0'); // prettier-ignore
      });
    },
    hat: (d, p) => { d.blob([[-24, -26], [-30, -46], [-52, -54 + Math.sin(turn(p)) * 4], [-38, -66], [-12, -56], [4, -44], [26, -62], [50, -56], [44, -44], [28, -44], [20, -30]], '#7a2a5c'); for (const [x, y] of [[-52, -54], [51, -55]]) d.oval(x, y, 5, 5, C.gold); }, // prettier-ignore
    weapon: (d, p) => { for (const a of [-0.35, 0, 0.35]) { d.c.save(); d.c.rotate(a); d.poly([[6, -6], [24, -6], [24, 6], [6, 6]], a ? '#fff2d0' : t); d.c.restore(); } d.glow(16, 0, 10 + blow(p) * 34, '#ff6ad0', 0.7); }, // prettier-ignore
  })),
  rainha: hero((t) => ({
    skin: SKIN.fair,
    iris: '#d02f4a',
    mood: 'sly',
    mouth: 'grin',
    brow: '#7a1430',
    hair: {
      color: '#a01f3a',
      crown: 'round',
      bangs: 'side',
      tail: 'long',
      tip: '#ffb03a',
    },
    top: '#d02f4a',
    legs: '#fff2d0',
    boots: '#1f1420',
    sleeve: '#d02f4a',
    glove: '#fff2d0',
    cape: '#1f1420',
    move: 'slash',
    chest: (d) => {
      jacket(d, '#d02f4a', '#fff2d0');
      sash(d, t);
    },
    hat: (d) => { d.poly([[-14, -44], [-17, -74], [12, -78], [15, -46]], '#1f1420'); d.poly([[-14, -52], [14, -54], [15, -46], [-14, -44]], '#d02f4a'); d.line([[-25, -41], [26, -45]], 5, '#1f1420'); d.poly([[-4, -53], [0, -64], [4, -58], [9, -65], [10, -54]], C.gold); }, // prettier-ignore
    weapon: (d, p) => { const k = blow(p); pole(d, -8, 14, 5, '#1f1420'); d.line([[14, 0], [32, -16 + k * 14], [50 + k * 16, 8 - k * 6], [44 + k * 46, 18 - k * 16]], 3.4, '#ffb03a'); }, // prettier-ignore
  })),
  // ----- Jardim de Vidro
  rosa: hero((t) => ({
    skin: SKIN.warm,
    iris: '#d0405a',
    mood: 'fierce',
    mouth: 'flat',
    hair: { color: '#f08aa0', bangs: 'side', tail: 'pony', tip: '#5fae5a' },
    top: '#3f7a4a',
    robe: '#e05a78',
    hem: 20,
    legs: '#2f5a3a',
    boots: '#2f5a3a',
    sleeve: '#f6cfae',
    glove: '#3f7a4a',
    bulk: 0.84,
    move: 'throw',
    chest: (d) => sash(d, t),
    hat: (d) => { for (const [x, y, r] of [[-14, -40, 9], [-14, -40, 5.6], [-14, -40, 2.6]] as const) d.oval(x, y, r, r, r > 6 ? '#d0405a' : r > 3 ? '#f08aa0' : '#ffd0d8'); }, // prettier-ignore
    weapon: (d, p) => { if (p.k === 'hit' && p.f > 0.55) return; for (const a of [-0.5, 0, 0.5]) { d.c.save(); d.c.rotate(a); d.poly([[6, 0], [16, -5], [28, 0], [16, 5]], '#ffc0d0'); d.c.restore(); } d.glow(16, 0, 18, '#ff8aa8', 0.6); }, // prettier-ignore
  })),
  erva: hero((t) => ({
    skin: '#a8c47a',
    lit: '#e8ff5a',
    mood: 'sly',
    mouth: 'grin',
    hair: {
      color: '#4a5f2a',
      crown: 'tufts',
      bangs: 'zig',
      tail: 'long',
      tip: '#8a5ab0',
    },
    top: '#4a3a5c',
    legs: '#3a2f45',
    boots: '#3a4a24',
    sleeve: '#5f7a34',
    glove: '#3a4a24',
    cape: '#3a4a24',
    move: 'claw',
    chest: (d) => { sash(d, t); d.line([[-14, -30], [0, -20], [13, -28]], 4, '#5f7a34'); }, // prettier-ignore
    weapon: (d, p) => { for (const y of [-6, 0, 6]) d.line([[2, y], [16 + blow(p) * 16, y * 2], [26 + blow(p) * 26, y * 1.2]], 3.6, '#5f7a34'); if (p.k === 'hit') d.glow(20, 0, 34, '#c0ff4a', blow(p) * 0.8); }, // prettier-ignore
  })),
  jade: (b, team, p) => mounted(b, team, p),
  orquidea: hero((t) => ({
    skin: '#e8c4dc',
    iris: '#7a2a9c',
    mood: 'sly',
    mouth: 'smile',
    brow: '#5a1f78',
    hair: { color: '#7a2a9c', bangs: 'part', tail: 'long', tip: '#ff9ad8' },
    top: '#3a1f56',
    robe: '#7a2a9c',
    sleeve: '#e8c4dc',
    glove: '#3a1f56',
    move: 'slash',
    bulk: 0.96,
    chest: (d) => sash(d, t),
    behind: (d, p) => { const s = Math.sin(turn(p)) * 2; for (const [x, y] of [[-34, -96], [-46, -62], [34, -96], [44, -62], [0, -122]]) d.blob([[0, -60], [x * 0.5 - 12, y * 0.8], [x + s, y - 8], [x * 0.5 + 14, y * 0.78]], x % 4 ? '#d86ab8' : '#f0a0d8'); }, // prettier-ignore
    hat: (d) => { d.poly([[-14, -44], [-18, -60], [-6, -52], [2, -66], [10, -52], [22, -60], [18, -43]], '#ffd0f0'); d.oval(2, -48, 3, 3, '#7a2a9c'); }, // prettier-ignore
    weapon: (d, p) => { d.line([[-20, 0], [10, 3], [30, -3], [48, 0]], 5, '#4a6a34'); for (const x of [2, 18, 32]) d.poly([[x, -2], [x + 4, -11], [x + 8, -2]], '#6a8a44'); d.poly([[44, -10], [62, 0], [44, 10], [50, 0]], '#ffd0f0'); d.glow(54, 0, 12 + blow(p) * 34, '#ff8ad8', 0.7); }, // prettier-ignore
  })),
  // ----- Cozinha em Chamas
  rolo: hero((t) => ({
    skin: SKIN.brown,
    iris: '#5a3a24',
    mood: 'fierce',
    mouth: 'grin',
    brow: '#e6e0ea',
    hair: { color: '#e6e0ea', bangs: 'back', tail: 'bun', tip: '#d0452f' },
    top: '#7a4f9c',
    robe: '#7a4f9c',
    hem: 10,
    boots: '#d0452f',
    sleeve: '#7a4f9c',
    bulk: 1.2,
    move: 'smash',
    chest: (d) => { apron(d, '#fff6e2'); d.poly([[-14, -8], [14, -8], [14, -2], [-14, -2]], t); }, // prettier-ignore
    hat: (d) => {
      for (const x of [2, 14]) {
        d.c.lineWidth = 1.8;
        d.c.strokeStyle = C.gold;
        d.c.beginPath();
        d.c.arc(x, -15, 6.4, 0, 7);
        d.c.stroke();
      }
    },
    weapon: (d) => { pole(d, -22, 56, 6, '#8a5a34'); d.poly([[-8, -8], [42, -8], [42, 8], [-8, 8]], '#d9a868'); }, // prettier-ignore
  })),
  wok: hero((t) => ({
    skin: SKIN.warm,
    iris: '#ff7a2a',
    mood: 'fierce',
    mouth: 'open',
    hair: { color: '#2f2a3a', bangs: 'side', tail: 'pony', tip: '#ff7a2a' },
    top: '#fff6e2',
    legs: '#3a3f5c',
    boots: '#2f2a3a',
    sleeve: '#fff6e2',
    move: 'cast',
    chest: (d) => { for (const x of [-3, 10]) d.dots([[x, -28], [x, -18]], 2, '#ff7a2a'); scarf(d, t); }, // prettier-ignore
    hat: (d) => { d.blob([[-22, -48], [-28, -64], [-12, -76], [8, -78], [26, -66], [22, -48]], '#ffffff'); d.poly([[-18, -52], [20, -52], [21, -41], [-19, -39]], '#fff0d8'); }, // prettier-ignore
    weapon: (d, p) => pan(d, true, p),
  })),
  ramiro: hero((t) => ({
    skin: SKIN.tan,
    iris: '#c0d04a',
    mood: 'fierce',
    mouth: 'grin',
    hair: { color: '#8a2f2a', crown: 'tufts', bangs: 'back' },
    top: '#2f3448',
    legs: '#6a4a34',
    boots: '#2a1f1f',
    sleeve: SKIN.tan,
    bulk: 1.06,
    move: 'slash',
    chest: (d) => { apron(d, '#a83a34'); d.poly([[-14, -8], [14, -8], [14, -1], [-14, -1]], t); }, // prettier-ignore
    hat: (d) =>
      d.poly(
        [
          [-20, -34],
          [22, -36],
          [22, -29],
          [-20, -26],
        ],
        t,
      ),
    weapon: (d) => { pole(d, -10, 8, 5, '#5a3a24'); d.poly([[8, -4], [40, -13], [42, 4], [8, 5]], C.steel); }, // prettier-ignore
    aside: (d, _, h) => {
      d.c.save();
      d.c.translate(h[0], h[1]);
      d.c.rotate(-0.7);
      dagger(d);
      d.c.restore();
    },
  })),
  gula: hero((t) => ({
    skin: '#d8a0a8',
    iris: '#5a1f3a',
    mood: 'sly',
    mouth: 'grin',
    cheeks: true,
    hair: { color: '#5a2f4a', crown: 'flat', bangs: 'part' },
    top: '#6a2f5c',
    legs: '#3a1f3a',
    boots: C.gold,
    sleeve: '#6a2f5c',
    glove: '#fff6e2',
    bulk: 1.72,
    move: 'smash',
    cape: '#3a1f3a',
    chest: (d) => { d.blob([[-13, -28], [0, -34], [14, -28], [18, -6], [8, 8], [-8, 8], [-17, -6]], '#8a4478'); d.poly([[-7, -38], [10, -38], [12, -18], [2, -8], [-8, -18]], '#fff6e2'); d.poly([[-15, -2], [15, -2], [14, 5], [-14, 5]], t); buttons(d); }, // prettier-ignore
    hat: (d) => { d.poly([[-14, -46], [-17, -60], [-6, -53], [2, -65], [10, -53], [21, -60], [18, -46]], C.gold); d.oval(2, -51, 3, 3, '#d0405a'); }, // prettier-ignore
    weapon: (d) => { pole(d, -30, 40, 5, C.gold); d.poly([[38, -14], [44, -14], [44, 14], [38, 14]], C.gold); for (const y of [-13, 0, 13]) d.poly([[42, y - 3], [70, y - 1], [70, y + 1], [42, y + 3]], C.steel); }, // prettier-ignore
  })),
  // ----- Expresso das Lanternas
  brasa: hero((t) => ({
    skin: SKIN.brown,
    iris: '#ff8a2a',
    mood: 'fierce',
    mouth: 'grin',
    hair: { color: '#2a2024', crown: 'tufts', bangs: 'zig' },
    top: '#5a4a44',
    legs: '#3a4a6a',
    boots: '#2a2024',
    sleeve: SKIN.brown,
    glove: '#d08a3a',
    bulk: 1.22,
    move: 'smash',
    chest: (d) => { for (const x of [-9, 10]) d.line([[x, -36], [x, 2]], 5, '#3a4a6a'); d.poly([[-9, -20], [10, -20], [11, 6], [-10, 6]], '#3a4a6a'); scarf(d, t); }, // prettier-ignore
    weapon: (d, p) => { pole(d, -36, 40, 5); d.blob([[36, -13], [58, -13], [68, 0], [58, 13], [36, 13]], C.iron); d.dots([[48, -4], [56, 3], [46, 5]], 4, C.fire); d.glow(52, 0, 18 + blow(p) * 30, C.fire, 0.8); }, // prettier-ignore
  })),
  sonia: hero((t) => ({
    skin: SKIN.fair,
    iris: '#4a6ad0',
    mood: 'asleep',
    mouth: 'flat',
    hair: { color: '#8a6ab0', bangs: 'blunt', tail: 'bob' },
    top: '#24506a',
    legs: '#24506a',
    boots: '#2a2024',
    sleeve: '#24506a',
    glove: '#ffffff',
    bulk: 0.86,
    move: 'throw',
    chest: (d) => {
      buttons(d);
      sash(d, t);
    },
    hat: (d) => { d.blob([[-22, -38], [-22, -52], [2, -58], [22, -50], [22, -38]], '#24506a'); d.poly([[-22, -42], [23, -42], [23, -36], [-22, -36]], C.gold); d.blob([[8, -38], [30, -36], [32, -31], [10, -32]], '#1a2f40'); }, // prettier-ignore
    weapon: (d, p) => { if (p.k === 'hit' && p.f > 0.55) return; d.poly([[4, -8], [30, -8], [30, 8], [4, 8]], '#ffe9b8'); d.flat(() => { d.oval(23, 0, 4, 4, '#d0405a'); d.line([[8, -3], [16, -3]], 1.6); d.line([[8, 3], [16, 3]], 1.6); }); }, // prettier-ignore
  })),
  condutor: hero((t) => ({
    top: '#2a2f40',
    legs: '#1c202e',
    boots: '#12141e',
    sleeve: '#2a2f40',
    glove: '#d9dcf2',
    cape: '#1c202e',
    bulk: 1.3,
    move: 'smash',
    chest: (d) => { d.poly([[-3, -38], [9, -38], [7, 6], [-1, 6]], t); buttons(d); d.line([[-14, -12], [2, -4]], 2, C.gold); }, // prettier-ignore
    // Só há vento e uma luz onde estaria o rosto.
    mask: (d, p) => { d.blob([[-17, -30], [2, -38], [19, -28], [17, -8], [6, 2], [-12, -4]], '#0f1220'); orb(d, 6, -16, 5 + Math.sin(turn(p)) * 0.8, '#ffb84a', 4); }, // prettier-ignore
    hat: (d) => { d.blob([[-24, -34], [-26, -54], [0, -64], [26, -54], [24, -34]], '#2a2f40'); d.poly([[-24, -39], [25, -39], [25, -32], [-24, -32]], C.gold); d.blob([[4, -34], [30, -32], [34, -26], [6, -27]], '#12141e'); }, // prettier-ignore
    weapon: (d, p) => { pole(d, -36, 40, 5.4, '#4a5068'); d.line([[40, 0], [52, 4]], 4, '#4a5068'); d.poly([[42, 6], [62, 6], [58, 34], [46, 34]], '#ffcf6b'); d.poly([[40, 2], [64, 2], [64, 9], [40, 9]], C.gold); d.glow(52, 20, 24 + blow(p) * 32, '#ffb84a', 0.8); }, // prettier-ignore
  })),
  // ----- Oficina Sucata
  bia: hero((t) => ({
    skin: SKIN.tan,
    iris: '#4ab56a',
    mood: 'fierce',
    mouth: 'grin',
    hair: { color: '#e8a03a', bangs: 'side', tail: 'bun', tip: C.steel },
    top: '#4a7a8a',
    legs: '#4a7a8a',
    boots: '#3a2f2a',
    sleeve: '#f4ead2',
    glove: '#8a5a34',
    bulk: 1.02,
    move: 'smash',
    chest: (d) => { d.poly([[-9, -26], [10, -26], [13, 6], [-12, 6]], '#4a7a8a'); for (const x of [-8, 9]) d.line([[x, -36], [x, -24]], 5, '#4a7a8a'); d.poly([[-14, -7], [14, -7], [14, 0], [-14, 0]], t); }, // prettier-ignore
    hat: (d) => {
      goggles(d, -36, '#8affc0');
      d.flat(() => d.oval(15, -8, 3, 1.8, '#5a4a44'));
    },
    weapon: (d) => { pole(d, -26, 40, 7, C.steel); d.blob([[34, -10], [48, -20], [62, -16], [52, -5], [52, 5], [62, 16], [48, 20], [34, 10]], C.steel); }, // prettier-ignore
  })),
  ima: hero((t) => ({
    skin: SKIN.fair,
    iris: '#d0405a',
    mood: 'sweet',
    mouth: 'grin',
    hair: { color: '#5a6a8a', crown: 'swept', bangs: 'side' },
    top: '#8a5a34',
    legs: '#4a4f5c',
    boots: '#d0405a',
    sleeve: '#d9c49a',
    glove: '#d0405a',
    move: 'cast',
    chest: (d) => {
      jacket(d, '#8a5a34', '#d9c49a', C.iron);
      sash(d, t);
    },
    over: (d, p) => {
      for (let i = 0; i < 4; i++) {
        const a = turn(p) + i * 1.57;
        gear(d, Math.cos(a) * 44, -58 + Math.sin(a) * 30, 5, i % 2 ? C.steel : C.gold, a);
      }
    },
    weapon: (d, p) => { pole(d, -18, 16, 4, C.iron); d.line([[46, -14], [20, -14], [14, 0], [20, 14], [46, 14]], 10, '#d0405a'); for (const y of [-14, 14]) d.poly([[42, y - 6], [54, y - 6], [54, y + 6], [42, y + 6]], '#e6ebf7'); d.glow(54, 0, 10 + blow(p) * 40, '#7fd0ff', 0.8); }, // prettier-ignore
  })),
  britadeira: hero((t) => ({
    skin: SKIN.deep,
    iris: '#ffb03a',
    mood: 'fierce',
    mouth: 'flat',
    hair: { color: '#2a2024', bangs: 'back', tail: 'braid', tip: '#ff8a2a' },
    top: '#ff8a2a',
    legs: '#3a4a6a',
    boots: '#4a3326',
    sleeve: SKIN.deep,
    glove: '#ffd04a',
    bulk: 1.22,
    move: 'thrust',
    chest: (d) => { for (const y of [-26, -12]) d.poly([[-15, y], [15, y], [15, y + 5], [-15, y + 5]], '#f4f0b0'); d.poly([[-14, -4], [14, -4], [14, 2], [-14, 2]], t); }, // prettier-ignore
    hat: (d) => { d.blob([[-23, -32], [-20, -50], [2, -58], [22, -48], [24, -32]], '#ffd04a'); d.line([[-26, -32], [31, -32]], 5, '#ffd04a'); }, // prettier-ignore
    weapon: (d, p) => { const j = p.k === 'hit' ? Math.sin(p.f * 60) * 4 : 0; d.poly([[-22, -10], [26, -12], [30, 12], [-22, 10]], '#ffd04a'); d.line([[-10, -20], [-10, 20]], 5, C.iron); d.poly([[28 + j, -5], [60 + j, -3], [70 + j, 0], [60 + j, 3], [28 + j, 5]], C.steel); }, // prettier-ignore
  })),
  // ----- Biblioteca Viva
  nina: hero((t) => ({
    skin: SKIN.fair,
    iris: '#3a3f5c',
    mood: 'calm',
    mouth: 'smile',
    cheeks: true,
    hair: { color: '#20202c', bangs: 'blunt', tail: 'twin', tip: t },
    top: '#e8e2d0',
    robe: '#e8e2d0',
    hem: 18,
    legs: '#3a3f5c',
    boots: '#20202c',
    sleeve: '#3a3f5c',
    bulk: 0.82,
    move: 'slash',
    chest: (d) => { apron(d, '#5c6a8a'); d.flat(() => d.dots([[-4, -22], [6, -12], [0, 2]], 2.6, '#20202c')); }, // prettier-ignore
    weapon: (d, p) => { pole(d, -26, 34, 5, '#a83a34'); d.blob([[32, -8], [46, -9], [64, 0], [46, 9], [32, 8]], '#20202c'); d.glow(56, 0, blow(p) * 34, '#7a8aff', 0.8); }, // prettier-ignore
  })),
  marcador: hero((t) => ({
    skin: SKIN.warm,
    iris: '#7a3a2a',
    mood: 'sly',
    mouth: 'smile',
    hair: { color: '#c9a878', crown: 'swept', bangs: 'side' },
    top: '#7a2f3a',
    legs: '#e8e2d0',
    boots: '#4a2a24',
    sleeve: '#7a2f3a',
    glove: '#e8e2d0',
    cape: t,
    move: 'thrust',
    chest: (d) => {
      jacket(d, '#7a2f3a', '#e8e2d0');
    },
    hat: (d) =>
      d.flat(() =>
        d.blob(
          [
            [2, -7],
            [9, -8],
            [17, -7],
            [20, -11],
            [14, -4],
            [9, -6],
            [2, -4],
            [-3, -9],
          ],
          '#c9a878',
        ),
      ),
    // Marca-página de fita, afiado.
    weapon: (d, p) => { d.poly([[4, -6], [62, -5], [54, 0], [62, 5], [4, 6]], '#e8b64c'); d.flat(() => d.line([[10, 0], [50, 0]], 2, '#a3222f')); d.line([[-2, 0], [-14, 8], [-12, 20 + Math.sin(turn(p)) * 3]], 4, '#a3222f'); d.line([[4, -10], [4, 10]], 4, C.iron); }, // prettier-ignore
  })),
  poeta: hero((t) => ({
    skin: SKIN.deep,
    iris: '#8affd0',
    mood: 'sweet',
    mouth: 'none',
    brow: '#e6f0f0',
    hair: {
      color: '#e6f0f0',
      crown: 'round',
      bangs: 'side',
      tail: 'long',
      tip: '#8affd0',
    },
    top: '#2f5a5c',
    robe: '#2f5a5c',
    sleeve: '#3f7a78',
    move: 'cast',
    bulk: 0.88,
    chest: (d) => sash(d, '#c9a878'),
    hat: (d) =>
      d.blob(
        [
          [-14, -10],
          [4, -8],
          [19, -10],
          [16, 2],
          [6, 7],
          [-12, 4],
        ],
        t,
      ),
    over: (d, p) => d.flat(() => { for (let i = 0; i < 4; i++) { const f = (p.f + i / 4) % 1; d.c.globalAlpha = Math.sin(f * Math.PI); d.line([[-34 + i * 18, -92 - f * 30], [-28 + i * 18, -98 - f * 30], [-20 + i * 18, -91 - f * 30]], 2.6, '#8affd0'); } d.c.globalAlpha = 1; }), // prettier-ignore
    weapon: (d, p) => { d.blob([[0, -3], [20, -12], [44, -8], [50, 0], [26, 5], [0, 3]], '#ffffff'); d.line([[-8, 0], [44, -2]], 2, '#c9a878'); d.glow(-6, 0, 12 + blow(p) * 34, '#8affd0', 0.8); }, // prettier-ignore
  })),
  rascunho: hero((t) => ({
    skin: '#f6f1e2',
    iris: '#5a5a68',
    mood: 'fierce',
    mouth: 'grin',
    brow: '#4a4a58',
    hair: { color: '#f6f1e2', crown: 'tufts', bangs: 'zig' },
    top: '#f6f1e2',
    legs: '#e8e2d0',
    boots: '#d9d2bc',
    sleeve: '#f6f1e2',
    glove: '#f6f1e2',
    move: 'slash',
    chest: (d) => { d.flat(() => { for (let i = 0; i < 6; i++) d.line([[-13, -30 + i * 6], [-2, -36 + i * 6]], 1.4, '#8a8a98'); }); sash(d, t); }, // prettier-ignore
    over: (d) => d.flat(() => { d.line([[-34, -4], [-30, -104]], 1.2, '#8a8a9888'); d.line([[-40, -98], [40, -102]], 1.2, '#8a8a9888'); }), // prettier-ignore
    weapon: (d) => { d.poly([[-14, -5], [38, -5], [38, 5], [-14, 5]], '#ffd04a'); d.poly([[38, -5], [52, 0], [38, 5]], '#e6b888'); d.flat(() => d.poly([[47, -2], [52, 0], [47, 2]], '#20202c')); d.poly([[-22, -5], [-14, -5], [-14, 5], [-22, 5]], '#f08aa0'); }, // prettier-ignore
  })),
} satisfies Partial<Record<PelejaBodyId, Draw>>;

/** Louva-a-deus de montaria; também luta sozinho. */
export const mantis: Draw = (b, team, p) => {
  const go = p.k === 'walk' ? Math.sin(turn(p)) : 0;
  const k = blow(p);
  const green = '#5fae5a';
  for (const [x, s] of [
    [-34, 1],
    [-12, -1],
    [10, 1],
  ] as const) {
    b.line([[x, -38], [x - 14, -56], [x - 20 + go * 9 * s, 0]], 5, mix(green, '#0a2010', 0.3)); // prettier-ignore
    b.line([[x + 6, -38], [x + 16, -52], [x + 14 - go * 9 * s, 0]], 5, green); // prettier-ignore
  }
  b.blob([[-64, -30], [-40, -52], [0, -50], [16, -40], [0, -28], [-40, -22]], green); // prettier-ignore
  b.blob([[-66, -36], [-36, -58], [2, -52], [-20, -42]], '#a8e0a0'); // prettier-ignore
  b.poly([[-22, -52], [2, -52], [4, -30], [-18, -28]], team); // prettier-ignore
  b.line([[10, -42], [28, -58], [34, -76]], 11, green); // prettier-ignore
  b.blob([[24, -78], [34, -92], [52, -88], [54, -76], [42, -68]], green); // prettier-ignore
  b.oval(47, -84, 5.5, 6.5, '#ffe14a');
  b.flat(() => b.oval(48.5, -84, 2, 3, '#2a1a10'));
  for (const d of [-4, 6]) b.line([[36 + d, -90], [44 + d * 2, -106], [58 + d * 2, -110]], 2.2, green); // prettier-ignore
  for (const y of [0, 7]) b.line([[28, -58 + y], [48 + k * 12, -48 + y], [58 + k * 26, -66 + y + k * 24], [70 + k * 30, -44 + y + k * 12]], 6, y ? '#8ad080' : green); // prettier-ignore
};
const rider = hero((t) => ({
  skin: SKIN.tan,
  iris: '#3a9a5a',
  mood: 'calm',
  hair: { color: '#1f4a3a', bangs: 'blunt', tail: 'pony', tip: '#ffd0f0' },
  top: '#e8f4d8',
  legs: '#1f4a3a',
  boots: '#8a5a34',
  sleeve: '#e8f4d8',
  glove: '#1f4a3a',
  bulk: 0.84,
  move: 'throw',
  seated: true,
  chest: (d) => sash(d, t),
  weapon: (d, p) => { if (p.k === 'hit' && p.f > 0.55) return; d.poly([[2, 0], [14, -6], [34, 0], [14, 6]], '#a8ffd0'); d.glow(20, 0, 18, '#5fe0a0', 0.7); }, // prettier-ignore
}));
function mounted(b: Parameters<Draw>[0], team: string, p: Parameters<Draw>[2]) {
  mantis(b, team, p.k === 'hit' ? { k: 'idle', f: p.f } : p);
  b.c.save();
  b.c.translate(-12, -22);
  b.c.scale(0.86, 0.86);
  rider(b, team, p.k === 'walk' ? { k: 'idle', f: p.f } : p);
  b.c.restore();
}
/** Sentinela do alto da torre. */
export const sentinel = hero((t) => ({
  skin: SKIN.tan,
  iris: '#4a8fe0',
  mood: 'fierce',
  mouth: 'flat',
  hair: { color: '#5a4a6a', bangs: 'side' },
  top: t,
  legs: '#2b2547',
  sleeve: '#f4ead2',
  glove: '#2b2547',
  move: 'cast',
  hat: (d) => goggles(d, -35, '#9df3ff'),
  weapon: (d, p) => {
    sword(d, 30, '#d9dcf2');
    d.glow(26, 0, 12 + blow(p) * 26, '#9df3ff', 0.8);
  },
}));
