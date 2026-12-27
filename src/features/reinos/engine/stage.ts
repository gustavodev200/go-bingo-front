import { REINOS_BORDER, REINOS_BUILDINGS, REINOS_MAP, REINOS_SPELLS, type BattleUnit, type ReinosBattleSim, type ReinosBuildingType, type ReinosThemeId } from '@/contracts';
import { buildingSprite, rubbleSprite, type Sprite } from './building-art';
import { groundImage, PALETTES } from './ground';
import { Camera, HH, HW, project } from './iso';
import { unitSprite, type Pose } from './unit-art';

/** O que o palco precisa saber de uma construção para desenhar. */
export interface Piece {
  key: number;
  type: ReinosBuildingType;
  level: number;
  x: number;
  y: number;
  /** 0..1 da obra; ausente = pronta. */
  work?: { progress: number; label: string };
  /** Recurso pronto para coletar. */
  ready?: 'amber' | 'sap' | 'moon';
  hp?: number;
  dead?: boolean;
}
export interface Ghost {
  type: ReinosBuildingType;
  level: number;
  x: number;
  y: number;
  ok: boolean;
}
interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  size: number;
  color: string;
}
interface Shot {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  t: number;
  dur: number;
  color: string;
  size: number;
  bolt: boolean;
}
interface Float {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  t: number;
}
const FLY = 1.7;
const RES_COLOR = { amber: '#f5a623', sap: '#7ed957', moon: '#b9c4ff' } as const;
const SHOT_LOOK: Partial<Record<string, [string, number]>> = {
  sling: ['#6d4526', 5],
  roost: ['#ff9d2e', 3],
  hive: ['#ffd23e', 4],
  sagui: ['#d9443a', 2.6],
  sapo: ['#9df07a', 6],
  arara: ['#ffab2e', 7],
  gaviao: ['#fff6df', 3],
  morcega: ['#d9a3ff', 5],
  urubu: ['#c9853f', 5],
  beijaflor: ['#aef5c8', 3],
};
const MAX_PARTICLES = 260;

