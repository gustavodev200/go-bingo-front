import * as THREE from 'three';
import {
  mareDoorPart,
  marePieceParts,
  mareToWorld,
  type MareCrate,
  type MareDeployKind,
  type MareFrame,
  type MareMat,
  type MarePart,
  type MarePieceKind,
  type MarePieceSpot,
  type MarePieceState,
  type MarePlace,
} from '@/contracts';
import { glowMaterial, Kit, solidMaterial } from './kit';
import { Person } from './people';
import { SurfaceBatch, type Surface } from './surfaces';

// ---------------------------------------------------------------------------
// Places of the island
// ---------------------------------------------------------------------------

const MATS: Record<Exclude<MareMat, 'glow'>, [Surface, number]> = {
  concrete: ['concrete', 0xb5b2a6],
  rust: ['sheet', 0xa8623e],
  brick: ['brick', 0xb8694c],
  wood: ['plank', 0xa97b4e],
  steel: ['sheet', 0x6f8a92],
  roof: ['tile', 0xb5573c],
  white: ['paint', 0xe9e2cf],
  red: ['sheet', 0xb8402f],
};

export function buildPlace(p: MarePlace): THREE.Group {
  const batch = new SurfaceBatch();
  const glow = new Kit();
  let lit = false;
  for (const s of p.solids) {
    if (s.mat === 'glow') {
      glow.tube(s.w / 2, s.w / 2, s.h, 0xffd98a, { at: [s.x, s.y + s.h / 2, s.z] }, 14, 0);
      lit = true;
      continue;
    }
    const [surface, hex] = MATS[s.mat];
    if (s.shape === 'cyl') {
      batch.cylinder(surface, hex, s);
      if (s.h > 3) batch.cylinder('plate', 0x5c5a52, { ...s, y: s.y + s.h - 0.3, h: 0.35, w: s.w + 0.35 });
    } else if (s.shape === 'ramp') batch.ramp(surface, hex, s);
    else {
      batch.box(surface, hex, s);
      // Tall walls get a footing and a cornice, so they do not read as bare boxes.
      if (s.h > 2.2 && Math.min(s.w, s.d) < 1.6 && Math.max(s.w, s.d) > 2.4) {
        batch.box('concrete', 0x8d897c, { ...s, h: 0.35, w: s.w + 0.1, d: s.d + 0.1 });
        batch.box(surface, 0x6d675c, { ...s, y: s.y + s.h - 0.22, h: 0.22, w: s.w + 0.12, d: s.d + 0.12 });
      }
    }
  }
  const group = batch.build();
  if (lit) group.add(new THREE.Mesh(glow.build(), glowMaterial));
  if (p.trader) {
    const person = new Person(1);
    person.wear('poncho', '');
    person.root.position.set(p.trader.x, p.trader.y, p.trader.z);
    person.root.rotation.y = p.trader.yaw + Math.PI;
    person.animate({ speed: 0, flags: 0, pitch: 0 }, 0, 0.016);
    const goods = new Kit()
      .lump(0.2, 0xc98d4a, { at: [-1.5, 0.2, -1.5] }, 0.1, 1, 3)
      .tube(0.16, 0.13, 0.3, 0x3f8f84, { at: [-0.9, 0.15, -1.6] })
      .box(0.5, 0.2, 0.3, 0xb8402f, { at: [0.8, 0.1, -1.6], rot: [0, 0.3, 0] })
      .ball(0.13, 0x7a9a3c, { at: [1.4, 0.13, -1.55] })
      .ball(0.12, 0xe0a83e, { at: [1.15, 0.13, -1.7] });
    const table = new THREE.Mesh(goods.build(), solidMaterial);
    table.position.set(p.trader.x, p.y + 1, p.trader.z);
    table.rotation.y = p.yaw;
    group.add(person.root, table);
  }
  return group;
}

