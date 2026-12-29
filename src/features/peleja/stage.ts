import {
  PELEJA_CARDS,
  PELEJA_CROSSINGS,
  PELEJA_FIELD,
  PELEJA_TICK_MS,
  PELEJA_YARD,
  pelejaBody,
  pelejaRank,
  type PelejaBodyId,
  type PelejaCardId,
  type PelejaFx,
  type PelejaShot,
  type PelejaSide,
  type PelejaUnit,
} from '@/contracts';
import { Brush, C, INK, mix, TEAM, type Ctx } from './art/brush';
import { star } from './art/anime';
import { paintField, paintRunes, themeFor } from './art/field';
import { puppet } from './art/puppets';
import type { Pose } from './art/rig';
import { sfx } from './audio';
import { duel, useDuel } from './duel';
import { Effects, fire, shine } from './fx';

/** Altura de cada boneco no campo, em unidades (o desenho tem ~100). */
const SIZE: Partial<Record<PelejaBodyId, number>> = {
  goteiras: 1.45, brotos: 1.45, origamis: 1.45, lanternas: 1.55, cuco: 1.55, palhacos: 1.5, pimentas: 1.65, parafusos: 1.65, faiscas: 1.8, ponteiros: 1.85, pipas: 1.7, gato: 1.7,
  zenite: 2.5, tufao: 2, leviata: 2.35, baleote: 1.9, forcudo: 2.2, gula: 2.45, condutor: 2.35, locomotiva: 2.1, vagao: 1.9, mega: 2.15, geladeira: 2.15, pagina: 2.1, caramelo: 2.1, cacto: 1.95, bolinho: 2, poca: 1.9, borrao: 1.95, jade: 1.9, louva: 1.9,
  torre: 2.05, castelo: 2.1, farol: 1.75, ninho: 1.75, canhao: 1.9, estufa: 1.8, torreta: 1.75, estante: 1.7,
}; // prettier-ignore
const sizeOf = (b: PelejaBodyId) => SIZE[b] ?? 1.98;
/** Topo do desenho, para a barra de vida não cobrir o rosto. */
const TOP: Partial<Record<PelejaBodyId, number>> = {
  goteiras: 92, brotos: 108, origamis: 104, lanternas: 92, cuco: 82, palhacos: 116, pimentas: 98, parafusos: 108, gato: 100, bolinho: 100, baleote: 98, pipas: 124, poca: 120, cacto: 132, geladeira: 126, vagao: 110, locomotiva: 124, caramelo: 152, louva: 114,
  mega: 184, tufao: 166, leviata: 138, pagina: 156, borrao: 128, wok: 166, nimbo: 164, rainha: 166, mascara: 146, moncao: 156, condutor: 146, sonia: 142, orquidea: 150, gula: 146, jade: 146, vega: 144,
  farol: 160, ninho: 154, canhao: 98, estufa: 146, torreta: 122, estante: 160,
}; // prettier-ignore
const FLY = 110;
/** Tiques de preparo antes do golpe e de volta depois dele. */
const WIND = 5;
const BACK = 6;
type Bolt = 'orb' | 'fire' | 'frost' | 'zap' | 'blade' | 'card' | 'ink' | 'ball' | 'wave' | 'pin';
/** O que cada um dispara e a cor do disparo. */
const SHOT: Partial<Record<PelejaBodyId, readonly [Bolt, string]>> = {
  astra: ['zap', '#9df3ff'], farol: ['wave', '#ffe14a'], vega: ['orb', '#8a5cff'], eclipse: ['fire', C.fire], trovao: ['zap', '#ffe14a'], neon: ['blade', '#38f0ff'], moncao: ['frost', C.frost], tufao: ['zap', '#ffe14a'],
  ponteiros: ['blade', '#ffd35c'], meianoite: ['wave', '#fff3a8'], pipas: ['ball', '#ffe14a'], brisa: ['wave', '#a8ffc8'], nimbo: ['zap', '#a9c4ff'], malabar: ['pin', '#e2574c'], canhao: ['ball', '#4a9ae0'], rainha: ['card', '#ffb03a'],
  rosa: ['blade', '#ff8aa8'], jade: ['blade', '#8affc0'], wok: ['fire', C.fire], sonia: ['card', '#ffe9b8'], torreta: ['ball', '#ffe14a'], nina: ['ink', '#7a8aff'], poeta: ['ink', '#8affd0'], torre: ['blade', '#9df3ff'],
}; // prettier-ignore
/** Cor do golpe de quem bate de perto. */
const BLADE: Partial<Record<PelejaBodyId, string>> = {
  faiscas: '#ffd35c', nilo: '#5fe0ff', zenite: '#59e6d8', goteiras: '#8ad4fa', garoa: '#ffd04a', poca: '#8ad4fa', tique: '#ffd35c', iris: '#ffe9a8', ampulheta: '#ffd35c', arpao: '#9fe8ff', leviata: '#cfe6ff', mascara: '#ff6ad0', lola: '#ff8ac0',
  erva: '#c0ff4a', orquidea: '#ff8ad8', louva: '#a8ffa0', pimentas: C.fire, caramelo: C.fire, ramiro: '#ff7a5a', brasa: C.fire, lanternas: '#ffb84a', condutor: '#ffb84a', locomotiva: '#5fffc8', gato: '#dfe4ff', ima: '#7fd0ff', geladeira: C.frost, mega: '#ffb03a', borrao: '#ff5a8a', pagina: '#ffffff', marcador: '#ffd35c',
}; // prettier-ignore
/** Quem treme o chão ao bater. */
const HEAVY = new Set<PelejaBodyId>(['forcudo', 'rolo', 'bolinho', 'condutor', 'locomotiva', 'vagao', 'mega', 'geladeira', 'gula', 'ampulheta', 'zenite', 'baleote', 'leviata', 'britadeira', 'ciro']);
/** Quem se desfaz em vez de tombar. */
const REMAINS: Partial<Record<PelejaBodyId, readonly string[]>> = {
  goteiras: ['#58b4ea', '#c4ecff'], poca: ['#3f9fd8', '#c4ecff'], tufao: ['#8fb4e6', '#dff2ff'], cuco: [C.gold, '#e8644a'], palhacos: ['#ffd04a', '#7a4fd0', '#e2574c'], parafusos: [C.steel, C.gold], geladeira: ['#dfeaf4', C.iron, '#9fe8ff'], mega: ['#b8743a', C.steel, C.gold], vagao: ['#8a3f34', C.steel], locomotiva: ['#3d3474', '#5fffc8'],
  origamis: ['#ffffff', '#e6defa'], pagina: ['#ffffff', '#e6defa'], borrao: ['#1c1730', '#4a3f78'], rascunho: ['#f6f1e2', '#ffd04a'], rosa: ['#ffc0d0', '#ff8aa8'], bolinho: ['#fff2dc', '#e2574c'],
}; // prettier-ignore

