import * as THREE from 'three';
import type { MareCreatureKind } from '@/contracts';
import { glowMaterial, Kit, solidMaterial } from './kit';

interface Rig {
  body: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  headAt: [number, number, number];
  leg: THREE.BufferGeometry;
  /** Where each leg hangs from. */
  legs: [number, number, number][];
  tail?: THREE.BufferGeometry;
  tailAt?: [number, number, number];
  glow?: THREE.BufferGeometry;
  /** Steps per metre. */
  gait: number;
}

const DARK = 0x1d1613;
const four = (x: number, y: number, front: number, back: number): Rig['legs'] => [
  [x, y, front],
  [-x, y, front],
  [x, y, back],
  [-x, y, back],
];
const eyes = (k: Kit, x: number, y: number, z: number, r = 0.018, hex = DARK) => {
  for (const s of [1, -1]) k.ball(r, hex, { at: [s * x, y, z] }, 6, 0);
  return k;
};

/** Heads look to -z and are pivoted at the neck. */
const RIGS: Record<MareCreatureKind, () => Rig> = {
  galinha: () => {
    const head = new Kit().ball(0.055, 0xf3ead8, { at: [0, 0.12, -0.02] }).tube(0.035, 0.06, 0.14, 0xf3ead8, { at: [0, 0.05, 0] }).tube(0, 0.022, 0.05, 0xe6a02e, { at: [0, 0.115, -0.09], rot: [-1.57, 0, 0] }, 5).box(0.012, 0.05, 0.07, 0xcf3a2c, { at: [0, 0.185, -0.02] }).ball(0.018, 0xcf3a2c, { at: [0, 0.075, -0.075] }, 6);
    return {
      body: new Kit().ball(0.15, 0xe9dcc2, { scale: [0.85, 0.85, 1.2] }).ball(0.1, 0xb9854f, { at: [0.09, 0.02, 0.03], scale: [0.4, 0.7, 1.2] }).ball(0.1, 0xb9854f, { at: [-0.09, 0.02, 0.03], scale: [0.4, 0.7, 1.2] }).build(),
      head: eyes(head, 0.045, 0.13, -0.045, 0.01).build(),
      headAt: [0, 0.08, -0.13],
      leg: new Kit().tube(0.01, 0.01, 0.16, 0xe6a02e, { at: [0, -0.08, 0] }, 5).box(0.05, 0.01, 0.07, 0xe6a02e, { at: [0, -0.16, -0.015] }).build(),
      legs: [
        [0.05, -0.1, 0],
        [-0.05, -0.1, 0],
      ],
      tail: new Kit().box(0.03, 0.16, 0.1, 0x6b3f22, { at: [0, 0.06, 0.05], rot: [0.6, 0, 0] }).build(),
      tailAt: [0, 0.05, 0.14],
      gait: 7,
    };
  },
  veado: () => {
    const FUR = 0xa8683a;
    const head = new Kit().pill(0.075, 0.34, FUR, { at: [0, 0.17, -0.06], rot: [-0.45, 0, 0] }).ball(0.09, FUR, { at: [0, 0.39, -0.17], scale: [0.85, 0.9, 1.2] }).tube(0.035, 0.06, 0.16, 0xc79263, { at: [0, 0.36, -0.29], rot: [-1.5, 0, 0] }).ball(0.022, DARK, { at: [0, 0.37, -0.37] }, 6);
    for (const s of [1, -1])
      head.ball(0.06, 0xc79263, { at: [s * 0.1, 0.45, -0.1], scale: [1, 0.45, 0.3], rot: [0, 0, s * 0.5] }, 6).tube(0.007, 0.014, 0.22, 0xe0cfae, { at: [s * 0.075, 0.55, -0.13], rot: [0.2, 0, -s * 0.45] }, 5).tube(0.004, 0.009, 0.1, 0xe0cfae, { at: [s * 0.12, 0.6, -0.17], rot: [-0.8, 0, -s * 0.2] }, 5);
    return {
      body: new Kit().pill(0.19, 0.55, FUR, { rot: [Math.PI / 2, 0, 0], scale: [0.85, 1, 1] }).pill(0.13, 0.45, 0xe2c79e, { at: [0, -0.08, 0], rot: [Math.PI / 2, 0, 0] }).build(),
      head: eyes(head, 0.072, 0.42, -0.21).build(),
      headAt: [0, 0.08, -0.38],
      leg: new Kit().pill(0.04, 0.3, FUR, { at: [0, -0.18, 0] }).tube(0.02, 0.025, 0.36, 0x7e4c2a, { at: [0, -0.52, 0] }).box(0.05, 0.05, 0.07, DARK, { at: [0, -0.7, -0.01] }).build(),
      legs: four(0.1, -0.08, -0.3, 0.3),
      tail: new Kit().ball(0.05, 0xf4ecdc, { scale: [0.7, 1.3, 0.6] }).build(),
      tailAt: [0, 0.07, 0.47],
      gait: 1.6,
    };
  },
  javali: () => {
    const FUR = 0x4d3a30;
    const head = new Kit().ball(0.17, FUR, { at: [0, 0, -0.1], scale: [0.85, 0.95, 1.2] }).tube(0.065, 0.11, 0.24, 0x67503f, { at: [0, -0.06, -0.33], rot: [-1.45, 0, 0] }).tube(0.068, 0.068, 0.025, 0xa87a68, { at: [0, -0.05, -0.45], rot: [1.57, 0, 0] });
    for (const s of [1, -1]) head.tube(0, 0.017, 0.12, 0xf0e4c8, { at: [s * 0.085, -0.05, -0.38], rot: [-0.3, 0, -s * 0.4] }, 5).tube(0, 0.05, 0.12, 0x35271f, { at: [s * 0.11, 0.16, -0.02], rot: [0.2, 0, -s * 0.35] }, 4);
    return {
      body: new Kit().pill(0.25, 0.42, FUR, { rot: [Math.PI / 2, 0, 0], scale: [0.85, 1, 1.02] }).box(0.05, 0.12, 0.7, 0x2b1f19, { at: [0, 0.24, -0.02] }).build(),
      head: eyes(head, 0.11, 0.05, -0.23, 0.018, 0xd98b2e).build(),
      headAt: [0, 0.05, -0.38],
      leg: new Kit().pill(0.06, 0.14, FUR, { at: [0, -0.1, 0] }).tube(0.032, 0.036, 0.22, 0x2b1f19, { at: [0, -0.3, 0] }).build(),
      legs: four(0.13, -0.1, -0.25, 0.27),
      tail: new Kit().tube(0.008, 0.014, 0.2, 0x2b1f19, { at: [0, -0.08, 0.03], rot: [-0.4, 0, 0] }, 5).build(),
      tailAt: [0, 0.1, 0.45],
      gait: 2.3,
    };
  },
  lobo: () => {
    const FUR = 0xc7682f;
    const head = new Kit().pill(0.085, 0.16, FUR, { at: [0, 0.08, -0.04], rot: [-0.7, 0, 0] }).ball(0.1, FUR, { at: [0, 0.19, -0.14], scale: [0.95, 0.9, 1.1] }).tube(0.028, 0.055, 0.19, 0x3a241a, { at: [0, 0.165, -0.29], rot: [-1.5, 0, 0] }).ball(0.022, DARK, { at: [0, 0.17, -0.385] }, 6).box(0.06, 0.2, 0.1, 0x2a1a14, { at: [0, 0.12, 0.06], rot: [-0.7, 0, 0] });
    for (const s of [1, -1]) head.tube(0, 0.055, 0.2, FUR, { at: [s * 0.075, 0.33, -0.09], rot: [0.1, 0, -s * 0.2] }, 4).tube(0, 0.035, 0.14, 0xf0d9b8, { at: [s * 0.075, 0.325, -0.115], rot: [0.1, 0, -s * 0.2] }, 4);
    return {
      body: new Kit().pill(0.155, 0.5, FUR, { rot: [Math.PI / 2, 0, 0], scale: [0.85, 1, 1.05] }).pill(0.1, 0.35, 0xe8b98a, { at: [0, -0.07, 0], rot: [Math.PI / 2, 0, 0] }).build(),
      head: eyes(head, 0.055, 0.215, -0.215, 0.014, 0xf5c542).build(),
      headAt: [0, 0.06, -0.33],
      // The maned wolf's trademark: very long black stockings.
      leg: new Kit().pill(0.042, 0.2, FUR, { at: [0, -0.13, 0] }).tube(0.022, 0.028, 0.42, 0x211713, { at: [0, -0.46, 0] }).box(0.05, 0.035, 0.09, 0x211713, { at: [0, -0.67, -0.02] }).build(),
      legs: four(0.085, -0.07, -0.26, 0.28),
      tail: new Kit().pill(0.055, 0.26, FUR, { at: [0, -0.14, 0.09], rot: [-0.5, 0, 0] }).ball(0.055, 0xf4ecdc, { at: [0, -0.3, 0.17] }).build(),
      tailAt: [0, 0.05, 0.38],
      gait: 1.7,
    };
  },
  onca: () => {
    const FUR = 0xdc9a3e;
    const SPOT = 0x3a2416;
    const body = new Kit().pill(0.21, 0.66, FUR, { rot: [Math.PI / 2, 0, 0], scale: [0.88, 1, 0.95] }).pill(0.14, 0.5, 0xf6e6c6, { at: [0, -0.1, 0], rot: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 22; i++) {
      const a = ((i * 137.5) % 180) * (Math.PI / 180) - Math.PI / 2;
      const z = -0.44 + (i / 21) * 0.88;
      const r = Math.abs(z) > 0.33 ? 0.165 : 0.205;
      body.ball(0.034, SPOT, { at: [Math.sin(a) * r * 0.88, Math.cos(a) * r * 0.95, z], scale: [1, 1, 1.2] }, 5, 0);
    }
    const head = new Kit().ball(0.15, FUR, { at: [0, 0.03, -0.1], scale: [0.95, 0.9, 1.05] }).ball(0.075, 0xf6e6c6, { at: [0, -0.025, -0.225], scale: [1.1, 0.8, 0.9] }).ball(0.022, 0x7a3b34, { at: [0, 0.01, -0.29], scale: [1.3, 0.8, 0.7] }, 6);
    for (const s of [1, -1]) head.ball(0.045, FUR, { at: [s * 0.1, 0.15, -0.07], scale: [1, 1, 0.5] }, 6).ball(0.02, SPOT, { at: [s * 0.07, 0.12, -0.18] }, 5, 0).tube(0, 0.008, 0.04, 0xffffff, { at: [s * 0.03, -0.075, -0.265], rot: [Math.PI, 0, 0] }, 4);
    return {
      body: body.build(),
      head: eyes(head, 0.06, 0.055, -0.225, 0.017, 0xb8e04a).build(),
      headAt: [0, 0.09, -0.45],
      leg: new Kit().pill(0.068, 0.2, FUR, { at: [0, -0.12, 0] }).pill(0.045, 0.16, FUR, { at: [0, -0.36, 0] }).ball(0.062, FUR, { at: [0, -0.48, -0.025], scale: [1, 0.55, 1.25] }).ball(0.022, SPOT, { at: [0.055, -0.15, 0] }, 5, 0).build(),
      legs: four(0.12, -0.05, -0.33, 0.35),
      tail: new Kit().pill(0.028, 0.5, FUR, { at: [0, -0.18, 0.2], rot: [-0.85, 0, 0] }).ball(0.034, SPOT, { at: [0, -0.38, 0.42] }, 6).build(),
      tailAt: [0, 0.07, 0.5],
      gait: 1.7,
    };
  },
  sentinela: () => {
    // Lighthouse automaton: a lamp for a head, a brass drum for a chest and barnacles all over.
    const BRASS = 0x9c7338;
    const TEAL = 0x2f5a5e;
    const body = new Kit()
      .lathe([[0.001, -0.25], [0.12, -0.25], [0.24, -0.05], [0.26, 0.25], [0.17, 0.42], [0.001, 0.44]], TEAL, {}, 10)
      .tube(0.265, 0.265, 0.045, BRASS, { at: [0, 0.2, 0] }, 10)
      .tube(0.2, 0.2, 0.045, BRASS, { at: [0, -0.12, 0] }, 10)
      .tube(0.075, 0.075, 0.04, 0xe8dcc0, { at: [0, 0.06, -0.225], rot: [1.45, 0, 0] }, 12)
      .box(0.01, 0.055, 0.012, 0xb8402f, { at: [0.012, 0.07, -0.25], rot: [0.1, 0, -0.5] })
      .tube(0.05, 0.05, 0.42, BRASS, { at: [0.13, 0.25, 0.2] })
      .tube(0.05, 0.05, 0.3, BRASS, { at: [-0.13, 0.2, 0.2] })
      .pill(0.05, 0.4, TEAL, { at: [-0.32, 0.05, -0.05], rot: [0.3, 0, -0.12] })
      .pill(0.055, 0.2, TEAL, { at: [0.33, 0.18, -0.02], rot: [0.5, 0, 0.1] })
      .tube(0.045, 0.06, 0.5, 0x5b6266, { at: [0.34, 0.08, -0.32], rot: [-1.5, 0, 0] })
      .tube(0.07, 0.05, 0.09, BRASS, { at: [0.34, 0.095, -0.58], rot: [-1.5, 0, 0] });
    for (let i = 0; i < 9; i++) body.lump(0.035, 0xd9d2bf, { at: [Math.cos(i * 2.4) * 0.22, -0.1 + ((i * 0.13) % 0.45), Math.sin(i * 2.4) * 0.22] }, 0.3, 0, i);
    return {
      body: body.build(),
      head: new Kit().tube(0.1, 0.13, 0.05, BRASS, { at: [0, 0.03, 0] }, 8).tube(0.135, 0.135, 0.03, BRASS, { at: [0, 0.29, 0] }, 8).tube(0.0, 0.17, 0.13, TEAL, { at: [0, 0.37, 0] }, 8).ball(0.025, BRASS, { at: [0, 0.45, 0] }, 6)
        .tube(0.008, 0.008, 0.24, BRASS, { at: [0.11, 0.17, 0] }, 4).tube(0.008, 0.008, 0.24, BRASS, { at: [-0.11, 0.17, 0] }, 4).tube(0.008, 0.008, 0.24, BRASS, { at: [0, 0.17, 0.11] }, 4).build(),
      headAt: [0, 0.45, 0],
      glow: new Kit().tube(0.085, 0.085, 0.22, 0xffcf6b, { at: [0, 0.17, 0] }, 8, 0).build(),
      leg: new Kit().tube(0.045, 0.035, 0.45, BRASS, { at: [0, -0.22, 0] }).ball(0.055, TEAL, { at: [0, -0.45, 0] }, 8).tube(0.032, 0.045, 0.42, 0x5b6266, { at: [0, -0.66, 0] }).box(0.14, 0.06, 0.26, TEAL, { at: [0, -0.88, -0.04] }).build(),
      legs: [
        [0.13, -0.2, 0],
        [-0.13, -0.2, 0],
      ],
      gait: 2,
    };
  },
};

const HEIGHT: Record<MareCreatureKind, number> = { galinha: 0.27, veado: 0.8, javali: 0.52, lobo: 0.76, onca: 0.56, sentinela: 1.11 };
const cache = new Map<MareCreatureKind, Rig>();

/** An animal or automaton, animated by code. */
export class Beast {
  readonly root = new THREE.Group();
  private readonly body: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly legs: THREE.Mesh[];
  private readonly tail?: THREE.Mesh;
  private readonly rig: Rig;
  private phase = Math.random() * 6;

  constructor(readonly kind: MareCreatureKind) {
    let rig = cache.get(kind);
    if (!rig) cache.set(kind, (rig = RIGS[kind]()));
    this.rig = rig;
    const mesh = (g: THREE.BufferGeometry, at: [number, number, number]) => {
      const m = new THREE.Mesh(g, solidMaterial);
      m.castShadow = true;
      m.position.set(...at);
      return m;
    };
    this.body = mesh(rig.body, [0, HEIGHT[kind], 0]);
    this.head = mesh(rig.head, rig.headAt);
    if (rig.glow) this.head.add(new THREE.Mesh(rig.glow, glowMaterial));
    this.legs = rig.legs.map((at) => mesh(rig.leg, at));
    if (rig.tail && rig.tailAt) this.tail = mesh(rig.tail, rig.tailAt);
    this.body.add(this.head, ...this.legs, ...(this.tail ? [this.tail] : []));
    this.root.add(this.body);
  }

  animate(state: number, speed: number, now: number, dt: number): void {
    this.phase += speed * dt * this.rig.gait * 1.6;
    const stride = Math.min(1, speed / 2);
    const swing = 0.35 + Math.min(0.5, speed * 0.07);
    const biped = this.legs.length === 2;
    this.legs.forEach((leg, i) => {
      // Trot: diagonal pairs move together.
      const offset = biped ? i * Math.PI : i === 0 || i === 3 ? 0 : Math.PI;
      leg.rotation.x = Math.sin(this.phase + offset) * swing * stride;
    });
    this.body.position.y = HEIGHT[this.kind] + Math.abs(Math.sin(this.phase)) * 0.04 * stride + Math.sin(now * 2) * 0.004;
    this.body.rotation.x = state === 2 ? Math.sin(this.phase) * 0.06 : 0;
    const grazing = state === 0 && !biped && Math.sin(now * 0.35 + this.phase) > 0.35;
    const target = state === 3 ? -0.35 + Math.sin(now * 14) * 0.35 : grazing ? -0.75 : 0;
    this.head.rotation.x += (target - this.head.rotation.x) * Math.min(1, dt * 6);
    this.head.rotation.y = state === 0 ? Math.sin(now * 0.7 + this.phase) * 0.35 : 0;
    if (this.kind === 'galinha') this.head.position.z = this.rig.headAt[2] + Math.sin(this.phase * 2) * 0.03 * stride;
    if (this.tail) this.tail.rotation.y = Math.sin(now * 3 + this.phase) * 0.3;
  }
}
