import * as THREE from 'three';
import { MareFlag } from '@/contracts';
import { isGunModel, itemGeometry } from './items';
import { Kit, solidMaterial } from './kit';

interface Look {
  skin: number;
  shirt: number;
  pants: number;
  hair: number;
  accent: number;
}

/** Castaways: sun-bleached clothes, rolled trousers and rope belts. */
const LOOKS: readonly Look[] = [
  { skin: 0xc98d62, shirt: 0xe3d3a8, pants: 0x3f6275, hair: 0x2c1c14, accent: 0xd9683c },
  { skin: 0x8a5537, shirt: 0x3f8f84, pants: 0xb79a6a, hair: 0x15100e, accent: 0xf0c14b },
  { skin: 0xe2ae84, shirt: 0xb84f45, pants: 0x4c4a5c, hair: 0x7a4a24, accent: 0xe8e0cb },
  { skin: 0x6b4029, shirt: 0xe0a83e, pants: 0x3a5547, hair: 0x0f0c0b, accent: 0x5fc0c9 },
  { skin: 0xb77a50, shirt: 0x6a5b94, pants: 0xa28658, hair: 0x3a2418, accent: 0x9ad06b },
  { skin: 0xd79f77, shirt: 0x4f7a3f, pants: 0x6d4b36, hair: 0xb98a4a, accent: 0xe07a8c },
];
const ROPE = 0xc9a86a;
const LEATHER = 0x7b4b2a;
const COPPER = 0xb87440;
const STEEL = 0x8f9aa3;

type Outfit = '' | 'poncho' | 'leather' | 'suit' | 'plate_vest';
interface Parts {
  torso: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  upperArm: THREE.BufferGeometry;
  foreArm: THREE.BufferGeometry;
  thigh: THREE.BufferGeometry;
  shin: THREE.BufferGeometry;
}

const cache = new Map<string, Parts>();

