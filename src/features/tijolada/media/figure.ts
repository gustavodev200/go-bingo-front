import * as THREE from 'three';
import { TijoFlag } from '@/contracts';
import { heldId } from '../gun-icon';
import type { Actor } from '../netcode';
import { muzzleOf } from './gun-parts';
import { box, canvasTexture, gunGeometry, merge, tube } from './kit';

const SKIN = '#f7cf3d';
const HIP = 0.72;

/** Cinco caras; a frente do cilindro fica no meio da textura. */
function faceTexture(kind: number): THREE.CanvasTexture {
  return canvasTexture(256, 64, (g) => {
    g.fillStyle = SKIN;
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = g.strokeStyle = '#1d1a16';
    g.lineWidth = 3.4;
    g.lineCap = 'round';
    const dot = (x: number) => {
      g.beginPath();
      g.arc(x, 25, 4.4, 0, Math.PI * 2);
      g.fill();
    };
    const line = (...p: number[]) => {
      g.beginPath();
      g.moveTo(p[0], p[1]);
      for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke();
    };
    if (kind === 3) {
      // Óculos escuros.
      g.fillRect(100, 18, 24, 14);
      g.fillRect(132, 18, 24, 14);
      line(96, 21, 160, 21);
    } else {
      dot(116);
      dot(140);
    }
    if (kind === 1) {
      line(108, 14, 122, 18);
      line(148, 14, 134, 18);
      line(118, 46, 138, 46);
    } else {
      g.beginPath();
      g.arc(128, 36, 13, 0.25, Math.PI - 0.25);
      g.stroke();
    }
    if (kind === 2) for (const x of [106, 111, 146, 151]) g.fillRect(x, 36, 2.4, 2.4);
    if (kind === 4) {
      line(106, 17, 120, 14);
      line(150, 17, 136, 14);
      g.fillRect(114, 38, 28, 5);
    }
  });
}

const HAIR = ['#3a2415', '#1c1c1f', '#b5651d', '#7a1f1f', '#d8a657'];
function hairGeometry(kind: number): THREE.BufferGeometry {
  const c = HAIR[kind % HAIR.length];
  if (kind % 3 === 0) return merge([tube(0.205, 0.13, 0, 0.36, 0.01, c, 12, 0.17), box(0.36, 0.2, 0.08, 0, 0.24, 0.17, c)]);
  if (kind % 3 === 1) return merge([tube(0.21, 0.1, 0, 0.36, 0, c, 12, 0.19), box(0.34, 0.03, 0.2, 0, 0.32, -0.24, c)]);
  return merge([box(0.38, 0.12, 0.36, 0, 0.37, 0.01, c), box(0.12, 0.12, 0.34, 0, 0.47, 0, c)]);
}
const helmetGeometry = () => merge([tube(0.235, 0.17, 0, 0.34, 0, '#4a5560', 12, 0.18), box(0.06, 0.2, 0.3, 0.21, 0.2, 0.02, '#4a5560'), box(0.06, 0.2, 0.3, -0.21, 0.2, 0.02, '#4a5560')]);
const vestGeometry = () => merge([box(0.56, 0.42, 0.42, 0, 0.36, 0, '#39434d'), box(0.14, 0.12, 0.05, -0.14, 0.26, -0.23, '#5b6875'), box(0.14, 0.12, 0.05, 0.14, 0.26, -0.23, '#5b6875')]);

function torsoGeometry(color: string): THREE.BufferGeometry {
  // Trapézio: um cilindro de quatro lados girado 45°.
  const t = new THREE.CylinderGeometry(0.33, 0.43, 0.6, 4, 1).rotateY(Math.PI / 4);
  t.scale(1, 1, 0.56).translate(0, 0.34, 0);
  t.computeVertexNormals();
  const n = t.attributes.position.count;
  const c = new THREE.Color(color);
  t.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat()), 3));
  return merge([t, box(0.58, 0.1, 0.33, 0, 0.02, 0, '#2c333b'), tube(0.09, 0.08, 0, 0.66, 0, SKIN)]);
}

