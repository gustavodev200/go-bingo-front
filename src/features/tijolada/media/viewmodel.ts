import * as THREE from 'three';
import { TIJO_WEAPONS, type TijoBody } from '@/contracts';
import { heldId } from '../gun-icon';
import { clamp, follow, reloadPose, Spring } from './anim';
import { modelOf } from './gun-parts';
import { canvasTexture, gloveGeometry, gunGeometry, merge, paint } from './kit';
import { surfaceMaterial } from './materials';

const m4 = new THREE.Matrix4();
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const up = new THREE.Vector3();

/** Estrela do clarão do tiro. */
const flashTexture = () =>
  canvasTexture(128, 128, (g) => {
    g.translate(64, 64);
    for (let i = 0; i < 7; i++) {
      g.rotate((Math.PI * 2) / 7);
      const len = 40 + ((i * 37) % 23);
      const s = g.createLinearGradient(0, 0, len, 0);
      s.addColorStop(0, 'rgb(255 236 170 / .95)');
      s.addColorStop(1, 'rgb(255 120 20 / 0)');
      g.fillStyle = s;
      g.beginPath();
      g.moveTo(0, -11);
      g.lineTo(len, 0);
      g.lineTo(0, 11);
      g.fill();
    }
    const c = g.createRadialGradient(0, 0, 0, 0, 0, 34);
    c.addColorStop(0, 'rgb(255 255 240 / 1)');
    c.addColorStop(0.45, 'rgb(255 214 120 / .75)');
    c.addColorStop(1, 'rgb(255 140 30 / 0)');
    g.fillStyle = c;
    g.fillRect(-64, -64, 128, 128);
  });

/** Comprimento da manga, da mão até sair da tela. */
const SLEEVE = 0.42;

/** Luva e manga do uniforme; a mão fica na origem e o braço vem de +Z. */
const armGeometry = (s: number, hold: number, color: string, under = false) => {
  const off = under ? 0 : hold * 0.55 * s;
  const cone = (r0: number, r1: number, z0: number, z1: number, c: string) => paint(new THREE.CylinderGeometry(r0, r1, z1 - z0, 22).rotateX(-Math.PI / 2).translate(off, 0, (z0 + z1) / 2), c, 'cloth');
  const dark = `#${new THREE.Color(color).multiplyScalar(0.45).getHexString()}`;
  return merge([
    ...gloveGeometry(s, hold, '#434a52', '#191c20', under),
    cone(0.042, 0.05, hold + 0.1, SLEEVE, color),
    cone(0.0445, 0.0455, hold + 0.094, hold + 0.125, dark),
    // Dobras do tecido.
    ...[0.17, 0.22, 0.28].map((z, i) => paint(new THREE.TorusGeometry(0.0445 + i * 0.0014, 0.0042, 8, 24).rotateX(0.12 - i * 0.1).translate(off, 0, hold + z), color, 'cloth')),
  ]);
};