const crateCache = new Map<number, THREE.BufferGeometry>();
export function crateMesh(c: MareCrate): THREE.Mesh {
  let g = crateCache.get(c.tier);
  if (!g) {
    const [body, band] = ([[0xa9733f, 0x5d3b22], [0x3f7f8a, 0xc48b3a], [0x474f5c, 0xffb347]] as const)[c.tier - 1];
    const k = new Kit().box(0.95, 0.55, 0.62, body, { at: [0, 0.29, 0] }, 0.35).box(1, 0.12, 0.67, band, { at: [0, 0.6, 0] });
    for (const x of [-0.36, 0.36]) k.box(0.09, 0.62, 0.69, band, { at: [x, 0.31, 0] });
    k.box(0.14, 0.16, 0.06, 0xe8dcc0, { at: [0, 0.48, 0.33] });
    if (c.tier === 3) k.ball(0.06, 0xff5030, { at: [0.36, 0.7, 0] }, 8, 0).tube(0.02, 0.02, 0.35, 0x9aa3a8, { at: [-0.36, 0.8, 0] });
    crateCache.set(c.tier, (g = k.build()));
  }
  const m = new THREE.Mesh(g, solidMaterial);
  m.position.set(c.x, c.y, c.z);
  m.rotation.y = c.yaw;
  m.castShadow = true;
  return m;
}

let bagGeometry: THREE.BufferGeometry | undefined;
let balloon: THREE.BufferGeometry | undefined;
export function bagMesh(kind: 'body' | 'drop' | 'supply'): THREE.Object3D {
  if (kind === 'supply') {
    balloon ??= new Kit()
      .box(1.2, 0.8, 1.2, 0x3f7f8a, { at: [0, 0.4, 0] })
      .box(1.26, 0.12, 1.26, 0xc48b3a, { at: [0, 0.8, 0] })
      .ball(1.5, 0xe8743c, { at: [0, 5.2, 0], scale: [1, 1.15, 1] }, 14, 0.3)
      .tube(1.52, 1.5, 0.35, 0xf6e6c6, { at: [0, 5.2, 0] }, 14)
      .tube(0.02, 0.02, 3.4, 0xc9a86a, { at: [0.55, 2.4, 0.3], rot: [0, 0, 0.08] }, 4)
      .tube(0.02, 0.02, 3.4, 0xc9a86a, { at: [-0.55, 2.4, -0.3], rot: [0, 0, -0.08] }, 4)
      .build();
    return new THREE.Mesh(balloon, solidMaterial);
  }
  bagGeometry ??= new Kit()
    .lump(0.34, 0x8a6a42, { at: [0, 0.22, 0], scale: [1.1, 0.8, 0.9] }, 0.1, 1, 4)
    .tube(0.06, 0.13, 0.16, 0xc9a86a, { at: [0, 0.5, 0] })
    .box(0.5, 0.05, 0.04, 0x4a2c18, { at: [0, 0.27, 0.29] })
    .build();
  const m = new THREE.Mesh(bagGeometry, solidMaterial);
  if (kind === 'body') m.scale.setScalar(1.35);
  return m;
}

// ---------------------------------------------------------------------------
// Player bases
// ---------------------------------------------------------------------------

const TIERS: readonly { surface: Surface; hex: number; trim: Surface; trimHex: number }[] = [
  { surface: 'plank', hex: 0xbb8a58, trim: 'plank', trimHex: 0x7c5432 },
  { surface: 'stone', hex: 0xb3ab9a, trim: 'concrete', trimHex: 0x7f796c },
  { surface: 'sheet', hex: 0x8fa3a6, trim: 'plate', trimHex: 0xa8623e },
  { surface: 'plate', hex: 0x4d6672, trim: 'plate', trimHex: 0xc48b3a },
];

function addPart(batch: SurfaceBatch, f: MareFrame, part: MarePart, surface: Surface, hex: number) {
  const at = mareToWorld(f, part.x, part.z);
  batch.box(surface, hex, { ...part, ...at, y: f.y + part.y, yaw: f.yaw + part.yaw });
}