function sculpt(look: Look, outfit: Outfit, hat: string): Parts {
  const suit = outfit === 'suit';
  const RUBBER = 0x4b6b66;
  const torso = new Kit();
  const body = suit ? RUBBER : outfit === 'leather' ? LEATHER : look.shirt;
  torso
    .lathe([[0.001, 0], [0.155, 0.01], [0.15, 0.14], [0.185, 0.36], [0.19, 0.46], [0.1, 0.54], [0.001, 0.55]], body, { scale: [1.08, 1, 0.68] }, 12)
    .tube(0.165, 0.165, 0.05, ROPE, { at: [0, 0.03, 0], scale: [1.08, 1, 0.72] }, 12)
    .tube(0.055, 0.065, 0.12, suit ? RUBBER : look.skin, { at: [0, 0.57, 0] });
  if (!outfit) torso.box(0.07, 0.17, 0.02, look.skin, { at: [0, 0.45, -0.122], rot: [0.12, 0, 0] }).box(0.05, 0.12, 0.035, look.accent, { at: [0.12, -0.02, -0.1], rot: [0, 0, 0.15] });
  if (outfit === 'poncho')
    torso.add(new THREE.ConeGeometry(0.44, 0.52, 4, 1, true).rotateY(Math.PI / 4), look.accent, { at: [0, 0.34, 0], scale: [1, 1, 0.72] }).add(new THREE.CylinderGeometry(0.4, 0.45, 0.045, 4, 1, true).rotateY(Math.PI / 4), 0xf2e6c8, { at: [0, 0.115, 0], scale: [1, 1, 0.72] }).tube(0.1, 0.13, 0.07, look.accent, { at: [0, 0.55, 0] });
  if (outfit === 'leather') torso.box(0.4, 0.05, 0.27, 0x4a2c18, { at: [0, 0.4, 0], rot: [0, 0, 0.55] }).box(0.13, 0.1, 0.17, 0x935d35, { at: [0.2, 0.47, 0], rot: [0, 0, -0.3] }).box(0.13, 0.1, 0.17, 0x935d35, { at: [-0.2, 0.47, 0], rot: [0, 0, 0.3] });
  if (outfit === 'plate_vest')
    torso.box(0.34, 0.3, 0.06, STEEL, { at: [0, 0.32, -0.12], rot: [0.06, 0, 0] }).box(0.34, 0.3, 0.05, 0x707b84, { at: [0, 0.32, 0.12] }).box(0.1, 0.13, 0.03, 0xd9683c, { at: [0.08, 0.37, -0.155] }).ball(0.1, STEEL, { at: [0.21, 0.47, 0], scale: [1, 0.7, 1] }).ball(0.1, STEEL, { at: [-0.21, 0.47, 0], scale: [1, 0.7, 1] });
  if (suit) torso.tube(0.15, 0.17, 0.08, COPPER, { at: [0, 0.53, 0] }, 12).box(0.18, 0.12, 0.05, 0x384c49, { at: [0, 0.24, -0.12] }).tube(0.07, 0.07, 0.34, COPPER, { at: [0, 0.3, 0.17] });

  const head = new Kit();
  if (suit) {
    // Old diving helmet: copper globe with round windows.
    head.ball(0.185, COPPER, { at: [0, 0.14, 0] }, 14);
    for (const [a, r] of [[0, 0.09], [1.35, 0.06], [-1.35, 0.06]] as const) {
      const at: [number, number, number] = [-Math.sin(a) * 0.155, 0.15, -Math.cos(a) * 0.155];
      head.tube(r + 0.02, r + 0.02, 0.05, 0x8a5228, { at, rot: [Math.PI / 2, 0, a] }, 12).tube(r, r, 0.062, 0x173038, { at, rot: [Math.PI / 2, 0, a] }, 12);
    }
    head.tube(0.03, 0.03, 0.05, 0x8a5228, { at: [0, 0.33, 0] });
  } else {
    head
      .ball(0.118, look.skin, { at: [0, 0.12, 0], scale: [0.92, 1.12, 1] }, 12, 0.1)
      .ball(0.08, look.skin, { at: [0, 0.055, -0.025], scale: [1, 0.8, 1] }, 8)
      .ball(0.021, look.skin, { at: [0, 0.11, -0.12], scale: [0.8, 1.2, 1] }, 6)
      .ball(0.024, look.skin, { at: [0.108, 0.115, 0], scale: [0.5, 1, 0.8] }, 6)
      .ball(0.024, look.skin, { at: [-0.108, 0.115, 0], scale: [0.5, 1, 0.8] }, 6)
      .ball(0.124, look.hair, { at: [0, 0.155, 0.02], scale: [0.96, 0.95, 1] }, 10);
    for (const s of [1, -1]) head.ball(0.019, 0xf6f1e6, { at: [s * 0.043, 0.135, -0.104], scale: [1, 0.8, 0.5] }, 6, 0).ball(0.01, 0x1b1410, { at: [s * 0.043, 0.135, -0.114] }, 5, 0).box(0.038, 0.009, 0.012, look.hair, { at: [s * 0.043, 0.163, -0.112], rot: [0, 0, s * -0.1] });
    head.box(0.045, 0.008, 0.01, 0x7a3d33, { at: [0, 0.062, -0.104] });
    if (hat === 'helmet') head.lathe([[0.15, 0], [0.158, 0.01], [0.14, 0.09], [0.08, 0.14], [0.001, 0.15]], STEEL, { at: [0, 0.16, 0] }, 12).box(0.025, 0.02, 0.2, 0x4c545b, { at: [0, 0.18, 0.22] });
    else head.tube(0.128, 0.13, 0.035, look.accent, { at: [0, 0.18, 0], scale: [0.95, 1, 1.02] }, 12).box(0.03, 0.12, 0.02, look.accent, { at: [0.03, 0.12, 0.13], rot: [0.25, 0, 0.2] });
  }

  const sleeve = suit ? RUBBER : outfit === 'leather' ? look.shirt : body;
  const hand = suit ? 0x2f4441 : look.skin;
  return {
    torso: torso.build(),
    head: head.build(),
    upperArm: new Kit().pill(0.052, 0.18, sleeve, { at: [0, -0.12, 0] }).build(),
    foreArm: new Kit()
      .pill(0.041, 0.17, suit ? RUBBER : look.skin, { at: [0, -0.11, 0] })
      .tube(0.05, 0.047, 0.05, suit ? COPPER : look.accent, { at: [0, -0.19, 0] })
      .ball(0.05, hand, { at: [0, -0.26, -0.005], scale: [0.75, 1.1, 1] })
      .pill(0.014, 0.04, hand, { at: [0.0, -0.25, -0.05], rot: [0.7, 0, 0] })
      .build(),
    thigh: new Kit().pill(0.078, 0.24, suit ? RUBBER : look.pants, { at: [0, -0.19, 0] }).build(),
    shin: new Kit()
      .pill(0.053, 0.26, suit ? RUBBER : look.skin, { at: [0, -0.2, 0] })
      .tube(0.075, 0.07, 0.13, suit ? RUBBER : look.pants, { at: [0, -0.05, 0] })
      .box(0.095, 0.055, 0.22, suit ? 0x6b5a3a : LEATHER, { at: [0, -0.405, -0.045] })
      .box(0.1, 0.02, 0.05, suit ? COPPER : ROPE, { at: [0, -0.37, -0.07] })
      .build(),
  };
}

