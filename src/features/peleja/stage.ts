import { PELEJA_CARDS, PELEJA_CROSSINGS, PELEJA_FIELD, PELEJA_TICK_MS, PELEJA_YARD, pelejaBody, pelejaRank, type PelejaBodyId, type PelejaCardId, type PelejaFx, type PelejaSide, type PelejaUnit } from '@/contracts';
import { C, INK, PAPER, TEAM, type Ctx } from './art/brush';
import { paintField, themeFor } from './art/field';
import { puppet } from './art/puppets';
import { sfx } from './audio';
import { duel, useDuel } from './duel';

/** Altura de cada boneco no campo, em unidades (o desenho tem ~115). */
const SIZE: Partial<Record<PelejaBodyId, number>> = {
  calangos: 1.75, urubus: 1.7, barro: 1.75, rendeira: 1.75, boi: 2.35, zabumba: 2.05, boitata: 2.15, bode: 1.95, violeiro: 2.05, coreto: 2.1, saci: 1.65, perna: 1.55,
}; // prettier-ignore
const sizeOf = (b: PelejaBodyId) => (SIZE[b] ?? 1.85) * (b === 'violeiro' || b === 'coreto' ? 1 : 1.12);
/** Cor do que cada um atira. */
const SHOT: Partial<Record<PelejaBodyId, string>> = { mula: C.fire, iara: C.teal, carranca: C.clay, rendeira: C.bone, curupira: C.bone, caipora: C.bone };
const FLY = 120;

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  spin: number;
  born: number;
  life: number;
  size: number;
  color: string;
  kind: 'paper' | 'ring' | 'puff' | 'spark' | 'text';
  text?: string;
}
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
  let bits: Bit[] = [];
  let shake = 0;
  const lite = isLite();
  const calm = lite || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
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
    const next = { w: box.width, h: box.height, dpr, k, x: (box.width - PELEJA_FIELD.w * k) / 2, y: (box.height - PELEJA_FIELD.h * k) / 2 + 80 * k };
    // O sertão em volta cobre a sobra da tela.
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
  const scrap = (x: number, y: number, n: number, colors: string[], power = 1) => {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (90 + Math.random() * 260) * power;
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, z: 40, vz: 260 + Math.random() * 320 * power, spin: Math.random() * 9, born: performance.now(), life: 650 + Math.random() * 400, size: 16 + Math.random() * 18, color: colors[i % colors.length], kind: 'paper' });
    }
  };
  const ring = (x: number, y: number, size: number, color: string, life = 420) => bits.push({ x, y, vx: 0, vy: 0, z: 0, vz: 0, spin: 0, born: performance.now(), life, size, color, kind: 'ring' });

  function consume(f: PelejaFx) {
    if (f.k === 'yard') {
      if (f.side >= 0) {
        const mine = f.side === duel.side;
        ring(PELEJA_YARD.x, PELEJA_YARD.y, 300, TEAM[mine ? 0 : 1], 800);
        if (mine) sfx('yard');
        duel.say(mine ? 'Terreiro é seu: fôlego mais rápido!' : 'O rival tomou o terreiro');
      }
      return;
    }
    const [x, y] = seenAt(f.x, f.y);
    const own = TEAM[f.side === duel.side ? 0 : 1];
    if (f.k === 'hit') {
      sfx('hit');
      const def = pelejaBody(f.body);
      if (def.splash) ring(x, y, def.splash, f.body === 'mula' ? C.fire : f.body === 'iara' ? C.teal : PAPER, 300);
      else if (!calm) bits.push({ x, y: y - 40, vx: 0, vy: 0, z: 0, vz: 0, spin: Math.random() * 3, born: performance.now(), life: 170, size: 46, color: PAPER, kind: 'spark' });
    } else if (f.k === 'drop') {
      if (f.side !== duel.side) sfx('drop');
      ring(x, y, f.body === 'saci' ? 240 : 130, own);
      scrap(x, y, 8, [PAPER, own], 0.7);
    } else if (f.k === 'die') scrap(x, y, 12, [PAPER, own, C.flame]);
    else if (f.k === 'rise') {
      ring(x, y, 220, C.flame, 700);
      scrap(x, y, 22, [C.flame, C.pink, C.teal, PAPER], 1.3);
      sfx('fresh');
    } else if (f.k === 'tower') {
      shake = 1;
      sfx('tower');
      ring(x, y, 420, C.flame, 800);
      scrap(x, y, 46, [own, PAPER, C.flame, C.clay], 1.8);
      duel.say(f.side === duel.side ? 'Você perdeu uma torre!' : 'Torre no chão!');
    } else if (f.k === 'spell') {
      const s = PELEJA_CARDS[f.card].spell!;
      sfx(f.card === 'buscape' ? 'boom' : 'spell');
      ring(x, y, s.radius, f.card === 'frevo' ? C.flame : f.card === 'rede' ? C.teal : C.fire, 520);
      if (f.card === 'buscape') scrap(x, y, 24, [C.fire, C.flame, PAPER], 1.4);
      if (f.card === 'frevo') scrap(x, y, 26, ['#d8341f', C.flame, C.leaf, '#1f66ad'], 1.2);
    }
  }

  // ----- Desenho ------------------------------------------------------------
  function drawBits(ctx: Ctx, now: number) {
    bits = bits.filter((b) => now - b.born < b.life);
    for (const b of bits) {
      const age = (now - b.born) / b.life;
      const s = (now - b.born) / 1000;
      ctx.save();
      if (b.kind === 'ring') {
        ctx.globalAlpha = (1 - age) * 0.9;
        ctx.lineWidth = 22 * (1 - age) + 3;
        ctx.strokeStyle = b.color;
        ctx.beginPath();
        ctx.ellipse(b.x, b.y, b.size * (0.35 + 0.65 * Math.sqrt(age)), b.size * (0.35 + 0.65 * Math.sqrt(age)) * 0.86, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'spark') {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.spin);
        ctx.fillStyle = b.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? b.size * 0.3 : b.size * (0.6 + age * 0.5);
          ctx.lineTo(Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const z = Math.max(0, b.z + b.vz * s - 700 * s * s);
        ctx.globalAlpha = age > 0.7 ? (1 - age) / 0.3 : 1;
        ctx.translate(b.x + b.vx * s, b.y + b.vy * s - z);
        ctx.rotate(b.spin + s * 6);
        ctx.fillStyle = b.color;
        ctx.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66);
      }
      ctx.restore();
    }
  }

  function drawZones(ctx: Ctx, now: number) {
    const sim = duel.sim!;
    for (const z of sim.zones) {
      const [x, y] = seenAt(z.x, z.y);
      ctx.save();
      ctx.translate(x, y);
      if (z.kind === 'embers') {
        const left = Math.min(1, (z.until - sim.tick) / 15);
        ctx.globalAlpha = 0.75 * left;
        ctx.fillStyle = '#7c2b0e';
        ctx.beginPath();
        ctx.ellipse(0, 0, z.r * 0.8, z.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 4; i++) {
          const h = 34 + Math.sin(now / 90 + i * 2 + z.x) * 12;
          ctx.fillStyle = i % 2 ? C.flame : C.fire;
          ctx.beginPath();
          ctx.moveTo(-46 + i * 28, 14);
          ctx.quadraticCurveTo(-40 + i * 28, -h * 0.4, -32 + i * 28, -h);
          ctx.quadraticCurveTo(-20 + i * 28, -h * 0.3, -18 + i * 28, 14);
          ctx.fill();
        }
      } else if (z.kind === 'party') {
        ctx.rotate(now / 900);
        const fills = ['#d8341f', C.flame, C.leaf, '#1f66ad'];
        for (let i = 0; i < 8; i++) {
          ctx.globalAlpha = 0.3;
          ctx.fillStyle = fills[i % 4];
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, z.r, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = C.clay;
        ctx.beginPath();
        ctx.arc(0, 0, z.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        for (let i = 0; i < 9; i++) {
          const t = (now / 340 + i * 0.37) % 1;
          const a = i * 2.4 + Math.floor(now / 340 + i * 0.37);
          const d = z.r * 0.85 * ((i % 4) / 4 + 0.15);
          ctx.fillStyle = i % 3 ? '#d8341f' : C.ochre;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d - (1 - t) * 420, 22, 28, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // Magia a caminho: alvo no chão para os dois verem.
    for (const s of sim.casts) {
      const [x, y] = seenAt(s.x, s.y);
      const r = PELEJA_CARDS[s.card].spell!.radius;
      const t = Math.min(1, (duel.now() - s.born) / (s.at - s.born));
      ctx.save();
      ctx.strokeStyle = TEAM[s.side === duel.side ? 0 : 1];
      ctx.lineWidth = 12;
      ctx.setLineDash([44, 26]);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      ctx.arc(x, y, r * t, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPuppet(ctx: Ctx, id: PelejaBodyId, team: PelejaSide, x: number, y: number, face: number, scale: number, flash = false, tilt = 0, sx = 1, sy = 1) {
    // Um tamanho de figura só por aparelho: nítida sem estourar memória.
    const px = Math.max(1, Math.min(3, Math.ceil(view.k * view.dpr * sizeOf(id) * 2) / 2));
    const s = puppet(id, team, px, flash);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale * face * sx, scale * sy);
    ctx.drawImage(s.image, -s.ox, -s.oy, s.w, s.h);
    ctx.restore();
  }

  function drawUnit(ctx: Ctx, u: PelejaUnit, x: number, y: number, moving: boolean, now: number) {
    const sim = duel.sim!;
    const def = pelejaBody(u.body);
    const mine = u.side === duel.side;
    const team: PelejaSide = mine ? 0 : 1;
    const t = duel.now();
    const lift = def.air ? FLY + Math.sin(now / 260 + u.id) * 10 : 0;
    let scale = sizeOf(u.body);
    let tilt = 0;
    let sx = 1;
    let sy = 1;
    let hop = 0;
    let push = 0;
    const face = u.tower ? 1 : flip() ? -u.face : u.face;
    if (moving && !calm) {
      // Boneco de papel anda aos pulinhos, balançando.
      const beat = now / (def.speed > 6 ? 75 : 105) + u.id;
      hop = Math.abs(Math.sin(beat)) * (u.body === 'perna' ? 46 : 14);
      tilt = Math.sin(beat) * 0.09;
    }
    const swing = t - u.swing;
    if (swing >= 0 && swing < 7 && !u.tower) {
      const k = Math.sin((swing / 7) * Math.PI);
      tilt += k * 0.3 * face;
      push = k * 26 * face;
    } else if (swing >= 0 && swing < 5) sy = 1 + Math.sin((swing / 5) * Math.PI) * 0.05;
    const wait = u.ready - t;
    if (wait > 0 && !u.tower) {
      // Desdobra ao entrar (ou ao levantar de novo).
      const k = Math.max(0, Math.min(1, 1 - wait / 20));
      sx = 0.35 + 0.65 * k;
      sy = u.risen ? 0.3 + 0.7 * k : 1.25 - 0.25 * k;
      scale *= 0.8 + 0.2 * k;
    }
    const hidden = def.sneaky && sim.tick - u.swing >= 40;
    const sw = def.radius * (u.tower ? 1.05 : 0.95);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(x, y, sw, sw * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = hidden ? (mine ? 0.55 : 0.16) : 1;
    if (!u.tower && !def.air) {
      ctx.strokeStyle = TEAM[team];
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(x, y, sw, sw * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    const fury = def.fury && u.hp * 2 < u.max;
    if (fury) sx = sy = 1.12;
    drawPuppet(ctx, u.body, team, x + push, y - lift - hop + 8, face, scale, t - u.hurt < 2, tilt, sx, sy);
    ctx.globalAlpha = 1;
    if (u.root > sim.tick) net(ctx, x, y - lift, def.radius);
    if (u.slow > sim.tick) swirl(ctx, x, y - lift, def.radius, C.teal, now);
    if (u.haste > sim.tick || fury) swirl(ctx, x, y - lift, def.radius, fury ? '#d8341f' : C.flame, -now * 1.6);
    if (wait > 0 && !u.tower && !u.risen) {
      ctx.strokeStyle = PAPER;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(x, y - 210, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - wait / 20));
      ctx.stroke();
    }
    if (u.tower || u.hp < u.max) bar(ctx, u, x, y - lift - (u.tower === 3 ? 372 : u.tower ? 322 : scale * 122 + 12), team);
  }
  function bar(ctx: Ctx, u: PelejaUnit, x: number, y: number, team: PelejaSide) {
    const w = u.tower ? 190 : Math.max(84, pelejaBody(u.body).radius * 2.1);
    const h = u.tower ? 30 : 18;
    ctx.fillStyle = INK;
    ctx.fillRect(x - w / 2 - 5, y - 5, w + 10, h + 10);
    ctx.fillStyle = '#5b4c42';
    ctx.fillRect(x - w / 2, y, w, h);
    ctx.fillStyle = team === 0 ? '#4aa3e8' : '#ef5a48';
    ctx.fillRect(x - w / 2, y, (w * Math.max(0, u.hp)) / u.max, h);
    if (!u.tower) return;
    ctx.font = '800 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 12;
    ctx.strokeStyle = INK;
    ctx.fillStyle = '#fff';
    const label = String(Math.max(0, Math.ceil(u.hp)));
    ctx.strokeText(label, x, y - 12);
    ctx.fillText(label, x, y - 12);
  }
  function net(ctx: Ctx, x: number, y: number, r: number) {
    ctx.strokeStyle = C.bone;
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      ctx.moveTo(x, y - r * 3.4);
      ctx.quadraticCurveTo(x + i * r * 0.6, y - r * 2, x + i * r * 0.62, y + 6);
    }
    for (const k of [0.6, 1.5, 2.4]) {
      const w = r * (1.35 - k * 0.32);
      ctx.moveTo(x - w, y - r * k);
      ctx.quadraticCurveTo(x, y - r * k + 20, x + w, y - r * k);
    }
    ctx.stroke();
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

  function drawAim(ctx: Ctx) {
    const card = aim?.card ?? useDuel.getState().picked;
    if (!card) return;
    const def = PELEJA_CARDS[card];
    if (def.kind !== 'spell') {
      // Escurece onde não pode soltar.
      ctx.save();
      ctx.fillStyle = 'rgba(120,20,12,.3)';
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
      drawPuppet(ctx, card, 0, x, y, 1, sizeOf(card));
    }
    ctx.restore();
  }

  function draw(now: number) {
    const sim = duel.sim;
    if (!c || !field || !sim) return;
    const { k, dpr } = view;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = theme.tuft;
    c.fillRect(0, 0, canvas.width, canvas.height);
    shake = Math.max(0, shake - 0.05);
    const jolt = calm ? 0 : shake * 9;
    c.setTransform(dpr, 0, 0, dpr, (view.x + (Math.random() - 0.5) * jolt) * dpr, (view.y + (Math.random() - 0.5) * jolt) * dpr);
    c.scale(k, k);
    c.drawImage(field, -padX, -PAD_Y, PELEJA_FIELD.w + padX * 2, PELEJA_FIELD.h + PAD_Y * 2);

    if (sim.yard.side >= 0) {
      const [, [l, r]] = PELEJA_CROSSINGS;
      c.strokeStyle = TEAM[sim.yard.side === duel.side ? 0 : 1];
      c.lineWidth = 16;
      c.globalAlpha = 0.65 + Math.sin(now / 260) * 0.25;
      c.beginPath();
      c.ellipse(PELEJA_YARD.x, PELEJA_YARD.y, (r - l) / 2 - 14, 138, 0, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
    }
    drawZones(c, now);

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
      return { u, x: s.px + mx * frac, y: s.py + my * frac, moving: mx * mx + my * my > 1.5 };
    });
    if (seen.size > sim.units.length + 40) {
      const alive = new Set(sim.units.map((u) => u.id));
      for (const id of seen.keys()) if (!alive.has(id)) seen.delete(id);
    }
    list.sort((a, b) => Number(!!pelejaBody(a.u.body).air) - Number(!!pelejaBody(b.u.body).air) || a.y - b.y);
    for (const { u, x, y, moving } of list) drawUnit(c, u, x, y, moving, now);

    for (const s of sim.shots) {
      const t = Math.min(1, (duel.now() - s.born) / Math.max(1, s.at - s.born));
      const [ax, ay] = seenAt(s.from.x, s.from.y);
      const [bx, by] = seenAt(s.x, s.y);
      const high = s.body === 'violeiro' || s.body === 'coreto' ? 190 : 70;
      const target = sim.units.find((u) => u.id === s.target);
      const end = target && pelejaBody(target.body).air ? FLY + 60 : 60;
      const x = ax + (bx - ax) * t;
      const y = ay - high + (by - end - (ay - high)) * t - Math.sin(t * Math.PI) * 40;
      c.save();
      c.translate(x, y);
      c.lineWidth = 6;
      c.strokeStyle = INK;
      if (s.body === 'violeiro' || s.body === 'coreto') {
        // As torres atiram notas de viola.
        c.fillStyle = TEAM[s.side === duel.side ? 0 : 1];
        c.beginPath();
        c.ellipse(0, 0, 20, 15, -0.4, 0, Math.PI * 2);
        c.moveTo(17, -4);
        c.lineTo(17, -46);
        c.lineTo(36, -34);
        c.lineTo(17, -30);
        c.fill();
        c.stroke();
      } else {
        c.rotate(Math.atan2(by - ay, bx - ax));
        c.fillStyle = SHOT[s.body] ?? C.bone;
        c.beginPath();
        c.ellipse(0, 0, 30, s.body === 'mula' ? 24 : 10, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }
    drawBits(c, now);
    for (const p of duel.pending) {
      const [x, y] = seenAt(p.x, p.y);
      c.globalAlpha = 0.55;
      if (PELEJA_CARDS[p.card].body) drawPuppet(c, p.card, 0, x, y, 1, sizeOf(p.card));
      c.globalAlpha = 1;
    }
    drawAim(c);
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
export let stageDrag: { over(card: PelejaCardId, x: number, y: number): void; drop(card: PelejaCardId, x: number, y: number): boolean; cancel(): void } | null = null;
