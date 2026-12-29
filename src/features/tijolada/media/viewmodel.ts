import * as THREE from 'three';
import { TIJO_WEAPONS, type TijoBody } from '@/contracts';
import { heldId } from '../gun-icon';
import { muzzleOf } from './gun-parts';
import { box, gunGeometry, merge } from './kit';

const SKIN = '#f7cf3d';

/** Minhas mãos e a arma, numa cena por cima do mapa (nunca atravessa parede). */
export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.01, 5);
  private readonly rig = new THREE.Group();
  private readonly gun: THREE.Mesh;
  private readonly left: THREE.Mesh;
  private readonly flash: THREE.Mesh;
  private readonly plastic = new THREE.MeshLambertMaterial({ vertexColors: true });
  private held = -99;
  private draw = 0;
  private kick = 0;
  private bob = 0;
  private flashFor = 0;
  private swing = 0;
  private sway = { x: 0, y: 0 };

  constructor(color: string) {
    // Mão em C e manga na cor do time.
    const arm = merge([box(0.075, 0.085, 0.1, 0, 0, 0, SKIN), box(0.095, 0.1, 0.34, 0, -0.035, 0.2, color)]);
    const right = new THREE.Mesh(arm, this.plastic);
    right.position.set(0, -0.035, 0.036);
    this.left = new THREE.Mesh(arm, this.plastic);
    this.gun = new THREE.Mesh(gunGeometry('pino'), this.plastic);
    this.flash = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: '#fff0a6' }));
    this.flash.visible = false;
    this.rig.add(this.gun, right, this.left, this.flash);
    this.scene.add(this.rig, new THREE.HemisphereLight('#ffffff', '#a89a80', 2.4));
    const sun = new THREE.DirectionalLight('#fff3d6', 2);
    sun.position.set(-1, 2, 1.4);
    this.scene.add(sun);
  }

  shot(): void {
    const w = TIJO_WEAPONS[this.held];
    if (!w || w.kind === 'knife') {
      this.swing = 1;
      return;
    }
    this.kick = Math.min(1.6, this.kick + 0.35 + w.kick * 14);
    this.flashFor = 0.045;
    this.flash.rotation.z = Math.random() * 3;
    this.flash.scale.setScalar(0.8 + Math.random() * 0.7 + (w.kind === 'shotgun' || w.kind === 'sniper' ? 0.7 : 0));
  }

  update(b: TijoBody, held: number, dt: number, turn: { x: number; y: number }, reloadTotal: number): void {
    if (held !== this.held) {
      this.held = held;
      this.draw = 1;
      const id = heldId(held);
      this.gun.geometry = gunGeometry(id);
      const [, my, mz] = muzzleOf(id);
      this.flash.position.set(0, my / 100, mz / 100 - 0.02);
      const kind = TIJO_WEAPONS[held]?.kind;
      this.left.visible = held >= 0 && kind !== 'knife';
      // Pistola: as duas mãos juntas; arma longa: uma mão no guarda-mão.
      if (kind === 'pistol') this.left.position.set(-0.05, -0.05, 0.03);
      else this.left.position.set(-0.03, -0.035, Math.max(-0.3, (mz / 100) * 0.55));
      this.left.rotation.set(0, kind === 'pistol' ? -0.5 : -0.55, 0);
    }
    const speed = Math.hypot(b.vx, b.vz);
    if (b.ground) this.bob += speed * dt * 1.9;
    this.draw = Math.max(0, this.draw - dt * 3.2);
    this.kick = Math.max(0, this.kick - dt * (6 + this.kick * 6));
    this.swing = Math.max(0, this.swing - dt * 3.6);
    this.flashFor -= dt;
    this.flash.visible = this.flashFor > 0;
    const ease = Math.min(1, dt * 12);
    this.sway.x += (Math.max(-0.05, Math.min(0.05, turn.x * 0.35)) - this.sway.x) * ease;
    this.sway.y += (Math.max(-0.05, Math.min(0.05, turn.y * 0.35)) - this.sway.y) * ease;
    const pace = Math.min(1, speed / 5);
    // Recarga: abaixa, gira e volta.
    const r = b.reload > 0 && reloadTotal > 0 ? Math.sin(Math.min(1, 1 - b.reload / reloadTotal) * Math.PI) : 0;
    const cut = Math.sin(this.swing * Math.PI);
    const long = held >= 0 && TIJO_WEAPONS[held].kind !== 'pistol' && TIJO_WEAPONS[held].kind !== 'knife';
    this.rig.position.set(
      (long ? 0.15 : 0.17) + Math.cos(this.bob) * 0.012 * pace + this.sway.x - cut * 0.14,
      -0.17 + Math.abs(Math.sin(this.bob)) * 0.014 * pace - this.sway.y - this.draw * 0.25 - r * 0.13 + (b.ground ? 0 : 0.015),
      (long ? -0.3 : -0.42) + this.kick * 0.045 - cut * 0.16,
    );
    this.rig.rotation.set(this.kick * 0.07 - this.draw * 0.7 + r * 0.35 - cut * 0.5, 0.03 + this.sway.x * 1.4 + cut * 0.9, r * 0.55);
  }

  dispose(): void {
    this.left.geometry.dispose();
    this.flash.geometry.dispose();
    (this.flash.material as THREE.Material).dispose();
    this.plastic.dispose();
  }
}