export const isLite = () => {
  try {
    return localStorage.getItem('peleja.lite') === '1';
  } catch {
    return false;
  }
};

/** Liga o palco a um canvas; devolve a função que desliga. */
export function mountStage(canvas: HTMLCanvasElement): () => void {
  const c = canvas.getContext('2d');
  let raf = 0;
  let field: HTMLCanvasElement | null = null;
  let view = { w: 0, h: 0, dpr: 1, k: 0.2, x: 0, y: 0 };
  const seen = new Map<number, { x: number; y: number; px: number; py: number; tick: number }>();
  const lite = isLite();
  const calm = lite || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const effects = new Effects(calm, (ctx, id, team, x, y, face, tilt, sy) => drawPuppet(ctx, id, team, x, y, face, sizeOf(id), { k: 'hit', f: 0.2 }, { tilt, sy }));
  /** Último golpe já mostrado de cada boneco e última leva de cada chuva de estrelas. */
  const swung = new Map<number, number>();
  const waves = new WeakMap<object, number>();
  const mounted = performance.now();
  let lastDust = 0;
  const PAD_Y = 200;
  let padX = 100;
  const theme = themeFor(pelejaRank(duel.live?.players[duel.side].trophies ?? 0).tier);
  /** Ponto e carta sob o dedo. */
  let aim: { x: number; y: number; card: PelejaCardId } | null = null;

  function layout() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const dpr = Math.min(lite ? 1.25 : 2, window.devicePixelRatio || 1);
    const k = Math.min(box.width / (PELEJA_FIELD.w + 20), box.height / (PELEJA_FIELD.h + 230));
    const next = {
      w: box.width,
      h: box.height,
      dpr,
      k,
      x: (box.width - PELEJA_FIELD.w * k) / 2,
      y: (box.height - PELEJA_FIELD.h * k) / 2 + 80 * k,
    };
    // A floresta em volta cobre a sobra da tela.
    const need = Math.ceil(Math.max(0, next.x) / k) + 40;
    const same = field && next.k === view.k && next.dpr === view.dpr && need <= padX;
    view = next;
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    if (same) return;
    padX = need;
    field = paintField(theme, k * dpr, padX, PAD_Y);
  }
  const flip = () => duel.side === 1;
  /** Do campo oficial para o que o jogador vê (o próprio lado sempre embaixo). */
  const seenAt = (x: number, y: number): [number, number] => (flip() ? [PELEJA_FIELD.w - x, PELEJA_FIELD.h - y] : [x, y]);
  function toField(clientX: number, clientY: number): [number, number] {
    const box = canvas.getBoundingClientRect();
    return seenAt((clientX - box.left - view.x) / view.k, (clientY - box.top - view.y) / view.k);
  }

  // ----- Toque: escolher e tocar no campo, ou arrastar a carta até lá --------
  function onDown(e: PointerEvent) {
    const card = useDuel.getState().picked;
    if (!card) return;
    canvas.setPointerCapture?.(e.pointerId);
    const [x, y] = toField(e.clientX, e.clientY);
    aim = { x, y, card };
  }
  function onMove(e: PointerEvent) {
    const card = aim?.card ?? (e.pointerType === 'mouse' ? useDuel.getState().picked : null);
    if (!card) return;
    const [x, y] = toField(e.clientX, e.clientY);
    aim = { x, y, card };
  }
  function onUp(e: PointerEvent) {
    const card = useDuel.getState().picked;
    if (card && aim) duel.play(card, ...toField(e.clientX, e.clientY));
    aim = null;
  }
  const onLeave = () => (aim = null);
  const drag = {
    over(card: PelejaCardId, clientX: number, clientY: number) {
      const box = canvas.getBoundingClientRect();
      if (clientY > box.bottom - 4) {
        aim = null;
        return;
      }
      const [x, y] = toField(clientX, clientY);
      aim = { x, y, card };
    },
    drop(card: PelejaCardId, clientX: number, clientY: number): boolean {
      aim = null;
      if (clientY > canvas.getBoundingClientRect().bottom - 4) return false;
      return duel.play(card, ...toField(clientX, clientY));
    },
    cancel() {
      aim = null;
    },
  };
  stageDrag = drag;

  // ----- Efeitos ------------------------------------------------------------
  const colorOf = (side: PelejaSide) => TEAM[side === duel.side ? 0 : 1];

  function consume(f: PelejaFx) {
    if (f.k === 'yard') {
      if (f.side >= 0) {
        const mine = f.side === duel.side;
        const color = TEAM[mine ? 0 : 1];
        effects.ring(PELEJA_YARD.x, PELEJA_YARD.y, 320, color, 800);
        effects.rise(PELEJA_YARD.x, PELEJA_YARD.y, 22, color, 150, 24);
        if (mine) sfx('yard');
        duel.say(mine ? 'O portal é seu: mana mais rápida!' : 'O rival tomou o portal');
      }
      return;
    }
    const [x, y] = seenAt(f.x, f.y);
    const own = colorOf(f.side);
    if (f.k === 'hit') hit(f.body, x, y, own);
    else if (f.k === 'drop') {
      if (f.side !== duel.side) sfx('drop');
      effects.ring(x, y, 150, own);
      const def = PELEJA_CARDS[f.body as PelejaCardId];
      if (def?.rarity === 'coroa') entrance(f.body, x, y);
    } else if (f.k === 'die') die(f.body, f.side, x, y, own);
    else if (f.k === 'chain') {
      const [tx, ty] = seenAt(f.tx, f.ty);
      effects.arc(x, y - 60, tx, ty - 60, hue(f.body));
      effects.sparks(tx, ty - 30, 5, hue(f.body), 0.7);
      sfx('zap');
    } else if (f.k === 'blink') {
      const [tx, ty] = seenAt(f.tx, f.ty);
      const color = hue(f.body);
      effects.streak(x, y - 60, tx, ty - 60, color);
      effects.dust(x, y, 4, 60);
      effects.ring(tx, ty, 120, color, 300);
      effects.glow(tx, ty - 60, 130, '#ffffff', 180);
      sfx('dash');
    } else if (f.k === 'blast') {
      const color = hue(f.body);
      effects.boom(x, y - 30, f.r * 1.05, color, '#ffffff');
      effects.lines(x, y - 40, 14, f.r * 1.3, color);
      effects.quake(f.r > 200 ? 0.6 : 0.2);
      sfx(f.r > 200 ? 'boom' : 'pop');
    } else if (f.k === 'guard') {
      effects.shatter(x, y - 60, f.r * 1.8);
      sfx('ice');
    } else if (f.k === 'rise') {
      effects.ring(x, y, 260, '#3fffb0', 800);
      effects.glow(x, y - 80, 330, '#3fffb0', 900);
      effects.rise(x, y, 34, '#5dffc0', 100, 26);
      effects.quake(0.4);
      sfx('undead');
    } else if (f.k === 'tower') {
      effects.quake(f.tower === 3 ? 1 : 0.8);
      effects.flash = calm ? 0 : f.tower === 3 ? 0.9 : 0.45;
      sfx('tower');
      effects.boom(x, y - 90, f.tower === 3 ? 480 : 340, C.fire, C.flame);
      effects.chunks(x, y, f.tower === 3 ? 64 : 42, ['#d9d4ea', '#a7a0c4', '#8a84ab', own], 1.5);
      effects.lines(x, y - 100, 22, f.tower === 3 ? 760 : 520, '#ffffff');
      effects.dust(x, y, 16, 190, '#b9b2b8');
      duel.say(f.side === duel.side ? 'Você perdeu uma torre!' : 'Torre no chão!');
    } else if (f.k === 'spell') {
      castFx(f.card, x, y, PELEJA_CARDS[f.card].spell!.radius);
    }
  }
  const hue = (body: PelejaBodyId) => SHOT[body]?.[1] ?? BLADE[body] ?? '#ffe2a8';

  /** Lendária chega com cerimônia; Zênite, com o céu junto. */
  function entrance(body: PelejaBodyId, x: number, y: number) {
    const color = hue(body);
    const top = body === 'zenite';
    effects.bolt(x, y, color);
    effects.glow(x, y - 60, top ? 620 : 330, color, top ? 900 : 520);
    effects.ring(x, y, top ? 520 : 250, color, top ? 900 : 620);
    effects.sparks(x, y, top ? 40 : 18, color, top ? 1.8 : 1.2, 26);
    effects.lines(x, y - 60, top ? 30 : 14, top ? 820 : 400, '#ffffff');
    effects.quake(top ? 1 : 0.35);
    if (top) {
      effects.rise(x, y, 40, '#fff3b8', 200, 28);
      effects.flash = calm ? 0 : 0.7;
    }
    sfx(top ? 'star' : 'thunder');
  }

  function castFx(card: PelejaCardId, x: number, y: number, r: number) {
    switch (card) {
      case 'confete':
        effects.boom(x, y, r * 1.1, '#ff8ad0', '#ffe14a');
        effects.confetti(x, y, 36);
        effects.quake(0.45);
        return sfx('boom');
      case 'enxurrada':
        effects.ring(x, y, r * 1.1, '#6cc4f0', 700);
        effects.ring(x, y, r * 0.7, '#ffffff', 480);
        effects.chunks(x, y, 26, ['#58b4ea', '#c4ecff', '#2f86c0'], 1.1);
        effects.glow(x, y, r * 1.5, '#58b4ea', 520);
        effects.quake(0.4);
        return sfx('splash');
      case 'pausa':
        effects.dial(x, y, r, 90 * PELEJA_TICK_MS);
        effects.glow(x, y, r * 1.6, '#8a9cff', 500);
        effects.ring(x, y, r, '#c9d2ff', 700);
        return sfx('clock');
      case 'polen':
        effects.dust(x, y, 22, r * 0.75, '#c8d86a');
        effects.rise(x, y, 26, '#fff06a', r * 0.8, 18);
        effects.ring(x, y, r, '#c8ff6a', 700);
        return sfx('roots');
      case 'tunel':
        effects.vortex(x, y, r);
        effects.glow(x, y, r * 1.4, '#8a5cff', 700);
        effects.quake(0.35);
        return sfx('dash');
      case 'curto':
        for (let i = 0; i < 6; i++) effects.arc(x, y - 40, x + Math.cos(i * 1.05) * r, y + Math.sin(i * 1.05) * r * 0.9, '#ffe14a');
        effects.boom(x, y - 20, r * 0.9, '#ffe14a', '#ffffff');
        effects.bolt(x, y, '#ffe14a');
        effects.quake(0.5);
        return sfx('thunder');
      case 'hora':
      case 'sopa': {
        const color = card === 'hora' ? C.flame : '#8affc0';
        effects.glow(x, y, r * 1.7, color, 800);
        effects.ring(x, y, r, color, 800);
        effects.rise(x, y, 34, color, r * 0.8, 24);
        return sfx('holy');
      }
      default:
        sfx('spell');
    }
  }

  /** Cada um acerta do seu jeito. */
  function hit(body: PelejaBodyId, x: number, y: number, own: string) {
    const def = pelejaBody(body);
    const h = y - 55;
    const color = hue(body);
    const kind = SHOT[body]?.[0];
    if (body === 'castelo') {
      effects.glow(x, h, 130, mix(own, '#ffffff', 0.35), 260);
      effects.sparks(x, y, 7, mix(own, '#ffffff', 0.4), 0.7);
      return sfx('zap');
    }
    if (kind === 'fire' || body === 'caramelo' || body === 'pimentas') {
      effects.boom(x, h + 20, (def.splash ?? 80) * 1.1, C.fire, C.flame);
      return sfx('fire');
    }
    if (kind === 'frost' || body === 'geladeira') {
      effects.frost(x, y - 10, def.splash!);
      return sfx('ice');
    }
    if (kind) {
      if (def.splash && !def.mend) {
        effects.ring(x, y, def.splash, color, 340);
        effects.glow(x, h, def.splash * 1.3, color, 260);
      }
      if (def.stun) effects.ring(x, y, 90, '#ffffff', 260);
      if (kind === 'ink') effects.chunks(x, h, 5, [color, '#241a30'], 0.4);
      if (kind === 'blade') effects.lines(x, h, 4, 80, color);
      effects.sparks(x, y - 20, kind === 'zap' ? 7 : 4, color, 0.7, 16);
      return sfx(kind === 'zap' ? 'zap' : body === 'canhao' ? 'boom' : 'thud');
    }
    if (HEAVY.has(body)) {
      effects.dust(x, y, 5, 70);
      effects.sparks(x, y, 6, color, 0.8);
      effects.lines(x, h, 6, 130, '#ffffff');
      if (def.splash) effects.ring(x, y, def.splash, color, 320);
      if (def.splash) effects.chunks(x, y, 5, ['#8a7a66', '#6f6252'], 0.6);
      if (body === 'zenite') {
        effects.glow(x, h, 260, color, 320);
        effects.stars(x, h, 8, color);
      }
      effects.quake(body === 'zenite' ? 0.4 : 0.16);
      return sfx('heavy');
    }
    // Estrela de impacto, como em quadrinho.
    effects.pow(x, h, 58, color);
    effects.sparks(x, y - 20, 3, color, 0.6, 15);
    sfx(['gato', 'erva', 'borrao', 'cuco', 'louva'].includes(body) ? 'claw' : 'blade');
  }

  function die(body: PelejaBodyId, side: PelejaSide, x: number, y: number, own: string) {
    const def = pelejaBody(body);
    if (def.speed === 0) {
      effects.boom(x, y - 40, 130, C.fire, C.flame);
      effects.chunks(x, y, 18, [C.wood, C.stone, own], 1);
      effects.dust(x, y, 7, 100);
      return sfx('crash');
    }
    const parts = REMAINS[body];
    if (parts) {
      effects.chunks(x, y - (def.air ? FLY : 30), Math.round(def.radius / 4) + 4, parts, 0.8);
      effects.glow(x, y - 50, def.radius * 3, parts[1], 260);
      if (parts[1] === '#e6defa') effects.sheets(x, y - (def.air ? FLY : 40), 9);
      if (def.radius > 55) sfx('crash');
    } else effects.corpse(body, side === duel.side ? 0 : 1, x, y, side === duel.side ? 1 : -1, def.air ? FLY : 0);
    if (def.radius > 50) effects.quake(0.4);
    effects.dust(x, y, def.radius > 50 ? 7 : 3, def.radius * 1.4);
    // A alma sobe.
    effects.rise(x, y, def.radius > 50 ? 12 : 5, mix(own, '#ffffff', 0.55), def.radius * 0.7, 20);
    sfx('fall');
  }

  /** Primeiro quadro depois de um golpe: rastro da lâmina e faísca do disparo. */
  function swingFx(u: PelejaUnit, x: number, y: number, tx: number, ty: number) {
    const def = pelejaBody(u.body);
    const angle = Math.atan2(ty - y, tx - x);
    const size = sizeOf(u.body) * 44;
    if (def.shot) {
      const [kind, color] = SHOT[u.body] ?? ['orb', '#ffffff'];
      const lift = def.air ? FLY : 0;
      effects.glow(x + Math.cos(angle) * 60, y - (u.tower ? 280 : 115) - lift, kind === 'fire' ? 100 : 74, color, 190);
      if (u.body === 'canhao') {
        effects.dust(x + Math.cos(angle) * 60, y - 60, 6, 70);
        effects.quake(0.12);
      }
      if (u.body === 'castelo') sfx('cast');
      else if (kind === 'zap') sfx('zap');
      else if (kind !== 'fire' && kind !== 'frost') sfx('bow');
      return;
    }
    const color = BLADE[u.body] ?? '#f4ecd8';
    const boost = def.combo ? Math.min(4, u.combo) : 0;
    if (boost) effects.lines(tx, ty - 60, 3 + boost, 70 + boost * 22, color);
    if (def.around) {
      for (const o of [0, 2.1, 4.2]) effects.slash(x, y - 60, angle + o, def.splash! * 0.95, color);
      effects.lines(x, y - 60, 6, def.splash!, color);
      return;
    }
    if (['bolinho', 'caramelo', 'vagao', 'locomotiva', 'baleote'].includes(u.body)) return effects.dust(x, y, 2, 50);
    effects.slash(x + Math.cos(angle) * 14, y - 62 - (def.air ? FLY * 0.6 : 0), angle, u.body === 'zenite' ? size * 1.7 : size, color);
  }

  // ----- Desenho ------------------------------------------------------------
  function drawWater(ctx: Ctx, now: number) {
    const { bankTop, bankBottom, w } = PELEJA_FIELD;
    const [[a, b], [d, e], [f, g]] = PELEJA_CROSSINGS;
    ctx.save();
    ctx.strokeStyle = theme.wave;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    [
      [-padX, a - 40],
      [b + 40, d - 20],
      [e + 20, f - 40],
      [g + 40, w + padX],
    ].forEach(([l, r], gap) => {
      const n = Math.max(2, Math.floor((r - l) / 70));
      for (let i = 0; i < n; i++) {
        const t = (now / 5200 + i * 0.618 + gap * 0.31) % 1;
        const x = l + 40 + t * Math.max(0, r - l - 90);
        const y = bankTop + 62 + ((i * 0.37 + gap * 0.2) % 1) * (bankBottom - bankTop - 100);
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 22, y - 13 + Math.sin(now / 400 + i) * 5, x + 46, y);
        ctx.stroke();
      }
    });
    ctx.restore();
  }
  /** Folhas, cinzas ou neve, por cima de tudo. */
  function drawAir(ctx: Ctx, now: number) {
    if (calm) return;
    const { w, h } = PELEJA_FIELD;
    for (let i = 0; i < 26; i++) {
      const s = 0.5 + ((i * 0.377) % 1);
      const x = ((i * 0.618 + (now / 26000) * (theme.air === 'ash' ? 0.6 : 1) * s) % 1) * (w + 200) - 100 + Math.sin(now / 900 + i) * 30;
      const t = (i * 0.271 + (now / 15000) * s) % 1;
      const y = theme.air === 'ash' ? h - t * h : t * h;
      if (theme.air === 'ash') shine(ctx, x, y, 13 * s + 5, C.fire, Math.sin(t * Math.PI) * 0.8);
      else {
        ctx.save();
        ctx.globalAlpha = Math.sin(t * Math.PI) * 0.75;
        ctx.translate(x, y);
        ctx.rotate(now / 700 + i);
        ctx.fillStyle = theme.air === 'snow' ? '#ffffff' : i % 2 ? '#c9a13f' : '#8fae4c';
        ctx.beginPath();
        if (theme.air === 'snow') ctx.arc(0, 0, 7 * s + 2, 0, Math.PI * 2);
        else ctx.ellipse(0, 0, 13 * s + 3, 6 * s + 1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawZones(ctx: Ctx, now: number) {
    const sim = duel.sim!;
    const t = duel.now();
    for (const z of sim.zones) {
      const [x, y] = seenAt(z.x, z.y);
      ctx.save();
      if (z.kind === 'embers') {
        const left = Math.min(1, (z.until - t) / 15);
        ctx.globalAlpha = 0.55 * left;
        ctx.fillStyle = '#1c0f12';
        ctx.beginPath();
        ctx.ellipse(x, y, z.r * 0.85, z.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        shine(ctx, x, y - 10, z.r * 1.3, C.fire, 0.45 * left);
        ctx.globalAlpha = left;
        for (let i = 0; i < 3; i++) fire(ctx, x + (i - 1) * z.r * 0.5, y + (i % 2 ? 24 : 6), 44 + (i % 2) * 18, now + i * 170);
      } else if (z.kind === 'party') {
        const left = Math.min(1, (z.until - t) / 12);
        shine(ctx, x, y, z.r * 1.25, '#ffcf5a', 0.42 * left);
        ctx.translate(x, y);
        ctx.scale(1, 0.86);
        ctx.rotate(now / 1500);
        ctx.globalAlpha = 0.85 * left;
        ctx.strokeStyle = '#ffe9a8';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(0, 0, z.r * 0.96, 0, Math.PI * 2);
        for (let i = 0; i <= 8; i++) {
          const a = ((i * 3) / 8) * Math.PI * 2;
          if (i) ctx.lineTo(Math.cos(a) * z.r * 0.92, Math.sin(a) * z.r * 0.92);
          else ctx.moveTo(z.r * 0.92, 0);
        }
        ctx.stroke();
        if (!calm && Math.random() < 0.35) effects.rise(x, y, 1, '#ffe9a8', z.r * 0.8, 20);
      } else {
        // Encomenda Estelar: três estrelas por leva, cada uma com seu buraco.
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#1c1440';
        ctx.beginPath();
        ctx.arc(x, y, z.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        const spot = (wave: number, i: number): [number, number] => {
          const a = wave * 1.7 + i * 2.1;
          const d = z.r * (0.2 + ((wave * 0.37 + i * 0.29) % 0.62));
          return [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9];
        };
        const last = waves.get(z);
        if (last !== undefined && last !== z.next) {
          for (let i = 0; i < 3; i++) effects.boom(...spot(last, i), 130, C.fire, C.flame);
          effects.quake(0.35);
          sfx('boom');
        }
        waves.set(z, z.next);
        if (z.next < z.until)
          meteors(
            ctx,
            [0, 1, 2].map((i) => spot(z.next, i)),
            1 - (z.next - t) / z.every,
          );
      }
      ctx.restore();
    }
    // Magia a caminho: marca no chão para os dois verem.
    for (const s of sim.casts) {
      const [x, y] = seenAt(s.x, s.y);
      const r = PELEJA_CARDS[s.card].spell!.radius;
      const k = Math.min(1, Math.max(0, (t - s.born) / (s.at - s.born)));
      const color = colorOf(s.side);
      ctx.save();
      shine(ctx, x, y, r * (0.5 + k * 0.7), color, 0.5);
      ctx.translate(x, y);
      ctx.rotate(k * 1.6);
      ctx.strokeStyle = color;
      ctx.lineWidth = 11;
      ctx.setLineDash([60, 24]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(0, 0, r * k, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      if (s.card === 'confete') {
        // A bomba voa do castelo até o alvo.
        const from = s.side === duel.side ? PELEJA_FIELD.h - 240 : 240;
        ctx.save();
        ctx.translate(PELEJA_FIELD.w / 2 + (x - PELEJA_FIELD.w / 2) * k, from + (y - from) * k - Math.sin(k * Math.PI) * 420);
        ctx.rotate(k * 9);
        drawPuppet(ctx, 'confete', s.side === duel.side ? 0 : 1, 0, 60, 1, 1.15);
        ctx.restore();
      } else if (s.card === 'pacote')
        meteors(
          ctx,
          [
            [x - r * 0.3, y],
            [x + r * 0.4, y - r * 0.3],
            [x, y + r * 0.4],
          ],
          k * 0.55,
        );
    }
  }
  function meteors(ctx: Ctx, spots: [number, number][], k: number) {
    spots.forEach(([x, y], i) => {
      const t = Math.min(1, Math.max(0, k * 1.15 - i * 0.05));
      const px = x + (1 - t) * 330;
      const py = y - (1 - t) * 900;
      ctx.save();
      ctx.globalAlpha = 0.4 * t;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.ellipse(x, y, 58 * t, 38 * t, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      for (let j = 5; j > 0; j--) shine(ctx, px + j * 26, py - j * 70, 74 - j * 9, j % 2 ? C.fire : C.flame, 0.75 - j * 0.1);
      ctx.translate(px, py);
      ctx.rotate(t * 7);
      star(new Brush(ctx, 5), 0, 0, 44, '#ffe9a0');
      ctx.restore();
    });
  }

  function drawPuppet(
    ctx: Ctx,
    id: PelejaBodyId,
    team: PelejaSide,
    x: number,
    y: number,
    face: number,
    scale: number,
    pose?: Pose,
    o: { flash?: number; tilt?: number; sx?: number; sy?: number } = {},
  ) {
    // Um tamanho de figura só por aparelho: nítida sem estourar memória.
    const px = Math.max(0.75, Math.min(1.75, Math.ceil(view.k * view.dpr * sizeOf(id) * 4) / 4));
    const s = puppet(id, team, px, pose);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(o.tilt ?? 0);
    ctx.scale(scale * face * (o.sx ?? 1), scale * (o.sy ?? 1));
    ctx.drawImage(s.image, -s.ox, -s.oy, s.w, s.h);
    if (o.flash) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= o.flash;
      ctx.drawImage(s.image, -s.ox, -s.oy, s.w, s.h);
    }
    ctx.restore();
  }

  /** O que o corpo faz agora. O preparo termina no tique do golpe, e a volta começa nele. */
  function poseOf(u: PelejaUnit, moving: boolean, t: number, now: number): Pose {
    const def = pelejaBody(u.body);
    const since = t - u.swing;
    if (since >= 0 && since < BACK) return { k: 'hit', f: 0.5 + (since / BACK) * 0.499 };
    const wait = u.cool - t;
    if (def.dmg && !moving && u.target && wait > 0 && wait < WIND && since < 60) return { k: 'hit', f: 0.5 * (1 - wait / WIND) };
    if (moving)
      return {
        k: 'walk',
        f: (now / (3300 / Math.max(3, def.speed * (u.haste > t ? 1.35 : 1))) + u.id * 0.37) % 1,
      };
    return { k: 'idle', f: (now / (def.air ? 620 : 1150) + u.id * 0.37) % 1 };
  }

  function drawUnit(ctx: Ctx, u: PelejaUnit, x: number, y: number, moving: boolean, now: number) {
    const sim = duel.sim!;
    const def = pelejaBody(u.body);
    const mine = u.side === duel.side;
    const team: PelejaSide = mine ? 0 : 1;
    const t = duel.now();
    let lift = def.air ? FLY + Math.sin(now / 300 + u.id) * 9 : 0;
    let scale = sizeOf(u.body);
    let sx = 1;
    let sy = 1;
    let tilt = 0;
    const face = u.tower ? 1 : flip() ? -u.face : u.face;
    if (swung.get(u.id) !== u.swing) {
      if (swung.has(u.id) && sim.tick - u.swing < 4) {
        const foe = sim.units.find((e) => e.id === u.target);
        const [tx, ty] = foe ? seenAt(foe.x, foe.y) : [x + face * 100, y];
        swingFx(u, x, y, tx, ty);
      }
      swung.set(u.id, u.swing);
    }
    const wait = u.ready - t;
    if (wait > 0 && !u.tower) {
      const k = Math.max(0, Math.min(1, 1 - wait / 20));
      if (u.risen) {
        // Levanta do chão.
        sy = 0.25 + 0.75 * k;
        tilt = (1 - k) * -0.5 * face;
        if (!calm && Math.random() < 0.4) effects.rise(x, y, 1, '#5dffc0', 80, 22);
      } else if (def.speed === 0) {
        sy = 0.15 + 0.85 * k;
        if (!calm && Math.random() < 0.25) effects.dust(x, y, 1, 70);
      } else if (PELEJA_CARDS[u.body as PelejaCardId]?.rarity === 'coroa') {
        // Sai de dentro da luz.
        scale *= 0.2 + 0.8 * Math.min(1, k * 2);
        shine(ctx, x, y - 70, 260 * (1 - k), hue(u.body), 1);
      } else if (def.speed > 0) {
        // Salta para o campo e amortece a queda.
        const j = Math.min(1, k * 2.4);
        lift += (1 - j) * (1 - j) * 300;
        if (j >= 1) sy = 1 - Math.max(0, 0.22 - (k - 0.42) * 0.9);
        sx = 2 - sy;
      }
    }
    const hidden = def.sneaky && sim.tick - u.swing >= 40;
    const fury = def.fury && u.hp * 2 < u.max;
    const charge = def.charge && u.run >= 260;
    const sw = def.radius * (u.tower ? 1.05 : 1);
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(x, y, sw, sw * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = hidden ? (mine ? 0.5 : 0.13) : 1;
    if (!u.tower) {
      ctx.strokeStyle = TEAM[team];
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(x, y, sw, sw * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (fury) {
      scale *= 1.12;
      shine(ctx, x, y - 90, 190 + Math.sin(now / 90) * 20, '#ff3322', 0.55);
    }
    if (def.aura) {
      shine(ctx, x, y - 30, def.splash! * 1.2, C.fire, 0.3 + Math.sin(now / 200) * 0.06);
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = C.fire;
      ctx.lineWidth = 6;
      ctx.setLineDash([26, 20]);
      ctx.lineDashOffset = -now / 22;
      ctx.beginPath();
      ctx.ellipse(x, y, def.splash!, def.splash! * 0.9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    if (charge) {
      shine(ctx, x + face * 60, y - 90, 130, '#fff0c0', 0.7);
      if (!calm && Math.random() < 0.6) effects.dust(x - face * 50, y, 1, 60);
    }
    if (u.body === 'zenite') shine(ctx, x, y - 100, 250 + Math.sin(now / 160) * 24, '#59e6d8', 0.34);
    if (def.mend) {
      const k = (now / 1500 + u.id * 0.3) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - k) * 0.5;
      ctx.strokeStyle = '#8affc0';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(x, y, def.splash! * k, def.splash! * k * 0.86, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const hurt = t - u.hurt;
    const struck = hurt >= 0 && hurt < 3;
    // Recuo curto ao apanhar.
    const recoil = struck && !u.tower && !calm ? -face * Math.sin((hurt / 3) * Math.PI) * 7 : 0;
    const frozen = u.root > sim.tick;
    drawPuppet(ctx, u.body, team, x + recoil, y - lift + 8, face, scale, poseOf(u, moving && !frozen, t, now), { flash: struck ? 0.75 * (1 - hurt / 3) : 0, tilt, sx, sy });
    ctx.globalAlpha = 1;
    if (frozen) dazed(ctx, x, y - lift - scale * (TOP[u.body] ?? 126), def.radius, now);
    if (u.guard > 0) bubble(ctx, x, y - lift - scale * 52, scale * 66, u.guard / u.shell, now);
    if (u.slow > sim.tick) {
      shine(ctx, x, y - lift - 60, def.radius * 2.6, C.frost, 0.4);
      swirl(ctx, x, y - lift, def.radius, C.frost, now);
    }
    if (u.haste > sim.tick) swirl(ctx, x, y - lift, def.radius, C.flame, -now * 1.6);
    if (u.tower && u.hp * 2 < u.max) {
      // Torre ferida fumega; perto do fim, pega fogo.
      const bad = u.hp * 4 < u.max;
      if (!calm && Math.random() < (bad ? 0.16 : 0.08)) effects.dust(x + (Math.random() - 0.5) * 80, y - 160, 1, 90, '#4a434c');
      if (bad)
        for (const [dx, dy, s] of [
          [-48, -40, 70],
          [40, -90, 58],
          [4, -14, 50],
        ])
          fire(ctx, x + dx, y + dy, s, now + dx * 9);
    }
    if (u.tower || u.hp < u.max) bar(ctx, u, x, y - lift - (u.tower === 3 ? 372 : u.tower ? 374 : scale * (TOP[u.body] ?? 126) + 12), team);
  }
  function rubble(ctx: Ctx, x: number, y: number, big: boolean, now: number) {
    const b = new Brush(ctx, 6);
    const s = big ? 1.4 : 1;
    ctx.globalAlpha = 0.5;
    b.flat(() => b.oval(x, y, 120 * s, 54 * s, '#1c1620'));
    ctx.globalAlpha = 1;
    for (const [dx, dy, r] of [[-62, -4, 34], [58, -8, 38], [-8, -26, 46], [-34, 16, 30], [36, 20, 28], [4, 8, 34]]) b.blob([[x + (dx - r) * s, y + (dy + r * 0.4) * s], [x + (dx - r * 0.5) * s, y + (dy - r * 0.7) * s], [x + (dx + r * 0.7) * s, y + (dy - r * 0.5) * s], [x + (dx + r) * s, y + (dy + r * 0.5) * s]], dx % 4 ? '#8a8ca1' : '#6d7087'); // prettier-ignore
    fire(ctx, x - 26 * s, y - 14, 46 * s, now);
    fire(ctx, x + 44 * s, y + 4, 36 * s, now + 200);
    if (!calm && Math.random() < 0.05) effects.dust(x, y - 40, 1, 90, '#4a434c');
  }
  function bar(ctx: Ctx, u: PelejaUnit, x: number, y: number, team: PelejaSide) {
    const w = u.tower ? 190 : Math.max(88, pelejaBody(u.body).radius * 2.1);
    const h = u.tower ? 28 : 17;
    const pill = (l: number, top: number, wide: number, tall: number, fill: string | CanvasGradient) => {
      if (wide <= 0) return;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(l, top, wide, tall, Math.min(tall, wide) / 2.6);
      ctx.fill();
    };
    pill(x - w / 2 - 5, y - 5, w + 10, h + 10, INK);
    pill(x - w / 2, y, w, h, '#453c52');
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, team === 0 ? '#8cc4ff' : '#ff9a86');
    g.addColorStop(1, team === 0 ? '#2f77dc' : '#cf2f34');
    pill(x - w / 2, y, (w * Math.max(0, u.hp)) / u.max, h, g);
    if (!u.tower) return;
    ctx.font = '800 50px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#fff';
    const label = String(Math.max(0, Math.ceil(u.hp)));
    ctx.strokeText(label, x, y - 12);
    ctx.fillText(label, x, y - 12);
  }
  /** Sem reação: ponteiros parados e estrelinhas em roda. */
  function dazed(ctx: Ctx, x: number, y: number, r: number, now: number) {
    const b = new Brush(ctx, 4);
    for (let i = 0; i < 3; i++) {
      const a = now / 260 + (i / 3) * Math.PI * 2;
      star(b, x + Math.cos(a) * (r + 14), y + 22 + Math.sin(a) * 14, 15, i ? '#ffe14a' : '#c9d2ff');
    }
  }
  function bubble(ctx: Ctx, x: number, y: number, r: number, left: number, now: number) {
    ctx.save();
    ctx.globalAlpha = 0.28 + left * 0.4;
    ctx.strokeStyle = '#bfe8ff';
    ctx.lineWidth = 5 + left * 5;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 1.05, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.86, r * 0.9, 0, now / 700, now / 700 + 0.7);
    ctx.stroke();
    ctx.restore();
  }
  function swirl(ctx: Ctx, x: number, y: number, r: number, color: string, now: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (const o of [0, Math.PI]) {
      ctx.moveTo(x + Math.cos(now / 220 + o) * r * 1.35, y + Math.sin(now / 220 + o) * r * 0.55);
      ctx.ellipse(x, y, r * 1.35, r * 0.55, 0, now / 220 + o, now / 220 + o + 1.5);
    }
    ctx.stroke();
  }

  function drawShot(ctx: Ctx, s: PelejaShot, now: number) {
    const sim = duel.sim!;
    const t = Math.min(1, Math.max(0, (duel.now() - s.born) / Math.max(1, s.at - s.born)));
    const [ax, ay] = seenAt(s.from.x, s.from.y);
    const [bx, by] = seenAt(s.x, s.y);
    const own = mix(colorOf(s.side), '#ffffff', 0.35);
    const [kind, hueShot] = SHOT[s.body] ?? ['orb', own];
    const high = s.body === 'castelo' ? 290 : s.body === 'torre' ? 270 : s.body === 'jade' ? 165 : s.body === 'farol' ? 190 : 115 + (pelejaBody(s.body).air ? FLY : 0);
    const target = sim.units.find((u) => u.id === s.target);
    const end = target ? (pelejaBody(target.body).air ? FLY + 70 : target.tower ? 110 : 62) : 40;
    const arc = kind === 'ball' ? 150 : kind === 'fire' || kind === 'pin' ? 95 : kind === 'blade' ? 40 : 18;
    const at = (k: number): [number, number] => [ax + (bx - ax) * k, ay - high + (by - end - (ay - high)) * k - Math.sin(k * Math.PI) * arc];
    const [x, y] = at(t);
    const [nx, ny] = at(t + 0.02);
    const tail = kind === 'zap' ? 9 : 6;
    for (let i = tail; i > 0; i--) {
      const [px, py] = at(Math.max(0, t - i * 0.045));
      shine(ctx, px, py, (kind === 'blade' ? 22 : 34) * (1 - i / (tail + 2)), hueShot, 0.5);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(ny - y, nx - x));
    const b = new Brush(ctx, 4);
    if (kind === 'blade') {
      b.poly([[38, 0], [4, -11], [-26, 0], [4, 11]], hueShot); // prettier-ignore
      shine(ctx, 0, 0, 44, hueShot, 0.7);
    } else if (kind === 'zap') {
      const j = Math.floor(now / 40) % 2 ? 12 : -12;
      b.line([[-46, 0], [-20, j], [4, -j], [34, 0]], 9, '#ffffff'); // prettier-ignore
      shine(ctx, 6, 0, 66, hueShot, 0.9);
    } else if (kind === 'card') {
      ctx.rotate(now / 70);
      b.poly([[-22, -14], [22, -14], [22, 14], [-22, 14]], '#fff8e6'); // prettier-ignore
      b.flat(() => b.oval(0, 0, 8, 8, hueShot));
    } else if (kind === 'pin') {
      ctx.rotate(now / 80);
      b.blob([[-5, -30], [5, -30], [5, -10], [14, 12], [0, 28], [-14, 12], [-5, -10]], '#fff2d0'); // prettier-ignore
      b.line([[-6, -12], [6, -12]], 5, hueShot); // prettier-ignore
    } else if (kind === 'ball') {
      b.oval(0, 0, s.body === 'canhao' ? 30 : 13, s.body === 'canhao' ? 30 : 13, hueShot);
      shine(ctx, 0, 0, 50, hueShot, 0.5);
    } else if (kind === 'ink') {
      b.blob([[30, 0], [6, -15], [-30, -6 + Math.sin(now / 60) * 5], [-16, 0], [-34, 7], [6, 15]], mix(hueShot, '#1c1730', 0.55)); // prettier-ignore
      shine(ctx, 8, 0, 48, hueShot, 0.7);
    } else if (kind === 'wave') {
      ctx.strokeStyle = hueShot;
      ctx.lineCap = 'round';
      for (const [d, w] of [
        [0, 11],
        [-20, 7],
        [-36, 4],
      ] as const) {
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(d - 20, 0, 36, -0.9, 0.9);
        ctx.stroke();
      }
      shine(ctx, 4, 0, 60, hueShot, 0.6);
    } else if (kind === 'frost') {
      b.poly([[34, 0], [6, -13], [-24, 0], [6, 13]], '#d9f4ff'); // prettier-ignore
      shine(ctx, 0, 0, 58, C.frost, 0.9);
    } else if (kind === 'fire') {
      ctx.rotate(-Math.PI / 2);
      b.flame(0, 22, 46, 66, now / 60);
      shine(ctx, 0, 4, 82, C.fire, 0.9);
    } else {
      shine(ctx, 0, 0, 62, hueShot, 1);
      b.flat(() => b.oval(0, 0, 13, 13, '#ffffff'));
    }
    ctx.restore();
    if (!calm && kind === 'fire' && Math.random() < 0.5) effects.sparks(x, y + 40, 1, C.flame, 0.25, 18);
  }

  function drawAim(ctx: Ctx) {
    const card = aim?.card ?? useDuel.getState().picked;
    if (!card) return;
    const def = PELEJA_CARDS[card];
    if (def.kind !== 'spell') {
      // Escurece onde não pode soltar.
      ctx.save();
      ctx.fillStyle = 'rgba(110,12,30,.24)';
      const sim = duel.sim!;
      const foe: PelejaSide = duel.side === 0 ? 1 : 0;
      const mid = PELEJA_FIELD.w / 2;
      if (!def.anywhere)
        for (const half of [0, 1]) {
          const tower = (flip() ? 1 - half : half) === 0 ? 1 : 2;
          ctx.fillRect(half * mid, 0, mid, sim.tower(foe, tower) ? PELEJA_FIELD.bankBottom + 30 : 900);
        }
      ctx.restore();
    }
    if (!aim) return;
    const [x, y] = seenAt(aim.x, aim.y);
    const ok = duel.canDrop(card, aim.x, aim.y);
    ctx.save();
    ctx.globalAlpha = ok ? 1 : 0.45;
    const r = def.spell?.radius ?? def.body!.radius * 1.5;
    ctx.strokeStyle = ok ? '#fff' : '#ef5a48';
    ctx.lineWidth = 10;
    ctx.setLineDash([30, 18]);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    if (def.body && def.body.range > 150) {
      ctx.globalAlpha *= 0.4;
      ctx.beginPath();
      ctx.arc(x, y, def.body.range + def.body.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = ok ? 1 : 0.45;
    }
    if (def.body) {
      ctx.globalAlpha *= 0.7;
      drawPuppet(ctx, card, 0, x, y, 1, sizeOf(card), {
        k: 'idle',
        f: (performance.now() / 1150) % 1,
      });
    }
    ctx.restore();
  }

  function draw(now: number) {
    const sim = duel.sim;
    if (!c || !field || !sim) return;
    const { k, dpr } = view;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = theme.deep;
    c.fillRect(0, 0, canvas.width, canvas.height);
    const jolt = calm ? 0 : effects.shake * 10;
    c.setTransform(dpr, 0, 0, dpr, (view.x + (Math.random() - 0.5) * jolt) * dpr, (view.y + (Math.random() - 0.5) * jolt) * dpr);
    c.scale(k, k);
    // A câmera chega descendo enquanto a contagem corre.
    const intro = calm ? 0 : Math.max(0, 1 - (now - mounted) / 1500);
    if (intro > 0 && duel.now() < 0) {
      const zoom = 1 + intro * intro * intro * 0.3;
      c.translate(PELEJA_FIELD.w / 2, PELEJA_FIELD.h / 2);
      c.scale(zoom, zoom);
      c.translate(-PELEJA_FIELD.w / 2, -PELEJA_FIELD.h / 2);
    }
    c.drawImage(field, -padX, -PAD_Y, PELEJA_FIELD.w + padX * 2, PELEJA_FIELD.h + PAD_Y * 2);
    drawWater(c, now);

    const lord = sim.yard.side;
    if (lord >= 0) shine(c, PELEJA_YARD.x, PELEJA_YARD.y, 260, TEAM[lord === duel.side ? 0 : 1], 0.55);
    paintRunes(c, lord >= 0 ? mix(TEAM[lord === duel.side ? 0 : 1], '#ffffff', 0.4) : '#aab0d8', now / (lord >= 0 ? 1800 : 6000), lord >= 0 ? 0.95 : 0.4);
    if (lord >= 0 && !calm && Math.random() < 0.12) effects.rise(PELEJA_YARD.x, PELEJA_YARD.y, 1, TEAM[lord === duel.side ? 0 : 1], 120, 22);
    drawZones(c, now);
    for (const side of [0, 1] as const)
      for (const which of [1, 2, 3] as const) {
        if (sim.tower(side, which)) continue;
        const tx = which === 3 ? 900 : which === 1 ? 350 : 1450;
        const ty = which === 3 ? 2560 : 2230;
        rubble(c, ...seenAt(tx, side === 0 ? ty : PELEJA_FIELD.h - ty), which === 3, now);
      }
    effects.draw(c, now, true);

    // Posições suavizadas entre dois tiques.
    const frac = Math.min(1, Math.max(0, duel.now() - sim.tick));
    const list = sim.units.map((u) => {
      const [x, y] = seenAt(u.x, u.y);
      let s = seen.get(u.id);
      if (!s) seen.set(u.id, (s = { x, y, px: x, py: y, tick: sim.tick }));
      if (s.tick !== sim.tick) {
        const jump = sim.tick - s.tick > 6;
        s.px = jump ? x : s.x;
        s.py = jump ? y : s.y;
        s.x = x;
        s.y = y;
        s.tick = sim.tick;
      }
      const mx = s.x - s.px;
      const my = s.y - s.py;
      return {
        u,
        x: s.px + mx * frac,
        y: s.py + my * frac,
        moving: mx * mx + my * my > 1.5,
      };
    });
    if (seen.size > sim.units.length + 40) {
      const alive = new Set(sim.units.map((u) => u.id));
      for (const id of seen.keys())
        if (!alive.has(id)) {
          seen.delete(id);
          swung.delete(id);
        }
    }
    list.sort((a, b) => Number(!!pelejaBody(a.u.body).air) - Number(!!pelejaBody(b.u.body).air) || a.y - b.y);
    // Poeira dos passos pesados.
    const puff = !calm && now - lastDust > 170;
    if (puff) lastDust = now;
    for (const { u, x, y, moving } of list) {
      if (puff && moving && pelejaBody(u.body).radius >= 46 && !pelejaBody(u.body).air) effects.dust(x, y, 1, 44);
      drawUnit(c, u, x, y, moving, now);
    }
    for (const s of sim.shots) drawShot(c, s, now);
    effects.draw(c, now, false);
    for (const p of duel.pending) {
      const [x, y] = seenAt(p.x, p.y);
      c.globalAlpha = 0.55;
      if (PELEJA_CARDS[p.card].body) drawPuppet(c, p.card, 0, x, y, 1, sizeOf(p.card));
      c.globalAlpha = 1;
    }
    drawAir(c, now);
    drawAim(c);
    if (effects.flash > 0) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = effects.flash * 0.7;
      c.fillStyle = '#fff1d0';
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.globalAlpha = 1;
    }
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    duel.advance();
    for (const f of duel.fx.splice(0)) consume(f);
    draw(performance.now());
  }
  layout();
  const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(layout);
  watch?.observe(canvas);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onLeave);
  canvas.addEventListener('pointerleave', onLeave);
  raf = requestAnimationFrame(frame);
  // Aba escondida não desenha: mantém a simulação perto do presente.
  const idle = setInterval(() => document.hidden && duel.advance(), PELEJA_TICK_MS * 20);
  return () => {
    cancelAnimationFrame(raf);
    clearInterval(idle);
    watch?.disconnect();
    if (stageDrag === drag) stageDrag = null;
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onLeave);
    canvas.removeEventListener('pointerleave', onLeave);
  };
}

/** Arrasto que começa na mão de cartas (fora do canvas). */
export let stageDrag: {
  over(card: PelejaCardId, x: number, y: number): void;
  drop(card: PelejaCardId, x: number, y: number): boolean;
  cancel(): void;
} | null = null;
