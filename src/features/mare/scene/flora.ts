import * as THREE from 'three';
import { MARE_NODES, mareHash, type MareMap, type MareNode, type MareNodeKind } from '@/contracts';
import { Kit, solidMaterial } from './kit';

const BARK = 0x6b4a30;

const SCULPT: Record<MareNodeKind, () => THREE.BufferGeometry> = {
  tree: () => {
    const k = new Kit().tube(0.24, 0.42, 4.2, BARK, { at: [0, 1.9, 0] }, 7, 0.4);
    for (let i = 0; i < 4; i++) k.tube(0.04, 0.2, 0.9, BARK, { at: [Math.cos(i * 1.7) * 0.38, 0.1, Math.sin(i * 1.7) * 0.38], rot: [Math.sin(i * 1.7) * -0.6, 0, Math.cos(i * 1.7) * 0.6] }, 5);
    k.tube(0.08, 0.16, 1.9, BARK, { at: [0.6, 4, 0.1], rot: [0, 0, -0.8] }, 5).tube(0.08, 0.15, 1.7, BARK, { at: [-0.55, 4.1, -0.2], rot: [-0.2, 0, 0.8] }, 5);
    return k
      .lump(1.75, 0x3f7a2c, { at: [0, 5.6, 0], scale: [1.15, 0.8, 1.15] }, 0.16, 1, 1, 0.55)
      .lump(1.25, 0x4f8f34, { at: [1.45, 4.9, 0.3], scale: [1, 0.75, 1] }, 0.18, 1, 2, 0.55)
      .lump(1.2, 0x376c28, { at: [-1.35, 5, -0.4], scale: [1, 0.75, 1.1] }, 0.18, 1, 3, 0.55)
      .lump(1.0, 0x5c9c3b, { at: [0.2, 5.1, 1.35], scale: [1, 0.7, 1] }, 0.18, 1, 4, 0.55)
      .build();
  },
  pine: () => {
    // Araucária: bare trunk and a candelabra crown.
    const k = new Kit().tube(0.17, 0.36, 7.4, 0x5a4334, { at: [0, 3.6, 0] }, 7, 0.4);
    for (let ring = 0; ring < 2; ring++)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + ring * 0.5;
        const r = ring ? 1.15 : 1.8;
        const y = 6.5 + ring * 0.95;
        k.tube(0.04, 0.07, r * 1.1, 0x5a4334, { at: [Math.cos(a) * r * 0.5, y + 0.1, Math.sin(a) * r * 0.5], rot: [Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25] }, 4).lump(0.62, ring ? 0x3d7046 : 0x2f5d3c, { at: [Math.cos(a) * r, y + 0.42, Math.sin(a) * r], scale: [1.15, 0.55, 1.15] }, 0.2, 0, i + ring * 7, 0.5);
      }
    return k.lump(0.75, 0x47804f, { at: [0, 8.2, 0], scale: [1.1, 0.6, 1.1] }, 0.2, 0, 9, 0.5).build();
  },
  palm: () => {
    const k = new Kit();
    for (let i = 0; i < 6; i++) k.tube(0.13 - i * 0.008, 0.17 - i * 0.01, 1.05, i % 2 ? 0x8b6d4a : 0x7d6040, { at: [Math.pow(i / 5, 2) * 0.75, 0.45 + i * 0.95, 0], rot: [0, 0, -0.05 - i * 0.05] }, 7, 0.3);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const green = i % 2 ? 0x5f9a3c : 0x4c8433;
      const leaf = (len: number, r: number, y: number, tilt: number) => {
        const g = new THREE.BoxGeometry(0.42, 0.03, len, 1, 1, 1);
        const p = g.attributes.position;
        for (let v = 0; v < p.count; v++) if (p.getZ(v) > 0) p.setX(v, p.getX(v) * 0.35);
        k.add(g.rotateX(tilt).translate(0, y, r).rotateY(a).translate(0.85, 5.75, 0), green, {}, 0.3);
      };
      leaf(1.2, 0.6, 0.12, -0.2);
      leaf(1.35, 1.65, -0.18, 0.75);
    }
    for (let i = 0; i < 4; i++) k.ball(0.13, 0x6d8a36, { at: [0.85 + Math.cos(i * 1.6) * 0.18, 5.55, Math.sin(i * 1.6) * 0.18] }, 6);
    return k.build();
  },
  cactus: () => {
    const k = new Kit();
    const arm = (x: number, z: number, y: number, h: number, r: number) => k.pill(r, h, 0x5d8a52, { at: [x, y + h / 2, z] }, 0.35);
    arm(0, 0, 0, 2.5, 0.23);
    k.pill(0.13, 0.4, 0x5d8a52, { at: [0.38, 1.05, 0], rot: [0, 0, 1.3] }).pill(0.12, 0.35, 0x5d8a52, { at: [-0.34, 1.45, 0.05], rot: [0, 0, -1.3] });
    arm(0.62, 0, 1.1, 1.05, 0.14);
    arm(-0.56, 0.06, 1.5, 0.8, 0.13);
    return k.ball(0.09, 0xf2ead8, { at: [0.62, 2.35, 0] }, 6).ball(0.08, 0xd6456a, { at: [-0.56, 2.48, 0.06] }, 6).ball(0.09, 0xf2ead8, { at: [0, 2.8, 0.05] }, 6).build();
  },
  rock: () => boulder(0x8f8f8b),
  iron: () => boulder(0x7d756f, 0xc8693a, 0xe08c52),
  brim: () => boulder(0x86826f, 0xe4c93f, 0xf4e27a),
  sisal: () => {
    const k = new Kit();
    for (let i = 0; i < 14; i++) {
      const tilt = 0.25 + (i % 3) * 0.33;
      const g = new THREE.ConeGeometry(0.075, 1.15, 3).scale(1, 1, 0.4).translate(0, 0.55, 0).rotateX(tilt).rotateY(i * 2.4);
      k.add(g, i % 2 ? 0x7da583 : 0x93b98f, {}, 0.45);
    }
    return k.build();
  },
  pitanga: () => {
    const k = new Kit().tube(0.04, 0.07, 0.5, BARK, { at: [0, 0.2, 0] }, 5).lump(0.6, 0x4b7f38, { at: [0, 0.75, 0], scale: [1.1, 0.8, 1.1] }, 0.2, 1, 6, 0.5).lump(0.4, 0x5b9543, { at: [0.35, 0.55, 0.2] }, 0.2, 0, 7, 0.5);
    for (let i = 0; i < 10; i++) k.ball(0.055, 0xe0392b, { at: [Math.cos(i * 2.4) * 0.6, 0.5 + ((i * 0.17) % 0.55), Math.sin(i * 2.4) * 0.6] }, 5, 0.1);
    return k.build();
  },
};

