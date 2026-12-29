import type { PelejaBodyId, PelejaSide } from '@/contracts';
import { Brush, C, INK, makeCanvas, type Ctx, type Pt } from './art/brush';

/** Luz redonda pronta: carimbar custa muito menos que um degradê por quadro. */
const lights = new Map<string, HTMLCanvasElement>();
function light(color: string): HTMLCanvasElement {
  let s = lights.get(color);
  if (!s) {
    s = makeCanvas(64, 64);
    const c = s.getContext('2d');
    if (c) {
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.18, color);
      g.addColorStop(0.5, `${color}66`);
      g.addColorStop(1, `${color}00`);
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
    }
    lights.set(color, s);
  }
  return s;
}
export function shine(c: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = Math.min(1, alpha);
  c.drawImage(light(color), x - r, y - r, r * 2, r * 2);
  c.restore();
}

const flames: HTMLCanvasElement[] = [];
/** Labareda animada para o chão em brasa e torres feridas. */
export function fire(c: Ctx, x: number, y: number, size: number, now: number) {
  if (!flames.length)
    for (let i = 0; i < 8; i++) {
      const s = makeCanvas(72, 96);
      const sc = s.getContext('2d');
      if (sc) new Brush(sc).flame(36, 92, 48, 66, (i / 8) * Math.PI * 2);
      flames.push(s);
    }
  c.drawImage(flames[Math.floor(now / 70 + x) & 7], x - size * 0.5, y - size * 1.25, size, size * 1.33);
}

interface Bit {
  k: 'light' | 'smoke' | 'chunk' | 'ring' | 'slash' | 'shard' | 'paper' | 'bolt' | 'arc' | 'streak' | 'line' | 'pow' | 'star' | 'dial' | 'vortex' | 'body';
  x: number;
  y: number;
  /** Altura acima do chão e velocidades por segundo. */
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fall: number;
  turn: number;
  spin: number;
  born: number;
  life: number;
  size: number;
  color: string;
  /** Destino de raio e rastro. */
  tx?: number;
  ty?: number;
  corpse?: { id: PelejaBodyId; team: PelejaSide; face: number };
}
type Spec = Partial<Bit> & Pick<Bit, 'k' | 'x' | 'y' | 'size' | 'life' | 'color'>;
const any = (a: number, b: number) => a + Math.random() * (b - a);

export class Effects {
  private bits: Bit[] = [];
  /** Tremor da câmera e clarão da tela, de 0 a 1. */
  shake = 0;
  flash = 0;
  constructor(
    private readonly calm: boolean,
    private readonly drawBody: (c: Ctx, id: PelejaBodyId, team: PelejaSide, x: number, y: number, face: number, tilt: number, sy: number) => void,
  ) {}

  add(s: Spec) {
    if (this.bits.length > (this.calm ? 90 : 460)) return;
    this.bits.push({
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      fall: 0,
      turn: 0,
      spin: 0,
      born: performance.now(),
      ...s,
    });
  }
  private many(n: number, make: () => Spec) {
    for (let i = this.calm ? Math.ceil(n / 3) : n; i > 0; i--) this.add(make());
  }
  quake(k: number) {
    if (!this.calm) this.shake = Math.min(1, Math.max(this.shake, k));
  }