function addPiece(batch: SurfaceBatch, f: MareFrame, spot: MarePieceSpot, tier: number, worn = 1) {
  const look = TIERS[tier];
  const hex = new THREE.Color(look.hex).multiplyScalar(0.55 + 0.45 * worn).getHex();
  const parts = marePieceParts(spot);
  for (const part of parts) {
    if (part.ramp) {
      const at = mareToWorld(f, part.x, part.z);
      const slab = { ...part, ...at, y: f.y + part.y, yaw: f.yaw + part.yaw };
      if (spot.kind === 'stairs') batch.steps(look.surface, hex, slab);
      else batch.ramp(look.surface, hex, slab);
    } else addPart(batch, f, part, look.surface, hex);
  }
  const { i, j, l, e, kind } = spot;
  const trim = (part: MarePart) => addPart(batch, f, part, look.trim, look.trimHex);
  if (kind === 'foundation') {
    for (const [x, z, w, d] of [[0, 1.44, 3, 0.14], [0, -1.44, 3, 0.14], [1.44, 0, 0.14, 2.8], [-1.44, 0, 0.14, 2.8]]) trim({ x: i * 3 + x, y: -0.3, z: j * 3 + z, w, h: 0.302, d, yaw: 0 });
    return;
  }
  if (kind === 'floor') {
    for (const z of [-0.9, 0.9]) trim({ x: i * 3, y: l * 3 - 0.32, z: j * 3 + z, w: 2.98, h: 0.13, d: 0.16, yaw: 0 });
    return;
  }
  if (kind === 'stairs' || kind === 'ramp') return;
  const along = (a: number, y: number, w: number, h: number) => {
    const at = e === 0 ? { x: i * 3 + a, z: j * 3 - 1.5 } : { x: i * 3 - 1.5, z: j * 3 + a };
    trim({ ...at, y: l * 3 + y, w, h, d: 0.27, yaw: e === 0 ? 0 : Math.PI / 2 });
  };
  const tall = kind === 'half' ? 1.1 : 2.8;
  along(-1.42, 0, 0.16, tall);
  along(1.42, 0, 0.16, tall);
  along(0, tall - 0.14, 2.7, 0.14);
  if (kind === 'doorway') {
    along(-0.65, 0, 0.1, 2.3);
    along(0.65, 0, 0.1, 2.3);
    along(0, 2.25, 1.4, 0.1);
  }
  if (kind === 'window') {
    along(0, 1.0, 1.5, 0.1);
    along(0, 2, 1.5, 0.1);
    along(0, 1.05, 0.07, 1);
  }
}

/** One group with every piece of a base, doors included. */
export function buildBase(f: MareFrame, pieces: readonly MarePieceState[], maxHp: (tier: number) => number): THREE.Group {
  const batch = new SurfaceBatch();
  for (const p of pieces) {
    const spot = { kind: p.k, i: p.i, j: p.j, l: p.l, e: p.e };
    addPiece(batch, f, spot, p.tier, p.hp / maxHp(p.tier));
    if (!p.door) continue;
    const [model, , open] = p.door;
    const leaf = mareDoorPart(spot, !!open);
    addPart(batch, f, leaf, model ? 'plate' : 'plank', model ? 0x7f9298 : 0x9a5f38);
    for (const y of [0.35, 1.75]) addPart(batch, f, { ...leaf, y: leaf.y + y, h: 0.12, d: 0.14 }, 'plate', model ? 0xc48b3a : 0x4c545b);
    // Latch, close to the free edge.
    const side = Math.cos(leaf.yaw);
    addPart(batch, f, { ...leaf, x: leaf.x + side * 0.45, z: leaf.z - Math.sin(leaf.yaw) * 0.45, y: leaf.y + 1, w: 0.1, h: 0.18, d: 0.2 }, 'plate', 0xe0c070);
  }
  return batch.build();
}

const ghostMaterial = new THREE.MeshBasicMaterial({ color: 0x63e6be, transparent: true, opacity: 0.42, depthWrite: false });

export function paintGhost(ok: boolean): void {
  ghostMaterial.color.setHex(ok ? 0x63e6be : 0xff6b5e);
}

export function ghostPiece(f: MareFrame, spot: MarePieceSpot): THREE.Group {
  const batch = new SurfaceBatch();
  addPiece(batch, f, spot, 0);
  const g = batch.build(false);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = ghostMaterial;
  });
  return g;
}

export function ghostDeploy(kind: MareDeployKind): THREE.Mesh {
  return new THREE.Mesh(deployGeometry(kind), ghostMaterial);
}

export const PIECE_FACES: Record<MarePieceKind, number> = { foundation: 1, floor: 1, wall: 2, doorway: 2, window: 2, half: 2, stairs: 4, ramp: 4 };

// ---------------------------------------------------------------------------
// Deployables (front looks at +z)
// ---------------------------------------------------------------------------