function boulder(stone: number, vein?: number, spark?: number): THREE.BufferGeometry {
  const k = new Kit().lump(1.05, stone, { at: [0, 0.45, 0], scale: [1.05, 0.95, 1] }, 0.22, 1, 11, 0.4).lump(0.6, stone, { at: [0.75, 0.15, 0.35] }, 0.25, 1, 12, 0.4).lump(0.45, stone, { at: [-0.7, 0.05, -0.45] }, 0.25, 0, 13, 0.4);
  if (vein !== undefined && spark !== undefined)
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const y = 0.35 + ((i * 0.23) % 0.85);
      const r = Math.sqrt(Math.max(0.1, 1.15 - (y - 0.45) ** 2 * 1.2)) * 0.97;
      k.lump(0.2, i % 3 ? vein : spark, { at: [Math.cos(a) * r, y, Math.sin(a) * r], scale: [1, 0.8, 1] }, 0.35, 0, i, 0.1);
    }
  return k.build();
}

const MAX: Record<MareNodeKind, number> = { tree: 420, pine: 260, palm: 160, cactus: 160, rock: 160, iron: 120, brim: 100, sisal: 220, pitanga: 120 };
const matrix = new THREE.Matrix4();
const q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const v = new THREE.Vector3();
const size = new THREE.Vector3();

interface Falling {
  mesh: THREE.Mesh;
  yaw: number;
  t: number;
  tree: boolean;
}

/** Trees, rocks and bushes near the camera plus loose grass; everything is instanced. */
export class Flora {
  readonly group = new THREE.Group();
  private readonly meshes = new Map<MareNodeKind, THREE.InstancedMesh>();
  private readonly byId = new Map<number, MareNode>();
  private readonly grass: THREE.InstancedMesh;
  private readonly falling: Falling[] = [];
  private x = Infinity;
  private z = Infinity;
  private gx = Infinity;
  private gz = Infinity;
  private dirty = true;
  private readonly shake = new Map<number, number>();
  range = 160;
  grassRange = 26;

  constructor(
    private readonly map: MareMap,
    private readonly gone: ReadonlySet<number>,
  ) {
    for (const n of map.nodes) this.byId.set(n.id, n);
    for (const kind of Object.keys(MARE_NODES) as MareNodeKind[]) {
      const mesh = new THREE.InstancedMesh(SCULPT[kind](), solidMaterial, MAX[kind]);
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.count = 0;
      this.meshes.set(kind, mesh);
      this.group.add(mesh);
    }
    const blades = new Kit();
    for (let i = 0; i < 7; i++) blades.add(new THREE.ConeGeometry(0.035, 0.42 + (i % 3) * 0.12, 3).translate(0, 0.2, 0).rotateX(0.18 + (i % 3) * 0.14).rotateY(i * 2.4).translate(Math.cos(i * 2) * 0.12, 0, Math.sin(i * 2) * 0.12), 0xffffff, {}, 0.5);
    this.grass = new THREE.InstancedMesh(blades.build(), solidMaterial, 1400);
    this.grass.frustumCulled = false;
    this.grass.count = 0;
    this.grass.setColorAt(0, new THREE.Color());
    this.group.add(this.grass);
  }

