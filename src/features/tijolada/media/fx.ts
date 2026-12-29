import * as THREE from 'three';
import { TIJO_SMOKE_RADIUS, TIJO_SMOKE_TIME, type TijoFrameSmoke } from '@/contracts';

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  sx: number;
  sy: number;
  sz: number;
  q: THREE.Quaternion;
  spin: number;
  age: number;
  life: number;
  gravity: number;
  /** Cresce até este fator antes de sumir. */
  grow: number;
}

const m4 = new THREE.Matrix4();
const v = new THREE.Vector3();
const s = new THREE.Vector3();
const dq = new THREE.Quaternion();
const AXIS = new THREE.Vector3(0.6, 0.64, 0.48);
const FWD = new THREE.Vector3(0, 0, 1);
const rnd = (a: number) => (Math.random() * 2 - 1) * a;

/** Um punhado de cubos numa malha só; os mais velhos dão lugar aos novos. */
class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly bits: (Bit | null)[];
  private next = 0;
  private live = 0;
  private readonly c = new THREE.Color();

  constructor(size: number, material: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, size);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: size }, () => null);
    m4.makeScale(0, 0, 0);
    for (let i = 0; i < size; i++) {
      this.mesh.setMatrixAt(i, m4);
      this.mesh.setColorAt(i, this.c.set('#fff'));
    }
    this.mesh.visible = false;
  }

  add(color: string, b: Partial<Bit> & Pick<Bit, 'x' | 'y' | 'z' | 'life'>): void {
    const i = this.next;
    this.next = (i + 1) % this.bits.length;
    if (!this.bits[i]) this.live++;
    this.bits[i] = { vx: 0, vy: 0, vz: 0, sx: 0.06, sy: 0.06, sz: 0.06, q: new THREE.Quaternion(), spin: 0, age: 0, gravity: 0, grow: 0, ...b };
    this.mesh.setColorAt(i, this.c.set(color));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    this.mesh.visible = this.live > 0;
    if (!this.live) return;
    this.bits.forEach((b, i) => {
      if (!b) return;
      b.age += dt;
      if (b.age >= b.life) {
        this.bits[i] = null;
        this.live--;
        this.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0));
        return;
      }
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const floor = b.sy / 2;
      if (b.gravity && b.y < floor) {
        b.y = floor;
        b.vy *= -0.35;
        b.vx *= 0.6;
        b.vz *= 0.6;
        b.spin *= 0.5;
      }
      if (b.spin) b.q.premultiply(dq.setFromAxisAngle(AXIS, b.spin * dt));
      const k = b.age / b.life;
      const size = (1 + b.grow * Math.sqrt(k)) * Math.min(1, (1 - k) * 4);
      this.mesh.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), b.q, s.set(b.sx * size, b.sy * size, b.sz * size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

const PUFFS = 34;
const MAX_SMOKES = 6;

/** Riscos de tiro, lascas, explosões, bonecos desmontando e fumaça: tudo cubinho. */
export class Fx {
  readonly group = new THREE.Group();
  private readonly solid: Pool;
  private readonly glow = new Pool(90, new THREE.MeshBasicMaterial());
  private readonly smoke: THREE.InstancedMesh;
  private readonly puffs: [number, number, number, number][];

  constructor(private readonly few: boolean) {
    this.solid = new Pool(few ? 110 : 240, new THREE.MeshLambertMaterial());
    this.smoke = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: '#59616b' }), PUFFS * MAX_SMOKES);
    this.smoke.frustumCulled = false;
    this.smoke.visible = false;
    const c = new THREE.Color();
    // Espalha os cubos por dentro da esfera (espiral), para tampar a visão de qualquer lado.
    this.puffs = Array.from({ length: PUFFS }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / PUFFS;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const k = i % 3 === 0 ? 0.4 : 0.8;
      return [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k, 1.15 + (i % 4) * 0.14];
    });
    for (let i = 0; i < PUFFS * MAX_SMOKES; i++) this.smoke.setColorAt(i, c.setScalar(0.72 + (i % 5) * 0.06));
    this.group.add(this.solid.mesh, this.glow.mesh, this.smoke);
  }

  tracer(from: THREE.Vector3, x: number, y: number, z: number): void {
    v.set(x - from.x, y - from.y, z - from.z);
    const len = v.length();
    if (len < 1.5) return;
    v.divideScalar(len);
    // Pedaço do caminho, voando: deixa ver de onde veio sem virar um laser.
    const part = Math.min(len * 0.6, 5);
    const speed = Math.max(60, (len - part) / 0.07);
    const q = new THREE.Quaternion().setFromUnitVectors(FWD, v);
    this.glow.add('#ffe9a0', { x: from.x + v.x * (part / 2 + 0.3), y: from.y + v.y * (part / 2 + 0.3), z: from.z + v.z * (part / 2 + 0.3), vx: v.x * speed, vy: v.y * speed, vz: v.z * speed, sx: 0.022, sy: 0.022, sz: part, q, life: Math.max(0.03, (len - part) / speed) });
  }

  flash(p: THREE.Vector3): void {
    this.glow.add('#fff2b0', { x: p.x, y: p.y, z: p.z, sx: 0.16, sy: 0.16, sz: 0.16, spin: 40, life: 0.05 });
  }

  impact(x: number, y: number, z: number, color: string, n = 4): void {
    for (let i = 0; i < (this.few ? Math.ceil(n / 2) : n); i++) {
      const a = 0.03 + Math.random() * 0.04;
      this.solid.add(color, { x, y, z, vx: rnd(1.8), vy: 1 + Math.random() * 2, vz: rnd(1.8), sx: a, sy: a, sz: a, spin: rnd(14), gravity: 12, life: 0.5 + Math.random() * 0.3 });
    }
  }

  /** O boneco desmonta em peças. */
  shatter(x: number, y: number, z: number, color: string, dark: string): void {
    const pieces: [string, number, number, number, number][] = [
      ['#f7cf3d', 0.34, 0.34, 0.34, 1.55],
      [color, 0.5, 0.28, 0.3, 1.15],
      [color, 0.5, 0.28, 0.3, 0.88],
      [color, 0.14, 0.14, 0.42, 1.2],
      [color, 0.14, 0.14, 0.42, 1.1],
      [dark, 0.26, 0.4, 0.26, 0.5],
      [dark, 0.26, 0.4, 0.26, 0.4],
      [dark, 0.26, 0.14, 0.4, 0.1],
      [dark, 0.26, 0.14, 0.4, 0.1],
    ];
    for (const [c, sx, sy, sz, h] of pieces) this.solid.add(c, { x: x + rnd(0.15), y: y + h, z: z + rnd(0.15), vx: rnd(2.6), vy: 1.5 + Math.random() * 3, vz: rnd(2.6), sx, sy, sz, spin: rnd(9), gravity: 13, life: 2 + Math.random() * 0.8 });
    this.impact(x, y + 1, z, color, 10);
  }

  boom(kind: number, x: number, y: number, z: number): void {
    if (kind === 0) {
      for (let i = 0; i < (this.few ? 14 : 26); i++) {
        const c = ['#fff1a8', '#ffb52e', '#ff7a1f', '#e8431f'][i % 4];
        this.glow.add(c, { x: x + rnd(0.3), y: y + 0.3 + Math.random() * 0.5, z: z + rnd(0.3), vx: rnd(8), vy: Math.random() * 6, vz: rnd(8), sx: 0.4, sy: 0.4, sz: 0.4, spin: rnd(8), grow: 1.4, life: 0.28 + Math.random() * 0.2 });
      }
      for (let i = 0; i < (this.few ? 8 : 18); i++) this.solid.add(i % 2 ? '#4a4f57' : '#8b929b', { x: x + rnd(0.4), y: y + 0.3, z: z + rnd(0.4), vx: rnd(5), vy: 3 + Math.random() * 4, vz: rnd(5), sx: 0.16, sy: 0.16, sz: 0.16, spin: rnd(12), gravity: 11, life: 1 + Math.random() * 0.6 });
    } else if (kind === 1) for (let i = 0; i < 10; i++) this.glow.add('#ffffff', { x, y: y + 0.2, z, vx: rnd(7), vy: rnd(7), vz: rnd(7), sx: 0.3, sy: 0.3, sz: 0.3, grow: 2, life: 0.18 });
  }

  update(dt: number, now: number, smokes: readonly TijoFrameSmoke[]): void {
    this.solid.update(dt);
    this.glow.update(dt);
    this.smoke.visible = smokes.length > 0;
    if (!smokes.length) return;
    const list = smokes.slice(0, MAX_SMOKES);
    this.smoke.count = list.length * PUFFS;
    list.forEach(([, cx, cy, cz, left], n) => {
      const age = TIJO_SMOKE_TIME - left;
      const size = Math.min(1, Math.max(0.05, age / 0.7)) * Math.min(1, left / 1.2 + 0.02);
      this.puffs.forEach(([px, py, pz, k], i) => {
        const sway = Math.sin(now / 900 + i) * 0.06;
        const r = TIJO_SMOKE_RADIUS * size;
        dq.setFromAxisAngle(AXIS, i + now / 6000);
        v.set(cx / 100 + px * r + sway, Math.max(0.2, cy / 100 + py * r), cz / 100 + pz * r);
        this.smoke.setMatrixAt(n * PUFFS + i, m4.compose(v, dq, s.setScalar(k * size)));
      });
    });
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.solid.dispose();
    this.glow.dispose();
    this.smoke.geometry.dispose();
    (this.smoke.material as THREE.Material).dispose();
    this.smoke.dispose();
  }
}