  ring(x: number, y: number, size: number, color: string, life = 420) {
    this.add({ k: 'ring', x, y, size, color, life });
  }
  glow(x: number, y: number, size: number, color: string, life = 260) {
    this.add({ k: 'light', x, y, size, color, life });
  }
  sparks(x: number, y: number, n: number, color: string, power = 1, size = 20) {
    this.many(n, () => {
      const a = any(0, Math.PI * 2);
      const v = any(80, 380) * power;
      return {
        k: 'light',
        x,
        y,
        z: any(20, 50),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.6,
        vz: any(60, 380) * power,
        fall: 780,
        size: any(size * 0.6, size * 1.4),
        color,
        life: any(260, 620),
      };
    });
  }
  chunks(x: number, y: number, n: number, colors: readonly string[], power = 1) {
    this.many(n, () => {
      const a = any(0, Math.PI * 2);
      const v = any(60, 330) * power;
      return {
        k: 'chunk',
        x,
        y,
        z: any(20, 90),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.6,
        vz: any(220, 620) * power,
        fall: 1300,
        turn: any(0, 6),
        spin: any(-9, 9),
        size: any(12, 30) * (0.7 + power * 0.4),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: any(650, 1150),
      };
    });
  }
  dust(x: number, y: number, n: number, size = 60, color = '#cbbfae') {
    this.many(n, () => ({
      k: 'smoke',
      x: x + any(-size, size) * 0.5,
      y: y + any(-10, 10),
      z: any(0, 20),
      vx: any(-70, 70),
      vy: any(-20, 20),
      vz: any(20, 90),
      size: any(size * 0.5, size),
      color,
      life: any(420, 900),
    }));
  }
  rise(x: number, y: number, n: number, color: string, width = 60, size = 16) {
    this.many(n, () => ({
      k: 'light',
      x: x + any(-width, width),
      y: y + any(-width, width) * 0.4,
      z: any(0, 60),
      vz: any(90, 260),
      size: any(size * 0.6, size * 1.4),
      color,
      life: any(500, 1000),
    }));
  }
  slash(x: number, y: number, turn: number, size: number, color: string) {
    this.add({ k: 'slash', x, y, turn, size, color, life: 210 });
  }
  boom(x: number, y: number, r: number, hot: string, core: string) {
    this.glow(x, y, r * 2, core, 300);
    this.glow(x, y, r * 1.5, hot, 460);
    this.ring(x, y, r, core, 420);
    this.sparks(x, y, Math.ceil(r / 11), hot, r / 190, 26);
    this.dust(x, y, Math.ceil(r / 40), r * 0.5, '#4a3f4a');
  }
  bolt(x: number, y: number, color: string) {
    this.add({
      k: 'bolt',
      x,
      y,
      size: 760,
      color,
      life: 260,
      turn: any(0, 99),
    });
  }
  /** Raio entre dois pontos. */
  arc(x: number, y: number, tx: number, ty: number, color: string) {
    this.add({
      k: 'arc',
      x,
      y,
      tx,
      ty,
      size: 1,
      color,
      life: 240,
      turn: any(0, 99),
    });
    this.glow(tx, ty, 90, color, 220);
  }
  /** Rastro de quem sumiu daqui e surgiu ali. */
  streak(x: number, y: number, tx: number, ty: number, color: string) {
    this.add({ k: 'streak', x, y, tx, ty, size: 46, color, life: 300 });
  }
  /** Linhas de velocidade saindo do centro. */
  lines(x: number, y: number, n: number, r: number, color: string) {
    this.many(n, () => ({
      k: 'line',
      x,
      y,
      turn: any(0, Math.PI * 2),
      size: r * any(0.7, 1.1),
      color,
      life: any(170, 300),
    }));
  }
  pow(x: number, y: number, size: number, color: string) {
    this.add({ k: 'pow', x, y, size, color, life: 170, turn: any(0, 1) });
  }
  stars(x: number, y: number, n: number, color: string) {
    this.many(n, () => ({
      k: 'star',
      x,
      y,
      z: any(0, 40),
      vx: any(-300, 300),
      vy: any(-160, 160),
      vz: any(80, 380),
      fall: 620,
      turn: any(0, 6),
      spin: any(-7, 7),
      size: any(14, 28),
      color,
      life: any(420, 820),
    }));
  }
  confetti(x: number, y: number, n: number) {
    const hues = ['#ffd04a', '#4a9ae0', '#5fae5a', '#e2574c', '#c06ae0', '#ffffff'];
    this.many(n, () => ({
      k: 'paper',
      x,
      y,
      z: 30,
      vx: any(-340, 340),
      vy: any(-190, 190),
      vz: any(200, 620),
      fall: 760,
      turn: any(0, 6),
      spin: any(-9, 9),
      size: any(9, 17),
      color: hues[Math.floor(Math.random() * hues.length)],
      life: any(700, 1300),
    }));
  }
  sheets(x: number, y: number, n: number) {
    this.many(n, () => ({
      k: 'paper',
      x: x + any(-20, 20),
      y,
      vx: any(-120, 120),
      vz: any(40, 170),
      fall: 170,
      turn: any(0, 6),
      spin: any(-4, 4),
      size: any(20, 32),
      color: '#ffffff',
      life: any(700, 1200),
    }));
  }
  dial(x: number, y: number, r: number, life: number) {
    this.add({ k: 'dial', x, y, size: r, color: '#c9d2ff', life });
  }
  vortex(x: number, y: number, r: number) {
    this.add({ k: 'vortex', x, y, size: r, color: '#8a5cff', life: 900 });
  }
  /** Escudo que quebra. */
  shatter(x: number, y: number, r: number) {
    this.ring(x, y, r, '#bfe8ff', 300);
    this.many(12, () => {
      const a = any(0, Math.PI * 2);
      return {
        k: 'shard',
        x: x + Math.cos(a) * r * 0.6,
        y: y + Math.sin(a) * r * 0.6,
        vx: Math.cos(a) * any(120, 300),
        vy: Math.sin(a) * any(80, 200),
        vz: any(20, 160),
        fall: 700,
        turn: a,
        spin: any(-5, 5),
        size: any(16, 28),
        color: '#d9f4ff',
        life: any(320, 560),
      };
    });
  }
  frost(x: number, y: number, r: number) {
    this.glow(x, y - 40, r * 1.6, C.frost, 320);
    this.ring(x, y, r, C.frost, 380);
    this.many(9, () => {
      const a = any(0, Math.PI * 2);
      return {
        k: 'shard',
        x,
        y,
        z: 40,
        vx: Math.cos(a) * any(120, 330),
        vy: Math.sin(a) * any(80, 200),
        vz: any(60, 260),
        fall: 700,
        turn: a,
        spin: any(-4, 4),
        size: any(16, 30),
        color: '#d9f4ff',
        life: any(320, 620),
      };
    });
  }
  corpse(id: PelejaBodyId, team: PelejaSide, x: number, y: number, face: number, lift: number) {
    this.add({
      k: 'body',
      x,
      y,
      z: lift,
      fall: lift ? 900 : 0,
      size: 1,
      color: '',
      life: 620,
      corpse: { id, team, face },
    });
  }