function partsFor(variant: number, outfit: string, hat: string): Parts {
  const key = `${variant}|${outfit}|${hat}`;
  let p = cache.get(key);
  if (!p) cache.set(key, (p = sculpt(LOOKS[variant], outfit as Outfit, hat)));
  return p;
}

const HIP = 0.86;
const mesh = (g: THREE.BufferGeometry) => {
  const m = new THREE.Mesh(g, solidMaterial);
  m.castShadow = true;
  return m;
};

export interface Motion {
  /** Horizontal speed, m/s. */
  speed: number;
  flags: number;
  pitch: number;
}

/** A jointed person, animated by code. */
export class Person {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly torso: THREE.Mesh;
  private readonly head: THREE.Mesh;
  private readonly arms: { upper: THREE.Mesh; fore: THREE.Mesh }[] = [];
  private readonly legs: { thigh: THREE.Mesh; shin: THREE.Mesh }[] = [];
  private readonly held: THREE.Mesh;
  private heldId = '';
  private outfit = '';
  private hat = '';
  private phase = 0;
  private swingAt = -10;
  private crouch = 0;
  private lie = 0;

  constructor(private readonly variant: number) {
    const p = partsFor(variant, '', '');
    this.torso = mesh(p.torso);
    this.head = mesh(p.head);
    this.head.position.y = 0.6;
    this.torso.add(this.head);
    this.body.add(this.torso);
    for (const s of [1, -1]) {
      const upper = mesh(p.upperArm);
      upper.position.set(s * 0.235, 0.46, 0);
      const fore = mesh(p.foreArm);
      fore.position.y = -0.25;
      upper.add(fore);
      this.torso.add(upper);
      this.arms.push({ upper, fore });
      const thigh = mesh(p.thigh);
      thigh.position.set(s * 0.09, 0.02, 0);
      const shin = mesh(p.shin);
      shin.position.y = -0.41;
      thigh.add(shin);
      this.body.add(thigh);
      this.legs.push({ thigh, shin });
    }
    this.held = mesh(p.shin);
    this.held.visible = false;
    this.held.position.set(0, -0.27, -0.03);
    this.arms[0].fore.add(this.held);
    this.root.add(this.body);
  }

  static variantOf(pid: number): number {
    return pid % LOOKS.length;
  }

  wear(outfit: string, hat: string): void {
    if (outfit === this.outfit && hat === this.hat) return;
    this.outfit = outfit;
    this.hat = hat;
    const p = partsFor(this.variant, outfit, hat);
    this.torso.geometry = p.torso;
    this.head.geometry = p.head;
    for (const a of this.arms) {
      a.upper.geometry = p.upperArm;
      a.fore.geometry = p.foreArm;
    }
    for (const l of this.legs) {
      l.thigh.geometry = p.thigh;
      l.shin.geometry = p.shin;
    }
  }