  refresh(): void {
    this.dirty = true;
  }

  /** A blow makes the node tremble. */
  hit(id: number, now: number): void {
    this.shake.set(id, now);
    this.dirty = true;
  }

  fall(id: number, yaw: number): void {
    const n = this.byId.get(id);
    if (!n) return;
    const { tool } = MARE_NODES[n.kind];
    if (tool === 'hand') return;
    const mesh = new THREE.Mesh(this.meshes.get(n.kind)!.geometry, solidMaterial);
    mesh.position.set(n.x, n.y, n.z);
    mesh.scale.setScalar(n.s);
    this.group.add(mesh);
    this.falling.push({ mesh, yaw, t: 0, tree: tool === 'wood' });
  }

  update(x: number, z: number, now: number, dt: number): void {
    if (this.dirty || this.shake.size || Math.hypot(x - this.x, z - this.z) > 8) this.gather(x, z, now);
    if (Math.hypot(x - this.gx, z - this.gz) > 3) this.sow(x, z);
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i];
      f.t += dt;
      if (f.tree) {
        const tilt = Math.min(Math.PI / 2, f.t * f.t * 1.4);
        // Falls away from whoever cut it.
        v.set(-Math.cos(f.yaw), 0, Math.sin(f.yaw));
        f.mesh.quaternion.setFromAxisAngle(v, tilt);
        if (f.t > 2.2) f.mesh.position.y -= dt * 0.9;
      } else f.mesh.scale.multiplyScalar(Math.max(0, 1 - dt * 5));
      if (f.t > (f.tree ? 4 : 0.7)) {
        f.mesh.removeFromParent();
        this.falling.splice(i, 1);
      }
    }
  }

  private gather(x: number, z: number, now: number): void {
    this.x = x;
    this.z = z;
    this.dirty = false;
    for (const m of this.meshes.values()) m.count = 0;
    const r2 = this.range * this.range;
    const small = Math.min(r2, 75 * 75);
    for (const n of this.map.nodes) {
      const d2 = (n.x - x) ** 2 + (n.z - z) ** 2;
      if (d2 > (MARE_NODES[n.kind].tool === 'wood' ? r2 : MARE_NODES[n.kind].tool === 'rock' ? r2 * 0.6 : small) || this.gone.has(n.id)) continue;
      const mesh = this.meshes.get(n.kind)!;
      if (mesh.count >= MAX[n.kind]) continue;
      q.setFromAxisAngle(UP, n.yaw);
      let s = n.s;
      const hitAt = this.shake.get(n.id);
      if (hitAt !== undefined) {
        const t = now - hitAt;
        if (t > 0.3) this.shake.delete(n.id);
        else s *= 1 + Math.sin(t * 60) * 0.025 * (1 - t / 0.3);
      }
      mesh.setMatrixAt(mesh.count++, matrix.compose(v.set(n.x, n.y, n.z), q, size.setScalar(s)));
    }
    for (const m of this.meshes.values()) m.instanceMatrix.needsUpdate = true;
  }

  private sow(x: number, z: number): void {
    this.gx = x;
    this.gz = z;
    const step = 1.5;
    const r = this.grassRange;
    const tint = new THREE.Color();
    let n = 0;
    for (let j = Math.floor((z - r) / step); j <= (z + r) / step; j++)
      for (let i = Math.floor((x - r) / step); i <= (x + r) / step && n < 1400; i++) {
        const roll = mareHash(i, j, 77);
        if (roll > 0.72) continue;
        const px = (i + mareHash(i, j, 78)) * step;
        const pz = (j + mareHash(i, j, 79)) * step;
        const d = Math.hypot(px - x, pz - z);
        if (d > r) continue;
        const h = this.map.height(px, pz);
        const biome = this.map.biome(px, pz);
        if (biome === 'praia' || h < this.map.water(px, pz) + 0.8 || (biome === 'sertao' && roll > 0.14) || (biome === 'serra' && roll > 0.25) || this.map.placeAt(px, pz, -4)) continue;
        // Shrinks at the edge instead of popping in.
        const s = (0.6 + mareHash(i, j, 80) * 0.7) * Math.min(1, (r - d) / 6);
        q.setFromAxisAngle(UP, roll * 40);
        this.grass.setMatrixAt(n, matrix.compose(v.set(px, h - 0.03, pz), q, size.setScalar(s)));
        const k = mareHash(i, j, 81);
        this.grass.setColorAt(n, biome === 'sertao' ? tint.setRGB(0.62 + k * 0.12, 0.5, 0.24) : tint.setRGB(0.26 + k * 0.18, 0.46 + k * 0.12, 0.13));
        n++;
      }
    this.grass.count = n;
    this.grass.instanceMatrix.needsUpdate = true;
    if (this.grass.instanceColor) this.grass.instanceColor.needsUpdate = true;
  }
}