/** Braço do ombro até a mão, já esticado para a arma. */
function armGeometry(sx: number, hx: number, hy: number, hz: number, color: string): THREE.BufferGeometry[] {
  const dir = new THREE.Vector3(hx - sx, hy, hz);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.normalize());
  return [box(0.15, 0.16, len, 0, 0, -len / 2, color).applyQuaternion(q).translate(sx, 0, 0), box(0.12, 0.12, 0.12, hx, hy, hz, SKIN)];
}

export interface FigureLook {
  color: string;
  dark: string;
  kind: number;
  /** Nome em cima da cabeça (só para aliados). */
  name: string | null;
}

const shadowTexture = () =>
  canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    r.addColorStop(0, 'rgb(0 0 0 / .5)');
    r.addColorStop(1, 'rgb(0 0 0 / 0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });

/** Materiais e peças iguais para todos os bonecos. */
export class FigureKit {
  readonly plastic = new THREE.MeshLambertMaterial({ vertexColors: true });
  /** Recém-nascido protegido: brilha claro. */
  readonly ghost = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#7fd4ff', emissiveIntensity: 0.35 });
  readonly faces = Array.from({ length: 5 }, (_, i) => new THREE.MeshLambertMaterial({ map: faceTexture(i) }));
  readonly helmet = helmetGeometry();
  readonly vest = vestGeometry();
  readonly blob = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
  readonly blobPlane = new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI / 2);
  readonly head: THREE.BufferGeometry;

  constructor() {
    const cyl = new THREE.CylinderGeometry(0.185, 0.185, 0.34, 16).translate(0, 0.19, 0);
    // As tampas e o pino pegam a cor lisa da ponta da textura.
    const uv = cyl.attributes.uv;
    const nor = cyl.attributes.normal;
    for (let i = 0; i < uv.count; i++) if (Math.abs(nor.getY(i)) > 0.5) uv.setXY(i, 0.02, 0.5);
    const stud = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 10).translate(0, 0.39, 0);
    for (let i = 0; i < stud.attributes.uv.count; i++) stud.attributes.uv.setXY(i, 0.02, 0.5);
    this.head = merge([cyl, stud]);
  }

  dispose(): void {
    for (const m of [this.plastic, this.ghost, this.blob, ...this.faces]) {
      (m as THREE.MeshLambertMaterial).map?.dispose();
      m.dispose();
    }
    for (const g of [this.helmet, this.vest, this.blobPlane, this.head]) g.dispose();
  }
}

/** Boneco de blocos: cabeça com pino, tronco em trapézio, pernas retas e as duas mãos na arma. */
export class Figure {
  readonly root = new THREE.Group();
  private readonly upper = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly aim = new THREE.Group();
  private readonly legs: THREE.Mesh[] = [];
  private readonly gun: THREE.Mesh;
  private readonly helmet: THREE.Mesh;
  private readonly hair: THREE.Mesh;
  private readonly vest: THREE.Mesh;
  private readonly plastics: THREE.Mesh[] = [];
  private readonly own: { dispose(): void }[] = [];
  private held = -99;
  private stride = 0;
  private recoil = 0;
  walked = 0;

  constructor(
    private readonly kit: FigureKit,
    readonly look: FigureLook,
  ) {
    const part = (g: THREE.BufferGeometry, parent: THREE.Object3D, mine = true) => {
      const m = new THREE.Mesh(g, kit.plastic);
      parent.add(m);
      this.plastics.push(m);
      if (mine) this.own.push(g);
      return m;
    };
    for (const side of [-1, 1]) {
      const leg = part(merge([box(0.27, HIP - 0.06, 0.27, 0, -(HIP - 0.06) / 2, 0, look.dark), box(0.27, 0.13, 0.4, 0, -HIP + 0.065, -0.06, look.dark)]), this.root);
      leg.position.x = side * 0.145;
      this.legs.push(leg);
    }
    part(torsoGeometry(look.color), this.upper);
    this.vest = part(kit.vest, this.upper, false);
    this.headGroup.position.y = 0.66;
    this.headGroup.add(new THREE.Mesh(kit.head, kit.faces[look.kind % 5]));
    this.hair = part(hairGeometry(look.kind), this.headGroup);
    this.helmet = part(kit.helmet, this.headGroup, false);
    this.aim.position.y = 0.52;
    part(merge([...armGeometry(0.33, 0.1, -0.1, -0.34, look.color), ...armGeometry(-0.33, 0.06, -0.06, -0.56, look.color)]), this.aim);
    this.gun = part(gunGeometry('pino'), this.aim, false);
    this.gun.position.set(0.09, -0.02, -0.38);
    this.gun.scale.setScalar(1.15);
    this.upper.add(this.headGroup, this.aim);
    this.root.add(this.upper);
    const blob = new THREE.Mesh(kit.blobPlane, kit.blob);
    blob.position.y = 0.03;
    this.root.add(blob);
    if (look.name) this.addName(look.name, look.color);
    this.root.visible = false;
  }

