import * as THREE from 'three';
import { isGunModel, itemGeometry } from './items';
import { glowMaterial, Kit, solidMaterial } from './kit';

interface Mood {
  now: number;
  dt: number;
  bob: number;
  pace: number;
  light: number;
  swim: boolean;
  hidden: boolean;
  yaw: number;
  pitch: number;
  sun: THREE.Color;
}

const SKIN = 0xb77a50;

/** The player's own hands, drawn over the world with their own camera. */
export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
  private readonly rig = new THREE.Group();
  private readonly right = new THREE.Group();
  private readonly left: THREE.Mesh;
  private readonly item = new THREE.Mesh(new THREE.BufferGeometry(), solidMaterial);
  private readonly sun = new THREE.DirectionalLight(0xffffff, 1.6);
  private readonly hemi = new THREE.HemisphereLight(0xffffff, 0x9a8a70, 1.2);
  private readonly flame: THREE.Mesh;
  private held = '';
  private swingAt = -10;
  private swingFor = 0.6;
  private kickBy = 0;
  private stowed = 0;
  private reloadAt = -10;
  private reloadFor = 1;
  private yaw = 0;
  private pitch = 0;
  private readonly sway = { x: 0, y: 0 };

  constructor() {
    const arm = new Kit()
      .pill(0.042, 0.34, SKIN, { at: [0, -0.03, 0.27], rot: [Math.PI / 2, 0, 0] })
      .tube(0.056, 0.062, 0.2, 0xe3d3a8, { at: [0, -0.03, 0.42], rot: [Math.PI / 2, 0, 0] }, 10)
      .tube(0.05, 0.05, 0.035, 0xd9683c, { at: [0, -0.03, 0.14], rot: [Math.PI / 2, 0, 0] }, 10)
      .ball(0.05, SKIN, { at: [0, -0.012, 0.035], scale: [0.95, 1, 1.25] }, 10);
    for (let i = 0; i < 4; i++) arm.pill(0.0125, 0.045, SKIN, { at: [-0.032, 0.03 - i * 0.024, -0.012], rot: [0, 0, 1.45] });
    arm.pill(0.014, 0.045, SKIN, { at: [0.025, 0.035, -0.01], rot: [0.9, 0, 0.5] });
    const geometry = arm.build();
    this.flame = new THREE.Mesh(new Kit().lump(0.05, 0xff8a2c, { at: [0, 0.55, 0], scale: [1, 1.7, 1] }, 0.25, 1, 4).lump(0.03, 0xffe08a, { at: [0, 0.53, 0.02], scale: [1, 1.6, 1.3] }, 0.2, 1, 7).build(), glowMaterial);
    this.item.add(this.flame);
    this.right.add(new THREE.Mesh(geometry, solidMaterial), this.item);
    this.left = new THREE.Mesh(geometry, solidMaterial);
    this.left.scale.x = -1;
    this.rig.add(this.right, this.left);
    this.sun.position.set(-1, 2, 1.5);
    this.scene.add(this.rig, this.sun, this.hemi);
  }

  swing(duration: number): void {
    this.swingAt = performance.now() / 1000;
    this.swingFor = Math.min(0.55, duration * 0.85);
  }

  kick(force: number): void {
    this.kickBy = force;
  }

  stow(): void {
    this.stowed = 1;
  }

  reload(duration: number): void {
    this.reloadAt = performance.now() / 1000;
    this.reloadFor = duration;
  }

  /** Tip of the barrel in world space, for tracers. */
  muzzle(world: THREE.Camera): THREE.Vector3 {
    return new THREE.Vector3(0.16, -0.12, -0.75).applyMatrix4(world.matrixWorld);
  }

  update(held: string, m: Mood): void {
    this.rig.visible = !m.hidden && !m.swim;
    if (held !== this.held) {
      this.held = held;
      this.stowed = 1;
      const g = itemGeometry(held);
      this.item.visible = !!g;
      if (g) this.item.geometry = g;
    }
    const ease = Math.min(1, m.dt * 9);
    this.stowed += -this.stowed * ease;
    this.kickBy += -this.kickBy * Math.min(1, m.dt * 11);
    // Hands lag a little behind the view.
    const turn = Math.atan2(Math.sin(m.yaw - this.yaw), Math.cos(m.yaw - this.yaw));
    this.sway.x += (THREE.MathUtils.clamp(turn * 0.9, -0.06, 0.06) - this.sway.x) * ease;
    this.sway.y += (THREE.MathUtils.clamp((m.pitch - this.pitch) * 0.9, -0.05, 0.05) - this.sway.y) * ease;
    this.yaw = m.yaw;
    this.pitch = m.pitch;

    const gun = isGunModel(held);
    const bow = held === 'bow';
    const bobX = Math.cos(m.pace) * 0.016 * m.bob;
    const bobY = -Math.abs(Math.sin(m.pace)) * 0.02 * m.bob + Math.sin(m.now * 1.7) * 0.003;
    this.rig.position.set(bobX + this.sway.x, bobY - this.sway.y - this.stowed * 0.45, this.kickBy * 0.07);
    this.rig.rotation.x = this.kickBy * 0.12;

    // Portrait phones see less to the sides: bring the hands closer to the middle.
    const side = Math.min(0.24, 0.13 + this.camera.aspect * 0.07);
    this.right.position.set(gun ? side * 0.75 : side, gun ? -0.2 : -0.26, gun ? -0.5 : -0.58);
    this.right.rotation.set(0.12, gun ? 0.05 : 0.22, 0);
    this.item.position.set(0, 0, 0);
    this.item.rotation.set(gun ? -0.12 : bow ? -0.1 : -0.5, gun ? -0.05 : 0, gun ? 0 : bow ? -0.25 : 0.12);
    this.item.scale.setScalar(held === 'spear' ? 0.8 : held === 'shard' ? 0.75 : bow ? 0.85 : 0.9);
    this.flame.visible = held === 'torch';
    this.flame.scale.set(1, 0.99 + Math.sin(m.now * 19) * 0.025 + Math.sin(m.now * 31) * 0.02, 1);
    if (held === 'spear') this.item.rotation.set(-1.25, 0, 0.1);

    const support = gun || bow || held === 'keg' || held === 'charge' || !held;
    this.left.visible = support;
    this.left.position.set(gun ? side * 0.75 - 0.045 : -side, gun ? -0.215 : -0.26, gun ? (held === 'revolver' ? -0.52 : -0.74) : -0.5);
    this.left.rotation.set(0.15, gun ? -0.5 : -0.25, 0);

    const t = (m.now - this.swingAt) / this.swingFor;
    if (t >= 0 && t < 1) {
      const wind = t < 0.3 ? t / 0.3 : 0;
      const strike = t >= 0.3 ? Math.sin(((t - 0.3) / 0.7) * Math.PI) : 0;
      if (held === 'spear') this.right.position.z += wind * 0.12 - strike * 0.42;
      else {
        this.right.rotation.x += wind * 0.55 - strike * 1.15;
        this.right.rotation.z += strike * 0.5;
        this.right.position.x -= strike * 0.14;
        this.right.position.y += wind * 0.1 + strike * 0.05;
        this.right.position.z -= strike * 0.12;
      }
    }
    const r = (m.now - this.reloadAt) / this.reloadFor;
    if (r >= 0 && r < 1) {
      const dip = Math.sin(r * Math.PI);
      this.right.rotation.x -= dip * 0.7;
      this.right.rotation.z += dip * 0.4;
      this.left.position.y -= Math.abs(Math.sin(r * Math.PI * 3)) * 0.14;
    }
    const torch = held === 'torch' ? 0.9 : 0;
    this.sun.color.copy(m.sun);
    this.sun.intensity = 0.25 + m.light * 1.7;
    this.hemi.intensity = 0.35 + m.light * 1.1 + torch;
    this.hemi.color.setHex(torch && m.light < 0.5 ? 0xffb870 : 0xffffff);
  }
}