/** Desenha a vila ou a batalha num canvas. Não conhece React nem rede. */
export class Stage {
  readonly cam = new Camera();
  theme: ReinosThemeId = 'clareira';
  pieces: Piece[] = [];
  selected: number | null = null;
  ghost: Ghost | null = null;
  sim: ReinosBattleSim | null = null;
  /** Mostra onde não dá para soltar tropas. */
  showMask = false;
  campers: { kind: BattleUnit['kind']; x: number; y: number; seed: number }[] = [];
  /** Aparelho fraco ou "economia de energia": menos partículas. */
  lite = false;
  private readonly ctx: CanvasRenderingContext2D | null;
  private dpr = 1;
  private time = 0;
  private particles: Particle[] = [];
  private shots: Shot[] = [];
  private floats: Float[] = [];
  private readonly smooth = new Map<number, { x: number; y: number }>();
  private shake = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false });
  }

  resize(width: number, height: number, dpr: number) {
    this.dpr = Math.min(2, dpr);
    this.canvas.width = Math.round(width * this.dpr);
    this.canvas.height = Math.round(height * this.dpr);
    this.cam.resize(width, height);
  }

  /** Construção sob a posição (em casas); prefere a que está mais à frente. */
  pick(x: number, y: number): Piece | null {
    let best: Piece | null = null;
    for (const p of this.pieces) {
      if (p.dead) continue;
      const s = REINOS_BUILDINGS[p.type].size;
      // Corpo alto: aceita toque um pouco acima da base.
      for (const lift of p.type === 'hedge' ? [0] : [0, 0.7, 1.3])
        if (x + lift >= p.x && y + lift >= p.y && x + lift < p.x + s && y + lift < p.y + s) {
          if (!best || lift === 0 || p.x + p.y > best.x + best.y) best = p;
          if (lift === 0) return p;
        }
    }
    return best;
  }

  burst(x: number, y: number, color: string, n: number, power = 2.4, z = 0.4) {
    if (this.lite) n = Math.ceil(n / 3);
    for (let i = 0; i < n && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * 6.283;
      const v = Math.random() * power;
      const max = 0.4 + Math.random() * 0.6;
      this.particles.push({ x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 1.5 + Math.random() * power, life: max, max, size: 2 + Math.random() * 4, color });
    }
  }
  float(x: number, y: number, text: string, color: string) {
    this.floats.push({ x, y, z: 1.4, text, color, t: 0 });
  }

  /** Transforma os eventos do tick em efeitos. */
  consume(sim: ReinosBattleSim) {
    for (const e of sim.events) {
      if (e.e === 'shot') {
        const look = SHOT_LOOK[e.by];
        const bolt = e.by === 'totem';
        if (!look && !bolt) {
          this.burst(e.x1, e.y1, '#f1e2bd', 2, 1.2, 0.5);
          continue;
        }
        if (this.shots.length > 140) continue;
        const flier = e.by === 'urubu' || e.by === 'arara' || e.by === 'beijaflor';
        const tower = e.by === 'roost' || e.by === 'hive' || e.by === 'sling' || bolt;
        this.shots.push({ x0: e.x0, y0: e.y0, z0: flier ? FLY : tower ? 1.8 : 0.6, x1: e.x1, y1: e.y1, z1: e.air ? FLY : 0.5, t: 0, dur: bolt ? 0.16 : 0.2, color: look?.[0] ?? '#a8ecff', size: look?.[1] ?? 3, bolt });
      } else if (e.e === 'fall') {
        const b = e.building;
        const hedge = b.type === 'hedge';
        this.burst(b.cx, b.cy, hedge ? '#5fae4a' : '#8a6a4a', hedge ? 6 : 26, hedge ? 1.6 : 3.4);
        if (!hedge) {
          this.burst(b.cx, b.cy, '#ffcf6b', 12, 3);
          this.shake = Math.min(7, this.shake + b.size);
          if (b.loot?.amber) this.float(b.cx, b.cy, `+${b.loot.amber}`, RES_COLOR.amber);
          if (b.loot?.sap) this.float(b.cx + 0.6, b.cy + 0.6, `+${b.loot.sap}`, RES_COLOR.sap);
          if (b.loot?.moon) this.float(b.cx + 1.2, b.cy + 1.2, `+${b.loot.moon}`, RES_COLOR.moon);
        }
      } else if (e.e === 'die') {
        this.burst(e.unit.x, e.unit.y, e.unit.side ? '#ffd2c4' : '#eef6ff', 7, 1.6, e.unit.spec.flying ? FLY : 0.5);
        this.smooth.delete(e.unit.id);
      } else if (e.e === 'spell') {
        this.burst(e.x, e.y, e.id === 'raio' ? '#a8ecff' : e.id === 'chuva' ? '#8fd6ff' : '#ffb35c', 36, 4);
        if (e.id === 'raio') {
          this.shake = 9;
          for (let i = 0; i < 3; i++) this.shots.push({ x0: e.x - 1 + i, y0: e.y + 1 - i, z0: 9, x1: e.x + (i - 1) * 0.7, y1: e.y, z1: 0, t: -i * 0.07, dur: 0.22, color: '#d8f6ff', size: 5, bolt: true });
        }
      } else if (e.e === 'ability') this.burst(e.unit.x, e.unit.y, '#ffe08a', 40, 4.5);
    }
  }

  frame(dt: number) {
    const { ctx: c, cam } = this;
    if (!c) return;
    this.time += dt;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = PALETTES[this.theme].void;
    c.fillRect(0, 0, cam.width, cam.height);
    this.shake = Math.max(0, this.shake - dt * 22);
    const sx = this.lite ? 0 : Math.sin(this.time * 71) * this.shake;
    const sy = this.lite ? 0 : Math.cos(this.time * 93) * this.shake * 0.6;
    c.translate(cam.width / 2 + sx, cam.height / 2 + sy);
    c.scale(cam.zoom, cam.zoom);
    c.translate(-cam.x, -cam.y);
    const g = groundImage(this.theme);
    c.drawImage(g.image, -g.ox, -g.oy, g.w, g.h);
    if (this.showMask) this.drawMask(c);
    if (this.ghost) this.drawGrid(c);
    this.drawSelection(c);
    this.drawZones(c);
    this.drawActors(c, dt);
    this.drawEffects(c, dt);
    if (this.theme === 'noite') this.drawFireflies(c);
  }

  private visible(px: number, py: number, pad: number): boolean {
    const { cam } = this;
    return Math.abs(px - cam.x) < cam.width / 2 / cam.zoom + pad && Math.abs(py - cam.y) < cam.height / 2 / cam.zoom + pad;
  }
  private diamond(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
    c.moveTo(...project(x, y));
    c.lineTo(...project(x + s, y));
    c.lineTo(...project(x + s, y + s));
    c.lineTo(...project(x, y + s));
    c.closePath();
  }
  private drawGrid(c: CanvasRenderingContext2D) {
    c.beginPath();
    for (let i = REINOS_BORDER; i <= REINOS_MAP - REINOS_BORDER; i++) {
      c.moveTo(...project(i, REINOS_BORDER));
      c.lineTo(...project(i, REINOS_MAP - REINOS_BORDER));
      c.moveTo(...project(REINOS_BORDER, i));
      c.lineTo(...project(REINOS_MAP - REINOS_BORDER, i));
    }
    c.strokeStyle = 'rgba(255,255,255,0.22)';
    c.lineWidth = 1;
    c.stroke();
  }
  private drawMask(c: CanvasRenderingContext2D) {
    const mask = this.sim?.deployMask;
    if (!mask) return;
    c.beginPath();
    for (let y = 0; y < REINOS_MAP; y++)
      for (let x = 0; x < REINOS_MAP; x++) {
        if (mask[y * REINOS_MAP + x]) continue;
        // Junta casas vizinhas da mesma fileira num só paralelogramo.
        let end = x;
        while (end + 1 < REINOS_MAP && !mask[y * REINOS_MAP + end + 1]) end++;
        c.moveTo(...project(x, y));
        c.lineTo(...project(end + 1, y));
        c.lineTo(...project(end + 1, y + 1));
        c.lineTo(...project(x, y + 1));
        c.closePath();
        x = end;
      }
    c.fillStyle = 'rgba(226,60,48,0.3)';
    c.fill();
  }
  private drawSelection(c: CanvasRenderingContext2D) {
    const p = this.pieces.find((o) => o.key === this.selected);
    if (!p) return;
    const s = REINOS_BUILDINGS[p.type].size;
    c.beginPath();
    this.diamond(c, p.x, p.y, s);
    c.fillStyle = 'rgba(255,246,200,0.35)';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#fff3b0';
    c.stroke();
    const range = { sling: 8, roost: 9, hive: 9, totem: 6.5 }[p.type as string];
    if (!range) return;
    const [px, py] = project(p.x + s / 2, p.y + s / 2);
    c.beginPath();
    c.ellipse(px, py, range * HW * 1.414, range * HH * 1.414, 0, 0, 7);
    c.setLineDash([12, 9]);
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.stroke();
    c.setLineDash([]);
  }
  private drawZones(c: CanvasRenderingContext2D) {
    for (const z of this.sim?.zones ?? []) {
      const [px, py] = project(z.x, z.y);
      const r = REINOS_SPELLS[z.id].radius * HW * 1.414;
      const rain = z.id === 'chuva';
      c.beginPath();
      c.ellipse(px, py, r, r / 2, 0, 0, 7);
      c.fillStyle = rain ? 'rgba(110,200,255,0.25)' : 'rgba(255,150,70,0.25)';
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = rain ? 'rgba(170,225,255,0.8)' : 'rgba(255,205,120,0.8)';
      c.stroke();
      const k = (this.time * (rain ? 0.9 : 2)) % 1;
      c.beginPath();
      c.ellipse(px, py, r * k, (r * k) / 2, 0, 0, 7);
      c.globalAlpha = 1 - k;
      c.stroke();
      c.globalAlpha = 1;
    }
  }

  private drawActors(c: CanvasRenderingContext2D, dt: number) {
    const list: { d: number; draw: () => void }[] = [];
    for (const p of this.pieces) {
      const s = REINOS_BUILDINGS[p.type].size;
      const cx = p.x + s / 2;
      const cy = p.y + s / 2;
      const [px, py] = project(cx, cy);
      if (!this.visible(px, py, 220)) continue;
      if (this.ghost && p.key === this.selected) continue;
      list.push({ d: p.dead || p.type === 'camp' ? cx + cy - 60 : cx + cy, draw: () => this.drawPiece(c, p, px, py, s) });
    }
    if (this.ghost) {
      const g = this.ghost;
      const s = REINOS_BUILDINGS[g.type].size;
      const [px, py] = project(g.x + s / 2, g.y + s / 2);
      list.push({
        d: 999,
        draw: () => {
          c.beginPath();
          this.diamond(c, g.x, g.y, s);
          c.fillStyle = g.ok ? 'rgba(130,240,120,0.55)' : 'rgba(240,80,60,0.6)';
          c.fill();
          c.globalAlpha = 0.85;
          this.sprite(c, buildingSprite(g.type, g.level), px, py - 6 - Math.sin(this.time * 5) * 3);
          c.globalAlpha = 1;
        },
      });
    }
    for (const u of this.campers) {
      const wander = this.time * 0.35 + u.seed;
      const x = u.x + Math.sin(wander) * 0.5;
      const y = u.y + Math.cos(wander * 0.8) * 0.5;
      const [px, py] = project(x, y);
      if (this.visible(px, py, 60)) list.push({ d: x + y, draw: () => this.drawUnit(c, u.kind, px, py, (Math.floor(this.time * 4 + u.seed) % 2) as Pose, Math.cos(wander) > 0 ? 1 : -1, 0.85) });
    }
    const { sim } = this;
    if (sim)
      for (const u of sim.units) {
        let s = this.smooth.get(u.id);
        if (!s) this.smooth.set(u.id, (s = { x: u.x, y: u.y }));
        const k = Math.min(1, dt * 14);
        s.x += (u.x - s.x) * k;
        s.y += (u.y - s.y) * k;
        const [px, py] = project(s.x, s.y);
        if (this.visible(px, py, 80)) list.push({ d: s.x + s.y + (u.spec.flying ? 50 : 0), draw: () => this.drawFighter(c, sim, u, px, py) });
      }
    list.sort((a, b) => a.d - b.d);
    for (const o of list) o.draw();
    // Avisos por cima de tudo, para nenhum prédio tapar.
    for (const p of this.pieces) if (!p.dead && (p.work || p.ready)) this.drawBadge(c, p);
  }

  private sprite(c: CanvasRenderingContext2D, s: Sprite, px: number, py: number) {
    c.drawImage(s.image, px - s.ox, py - s.oy, s.w, s.h);
  }
  private drawPiece(c: CanvasRenderingContext2D, p: Piece, px: number, py: number, size: number) {
    if (p.dead) {
      if (p.type !== 'hedge') this.sprite(c, rubbleSprite(size), px, py);
      return;
    }
    if (p.level === 0) c.globalAlpha = 0.55;
    this.sprite(c, buildingSprite(p.type, p.level), px, py);
    c.globalAlpha = 1;
    if (p.type === 'camp') this.drawFire(c, px, py);
    if (p.work) {
      // Andaime de bambu.
      const w = size * 22;
      c.strokeStyle = '#d9b45c';
      c.lineWidth = 4;
      c.beginPath();
      for (const s of [-1, 0, 1]) {
        c.moveTo(px + s * w, py + 6 - Math.abs(s) * 6);
        c.lineTo(px + s * w, py - 44 - size * 6);
      }
      c.moveTo(px - w, py - 20);
      c.lineTo(px + w, py - 26);
      c.moveTo(px - w, py - 26 - size * 6);
      c.lineTo(px + w, py - 32 - size * 6);
      c.stroke();
    }
    if (p.hp !== undefined && p.hp < 1) this.bar(c, px, py - 34 - size * 14, 20 + size * 12, p.hp, '#8be04e');
  }
  private drawFire(c: CanvasRenderingContext2D, px: number, py: number) {
    for (let i = 0; i < 3; i++) {
      const f = Math.sin(this.time * 9 + i * 2) * 2;
      c.beginPath();
      c.ellipse(px + (i - 1) * 4, py - 9 - i * 1.5 + f * 0.3, 5 - i * 0.8, 10 - i + f, 0, 0, 7);
      c.fillStyle = ['rgba(255,120,40,0.85)', 'rgba(255,180,50,0.85)', 'rgba(255,240,150,0.85)'][i];
      c.fill();
    }
  }
  private drawUnit(c: CanvasRenderingContext2D, kind: BattleUnit['kind'], px: number, py: number, pose: Pose, dir: number, scale: number) {
    const s = unitSprite(kind, pose);
    c.save();
    c.translate(px, py);
    c.scale(dir * scale, scale);
    c.drawImage(s.image, -s.ox, -s.oy, s.w, s.h);
    c.restore();
  }
  private drawFighter(c: CanvasRenderingContext2D, sim: ReinosBattleSim, u: BattleUnit, px: number, py: number) {
    const hit = sim.tick - u.hitAt < 6;
    const pose: Pose = hit ? 2 : ((Math.floor(this.time * (u.spec.flying ? 7 : 6) + u.id) % 2) as Pose);
    const hero = u.kind === 'capivara' || u.kind === 'gaviao';
    c.beginPath();
    c.ellipse(px, py, hero ? 17 : 9, hero ? 8 : 4.5, 0, 0, 7);
    c.fillStyle = u.side ? 'rgba(200,50,40,0.45)' : hero ? 'rgba(255,220,110,0.5)' : 'rgba(15,30,15,0.3)';
    c.fill();
    const lift = u.spec.flying ? FLY * HW + Math.sin(this.time * 4 + u.id) * 3 : 0;
    this.drawUnit(c, u.kind, px, py - lift, pose, u.dirX, hero ? 1.15 : 1);
    if (u.calmUntil > sim.tick) {
      c.beginPath();
      c.arc(px, py - 18, 30 + Math.sin(this.time * 8) * 2, 0, 7);
      c.fillStyle = 'rgba(120,220,255,0.25)';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(200,245,255,0.9)';
      c.stroke();
    }
    if (u.hp < u.maxHp) this.bar(c, px, py - lift - (hero ? 46 : 34), hero ? 40 : 22, u.hp / u.maxHp, u.side ? '#ff7a5c' : '#6fd3ff');
  }
  private bar(c: CanvasRenderingContext2D, px: number, py: number, w: number, k: number, color: string) {
    c.fillStyle = 'rgba(25,18,14,0.75)';
    c.fillRect(px - w / 2 - 1.5, py - 1.5, w + 3, 8);
    c.fillStyle = color;
    c.fillRect(px - w / 2, py, w * Math.max(0, k), 5);
  }
  private drawBadge(c: CanvasRenderingContext2D, p: Piece) {
    const s = REINOS_BUILDINGS[p.type].size;
    const [px, py] = project(p.x + s / 2, p.y + s / 2);
    if (!this.visible(px, py, 120)) return;
    if (p.work) {
      const y = py - 60 - s * 12;
      this.bar(c, px, y, 64, p.work.progress, '#ffcf4a');
      c.font = '700 15px system-ui, sans-serif';
      c.textAlign = 'center';
      c.lineWidth = 4;
      c.strokeStyle = 'rgba(25,18,14,0.8)';
      c.strokeText(p.work.label, px, y - 6);
      c.fillStyle = '#fff8e6';
      c.fillText(p.work.label, px, y - 6);
      return;
    }
    if (!p.ready) return;
    const y = py - 74 + Math.sin(this.time * 3 + p.key) * 4;
    c.beginPath();
    c.arc(px, y, 17, 0, 7);
    c.moveTo(px - 7, y + 14);
    c.lineTo(px, y + 25);
    c.lineTo(px + 7, y + 14);
    c.fillStyle = '#fff8e6';
    c.fill();
    c.beginPath();
    if (p.ready === 'amber') {
      c.moveTo(px, y - 10);
      c.lineTo(px + 8, y - 2);
      c.lineTo(px, y + 10);
      c.lineTo(px - 8, y - 2);
    } else if (p.ready === 'sap') {
      c.moveTo(px, y - 11);
      c.bezierCurveTo(px + 13, y + 3, px + 6, y + 10, px, y + 10);
      c.bezierCurveTo(px - 6, y + 10, px - 13, y + 3, px, y - 11);
    } else {
      c.arc(px, y, 9, 0.6, 5.2);
      c.quadraticCurveTo(px - 3, y, px + 7, y + 5);
    }
    c.closePath();
    c.fillStyle = p.ready === 'moon' ? '#7f8cf0' : RES_COLOR[p.ready];
    c.fill();
  }

  private drawEffects(c: CanvasRenderingContext2D, dt: number) {
    this.shots = this.shots.filter((s) => (s.t += dt) < s.dur);
    for (const s of this.shots) {
      if (s.t < 0) continue;
      const k = s.t / s.dur;
      const [ax, ay] = project(s.x0, s.y0);
      const [bx, by] = project(s.x1, s.y1);
      const y0 = ay - s.z0 * HW;
      const y1 = by - s.z1 * HW;
      if (s.bolt) {
        c.beginPath();
        c.moveTo(ax, y0);
        for (let i = 1; i < 5; i++) c.lineTo(ax + ((bx - ax) * i) / 5 + (Math.random() - 0.5) * 18, y0 + ((y1 - y0) * i) / 5 + (Math.random() - 0.5) * 12);
        c.lineTo(bx, y1);
        c.lineWidth = s.size;
        c.strokeStyle = s.color;
        c.stroke();
        c.lineWidth = 1.4;
        c.strokeStyle = '#fff';
        c.stroke();
        continue;
      }
      const arc = Math.sin(k * Math.PI) * 14;
      c.beginPath();
      c.arc(ax + (bx - ax) * k, y0 + (y1 - y0) * k - arc, s.size, 0, 7);
      c.fillStyle = s.color;
      c.fill();
      c.lineWidth = 1;
      c.strokeStyle = 'rgba(30,20,15,0.6)';
      c.stroke();
    }
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vz -= 7 * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      const [px, py] = project(p.x, p.y);
      c.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
      c.fillStyle = p.color;
      c.fillRect(px - p.size / 2, py - p.z * HW - p.size / 2, p.size, p.size);
    }
    c.globalAlpha = 1;
    this.floats = this.floats.filter((f) => (f.t += dt) < 1.3);
    c.font = '800 20px system-ui, sans-serif';
    c.textAlign = 'center';
    for (const f of this.floats) {
      const [px, py] = project(f.x, f.y);
      const y = py - f.z * HW - f.t * 42;
      c.globalAlpha = Math.min(1, (1.3 - f.t) * 2);
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(25,18,14,0.85)';
      c.strokeText(f.text, px, y);
      c.fillStyle = f.color;
      c.fillText(f.text, px, y);
    }
    c.globalAlpha = 1;
  }
  private drawFireflies(c: CanvasRenderingContext2D) {
    for (let i = 0; i < (this.lite ? 14 : 46); i++) {
      const x = (i * 11.3) % REINOS_MAP;
      const y = (i * 23.9) % REINOS_MAP;
      const [px, py] = project(x + Math.sin(this.time * 0.6 + i), y + Math.cos(this.time * 0.5 + i));
      c.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(this.time * 1.4 + i));
      c.fillStyle = '#f6ff9a';
      c.beginPath();
      c.arc(px, py - 26, 3, 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}
