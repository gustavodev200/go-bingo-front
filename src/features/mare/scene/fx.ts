import * as THREE from 'three';
import { itemGeometry } from './items';
import { Kit, solidMaterial } from './kit';

const MAX = 260;
const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const color = new THREE.Color();
const forward = new THREE.Vector3(0, 0, -1);

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  full: number;
  size: number;
  gravity: number;
  color: number;
}
interface Tracer {
  mesh: THREE.Mesh;
  life: number;
}
interface Arrow {
  mesh: THREE.Mesh;
  v: THREE.Vector3;
  life: number;
}
interface Fuse {
  mesh: THREE.Mesh;
  at: number;
}

let arrowGeometry: THREE.BufferGeometry | undefined;

/** Short-lived things: chips, sparks, smoke, tracers, arrows in flight and burning fuses. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly bits: Bit[] = [];
  private readonly mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(), MAX);
  private readonly tracers: Tracer[] = [];
  private readonly arrows: Arrow[] = [];
  private readonly fuses: Fuse[] = [];
  private readonly tracerMaterial = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.75, depthWrite: false });
  private readonly tracerGeometry = new THREE.BoxGeometry(0.02, 0.02, 1);

  constructor(private readonly ground: (x: number, z: number) => number) {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, color);
    this.group.add(this.mesh);
  }

  burst(x: number, y: number, z: number, colors: number[], count: number, o: { speed?: number; size?: number; life?: number; gravity?: number; up?: number } = {}): void {
    const { speed = 2.5, size = 0.045, life = 0.6, gravity = 9, up = 1 } = o;
    for (let i = 0; i < count && this.bits.length < MAX; i++) {
      const a = Math.random() * 6.28;
      const s = speed * (0.4 + Math.random() * 0.6);
      const full = life * (0.6 + Math.random() * 0.6);
      this.bits.push({ x, y, z, vx: Math.cos(a) * s, vy: (Math.random() + 0.2) * s * up, vz: Math.sin(a) * s, life: full, full, size: size * (0.6 + Math.random() * 0.9), gravity, color: colors[i % colors.length] });
    }
  }

  tracer(from: THREE.Vector3, to: THREE.Vector3): void {
    const len = from.distanceTo(to);
    if (len < 1) return;
    const m = new THREE.Mesh(this.tracerGeometry, this.tracerMaterial);
    m.position.lerpVectors(from, to, 0.5);
    m.scale.z = len;
    m.lookAt(to);
    this.group.add(m);
    this.tracers.push({ mesh: m, life: 0.07 });
  }

  arrow(from: readonly [number, number, number], v: readonly [number, number, number]): void {
    arrowGeometry ??= new Kit()
      .tube(0.01, 0.01, 0.75, 0x8a5a33, { rot: [Math.PI / 2, 0, 0] }, 5)
      .tube(0, 0.03, 0.1, 0x8c9196, { at: [0, 0, -0.42], rot: [-Math.PI / 2, 0, 0] }, 4)
      .box(0.09, 0.005, 0.12, 0xe8dcc0, { at: [0, 0, 0.32] })
      .box(0.005, 0.09, 0.12, 0xb8402f, { at: [0, 0, 0.32] })
      .build();
    const mesh = new THREE.Mesh(arrowGeometry, solidMaterial);
    mesh.position.set(...from);
    this.group.add(mesh);
    this.arrows.push({ mesh, v: new THREE.Vector3(...v), life: 6 });
  }

  fuse(x: number, y: number, z: number, seconds: number, item: string, now: number): void {
    const mesh = new THREE.Mesh(itemGeometry(item)!, solidMaterial);
    mesh.position.set(x, y - 0.1, z);
    mesh.scale.setScalar(1.5);
    this.group.add(mesh);
    this.fuses.push({ mesh, at: now + seconds });
  }

  boom(x: number, y: number, z: number): void {
    this.burst(x, y, z, [0xffe9a8, 0xffb347, 0xff6a2c], 50, { speed: 11, size: 0.28, life: 0.5, gravity: 2 });
    this.burst(x, y + 0.5, z, [0x55504a, 0x77716a, 0x3a3632], 36, { speed: 4, size: 0.5, life: 1.8, gravity: -1.2 });
  }

  update(now: number, dt: number, blocked: (x: number, y: number, z: number) => boolean): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.bits[i] = this.bits[this.bits.length - 1];
        this.bits.pop();
        continue;
      }
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
    }
    this.bits.forEach((b, i) => {
      const s = b.size * Math.min(1, (b.life / b.full) * 1.6);
      this.mesh.setMatrixAt(i, matrix.compose(position.set(b.x, b.y, b.z), quaternion.identity(), scale.setScalar(s)));
      this.mesh.setColorAt(i, color.setHex(b.color));
    });
    this.mesh.count = this.bits.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    for (let i = this.tracers.length - 1; i >= 0; i--)
      if ((this.tracers[i].life -= dt) <= 0) {
        this.tracers[i].mesh.removeFromParent();
        this.tracers.splice(i, 1);
      }
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const a = this.arrows[i];
      a.life -= dt;
      if (a.life <= 0) {
        a.mesh.removeFromParent();
        this.arrows.splice(i, 1);
        continue;
      }
      const speed = a.v.length();
      if (!speed) continue;
      a.mesh.quaternion.setFromUnitVectors(forward, position.copy(a.v).divideScalar(speed));
      // Small sub-steps so a fast arrow does not cross a wall between frames.
      for (let k = 0; k < 3 && a.v.lengthSq() > 0; k++) {
        a.mesh.position.addScaledVector(a.v, dt / 3);
        const { x, y, z } = a.mesh.position;
        if (y < this.ground(x, z) || blocked(x, y, z)) {
          a.v.set(0, 0, 0);
          a.life = Math.min(a.life, 4);
        }
      }
      if (a.v.lengthSq() > 0) a.v.y -= 9.8 * dt;
    }
    for (let i = this.fuses.length - 1; i >= 0; i--) {
      const f = this.fuses[i];
      if (Math.random() < dt * 40) this.burst(f.mesh.position.x, f.mesh.position.y + 0.45, f.mesh.position.z, [0xffd98a, 0xff8a3c], 2, { speed: 1.2, size: 0.025, life: 0.3 });
      if (now > f.at) {
        f.mesh.removeFromParent();
        this.fuses.splice(i, 1);
      }
    }
  }
}