  hold(id: string): void {
    if (id === this.heldId) return;
    this.heldId = id;
    const g = itemGeometry(id);
    this.held.visible = !!g;
    if (g) this.held.geometry = g;
    // Tools stick out forward from the fist, guns keep level with the forearm.
    this.held.rotation.set(isGunModel(id) ? -Math.PI / 2 : id === 'bow' ? 0 : -1.35, 0, 0);
  }

  swing(now: number): void {
    this.swingAt = now;
  }

  animate(m: Motion, now: number, dt: number): void {
    const swim = (m.flags & MareFlag.SWIM) > 0;
    const air = (m.flags & MareFlag.AIR) > 0;
    const sleeping = (m.flags & MareFlag.SLEEP) > 0;
    const ease = Math.min(1, dt * 10);
    this.crouch += ((m.flags & MareFlag.CROUCH ? 1 : 0) - this.crouch) * ease;
    this.lie += ((sleeping ? 1 : swim ? 0.72 : 0) - this.lie) * ease;
    this.phase += m.speed * dt * (m.speed > 4.8 ? 1.75 : 2.15);
    const stride = Math.min(1, m.speed / 4) * (air ? 0.3 : 1);
    const reach = m.speed > 4.8 ? 0.95 : 0.62;
    const c = this.crouch;

    this.body.position.y = HIP - c * 0.36 + Math.abs(Math.cos(this.phase)) * 0.05 * stride + Math.sin(now * 1.8) * 0.004 - this.lie * (sleeping ? 0.72 : -0.25);
    this.body.rotation.x = -this.lie * (Math.PI / 2) * (sleeping ? -1 : 1);
    this.torso.rotation.set(-(0.05 + stride * 0.1 + c * 0.45), Math.sin(this.phase) * 0.12 * stride, 0);
    this.head.rotation.x = THREE.MathUtils.clamp(m.pitch, -0.9, 0.9) * 0.75 + c * 0.35 + (swim ? 0.8 : 0);

    this.legs.forEach((l, i) => {
      const s = Math.sin(this.phase + i * Math.PI);
      l.thigh.rotation.x = s * reach * stride + c * 1.15 + (air ? 0.35 - i * 0.5 : 0);
      l.shin.rotation.x = -Math.max(0, Math.cos(this.phase + i * Math.PI)) * reach * 1.35 * stride - c * 1.75 - (air ? 0.5 : 0);
    });

    const [right, left] = this.arms;
    const gait = Math.sin(this.phase) * reach * 0.8 * stride;
    const armed = this.heldId !== '';
    const gun = isGunModel(this.heldId);
    if (swim) {
      right.upper.rotation.set(2.2 + Math.sin(now * 4) * 0.9, 0, 0.3);
      left.upper.rotation.set(2.2 - Math.sin(now * 4) * 0.9, 0, -0.3);
    } else if (gun || this.heldId === 'bow') {
      right.upper.rotation.set(1.25 + m.pitch * 0.8, 0, -0.1);
      right.fore.rotation.x = 0.28;
      left.upper.rotation.set(1.3 + m.pitch * 0.8, 0, this.heldId === 'bow' ? 0.35 : 0.55);
      left.fore.rotation.x = this.heldId === 'bow' ? 1.1 : 0.3;
    } else {
      right.upper.rotation.set((armed ? 0.35 : 0) - gait * (armed ? 0.5 : 1), 0, 0.09);
      right.fore.rotation.x = armed ? 0.85 : 0.25 + stride * 0.6;
      left.upper.rotation.set(gait, 0, -0.09);
      left.fore.rotation.x = 0.25 + stride * 0.6;
    }
    const t = (now - this.swingAt) / 0.42;
    if (t >= 0 && t < 1 && !gun) {
      const k = t < 0.35 ? t / 0.35 : 1 - (t - 0.35) / 0.65;
      right.upper.rotation.x = 0.4 + (t < 0.35 ? 2.1 * k : 2.1 * k * k);
      right.fore.rotation.x = 0.9 - 0.6 * (1 - k);
      this.torso.rotation.y += (t < 0.35 ? -0.35 : 0.3) * k;
    }
  }
}