const W = 0x9a6a40;
const WD = 0x6a4527;
const IRON = 0x5b646b;
const BRASS = 0xc48b3a;
const CLOTH = 0xd9c79c;

function table(k: Kit, w: number, d: number, h: number, top = W) {
  k.box(w, 0.09, d, top, { at: [0, h, 0] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.1, h, 0.1, WD, { at: [x * (w / 2 - 0.09), h / 2, z * (d / 2 - 0.09)] });
  return k.box(w - 0.2, 0.06, d - 0.2, WD, { at: [0, h * 0.3, 0] });
}

const DEPLOY: Record<MareDeployKind, (k: Kit) => void> = {
  campfire: (k) => {
    for (let i = 0; i < 9; i++) k.lump(0.13, 0x8a8781, { at: [Math.cos(i * 0.7) * 0.42, 0.07, Math.sin(i * 0.7) * 0.42] }, 0.25, 0, i);
    for (let i = 0; i < 4; i++) k.tube(0.05, 0.06, 0.62, WD, { at: [Math.cos(i * 1.57) * 0.12, 0.2, Math.sin(i * 1.57) * 0.12], rot: [Math.sin(i * 1.57) * -0.75, 0, Math.cos(i * 1.57) * 0.75] }, 6);
    k.tube(0.3, 0.34, 0.04, 0x2a2522, { at: [0, 0.03, 0] }, 10);
  },
  furnace: (k) => {
    k.lathe([[0.001, 0], [0.62, 0], [0.64, 0.5], [0.5, 1.05], [0.24, 1.35], [0.22, 1.7], [0.13, 1.7], [0.13, 1.4]], 0xa56848, {}, 12, 0.35);
    k.tube(0.66, 0.68, 0.18, 0x7d7a72, { at: [0, 0.09, 0] }, 12).tube(0.3, 0.3, 0.2, 0x2a1a14, { at: [0, 0.48, 0.52], rot: [1.45, 0, 0] }, 12).tube(0.26, 0.26, 0.06, IRON, { at: [0, 1.62, 0] }, 12);
    for (let i = 0; i < 7; i++) k.lump(0.1, 0x8a8781, { at: [Math.cos(i * 0.52) * 0.34, 0.48 + Math.sin(i * 0.52) * 0.34, 0.6] }, 0.2, 0, i);
  },
  chest: (k) => {
    k.box(0.96, 0.4, 0.66, W, { at: [0, 0.22, 0] }).add(new THREE.CylinderGeometry(0.33, 0.33, 0.96, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), 0xb07c4b, { at: [0, 0.4, 0], scale: [1, 0.62, 1], rot: [0, 0, 0] });
    for (const x of [-0.36, 0.36]) k.box(0.07, 0.42, 0.7, IRON, { at: [x, 0.21, 0] });
    k.box(0.13, 0.15, 0.05, BRASS, { at: [0, 0.38, 0.34] });
  },
  bigchest: (k) => {
    k.box(1.78, 0.68, 0.84, W, { at: [0, 0.38, 0] }).box(1.84, 0.14, 0.9, WD, { at: [0, 0.79, 0] });
    for (const x of [-0.8, -0.27, 0.27, 0.8]) k.box(0.09, 0.8, 0.9, IRON, { at: [x, 0.42, 0] });
    for (const x of [-0.52, 0.52]) k.box(0.14, 0.16, 0.05, BRASS, { at: [x, 0.62, 0.45] });
  },
  cabinet: (k) => {
    k.box(1.18, 1.8, 0.6, 0x3f7f78, { at: [0, 0.92, 0] }).box(1.26, 0.1, 0.7, WD, { at: [0, 1.85, 0] }).box(1.24, 0.12, 0.68, WD, { at: [0, 0.06, 0] });
    for (const x of [-0.29, 0.29]) k.box(0.52, 1.5, 0.05, 0x55998f, { at: [x, 0.95, 0.31] }).box(0.05, 0.2, 0.06, BRASS, { at: [x * 0.25, 0.95, 0.35] });
    k.box(0.3, 0.05, 0.04, 0xf0e4c8, { at: [-0.29, 1.35, 0.35], rot: [0, 0, 0.7] }).box(0.3, 0.05, 0.04, 0xf0e4c8, { at: [-0.29, 1.35, 0.35], rot: [0, 0, -0.7] });
  },
  bench1: (k) => {
    table(k, 1.95, 0.95, 0.88);
    k.box(0.2, 0.18, 0.14, IRON, { at: [-0.7, 1.0, 0.2] }).box(0.3, 0.05, 0.1, IRON, { at: [-0.7, 1.1, 0.2] }).box(0.55, 0.02, 0.35, CLOTH, { at: [0.25, 0.94, 0.05], rot: [0, 0.3, 0] }).tube(0.02, 0.02, 0.35, W, { at: [0.75, 0.96, 0], rot: [1.57, 0, 0.4] }).box(0.16, 0.07, 0.07, IRON, { at: [0.69, 0.97, -0.17] }).tube(0.09, 0.08, 0.16, 0xb8402f, { at: [0.7, 1, -0.3] });
  },
  bench2: (k) => {
    table(k, 2.15, 1.15, 0.9, IRON);
    k.box(0.5, 0.1, 0.5, IRON, { at: [0.55, 0.98, -0.1] });
    for (const x of [0.36, 0.74]) k.tube(0.035, 0.035, 0.5, 0x9aa3a8, { at: [x, 1.2, -0.1] });
    k.box(0.52, 0.12, 0.34, 0xb8402f, { at: [0.55, 1.28, -0.1] }).tube(0.22, 0.22, 0.05, BRASS, { at: [-0.65, 1.12, -0.15], rot: [1.57, 0, 0] }, 14).box(0.3, 0.26, 0.2, IRON, { at: [-0.65, 1.0, -0.32] }).box(0.4, 0.05, 0.3, 0x9aa3a8, { at: [-0.15, 0.96, 0.25] });
  },
  bench3: (k) => {
    table(k, 2.35, 1.25, 0.92, 0x3f5563);
    k.box(2.3, 0.62, 0.12, 0x2f434f, { at: [0, 1.28, -0.52] });
    for (let i = 0; i < 5; i++) k.tube(0.09, 0.09, 0.05, 0xf0e4c8, { at: [-0.9 + i * 0.28, 1.4, -0.45], rot: [1.57, 0, 0] }, 12).ball(0.03, i % 2 ? 0xffb347 : 0x63e6be, { at: [-0.9 + i * 0.28, 1.15, -0.45] }, 6, 0);
    k.box(0.6, 0.42, 0.08, 0x9fe3d6, { at: [0.75, 1.3, -0.45] }, 0).tube(0.02, 0.02, 0.5, BRASS, { at: [0.2, 1.2, 0.2], rot: [0.5, 0, 0.3] }).ball(0.07, 0xffd98a, { at: [0.28, 1.44, 0.1] }, 8, 0).box(0.35, 0.04, 0.25, 0x3c8c5a, { at: [-0.4, 0.98, 0.25] });
  },
  study: (k) => {
    table(k, 1.35, 0.95, 0.82);
    k.box(0.36, 0.03, 0.28, 0xf6eeda, { at: [0.3, 0.88, 0.12], rot: [0, -0.2, 0] }).tube(0.1, 0.13, 0.04, BRASS, { at: [-0.35, 0.88, 0] }).tube(0.018, 0.018, 0.34, BRASS, { at: [-0.35, 1.05, -0.05] }).tube(0.05, 0.035, 0.18, IRON, { at: [-0.35, 1.15, 0.05], rot: [0.5, 0, 0] }).lump(0.08, 0x7ef0e2, { at: [0.45, 0.94, -0.25] }, 0.3, 0, 2, 0);
  },
  bed: (k) => {
    k.box(0.96, 0.07, 1.95, 0xc9b27a, { at: [0, 0.05, 0] });
    for (let i = 0; i < 7; i++) k.box(0.98, 0.02, 0.09, i % 2 ? 0xb84f45 : 0x3f8f84, { at: [0, 0.092, -0.85 + i * 0.28] });
    k.pill(0.13, 0.5, CLOTH, { at: [0, 0.17, -0.78], rot: [0, 0, 1.57] });
  },
  planter: (k) => {
    k.box(2.4, 0.3, 2.4, 0x4d3524, { at: [0, 0.2, 0] });
    for (const [x, z, w, d] of [[0, 1.24, 2.6, 0.12], [0, -1.24, 2.6, 0.12], [1.24, 0, 0.12, 2.4], [-1.24, 0, 0.12, 2.4]]) k.box(w, 0.45, d, W, { at: [x, 0.225, z] });
    for (const x of [-0.8, 0, 0.8]) k.box(0.3, 0.08, 2.2, 0x5f432e, { at: [x, 0.37, 0] });
  },
  rain: (k) => {
    for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) k.tube(0.05, 0.05, 1.5, W, { at: [x, 0.75, z] }, 6);
    k.add(new THREE.ConeGeometry(0.95, 0.5, 4, 1, true).rotateX(Math.PI).rotateY(Math.PI / 4), CLOTH, { at: [0, 1.36, 0] }).lathe([[0.001, 0], [0.3, 0], [0.36, 0.35], [0.3, 0.72], [0.24, 0.72]], 0x3f7f8a, { at: [0, 0.05, 0] }, 12).tube(0.37, 0.37, 0.05, BRASS, { at: [0, 0.4, 0] }, 12);
  },
  palisade: (k) => {
    for (let i = 0; i < 9; i++) {
      const h = 3.4 + ((i * 7) % 3) * 0.13;
      k.tube(0.17, 0.19, h, i % 2 ? W : 0x87592f, { at: [-1.42 + i * 0.355, h / 2 - 0.6, 0] }, 7, 0.3).tube(0, 0.17, 0.35, 0xc79b67, { at: [-1.42 + i * 0.355, h - 0.43, 0] }, 7);
    }
    for (const y of [0.7, 2.1]) k.box(3.2, 0.14, 0.1, WD, { at: [0, y, 0.2] });
  },
  gate: (k) => {
    for (const x of [-1.6, 1.6]) k.tube(0.2, 0.23, 4, WD, { at: [x, 1.4, 0] }, 8, 0.3).tube(0.24, 0.24, 0.1, BRASS, { at: [x, 2.6, 0] }, 8);
    k.box(3.7, 0.22, 0.3, WD, { at: [0, 3.3, 0] });
  },
};