  private addName(name: string, color: string): void {
    const map = canvasTexture(256, 48, (g) => {
      g.font = '700 28px system-ui, sans-serif';
      g.textAlign = 'center';
      g.lineWidth = 6;
      g.strokeStyle = 'rgb(0 0 0 / .75)';
      g.fillStyle = color;
      const text = name.length > 14 ? `${name.slice(0, 13)}…` : name;
      g.strokeText(text, 128, 33);
      g.fillText(text, 128, 33);
    });
    const mat = new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false, sizeAttenuation: false });
    const s = new THREE.Sprite(mat);
    s.scale.set(0.2, 0.0375, 1);
    s.position.y = 2.15;
    s.renderOrder = 5;
    this.root.add(s);
    this.own.push(map, mat);
  }

  kick(): void {
    this.recoil = 1;
  }

  /** Boca do cano no mundo. */
  muzzle(out: THREE.Vector3): THREE.Vector3 {
    const [x, y, z] = muzzleOf(heldId(this.held));
    this.root.updateWorldMatrix(true, true);
    return this.gun.localToWorld(out.set(x / 100, y / 100, z / 100));
  }

  update(a: Actor, dt: number): void {
    this.root.visible = a.alive;
    if (!a.alive) return;
    this.root.position.set(a.x, a.y, a.z);
    this.root.rotation.y = a.yaw;
    const ground = (a.flags & TijoFlag.GROUND) !== 0;
    const pace = Math.min(1, a.speed / 4);
    if (ground) {
      this.stride += a.speed * dt * 2.6;
      this.walked += a.speed * dt;
    }
    // Agachado: senta como boneco de brinquedo, com as pernas para a frente.
    const drop = a.crouch * 0.5;
    const swing = ground ? Math.sin(this.stride) * 0.7 * pace : 0.35;
    this.legs.forEach((leg, i) => {
      leg.position.y = HIP - drop;
      leg.rotation.x = (i ? swing : -swing) * (1 - a.crouch * 0.7) + a.crouch * 1.25;
    });
    this.upper.position.y = HIP - 0.04 - drop + (ground ? Math.abs(Math.sin(this.stride)) * 0.03 * pace : 0);
    this.upper.rotation.z = ground ? Math.sin(this.stride) * 0.03 * pace : 0;
    this.headGroup.rotation.x = a.pitch * 0.5;
    this.recoil = Math.max(0, this.recoil - dt * 9);
    this.aim.rotation.x = a.pitch + this.recoil * 0.09 - (a.flags & TijoFlag.RELOADING ? 0.5 : 0);
    if (a.held !== this.held) {
      this.held = a.held;
      this.gun.geometry = gunGeometry(heldId(a.held));
    }
    this.helmet.visible = (a.flags & TijoFlag.HELMET) !== 0;
    this.hair.visible = !this.helmet.visible;
    this.vest.visible = (a.flags & TijoFlag.ARMOR) !== 0;
    const mat = a.flags & TijoFlag.PROTECTED ? this.kit.ghost : this.kit.plastic;
    if (this.plastics[0].material !== mat) for (const m of this.plastics) m.material = mat;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const o of this.own) o.dispose();
  }
}
