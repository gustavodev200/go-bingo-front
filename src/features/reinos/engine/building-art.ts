import { REINOS_BUILDINGS, type ReinosBuildingType } from '@/contracts';
import { Brush, shade } from './brush';

/** Acabamento por nível: madeira, barro, pedra, cobre, jade, âmbar, luar, sol. */
export const TRIM = ['#a9794a', '#c8693f', '#9aa3a0', '#cf8a4c', '#3fae84', '#eeaa2e', '#8f8cf0', '#ffd75a'] as const;
const LEAF = ['#5d9e3f', '#57a548', '#4aa655', '#3da566', '#36a47b', '#4bb06a', '#5cb59a', '#8fbf4a'] as const;
const BARK = '#8a5d3b';
const STONE = '#a7aba0';
const AMBER = '#f5a623';
const SAP = '#7ed957';
const MOON = '#b9c4ff';

type Draw = (b: Brush, level: number, trim: string) => void;

function pad(b: Brush, size: number, trim: string) {
  b.disc(0.06, 0.06, 0, size * 0.49, 'rgba(20,35,15,0.28)');
  b.tube(0, 0, 0, 0.1, size * 0.46, size * 0.44, shade(trim, -0.25), '#c9b183');
}

const DRAW: Record<ReinosBuildingType, Draw> = {
  tree(b, level, trim) {
    b.disc(0.1, 0.1, 0, 2, 'rgba(20,35,15,0.3)');
    const h = 1.7 + level * 0.14;
    for (const [x, y] of [
      [-1.5, 0.2],
      [-0.7, 1.3],
      [0.9, 1.2],
      [1.5, -0.2],
      [0.2, -1.4],
    ])
      b.limb([x, y, 0], [x * 0.35, y * 0.35, 0.6], 13, BARK);
    b.tube(0, 0, 0, h, 0.82, 0.56, BARK);
    // Porta redonda e janelas acesas.
    const [dx, dy] = b.p(0.55, 0.62, 0.15);
    b.c.beginPath();
    b.c.ellipse(dx, dy - 12, 11, 15, 0, 0, 7);
    b.c.fillStyle = '#3d2415';
    b.c.fill();
    b.c.lineWidth = 4;
    b.c.strokeStyle = trim;
    b.c.stroke();
    for (let i = 0; i < Math.min(4, 1 + (level >> 1)); i++) b.ball(0.5 - (i % 2) * 0.35, 0.5 + (i % 2) * 0.3, 0.95 + i * 0.28, 0.11, '#ffe08a');
    const leaf = LEAF[level - 1] ?? LEAF[0];
    const r = 1.05 + level * 0.05;
    b.leaves(-0.95, -0.35, h + 0.15, r * 0.85, shade(leaf, -0.16), 1);
    b.leaves(0.95, -0.55, h + 0.2, r * 0.85, shade(leaf, -0.2), 2);
    b.leaves(0.35, 0.75, h + 0.05, r * 0.72, shade(leaf, -0.06), 3);
    b.leaves(-0.45, 0.55, h + 0.25, r * 0.7, leaf, 4);
    b.leaves(0, 0, h + 0.75, r, leaf, 5);
    // Frutos-lanterna: um por nível.
    for (let i = 0; i < level; i++) {
      const a = i * 2.4;
      b.ball(Math.cos(a) * 1.05, Math.sin(a) * 1.05, h + 0.25 + (i % 3) * 0.42, 0.13, trim);
    }
    if (level >= 6) {
      b.glow(0, 0, h + 1.9, 0.9, 'rgba(255,226,130,0.7)');
      b.gem(0, 0, h + 1.55, 0.22, 0.6, trim);
    }
  },
  amber_mine(b, level, trim) {
    pad(b, 3, trim);
    b.dome(-0.15, -0.15, 0.08, 1.05, 1 + level * 0.05, '#a5744b');
    const [px, py] = b.p(0.45, 0.6, 0.1);
    b.c.beginPath();
    b.c.ellipse(px, py - 9, 15, 17, 0, 0, 7);
    b.c.fillStyle = '#2f1c12';
    b.c.fill();
    b.c.strokeStyle = trim;
    b.c.lineWidth = 4;
    b.c.stroke();
    for (let i = 0; i < 2 + level; i++) b.gem(-1.05 + (i % 4) * 0.32, 0.9 - (i >> 2) * 0.3, 0.1, 0.13, 0.3 + (i % 3) * 0.1, AMBER);
    if (level >= 4) b.gem(-0.3, -0.3, 1.05, 0.25, 0.6, AMBER);
  },
  amber_vault(b, level, trim) {
    pad(b, 3, trim);
    b.tube(0, 0, 0.1, 0.55, 0.62, 0.92, '#b9623c');
    b.tube(0, 0, 0.55, 1.15, 0.92, 0.7, '#c56d44', '#6b3420');
    b.tube(0, 0, 0.72, 0.86, 0.9, 0.84, trim);
    b.glow(0, 0, 1.25, 1, 'rgba(255,180,50,0.55)');
    for (let i = 0; i < 4 + (level >> 1); i++) b.gem(Math.cos(i * 2) * 0.35, Math.sin(i * 2) * 0.35, 1.1, 0.17, 0.4 + (i % 2) * 0.14, AMBER);
  },
  sap_well(b, level, trim) {
    pad(b, 3, trim);
    b.tube(0, 0, 0.1, 0.55, 0.88, 0.8, STONE, '#5e6b4d');
    b.disc(0, 0, 0.52, 0.62, SAP, true);
    b.disc(-0.15, -0.05, 0.53, 0.25, shade(SAP, 0.45));
    b.limb([-0.75, 0.1, 0.4], [-0.75, 0.1, 1.5], 5, BARK);
    b.limb([0.75, -0.1, 0.4], [0.75, -0.1, 1.5], 5, BARK);
    // Telhado: uma folha grande dobrada.
    const l = b.p(-1.15, 0.65, 1.2);
    const r = b.p(1.15, -0.65, 1.2);
    const t = b.p(0, 0, 2 + level * 0.03);
    const f = b.p(0.75, 0.75, 1.2);
    b.poly([l, t, f], LEAF[level - 1]);
    b.poly([f, t, r], shade(LEAF[level - 1], -0.3));
    b.ball(0, 0, 2 + level * 0.03, 0.12, trim);
  },
  sap_barrel(b, level, trim) {
    pad(b, 3, trim);
    b.tube(0, 0, 0.1, 0.75, 0.72, 0.9, '#9c6b3f');
    b.tube(0, 0, 0.75, 1.4, 0.9, 0.72, '#a87545', SAP);
    b.tube(0, 0, 0.36, 0.48, 0.84, 0.87, trim);
    b.tube(0, 0, 1.02, 1.14, 0.84, 0.81, trim, 'rgba(0,0,0,0)');
    b.disc(0, 0, 1.4, 0.6, SAP, true);
    b.disc(-0.15, 0, 1.41, 0.24, shade(SAP, 0.5));
    if (level >= 4) b.leaves(0.8, -0.7, 0.35, 0.3, LEAF[level - 1]);
  },
  moon_flower(b, level, trim) {
    pad(b, 3, trim);
    b.disc(0, 0, 0.12, 1, '#4c3f63');
    b.limb([0, 0, 0.1], [0, 0, 1.2], 9, '#4f8a5a');
    for (const s of [-1, 1]) b.leaves(s * 0.6, -s * 0.5, 0.3, 0.32, '#4f9a63');
    b.glow(0, 0, 1.5, 1.5, 'rgba(180,190,255,0.7)');
    const n = 6 + (level >> 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283;
      const [px, py] = b.p(0, 0, 1.35);
      b.c.save();
      b.c.translate(px, py);
      b.c.rotate(a);
      b.c.beginPath();
      b.c.ellipse(16, 0, 15, 7, 0, 0, 7);
      b.c.fillStyle = i % 2 ? '#e4e2ff' : '#c6bfff';
      b.c.fill();
      b.c.strokeStyle = 'rgba(60,45,110,0.6)';
      b.c.lineWidth = 1.3;
      b.c.stroke();
      b.c.restore();
    }
    b.ball(0, 0, 1.35, 0.26, trim);
  },
  moon_jar(b, level, trim) {
    pad(b, 2, trim);
    b.glow(0, 0, 0.8, 1.2, 'rgba(170,185,255,0.6)');
    b.ball(0, 0, 0.72, 0.62, MOON);
    b.disc(0, 0, 0.45, 0.32 + level * 0.01, '#8a94f5');
    b.tube(0, 0, 1.22, 1.42, 0.24, 0.28, trim);
  },
  den(b, level, trim) {
    pad(b, 3, trim);
    b.dome(0, 0, 0.08, 1.15, 1.25, LEAF[level - 1]);
    b.dome(-0.35, -0.5, 0.6, 0.55, 0.8, shade(LEAF[level - 1], 0.12));
    const [px, py] = b.p(0.6, 0.6, 0.1);
    b.c.beginPath();
    b.c.arc(px, py - 13, 18, 0, 7);
    b.c.fillStyle = shade(BARK, -0.1);
    b.c.fill();
    b.c.lineWidth = 5;
    b.c.strokeStyle = trim;
    b.c.stroke();
    b.c.beginPath();
    b.c.arc(px, py - 13, 3, 0, 7);
    b.c.fillStyle = '#ffe08a';
    b.c.fill();
    b.flag(-0.6, -0.5, 1.2, '#e2553d');
    if (level >= 5) b.flag(0.5, -0.8, 0.9, trim);
  },
  camp(b, level, trim) {
    b.disc(0, 0, 0, 1.92, '#b99c66');
    b.disc(0, 0, 0.01, 1.7, '#cdb27c');
    for (let i = 0; i < 6 + level; i++) {
      const a = (i / (6 + level)) * 6.283;
      b.ball(Math.cos(a) * 1.78, Math.sin(a) * 1.78, 0.08, 0.14, shade(trim, -0.1));
    }
    b.limb([-1.2, 0.5, 0.1], [-0.4, 1.2, 0.1], 8, BARK);
    b.limb([0.5, -1.2, 0.1], [1.25, -0.4, 0.1], 8, BARK);
    b.limb([-0.22, 0, 0.05], [0.22, 0, 0.16], 6, '#6b4428');
    b.limb([0, 0.22, 0.05], [0, -0.22, 0.16], 6, '#6b4428');
  },
  lab(b, level, trim) {
    pad(b, 3, trim);
    b.tube(-0.1, -0.1, 0.1, 1.05, 0.5, 0.42, '#efe2c4');
    b.dome(-0.1, -0.1, 0.95, 1.02, 0.95, level >= 5 ? '#7a4fc0' : '#c9463d');
    for (const [x, y, z] of [
      [0.35, 0.45, 1.2],
      [-0.65, 0.35, 1.35],
      [-0.1, 0.1, 1.72],
      [0.5, -0.4, 1.3],
    ])
      b.ball(x, y, z, 0.12, '#fff3dc', false);
    b.tube(0.95, 0.45, 0.1, 0.4, 0.26, 0.3, '#54545e', '#8de36a');
    b.ball(0.9, 0.4, 0.62, 0.09, '#b8f59b', false);
    b.ball(1, 0.5, 0.82, 0.06, '#b8f59b', false);
    b.ball(-1.05, 0.7, 0.22, 0.16, trim);
  },
  altar(b, level, trim) {
    pad(b, 3, trim);
    b.disc(0, 0, 0.12, 1, '#8d958c', true);
    b.glow(0, 0, 0.3, 1.2, 'rgba(150,240,190,0.75)');
    b.disc(0, 0, 0.13, 0.5, '#8ff0c0', true);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + 3.6;
      const h = 0.9 + ((i * 7) % 3) * 0.2 + level * 0.03;
      b.box(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.1, 0.36, 0.36, h, STONE);
      b.ball(Math.cos(a) * 0.98 + 0.18, Math.sin(a) * 0.98 + 0.18, h * 0.65, 0.08, trim, false);
    }
  },
  ally_house(b, level, trim) {
    pad(b, 3, trim);
    b.tube(0, 0, 0.1, 0.8, 0.9, 0.86, '#c49a63');
    b.tube(0, 0, 0.72, 1.95 + level * 0.03, 1.2, 0.12, '#d9b45c');
    b.tube(0, 0, 1.02, 1.12, 0.98, 0.92, trim, 'rgba(0,0,0,0)');
    const [px, py] = b.p(0.62, 0.62, 0.12);
    b.c.beginPath();
    b.c.ellipse(px, py - 8, 8, 13, 0, 0, 7);
    b.c.fillStyle = '#4a2d1a';
    b.c.fill();
    b.flag(0, 0, 1.9, '#3f8fd0');
  },
  hut(b) {
    b.disc(0.05, 0.05, 0, 0.7, 'rgba(20,35,15,0.28)');
    b.tube(0, 0, 0, 0.75, 0.13, 0.11, BARK);
    b.limb([-0.5, 0.4, 0.62], [0.5, -0.4, 0.78], 6, BARK);
    b.ball(0, 0, 1.12, 0.5, '#bf7846');
    const [px, py] = b.p(0.1, 0.1, 1.05);
    b.c.beginPath();
    b.c.ellipse(px + 3, py - 2, 6, 9, 0.2, 0, 7);
    b.c.fillStyle = '#3d2012';
    b.c.fill();
    b.ball(-0.42, 0.34, 0.92, 0.17, '#a8572e');
    b.poly(
      [
        [b.p(-0.42, 0.34, 0.92)[0] - 5, b.p(-0.42, 0.34, 0.92)[1]],
        [b.p(-0.42, 0.34, 0.92)[0] - 11, b.p(-0.42, 0.34, 0.92)[1] + 2],
        [b.p(-0.42, 0.34, 0.92)[0] - 5, b.p(-0.42, 0.34, 0.92)[1] + 4],
      ],
      '#e0b050',
    );
  },
  sling(b, level, trim) {
    pad(b, 3, trim);
    b.tube(0, 0, 0.1, 0.42, 0.85, 0.72, shade(STONE, -0.1));
    b.limb([0, 0, 0.4], [0, 0, 1], 12, BARK);
    b.limb([0, 0, 1], [-0.55, 0.45, 1.75 + level * 0.03], 9, BARK);
    b.limb([0, 0, 1], [0.55, -0.45, 1.75 + level * 0.03], 9, BARK);
    b.limb([-0.55, 0.45, 1.7], [0.25, 0.25, 1.15], 3, '#d9443a');
    b.limb([0.55, -0.45, 1.7], [0.25, 0.25, 1.15], 3, '#d9443a');
    b.ball(0.25, 0.25, 1.15, 0.22, '#6d4526');
    b.ball(-0.55, 0.45, 1.8, 0.11, trim);
    b.ball(0.55, -0.45, 1.8, 0.11, trim);
    for (let i = 0; i < 3 + (level >> 2); i++) b.ball(-0.9 + i * 0.28, 1 - i * 0.05, 0.25, 0.17, '#6d4526');
  },
  roost(b, level, trim) {
    pad(b, 3, trim);
    const h = 1.75 + level * 0.06;
    for (const [x, y] of [
      [-0.6, 0.6],
      [0.6, -0.6],
      [0.65, 0.65],
      [-0.6, -0.6],
    ])
      b.limb([x, y, 0.1], [x * 0.6, y * 0.6, h], 7, BARK);
    b.limb([-0.5, 0.5, 0.7], [0.55, 0.55, 0.95], 4, shade(BARK, 0.2));
    b.tube(0, 0, h - 0.05, h + 0.12, 0.72, 0.76, trim);
    // Tucano de vigia.
    b.ball(0, 0, h + 0.5, 0.34, '#24262e');
    b.ball(0.05, 0.12, h + 0.42, 0.2, '#fff6df', false);
    b.ball(-0.04, 0.04, h + 0.92, 0.24, '#24262e');
    const [px, py] = b.p(-0.04, 0.04, h + 0.94);
    b.c.beginPath();
    b.c.moveTo(px - 4, py - 5);
    b.c.quadraticCurveTo(px - 26, py - 9, px - 25, py + 7);
    b.c.quadraticCurveTo(px - 15, py + 2, px - 4, py + 4);
    b.c.closePath();
    b.c.fillStyle = '#ff9d2e';
    b.c.fill();
    b.c.strokeStyle = 'rgba(38,24,20,0.6)';
    b.c.lineWidth = 1.2;
    b.c.stroke();
    b.c.beginPath();
    b.c.arc(px - 1, py - 3, 2.4, 0, 7);
    b.c.fillStyle = '#7fd4ff';
    b.c.fill();
  },
  hive(b, level, trim) {
    pad(b, 3, trim);
    b.limb([-0.8, -0.3, 0.1], [-0.65, -0.3, 1.9], 11, BARK);
    b.limb([-0.65, -0.3, 1.9], [0.35, 0, 2.15], 8, BARK);
    b.leaves(-0.7, -0.35, 2, 0.4, LEAF[level - 1]);
    b.tube(0.3, 0, 0.7, 1.15, 0.2, 0.5, '#d9a441');
    b.tube(0.3, 0, 1.15, 1.6, 0.5, 0.34, '#e3b150');
    b.tube(0.3, 0, 1.6, 1.9, 0.34, 0.08, trim);
    const [px, py] = b.p(0.3, 0, 1.12);
    b.c.beginPath();
    b.c.ellipse(px, py + 8, 7, 6, 0, 0, 7);
    b.c.fillStyle = '#40260f';
    b.c.fill();
    for (let i = 0; i < 3 + (level >> 1); i++) b.ball(0.3 + Math.cos(i * 1.9) * 0.9, Math.sin(i * 1.9) * 0.9, 1.2 + (i % 3) * 0.35, 0.08, '#ffd23e');
  },
  totem(b, level, trim) {
    b.disc(0.05, 0.05, 0, 0.92, 'rgba(20,35,15,0.28)');
    b.tube(0, 0, 0, 0.16, 0.86, 0.8, STONE);
    const face = (z: number, color: string) => {
      b.box(0, 0, z, 0.86, 0.86, 0.56, color);
      for (const s of [-1, 1]) {
        const [px, py] = b.p(0.43, 0.43, z + 0.34);
        b.c.beginPath();
        b.c.arc(px + s * 9, py - 5 - (s < 0 ? 0 : 0), 3.4, 0, 7);
        b.c.fillStyle = '#fff6df';
        b.c.fill();
        b.c.fillStyle = '#231610';
        b.c.fillRect(px + s * 9 - 1.2, py - 6, 2.6, 3);
      }
      const [mx, my] = b.p(0.43, 0.43, z + 0.14);
      b.c.fillStyle = '#231610';
      b.c.fillRect(mx - 8, my - 2, 16, 3.4);
    };
    face(0.16, '#a5653b');
    face(0.72, '#3f8f8a');
    if (level >= 3) face(1.28, '#b8493c');
    const top = level >= 3 ? 1.84 : 1.28;
    b.glow(0, 0, top + 0.4, 0.8, 'rgba(120,220,255,0.8)');
    b.gem(0, 0, top, 0.24, 0.7, '#6fd3ff');
    b.ball(-0.43, 0.43, top - 0.1, 0.1, trim);
    b.ball(0.43, -0.43, top - 0.1, 0.1, trim);
  },
  hedge(b, level, trim) {
    const c = LEAF[level - 1];
    b.disc(0.04, 0.04, 0, 0.5, 'rgba(20,35,15,0.25)');
    b.box(0, 0, 0, 0.94, 0.94, 0.5 + level * 0.02, shade(c, -0.18));
    for (const [x, y, z] of [
      [-0.25, -0.25, 0.55],
      [0.25, -0.2, 0.55],
      [-0.2, 0.25, 0.55],
      [0.25, 0.25, 0.52],
      [0, 0.45, 0.28],
      [0.45, 0, 0.26],
    ])
      b.ball(x, y, z + level * 0.02, 0.25, c, false);
    for (let i = 0; i < 2 + (level >> 1); i++) b.ball(-0.25 + i * 0.17, 0.3 - i * 0.16, 0.74 + level * 0.02, 0.07, trim, false);
  },
};

