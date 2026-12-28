import type { PelejaBodyId, PelejaSide } from '@/contracts';
import { Brush, INK, makeCanvas, TEAM, type Ctx } from './brush';
import { BODIES, SPELL_ART } from './cast';
import type { Pose } from './rig';

export interface Puppet {
  image: HTMLCanvasElement;
  /** Largura e altura em unidades do desenho; os pés ficam em (ox, oy). */
  w: number;
  h: number;
  ox: number;
  oy: number;
}
const BOX = { w: 236, h: 208, ox: 112, oy: 188 };
/** Quadros por movimento: poucos o bastante para caber na memória do celular. */
export const FRAMES = { idle: 6, walk: 8, hit: 10 } as const;
const LIMIT = 380;
/** Do mais antigo ao mais recente: o que passa do limite sai primeiro. */
const cache = new Map<string, Puppet>();

const STILL: Pose = { k: 'idle', f: 0 };
export function paintBody(c: Ctx, id: PelejaBodyId, side: PelejaSide, pose: Pose = STILL, aura: Ctx | null = null) {
  const b = new Brush(c);
  b.aura = aura;
  (id in SPELL_ART ? SPELL_ART[id as keyof typeof SPELL_ART] : BODIES[id as keyof typeof BODIES])(b, TEAM[side], pose);
}

/** Quadro do personagem com contorno na cor do lado. `k` = pixels por unidade do desenho. */
export function puppet(id: PelejaBodyId, side: PelejaSide, k: number, pose: Pose = STILL): Puppet {
  const n = FRAMES[pose.k];
  const i = Math.min(n - 1, Math.max(0, pose.k === 'hit' ? Math.floor(pose.f * n) : Math.floor((pose.f % 1) * n)));
  const key = `${id}:${side}:${k}:${pose.k}${i}`;
  const known = cache.get(key);
  if (known) {
    cache.delete(key);
    cache.set(key, known);
    return known;
  }
  const art = makeCanvas(BOX.w * k, BOX.h * k);
  const image = makeCanvas(BOX.w * k, BOX.h * k);
  const c = art.getContext('2d');
  const out = image.getContext('2d');
  const made: Puppet = { image, ...BOX };
  if (c && out) {
    c.scale(k, k);
    c.translate(BOX.ox, BOX.oy);
    // O contato do golpe cai exatamente num quadro.
    const light = makeCanvas(image.width, image.height);
    paintBody(c, id, side, { k: pose.k, f: i / n }, light.getContext('2d'));
    const mask = makeCanvas(image.width, image.height);
    const mc = mask.getContext('2d')!;
    for (let a = 0; a < 8; a++) mc.drawImage(art, Math.cos((a / 8) * Math.PI * 2) * 2 * k, Math.sin((a / 8) * Math.PI * 2) * 2 * k);
    mc.globalCompositeOperation = 'source-in';
    mc.fillStyle = INK;
    mc.fillRect(0, 0, mask.width, mask.height);
    out.globalAlpha = 0.85;
    out.drawImage(mask, 0, 0);
    out.globalAlpha = 1;
    out.drawImage(art, 0, 0);
    out.globalCompositeOperation = 'lighter';
    out.drawImage(light, 0, 0);
    out.globalCompositeOperation = 'source-over';
  }
  cache.set(key, made);
  if (cache.size > LIMIT) cache.delete(cache.keys().next().value!);
  return made;
}