/** Minhas mãos e a arma, numa cena por cima do mapa (nunca atravessa parede). */
export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.01, 5);
  private readonly rig = new THREE.Group();
  private readonly gun: THREE.Mesh;
  private readonly bolt: THREE.Mesh;
  private readonly mag: THREE.Mesh;
  private readonly right: THREE.Mesh;
  private readonly left: THREE.Mesh;
  /** Mão esquerda por baixo do guarda-mão das armas longas. */
  private readonly under: THREE.Mesh;
  private readonly flash = new THREE.Group();
  private readonly glow = new THREE.PointLight('#ffb648', 0, 2.2, 1.6);
  private readonly skin = surfaceMaterial();
  private readonly flashMat = new THREE.MeshBasicMaterial({
    map: flashTexture(),
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  private readonly flashPlane = new THREE.PlaneGeometry(0.24, 0.24);
  private held = -99;
  private phase = 0;
  private pace = 0;
  private flashFor = 0;
  private swing = 0;
  private side = 1;
  private cycle = 1;
  /** Congela a arma por um instante quando o tiro elimina alguém. */
  private hold = 0;
  private wasGround = true;
  private fallSpeed = 0;
  private readonly draw = new Spring(120, 15);
  private readonly back = new Spring(330, 21);
  private readonly rise = new Spring(230, 17);
  private readonly roll = new Spring(200, 14);
  private readonly slide = new Spring(900, 46);
  private readonly swayX = new Spring(110, 13);
  private readonly swayY = new Spring(110, 13);
  private readonly dip = new Spring(150, 13);
  private readonly tilt = new Spring(70, 12);

  constructor(color: string, env: THREE.Texture) {
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.85;
    const add = (g: THREE.BufferGeometry, parent: THREE.Object3D) => {
      const m = new THREE.Mesh(g, this.skin);
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
    this.gun = add(gunGeometry('pino', ['body']), this.rig);
    this.bolt = add(gunGeometry('pino', ['bolt']), this.rig);
    this.mag = add(gunGeometry('pino', ['mag']), this.rig);
    this.right = add(armGeometry(1, 0.02, color), this.rig);
    this.left = add(armGeometry(-1, 0.024, color), this.rig);
    this.under = add(armGeometry(-1, 0.029, color, true), this.rig);
    // Um plano de frente e dois de lado: o clarão tem volume de qualquer ângulo.
    for (const r of [
      [0, 0, 0],
      [0, Math.PI / 2, 0],
      [Math.PI / 2, 0, 0],
    ] as const) {
      const p = new THREE.Mesh(this.flashPlane, this.flashMat);
      p.rotation.set(r[0], r[1], r[2]);
      if (r[0] || r[1]) p.position.z = -0.07;
      this.flash.add(p);
    }
    this.flashMat.color.setScalar(2.6);
    this.flash.visible = false;
    this.rig.add(this.flash, this.glow);
    const sun = new THREE.DirectionalLight('#fff0d2', 2.6);
    sun.position.set(-0.8, 1.6, 0.9);
    const rim = new THREE.DirectionalLight('#a9d2ff', 1.1);
    rim.position.set(1.6, 0.5, -1.2);
    this.scene.add(this.rig, sun, rim);
  }

  shot(): void {
    const w = TIJO_WEAPONS[this.held];
    if (!w || w.kind === 'knife') {
      this.swing = 1;
      this.side = -this.side;
      return;
    }
    const heavy = w.kick * 60;
    this.back.hit(1.5 + heavy * 0.55);
    this.rise.hit(1.1 + heavy * 0.9);
    this.roll.hit((Math.random() - 0.5) * (1.6 + heavy));
    // Ação manual (escopeta e luneta) puxa o ferrolho com calma; o resto sai batendo.
    if (w.kind === 'sniper' || w.id === 'rolha') this.cycle = 0;
    else this.slide.set(1);
    this.flashFor = 0.05;
    this.flash.rotation.z = Math.random() * 6;
    this.flash.scale.setScalar(0.65 + Math.random() * 0.35 + (w.kind === 'shotgun' || w.kind === 'sniper' ? 0.6 : 0));
  }

  /** Tiro que elimina: três quadros parado dão peso ao golpe. */
  hitStop(): void {
    this.hold = 0.05;
  }

  /** Ponto da câmera (em metros, no espaço dela) por onde a cápsula sai. */
  get longGun(): boolean {
    const k = TIJO_WEAPONS[this.held]?.kind;
    return !!k && k !== 'pistol' && k !== 'knife';
  }

  update(b: TijoBody, held: number, dt: number, turn: { x: number; y: number }, reloadTotal: number, side: number): void {
    if (held !== this.held) this.take(held);
    if (this.hold > 0) {
      this.hold -= dt;
      return;
    }
    const w = TIJO_WEAPONS[held];
    const kind = w?.kind;
    const long = this.longGun;
    const far = kind === 'sniper' || kind === 'heavy';
    const speed = Math.hypot(b.vx, b.vz);
    this.pace = follow(this.pace, b.ground ? clamp(speed / 5, 0, 1) : 0, 9, dt);
    this.phase += speed * dt * 1.75;
    if (b.ground && !this.wasGround) this.dip.hit(-0.35 - Math.min(9, -this.fallSpeed) * 0.09);
    if (!b.ground && this.wasGround && b.vy > 1) this.dip.hit(-0.5);
    this.wasGround = !!b.ground;
    this.fallSpeed = b.vy;

    const draw = this.draw.to(0, dt);
    const back = clamp(this.back.to(0, dt), -0.3, 1.6);
    const rise = clamp(this.rise.to(0, dt), -0.4, 2);
    const roll = this.roll.to(0, dt);
    const rate = dt > 0 ? 1 / dt : 0;
    const sx = this.swayX.to(clamp(turn.x * rate * 0.012, -0.075, 0.075), dt);
    const sy = this.swayY.to(clamp(turn.y * rate * 0.012, -0.06, 0.06), dt);
    const dip = this.dip.to(b.ground ? 0 : 0.02, dt);
    const strafe = this.tilt.to(clamp(-side * 0.02, -0.11, 0.11), dt);
    this.swing = Math.max(0, this.swing - dt * 3.1);
    // Golpe: arma o braço, corta rápido e volta devagar.
    const k = 1 - this.swing;
    const cut = this.swing > 0 ? Math.sin(Math.pow(k, 0.55) * Math.PI) : 0;

    const r = reloadPose(b.reload > 0 && reloadTotal > 0 ? clamp(1 - b.reload / reloadTotal, 0, 1) : 0);
    const { pace, phase } = this;
    const bobX = Math.cos(phase) * 0.014 * pace;
    const bobY = -Math.abs(Math.sin(phase)) * 0.016 * pace;
    const crouch = b.crouch;

    this.rig.position.set(
      (far ? 0.15 : long ? 0.14 : 0.125) + bobX + sx * 0.7 - cut * 0.17 * this.side - crouch * 0.012 - r.tilt * 0.03,
      (far ? -0.185 : long ? -0.158 : -0.135) + bobY - sy * 0.6 + dip - draw * 0.24 + crouch * 0.012 + r.tilt * 0.025 + rise * 0.006,
      (far ? -0.4 : long ? -0.34 : -0.42) + back * 0.05 - cut * 0.17,
    );
    this.rig.rotation.set(
      rise * 0.085 - draw * 0.85 + sy * 0.9 + r.tilt * 0.2 - cut * 0.55 + dip * 0.7,
      (long ? 0.085 : 0.06) + sx * 1.5 + cut * 0.95 * this.side + r.tilt * 0.22 - draw * 0.25,
      strafe + roll * 0.05 + bobX * 1.4 - r.tilt * (long ? 0.5 : 0.42) - crouch * 0.05 + (kind === 'knife' ? -0.35 - cut * 0.5 * this.side : 0),
    );

    const model = modelOf(heldId(held));
    // Ferrolho: tiro, ação manual ou o fim da recarga.
    this.cycle = Math.min(1, this.cycle + dt * 1.6);
    const manual = Math.sin(clamp((this.cycle - 0.28) / 0.55, 0, 1) * Math.PI);
    const pull = Math.max(clamp(this.slide.to(0, dt), 0, 1), manual, r.bolt);
    this.bolt.position.z = (pull * model.travel) / 100;
    this.mag.position.set(-r.mag * 0.05, -r.mag * 0.24, r.mag * 0.05);
    this.mag.rotation.x = r.mag * 0.4;

    const grip: [number, number, number] = kind === 'knife' || !w ? [0, 0, 0.03] : [0, -0.05, 0.05];
    this.hand(this.right, grip, [0.17, -0.27, 0.42], 0, 1, 0);
    const support = long && r.hand < 0.5;
    this.left.visible = !!model.fore && !support;
    this.under.visible = !!model.fore && support;
    if (model.fore) {
      const [fy, fz] = model.fore;
      const pump = held >= 0 && w.id === 'rolha' ? (pull * model.travel) / 100 : 0;
      const z = Math.max(fz, -25) / 100 + pump;
      const h = r.hand;
      const at: [number, number, number] = [-0.012 - r.mag * 0.05, (fy / 100) * (1 - h) + ((model.mag[0] - 5) / 100) * h - r.mag * 0.24, z * (1 - h) + (model.mag[1] / 100) * h + r.mag * 0.05];
      if (support) this.hand(this.under, [at[0] + 0.012, at[1] + 0.022, at[2]], [-0.2, -0.3, 0.2], 0, 0.2, -1);
      else if (long) this.hand(this.left, at, [-0.26, -0.27, 0.2], 0, 0.2, -1);
      else this.hand(this.left, at, [-0.24, -0.24, 0.3], 0, 1, 0);
    }

    this.flashFor -= dt;
    this.flash.visible = this.flashFor > 0;
    this.glow.intensity = Math.max(0, this.flashFor / 0.05) * 1.6;
  }

  private take(held: number): void {
    this.held = held;
    this.draw.set(1);
    this.cycle = 1;
    this.swing = 0;
    const id = heldId(held);
    this.gun.geometry = gunGeometry(id, ['body']);
    for (const [mesh, group] of [
      [this.bolt, 'bolt'],
      [this.mag, 'mag'],
    ] as const) {
      mesh.geometry = gunGeometry(id, [group]);
      mesh.visible = mesh.geometry.attributes.position !== undefined;
    }
    const [y, z] = modelOf(id).muzzle;
    this.flash.position.set(0, y / 100, z / 100 - 0.03);
    this.glow.position.set(0, y / 100 + 0.04, z / 100 - 0.02);
  }

  /** Antebraço com a garra em `at`, vindo do ombro. */
  private hand(o: THREE.Mesh, at: [number, number, number], shoulder: [number, number, number], ux: number, uy: number, uz: number): void {
    v1.set(...at).add(v2.set(...shoulder));
    m4.lookAt(v1, v2.set(...at), up.set(ux, uy, uz));
    o.quaternion.setFromRotationMatrix(m4);
    o.position.copy(v2);
  }

  dispose(): void {
    this.left.geometry.dispose();
    this.right.geometry.dispose();
    this.under.geometry.dispose();
    this.flashPlane.dispose();
    this.flashMat.map?.dispose();
    this.flashMat.dispose();
    this.skin.dispose();
  }
}