const deployCache = new Map<string, THREE.BufferGeometry>();
export function deployGeometry(kind: MareDeployKind): THREE.BufferGeometry {
  let g = deployCache.get(kind);
  if (!g) {
    const k = new Kit();
    DEPLOY[kind](k);
    deployCache.set(kind, (g = k.build()));
  }
  return g;
}

/** Two leaves of the log gate, hinged on the posts. */
export function gateLeaf(): THREE.BufferGeometry {
  let g = deployCache.get('leaf');
  if (!g) {
    const k = new Kit();
    for (let i = 0; i < 5; i++) k.box(0.27, 2.75, 0.13, i % 2 ? W : 0x87592f, { at: [0.15 + i * 0.28, 1.45, 0] }, 0.3);
    for (const y of [0.6, 2.2]) k.box(1.4, 0.15, 0.2, IRON, { at: [0.7, y, 0] });
    deployCache.set('leaf', (g = k.build()));
  }
  return g;
}

/** Crop on the planter, from sprout (0) to ripe (1). */
export function cropGeometry(crop: string, ripe: boolean): THREE.BufferGeometry {
  const key = `${crop}${ripe}`;
  let g = deployCache.get(key);
  if (!g) {
    const k = new Kit();
    for (let i = 0; i < 9; i++) {
      const x = ((i % 3) - 1) * 0.8;
      const z = (Math.floor(i / 3) - 1) * 0.75;
      k.tube(0.02, 0.035, 0.6, crop === 'seed_cotton' ? 0x7a6a3a : 0x9a4a3a, { at: [x, 0.3, z] }, 5);
      for (let l = 0; l < 5; l++) k.add(new THREE.ConeGeometry(0.09, 0.42, 3).scale(1, 1, 0.3).translate(0, 0.2, 0).rotateX(1.05).rotateY(l * 1.26 + i).translate(x, 0.45 + (l % 2) * 0.12, z), l % 2 ? 0x5f9a3c : 0x4c8433, {}, 0.2);
      if (ripe) k.ball(0.09, crop === 'seed_cotton' ? 0xfaf6ea : 0xa8693c, { at: [x + 0.08, crop === 'seed_cotton' ? 0.68 : 0.06, z] }, 6);
    }
    deployCache.set(key, (g = k.build()));
  }
  return g;
}