  /** `ground`: por baixo dos bonecos; senão, por cima. */
  draw(c: Ctx, now: number, ground: boolean) {
    if (ground) {
      this.bits = this.bits.filter((b) => now - b.born < b.life);
      this.shake = Math.max(0, this.shake - 0.045);
      this.flash = Math.max(0, this.flash - 0.05);
    }
    for (const b of this.bits) {
      if ((b.k === 'ring' || b.k === 'dial' || b.k === 'vortex' || b.k === 'body') !== ground) continue;
      const age = Math.max(0, (now - b.born) / b.life);
      const s = Math.max(0, (now - b.born) / 1000);
      const x = b.x + b.vx * s;
      const y = b.y + b.vy * s - Math.max(0, b.z + b.vz * s - (b.fall * s * s) / 2);
      const fade = 1 - age;
      if (b.k === 'light') {
        shine(c, x, y, b.size * (0.55 + fade * 0.6), b.color, fade * 1.2);
        continue;
      }
      c.save();
      c.translate(x, y);
      c.globalAlpha = Math.min(1, fade * 2);
      if (b.k === 'smoke') {
        c.globalAlpha = fade * 0.42;
        c.fillStyle = b.color;
        c.beginPath();
        c.arc(0, 0, b.size * (0.4 + age * 0.7), 0, Math.PI * 2);
        c.fill();
      } else if (b.k === 'chunk') {
        c.rotate(b.turn + b.spin * s);
        c.fillStyle = b.color;
        c.strokeStyle = INK;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(-b.size * 0.5, -b.size * 0.3);
        c.lineTo(b.size * 0.2, -b.size * 0.5);
        c.lineTo(b.size * 0.5, b.size * 0.2);
        c.lineTo(-b.size * 0.2, b.size * 0.45);
        c.closePath();
        c.fill();
        c.stroke();
      } else if (b.k === 'ring') {
        const r = b.size * (0.3 + 0.7 * Math.sqrt(age));
        c.globalAlpha = fade;
        c.lineWidth = 24 * fade + 2;
        c.strokeStyle = b.color;
        c.beginPath();
        c.ellipse(0, 0, r, r * 0.84, 0, 0, Math.PI * 2);
        c.stroke();
      } else if (b.k === 'slash') {
        // Meia-lua que varre no sentido do golpe.
        c.rotate(b.turn);
        const from = -1.25 + age * 1.1;
        const to = -1.25 + Math.min(1, age * 2.4) * 2.5;
        for (const [color, w] of [
          [b.color, 1],
          ['#ffffff', 0.5],
        ] as const) {
          c.fillStyle = color;
          c.globalAlpha = fade * (w < 1 ? 1 : 0.75);
          c.beginPath();
          c.arc(0, 0, b.size, from, to);
          c.arc(-b.size * 0.24 * w, 0, b.size * (1 - 0.13 * w), to, from, true);
          c.fill();
        }
      } else if (b.k === 'shard') {
        c.rotate(b.turn + b.spin * s);
        c.fillStyle = b.color;
        c.beginPath();
        c.moveTo(b.size, 0);
        c.lineTo(0, b.size * 0.28);
        c.lineTo(-b.size * 0.6, 0);
        c.lineTo(0, -b.size * 0.28);
        c.fill();
      } else if (b.k === 'paper') {
        c.rotate(b.turn + b.spin * s);
        c.scale(1, Math.cos(s * 9 + b.turn));
        c.fillStyle = b.color;
        c.fillRect(-b.size * 0.6, -b.size * 0.42, b.size * 1.2, b.size * 0.84);
      } else if (b.k === 'line') {
        c.rotate(b.turn);
        c.globalAlpha = fade;
        c.fillStyle = b.color;
        const from = b.size * (0.25 + age * 0.55);
        const to = b.size * (0.5 + age * 0.5);
        c.beginPath();
        c.moveTo(from, 0);
        c.lineTo((from + to) / 2, -5 * fade - 1);
        c.lineTo(to, 0);
        c.lineTo((from + to) / 2, 5 * fade + 1);
        c.fill();
      } else if (b.k === 'pow' || b.k === 'star') {
        c.rotate(b.turn + b.spin * s);
        const n = b.k === 'pow' ? 16 : 10;
        for (const [k, color] of [
          [1, b.color],
          [0.58, '#ffffff'],
        ] as const) {
          c.fillStyle = color;
          c.beginPath();
          for (let i = 0; i < n; i++) {
            const d = b.size * k * (b.k === 'pow' ? 0.6 + age * 0.6 : 1) * (i % 2 ? 0.45 : 1);
            c.lineTo(Math.cos((i / n) * Math.PI * 2) * d, Math.sin((i / n) * Math.PI * 2) * d);
          }
          c.fill();
        }
      } else if (b.k === 'streak') {
        const [dx, dy] = [b.tx! - b.x, b.ty! - b.y];
        c.rotate(Math.atan2(dy, dx));
        const far = Math.hypot(dx, dy);
        const g = c.createLinearGradient(far * age, 0, far, 0);
        g.addColorStop(0, `${b.color}00`);
        g.addColorStop(1, '#ffffff');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(far * age, 0);
        c.lineTo(far, -b.size * fade);
        c.lineTo(far + 20, 0);
        c.lineTo(far, b.size * fade);
        c.fill();
      } else if (b.k === 'dial') {
        // Relógio parado no chão enquanto a pausa dura.
        c.globalAlpha = Math.min(1, fade * 5) * Math.min(1, age * 12) * 0.8;
        c.scale(1, 0.9);
        c.strokeStyle = b.color;
        c.lineWidth = 9;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, b.size, 0, Math.PI * 2);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          c.moveTo(Math.cos(a) * b.size * 0.84, Math.sin(a) * b.size * 0.84);
          c.lineTo(Math.cos(a) * b.size * 0.94, Math.sin(a) * b.size * 0.94);
        }
        c.moveTo(0, 0);
        c.lineTo(0, -b.size * 0.68);
        c.moveTo(0, 0);
        c.lineTo(b.size * 0.42, b.size * 0.16);
        c.stroke();
      } else if (b.k === 'vortex') {
        c.scale(1, 0.86);
        c.rotate(age * 9);
        c.globalAlpha = fade;
        c.fillStyle = '#140c26';
        c.beginPath();
        c.arc(0, 0, b.size * 0.5 * fade, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = b.color;
        c.lineWidth = 15;
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          for (let q = 0; q < 16; q++) c.lineTo(Math.cos(i * 1.57 + q * 0.24) * b.size * (1 - q / 17) * (0.4 + fade * 0.6), Math.sin(i * 1.57 + q * 0.24) * b.size * (1 - q / 17) * (0.4 + fade * 0.6));
          c.stroke();
        }
      } else if (b.k === 'arc') {
        const [dx, dy] = [b.tx! - b.x, b.ty! - b.y];
        const far = Math.max(1, Math.hypot(dx, dy));
        c.globalCompositeOperation = 'lighter';
        c.lineJoin = 'round';
        for (const [w, color] of [
          [24, b.color],
          [8, '#ffffff'],
        ] as const) {
          c.globalAlpha = fade * (w > 20 ? 0.55 : 1);
          c.strokeStyle = color;
          c.lineWidth = w * fade + 1;
          c.beginPath();
          for (let i = 0; i <= 8; i++) {
            const off = i % 8 ? Math.sin(b.turn + i * 7.3 + Math.floor(age * 5) * 3) * 30 : 0;
            c.lineTo((dx * i) / 8 - (dy / far) * off, (dy * i) / 8 + (dx / far) * off);
          }
          c.stroke();
        }
      } else if (b.k === 'bolt') {
        const pts: Pt[] = [];
        for (let i = 0; i <= 9; i++) pts.push([i === 9 ? 0 : Math.sin(b.turn + i * 7.3 + Math.floor(age * 4) * 3) * 52, -b.size * (1 - i / 9)]);
        c.globalCompositeOperation = 'lighter';
        c.lineJoin = 'round';
        for (const [w, color] of [
          [34, b.color],
          [10, '#ffffff'],
        ] as const) {
          c.globalAlpha = fade * (w > 20 ? 0.5 : 1);
          c.strokeStyle = color;
          c.lineWidth = w * fade;
          c.beginPath();
          pts.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
          c.stroke();
        }
      } else if (b.corpse) {
        // Tomba para trás e se desfaz.
        const k = Math.min(1, age * 2.2);
        c.translate(-x, -y);
        c.globalAlpha = Math.min(1, fade * 1.7);
        this.drawBody(c, b.corpse.id, b.corpse.team, x, y, b.corpse.face, -k * k * 1.45 * b.corpse.face, 1);
      }
      c.restore();
    }
  }
}
