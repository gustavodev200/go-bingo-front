import type * as THREE from 'three';
import { Kit } from './kit';

const WOOD = 0x8a5a33;
const WOOD_DARK = 0x5d3b22;
const STONE = 0x8c9196;
const STEEL = 0xaab4bb;
const IRON = 0x565e66;
const ROPE = 0xc9a86a;
const BRASS = 0xc48b3a;
const RED = 0xb8402f;

/** Every held item points up (+y) with the grip at the origin; guns point to -z. */
const SCULPT: Record<string, (k: Kit) => void> = {
  shard: (k) => k.lump(0.075, STONE, { at: [0, 0.05, 0], scale: [0.8, 1.5, 0.6] }, 0.28, 0, 3),
  torch: (k) => k.tube(0.022, 0.018, 0.5, WOOD, { at: [0, 0.12, 0] }).tube(0.045, 0.035, 0.13, ROPE, { at: [0, 0.4, 0] }).lump(0.055, 0x2c2320, { at: [0, 0.48, 0] }),
  axe_stone: (k) => k.tube(0.018, 0.022, 0.6, WOOD, { at: [0, 0.18, 0] }).lump(0.1, STONE, { at: [0, 0.42, -0.07], scale: [0.4, 0.95, 1.2] }, 0.2, 1, 5).tube(0.032, 0.032, 0.09, ROPE, { at: [0, 0.41, 0] }),
  axe_metal: (k) =>
    k.tube(0.018, 0.024, 0.64, WOOD_DARK, { at: [0, 0.2, 0] }).box(0.035, 0.09, 0.12, IRON, { at: [0, 0.45, -0.02] }).add(wedge(0.03, 0.2, 0.12), STEEL, { at: [0, 0.45, -0.13] }).tube(0.026, 0.026, 0.14, RED, { at: [0, -0.02, 0] }),
  pick_stone: (k) => k.tube(0.018, 0.022, 0.6, WOOD, { at: [0, 0.18, 0] }).tube(0.0, 0.045, 0.24, STONE, { at: [0, 0.42, -0.14], rot: [-1.75, 0, 0] }, 5).tube(0.0, 0.04, 0.18, STONE, { at: [0, 0.42, 0.11], rot: [1.75, 0, 0] }, 5).tube(0.034, 0.034, 0.09, ROPE, { at: [0, 0.42, 0] }),
  pick_metal: (k) => k.tube(0.018, 0.024, 0.64, WOOD_DARK, { at: [0, 0.2, 0] }).tube(0.0, 0.034, 0.3, STEEL, { at: [0, 0.44, -0.17], rot: [-1.8, 0, 0] }, 4).tube(0.0, 0.034, 0.24, STEEL, { at: [0, 0.44, 0.14], rot: [1.8, 0, 0] }, 4).box(0.05, 0.06, 0.07, IRON, { at: [0, 0.46, 0] }).tube(0.026, 0.026, 0.14, 0x2f6f8f, { at: [0, -0.02, 0] }),
  hammer: (k) => k.tube(0.017, 0.022, 0.42, WOOD, { at: [0, 0.1, 0] }).tube(0.045, 0.045, 0.17, IRON, { at: [0, 0.31, 0], rot: [Math.PI / 2, 0, 0] }).tube(0.052, 0.052, 0.03, STEEL, { at: [0, 0.31, -0.09], rot: [Math.PI / 2, 0, 0] }),
  spear: (k) => k.tube(0.016, 0.02, 1.7, WOOD, { at: [0, 0.3, 0] }).tube(0.0, 0.035, 0.22, 0xd9c7a0, { at: [0, 1.24, 0] }, 5).tube(0.026, 0.026, 0.1, ROPE, { at: [0, 1.1, 0] }),
  sword: (k) => k.tube(0.019, 0.019, 0.16, ROPE, { at: [0, 0, 0] }).box(0.03, 0.03, 0.17, BRASS, { at: [0, 0.09, 0] }).box(0.012, 0.6, 0.062, STEEL, { at: [0, 0.4, 0] }, 0.1).tube(0.0, 0.031, 0.1, STEEL, { at: [0, 0.75, 0], scale: [0.25, 1, 1] }, 4).box(0.014, 0.42, 0.012, IRON, { at: [0, 0.33, 0] }),
  bow: (k) => {
    for (const s of [1, -1])
      k.tube(0.012, 0.018, 0.34, WOOD, { at: [0, s * 0.2, -0.02], rot: [s * 0.22, 0, 0] })
        .tube(0.009, 0.013, 0.3, WOOD_DARK, { at: [0, s * 0.49, 0.07], rot: [s * 0.55, 0, 0] })
        .tube(0.0025, 0.0025, 0.62, 0xe9dfc4, { at: [0, s * 0.31, 0.145] }, 4);
    k.tube(0.024, 0.024, 0.12, ROPE, { at: [0, 0, -0.045] });
  },
  revolver: (k) =>
    k.box(0.032, 0.12, 0.05, WOOD_DARK, { at: [0, -0.03, 0.03], rot: [0.35, 0, 0] }).box(0.034, 0.05, 0.15, IRON, { at: [0, 0.05, -0.03] }).tube(0.03, 0.03, 0.07, STEEL, { at: [0, 0.052, -0.05], rot: [Math.PI / 2, 0, 0] }, 6).tube(0.013, 0.013, 0.17, IRON, { at: [0, 0.068, -0.18], rot: [Math.PI / 2, 0, 0] }).box(0.008, 0.016, 0.012, BRASS, { at: [0, 0.088, -0.25] }),
  shotgun: (k) => {
    for (const s of [1, -1]) k.tube(0.015, 0.015, 0.62, IRON, { at: [s * 0.016, 0.07, -0.36], rot: [Math.PI / 2, 0, 0] });
    k.box(0.05, 0.06, 0.16, STEEL, { at: [0, 0.05, 0] }).box(0.045, 0.045, 0.24, WOOD, { at: [0, 0.035, -0.25] }).box(0.04, 0.09, 0.28, WOOD, { at: [0, 0.01, 0.2], rot: [0.16, 0, 0] });
  },
  rifle: (k) =>
    k
      .box(0.045, 0.075, 0.3, 0x3f5563, { at: [0, 0.055, -0.06] })
      .tube(0.012, 0.012, 0.34, IRON, { at: [0, 0.075, -0.37], rot: [Math.PI / 2, 0, 0] })
      .tube(0.022, 0.022, 0.2, WOOD, { at: [0, 0.07, -0.28], rot: [Math.PI / 2, 0, 0] })
      .tube(0.055, 0.055, 0.035, BRASS, { at: [0, -0.02, -0.12], rot: [0, 0, Math.PI / 2] }, 12)
      .box(0.03, 0.1, 0.045, WOOD_DARK, { at: [0, -0.02, 0.05], rot: [0.3, 0, 0] })
      .box(0.035, 0.08, 0.2, WOOD, { at: [0, 0.03, 0.2], rot: [0.12, 0, 0] })
      .tube(0.014, 0.014, 0.13, BRASS, { at: [0, 0.12, -0.05], rot: [Math.PI / 2, 0, 0] }),
  keg: (k) => k.lathe([[0.001, -0.14], [0.1, -0.14], [0.13, 0], [0.1, 0.14], [0.001, 0.14]], RED, { at: [0, 0.05, 0] }).tube(0.122, 0.122, 0.025, IRON, { at: [0, 0.11, 0] }, 10).tube(0.122, 0.122, 0.025, IRON, { at: [0, -0.01, 0] }, 10).tube(0.006, 0.006, 0.12, ROPE, { at: [0.02, 0.24, 0], rot: [0, 0, -0.3] }, 4),
  charge: (k) => k.box(0.2, 0.12, 0.08, 0x4d5f3a, { at: [0, 0.06, 0] }).box(0.21, 0.02, 0.09, ROPE, { at: [0, 0.06, 0] }).box(0.07, 0.05, 0.03, 0x1f2a30, { at: [0, 0.08, -0.05] }).ball(0.012, 0xff5030, { at: [0.05, 0.13, -0.04] }),
};

const GUNS = new Set(['revolver', 'shotgun', 'rifle']);
export const isGunModel = (id: string) => GUNS.has(id);

/** Wedge pointing to -z, for axe heads. */
function wedge(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new Kit().box(w, h, d, 0xffffff).build();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) < 0) p.setX(i, p.getX(i) * 0.08);
    else p.setY(i, p.getY(i) * 0.5);
  g.computeVertexNormals();
  return g;
}

const cache = new Map<string, THREE.BufferGeometry | null>();

/** Model of something in the hand; null for empty hands, a small sack for loose things. */
export function itemGeometry(id: string): THREE.BufferGeometry | null {
  if (!id) return null;
  let g = cache.get(id);
  if (g === undefined) {
    const k = new Kit();
    const sculpt = SCULPT[id];
    if (sculpt) sculpt(k);
    else k.lump(0.09, 0xb08d57, { at: [0, 0.05, 0], scale: [1, 1.1, 1] }, 0.1, 1, 2).tube(0.03, 0.045, 0.05, ROPE, { at: [0, 0.15, 0] });
    g = k.build();
    cache.set(id, g);
  }
  return g;
}