export interface Sprite {
  image: HTMLCanvasElement;
  /** Ponto do sprite (px de zoom 1) que cai no centro da base. */
  ox: number;
  oy: number;
  w: number;
  h: number;
}
export const SPRITE_SCALE = 2;
const cache = new Map<string, Sprite>();

export function makeSprite(key: string, w: number, h: number, ox: number, oy: number, paint: (b: Brush) => void): Sprite {
  const hit = cache.get(key);
  if (hit) return hit;
  const image = document.createElement('canvas');
  image.width = Math.ceil(w * SPRITE_SCALE);
  image.height = Math.ceil(h * SPRITE_SCALE);
  const ctx = image.getContext('2d');
  if (ctx) {
    ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
    ctx.translate(ox, oy);
    paint(new Brush(ctx));
  }
  const sprite = { image, ox, oy, w, h };
  cache.set(key, sprite);
  return sprite;
}

export function buildingSprite(type: ReinosBuildingType, level: number): Sprite {
  const lv = Math.max(1, Math.min(8, level));
  const { size } = REINOS_BUILDINGS[type];
  const w = size * 64 + 40;
  const up = type === 'tree' ? 190 : type === 'hedge' ? 40 : 125;
  return makeSprite(`b:${type}:${lv}`, w, size * 16 + up + 16, w / 2, up, (b) => DRAW[type](b, lv, TRIM[lv - 1]));
}

export function rubbleSprite(size: number): Sprite {
  const w = size * 64 + 20;
  return makeSprite(`rubble:${size}`, w, size * 32 + 50, w / 2, size * 16 + 25, (b) => {
    b.disc(0, 0, 0, size * 0.44, 'rgba(45,32,22,0.55)');
    for (let i = 0; i < size * 4; i++) {
      const a = i * 2.4;
      const r = ((i % 5) / 5) * size * 0.4;
      b.box(Math.cos(a) * r, Math.sin(a) * r, 0, 0.3, 0.22, 0.12 + (i % 3) * 0.07, i % 2 ? '#7b5a3c' : '#8d8a7c');
    }
  });
}
