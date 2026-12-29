import * as THREE from 'three';
import { TIJO_WEAPONS, TijoFlag } from '@/contracts';
import { heldId } from '../gun-icon';
import type { Actor } from '../netcode';
import { bend, clamp, follow, footAt, reloadPose, smooth, Spring, type V3 } from './anim';
import { modelOf, muzzleOf } from './gun-parts';
import { arc, canvasTexture, gunGeometry, handGeometry, merge, paint, plate, rbox, side, tube } from './kit';
import { surfaceMaterial } from './materials';

export const SKIN = '#f2c230';
const HIP = 0.74;
const THIGH = 0.35;
const SHIN = 0.37;
const ARM = 0.25;
const FOREARM = 0.29;
const GUN_SCALE = 1.12;

/** Cinco caras; a frente da cabeça (-Z) fica no meio da textura. */
function faceTexture(kind: number): THREE.CanvasTexture {
  return canvasTexture(1024, 256, (g) => {
    g.fillStyle = SKIN;
    g.fillRect(0, 0, 1024, 256);
    // Sombra leve embaixo do cabelo e no queixo.
    const shade = g.createLinearGradient(0, 0, 0, 256);
    shade.addColorStop(0, 'rgb(120 70 0 / .28)');
    shade.addColorStop(0.3, 'rgb(120 70 0 / 0)');
    shade.addColorStop(0.8, 'rgb(120 70 0 / 0)');
    shade.addColorStop(1, 'rgb(120 70 0 / .3)');
    g.fillStyle = shade;
    g.fillRect(0, 0, 1024, 256);
    const ink = '#1a1410';
    g.strokeStyle = g.fillStyle = ink;
    g.lineCap = 'round';
    const line = (w: number, ...p: number[]) => {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(p[0], p[1]);
      if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
      else g.lineTo(p[2], p[3]);
      g.stroke();
    };
    const eye = (x: number) => {
      g.fillStyle = ink;
      g.beginPath();
      g.ellipse(x, 104, 12, 15, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(x + 4, 98, 4.4, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = ink;
    };
    if (kind === 3) {
      // Óculos de proteção.
      g.fillStyle = '#20252b';
      g.beginPath();
      g.roundRect(424, 74, 176, 58, 24);
      g.fill();
      const glass = g.createLinearGradient(432, 80, 592, 126);
      glass.addColorStop(0, '#ff9d3c');
      glass.addColorStop(0.5, '#7a3bd0');
      glass.addColorStop(1, '#2d6be0');
      g.fillStyle = glass;
      g.beginPath();
      g.roundRect(434, 82, 156, 42, 18);
      g.fill();
      g.fillStyle = 'rgb(255 255 255 / .55)';
      g.fillRect(452, 88, 34, 7);
    } else {
      eye(470);
      eye(554);
    }
    const angry = kind === 1 || kind === 4;
    if (kind !== 3) {
      line(9, 446, angry ? 70 : 74, 470, angry ? 72 : 62, 492, angry ? 84 : 72);
      line(9, 578, angry ? 70 : 74, 554, angry ? 72 : 62, 532, angry ? 84 : 72);
    }
    if (kind === 0) line(7, 470, 164, 512, 196, 556, 162);
    if (kind === 1) {
      line(7, 480, 176, 512, 166, 544, 176);
      line(4, 404, 120, 424, 168);
    }
    if (kind === 2) {
      g.fillStyle = '#6b1d14';
      g.beginPath();
      g.moveTo(468, 158);
      g.quadraticCurveTo(512, 164, 556, 158);
      g.quadraticCurveTo(512, 214, 468, 158);
      g.fill();
      g.fillStyle = '#fff';
      g.fillRect(484, 162, 56, 9);
    }
    if (kind === 3) line(7, 488, 176, 520, 184, 546, 168);
    if (kind === 4) {
      // Barba por fazer.
      g.fillStyle = 'rgb(60 36 16 / .5)';
      for (let i = 0; i < 260; i++) {
        const a = (i * 2.39996) % (Math.PI * 2);
        const r = Math.sqrt(i / 260);
        g.fillRect(512 + Math.cos(a) * r * 92, 194 + Math.sin(a) * r * 44, 4, 4);
      }
      g.strokeStyle = ink;
      line(7, 482, 176, 512, 184, 542, 176);
    }
  });
}

const HAIR = ['#4a2c17', '#1c1a1c', '#a8571e', '#6e1c1c', '#d0a14e'];
function hairGeometry(kind: number, team: string): THREE.BufferGeometry {
  const c = HAIR[kind % HAIR.length];
  const dome = (r: number, y: number, h: number, color: string, f: 'matte' | 'cloth' = 'matte') =>
    paint(new THREE.SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1).translate(0, y, 0), color, f);
  const style = kind % 5;
  // Topete penteado para o lado.
  if (style === 0)
    return merge([
      dome(0.212, 0.28, 0.15, c),
      rbox(0.4, 0.2, 0.12, 0, 0.23, 0.14, c, 'matte', 0.05),
      ...[0, 1, 2, 3].map((i) =>
        paint(
          new THREE.CapsuleGeometry(0.05, 0.16, 4, 10)
            .rotateZ(1.2)
            .rotateY(0.25)
            .translate(-0.09 + i * 0.06, 0.4 - i * 0.012, -0.12 + i * 0.05),
          c,
          'matte',
        ),
      ),
    ]);
  // Boné da cor do time.
  if (style === 1)
    return merge([
      dome(0.215, 0.29, 0.17, team, 'cloth'),
      plate(arc(0, 0, 0.17, 0, Math.PI, 14), 0.022, 0.008, team, 'cloth')
        .rotateX(-Math.PI / 2 + 0.12)
        .translate(0, 0.3, -0.17),
      tube(0.025, 0.02, 0, 0.465, 0, team, 'cloth'),
      rbox(0.38, 0.09, 0.07, 0, 0.24, 0.165, c, 'matte', 0.03),
    ]);
  // Espetado.
  if (style === 2) return merge([dome(0.208, 0.27, 0.185, c), ...Array.from({ length: 14 }, (_, i) => { const a = i * 2.4; const r = Math.sqrt(i / 14) * 0.15; return paint(new THREE.ConeGeometry(0.055, 0.17, 7).rotateX(Math.sin(a) * r * 4).rotateZ(-Math.cos(a) * r * 4).translate(Math.cos(a) * r, 0.42 - r * 0.35, Math.sin(a) * r), c, 'matte'); })]); // prettier-ignore
  // Gorro com dobra.
  if (style === 3)
    return merge([
      dome(0.214, 0.31, 0.19, '#39424c', 'cloth'),
      paint(
        new THREE.TorusGeometry(0.197, 0.032, 10, 28)
          .rotateX(Math.PI / 2)
          .scale(1, 1.5, 1)
          .translate(0, 0.31, 0),
        '#2a3138',
        'cloth',
      ),
    ]);
  // Moicano.
  return merge([
    dome(0.198, 0.29, 0.1, '#5a4a38'),
    ...Array.from({ length: 6 }, (_, i) => rbox(0.055, 0.15 - Math.abs(i - 2) * 0.016, 0.085, 0, 0.41 - Math.abs(i - 2.2) * 0.022, -0.16 + i * 0.066, c, 'matte', 0.022)),
  ]);
}

function helmetGeometry(): THREE.BufferGeometry {
  const c = '#4d5a44';
  return merge([
    paint(new THREE.SphereGeometry(0.235, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(1, 0.92, 1.05).translate(0, 0.24, 0.005), c, 'matte'),
    paint(
      new THREE.TorusGeometry(0.232, 0.013, 8, 32)
        .rotateX(Math.PI / 2)
        .scale(1, 1, 1.05)
        .translate(0, 0.215, 0.005),
      '#39432f',
      'rubber',
    ),
    rbox(0.07, 0.16, 0.14, 0.215, 0.17, 0.03, c, 'matte', 0.03),
    rbox(0.07, 0.16, 0.14, -0.215, 0.17, 0.03, c, 'matte', 0.03),
    // Óculos presos na frente.
    rbox(0.27, 0.085, 0.06, 0, 0.345, -0.2, '#15171a', 'rubber', 0.03),
    rbox(0.23, 0.05, 0.03, 0, 0.347, -0.226, '#ff9a3c', 'steel', 0.014),
    rbox(0.05, 0.05, 0.06, 0, 0.43, -0.13, '#22262b', 'dark', 0.01),
  ]);
}

function vestGeometry(): THREE.BufferGeometry {
  const c = '#3c4650';
  const d = '#2b333b';
  const plateShape: [number, number][] = [[-0.245, 0.06], [0.245, 0.06], [0.215, 0.4], [0.14, 0.5], [-0.14, 0.5], [-0.215, 0.4]]; // prettier-ignore
  return merge([
    plate(plateShape, 0.07, 0.022, c, 'cloth').translate(0, 0, -0.175),
    plate(plateShape, 0.09, 0.026, c, 'cloth').translate(0, 0, 0.185),
    ...[-0.255, 0.255].map((x) => rbox(0.05, 0.2, 0.32, x, 0.17, 0, d, 'cloth', 0.018)),
    ...[-0.15, 0.15].map((x) => rbox(0.085, 0.045, 0.36, x, 0.555, 0, d, 'cloth', 0.018)),
    ...[-0.145, 0, 0.145].map((x) => rbox(0.115, 0.16, 0.06, x, 0.16, -0.235, d, 'cloth', 0.018)),
    ...[-0.145, 0, 0.145].map((x) => rbox(0.12, 0.055, 0.068, x, 0.225, -0.236, c, 'cloth', 0.014)),
    rbox(0.09, 0.12, 0.05, 0.13, 0.4, -0.22, '#1c2025', 'rubber', 0.014),
    tube(0.009, 0.16, 0.16, 0.52, -0.22, '#1c2025', 'rubber', 0.006, 8),
    rbox(0.28, 0.26, 0.1, 0, 0.26, 0.265, d, 'cloth', 0.035),
    rbox(0.2, 0.09, 0.05, 0, 0.2, 0.325, c, 'cloth', 0.018),
  ]);
}

const light = (color: string, k: number) => `#${new THREE.Color(color).lerp(new THREE.Color(k > 0 ? '#ffffff' : '#000000'), Math.abs(k)).getHexString()}`;

function chestGeometry(color: string, dark: string): THREE.BufferGeometry {
  const deep = light(color, -0.35);
  return merge([
    plate([[-0.265, 0], [0.265, 0], [0.262, 0.08], [0.215, 0.5], [0.17, 0.555], [-0.17, 0.555], [-0.215, 0.5], [-0.262, 0.08]], 0.29, 0.035, color), // prettier-ignore
    tube(0.092, 0.09, 0, 0.6, 0, SKIN, 'skin'),
    // Gola, zíper, bolsos e faixa.
    ...[-1, 1].map((s) => plate([[0, 0.43], [s * 0.115, 0.56], [s * 0.05, 0.57], [0, 0.52]], 0.03, 0.008, deep, 'cloth').translate(0, 0, -0.146)), // prettier-ignore
    rbox(0.014, 0.4, 0.012, 0, 0.23, -0.148, '#b9c0c8', 'steel', 0.004, 1),
    ...[-1, 1].flatMap((s) => [rbox(0.12, 0.12, 0.022, s * 0.125, 0.33, -0.146, deep, 'cloth', 0.01), rbox(0.126, 0.036, 0.028, s * 0.125, 0.385, -0.147, color, 'cloth', 0.01)]),
    rbox(0.42, 0.05, 0.02, 0, 0.4, 0.143, light(color, 0.75), 'plastic', 0.008),
    rbox(0.5, 0.05, 0.02, 0, 0.12, 0.146, dark, 'cloth', 0.008),
  ]);
}

function pelvisGeometry(dark: string): THREE.BufferGeometry {
  return merge([
    rbox(0.5, 0.15, 0.28, 0, -0.015, 0, dark, 'cloth', 0.045),
    rbox(0.525, 0.06, 0.305, 0, 0.045, 0, '#2a2420', 'rubber', 0.016),
    rbox(0.1, 0.066, 0.03, 0, 0.045, -0.152, '#c9a04a', 'brass', 0.01),
    rbox(0.09, 0.16, 0.13, 0.275, -0.05, 0.02, '#23272d', 'cloth', 0.02),
    rbox(0.08, 0.09, 0.1, -0.27, -0.005, 0.03, '#3c4650', 'cloth', 0.018),
  ]);
}

/** Coxa: articulação redonda em cima, descendo para -Y. */
const thighGeometry = (dark: string, right: boolean) =>
  merge([side([...arc(0, 0, 0.125, 0, Math.PI, 10), [-0.112, -THIGH - 0.03], [0.1, -THIGH - 0.03]], 0.215, 0.03, dark, 'cloth'), ...(right ? [rbox(0.03, 0.15, 0.14, 0.115, -0.17, 0, light(dark, 0.12), 'cloth', 0.012)] : [])]); // prettier-ignore

/** Canela com joelheira e bota. */
const shinGeometry = (dark: string) =>
  merge([
    side([...arc(0, 0, 0.105, 0, Math.PI, 8), [-0.098, -0.22], [0.095, -0.22]], 0.2, 0.026, dark, 'cloth'), // prettier-ignore
    rbox(0.17, 0.15, 0.07, 0, -0.015, -0.098, '#23272d', 'rubber', 0.03),
    side([[0.11, -0.16], [-0.112, -0.16], [-0.12, -0.25], [-0.235, -0.288], [-0.25, -SHIN + 0.03], [0.12, -SHIN + 0.03]], 0.225, 0.028, '#33291f', 'matte'), // prettier-ignore
    rbox(0.235, 0.042, 0.385, 0, -SHIN + 0.018, -0.066, '#15130f', 'rubber', 0.014, 1),
    ...[0, 1, 2].map((i) => rbox(0.12, 0.014, 0.02, 0, -0.2 - i * 0.03, -0.122 - i * 0.013, '#c8b48a', 'cloth', 0.005, 1)),
  ]);

/** Braço com ombreira redonda, apontando para -Z. */
const upperArmGeometry = (color: string) =>
  merge([
    paint(new THREE.SphereGeometry(0.1, 20, 14), color, 'plastic'),
    paint(new THREE.CylinderGeometry(0.074, 0.088, ARM, 18).rotateX(-Math.PI / 2).translate(0, 0, -ARM / 2), color, 'plastic'),
    paint(new THREE.SphereGeometry(0.076, 16, 12).translate(0, 0, -ARM), color, 'plastic'),
  ]);

/** Antebraço com punho e mão em garra na ponta. */
const forearmGeometry = (color: string, length = FOREARM) =>
  merge([
    paint(new THREE.CylinderGeometry(0.052, 0.074, length - 0.09, 18).rotateX(-Math.PI / 2).translate(0, 0, -(length - 0.09) / 2), color, 'plastic'),
    paint(new THREE.CylinderGeometry(0.06, 0.062, 0.045, 18).rotateX(-Math.PI / 2).translate(0, 0, -length + 0.12), light(color, -0.35), 'cloth'),
    ...handGeometry(SKIN).map((g) => g.scale(1.25, 1.25, 1.25).translate(0, 0, -length)),
  ]);

export interface FigureLook {
  color: string;
  dark: string;
  kind: number;
  /** Nome em cima da cabeça (só para aliados). */
  name: string | null;
}

const shadowTexture = () =>
  canvasTexture(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgb(0 0 0 / .62)');
    r.addColorStop(0.5, 'rgb(0 0 0 / .3)');
    r.addColorStop(1, 'rgb(0 0 0 / 0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });

/** Materiais e peças iguais para todos os bonecos. */
export class FigureKit {
  readonly skin = surfaceMaterial();
  /** Recém-nascido protegido: brilha claro. */
  readonly ghost = surfaceMaterial({ color: '#7fd4ff', power: 0.4 });
  /** Acabou de levar um tiro: pisca. */
  readonly struck = surfaceMaterial({ color: '#ffd9c0', power: 0.85 });
  readonly faces = Array.from({ length: 5 }, (_, i) => new THREE.MeshStandardMaterial({ map: faceTexture(i), roughness: 0.32 }));
  readonly helmet = helmetGeometry();
  readonly vest = vestGeometry();
  readonly blob = shadowTexture();
  readonly blobPlane = new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2);
  readonly head: THREE.BufferGeometry;

  constructor() {
    // Cilindro de quinas redondas com o pino em cima.
    const p: [number, number][] = [[0, 0.02], [0.14, 0.02], ...arc(0.14, 0.07, 0.05, -Math.PI / 2, 0, 5), ...arc(0.14, 0.31, 0.05, 0, Math.PI / 2, 5), [0.1, 0.36], [0.1, 0.405], [0.09, 0.415], [0, 0.415]]; // prettier-ignore
    this.head = new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 36); // prettier-ignore
    const { uv, position } = this.head.attributes;
    for (let i = 0; i < uv.count; i++) uv.setY(i, clamp((position.getY(i) - 0.03) / 0.32, 0.01, 0.99));
  }

  dispose(): void {
    for (const m of [this.skin, this.ghost, this.struck, ...this.faces]) {
      m.map?.dispose();
      m.dispose();
    }
    this.blob.dispose();
    for (const g of [this.helmet, this.vest, this.blobPlane, this.head]) g.dispose();
  }
}

interface Piece {
  o: THREE.Object3D;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  /** Meia altura: onde encosta no chão. */
  r: number;
}

const FALL = 2.6;
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const up = new THREE.Vector3();
const m4 = new THREE.Matrix4();
const dq = new THREE.Quaternion();
const X = new THREE.Vector3(1, 0, 0);

/** Coloca um osso em `from` apontando -Z para `to`. */
function aimBone(o: THREE.Object3D, from: V3, to: V3, ux: number, uy: number, uz: number): void {
  o.position.set(...from);
  o.quaternion.setFromRotationMatrix(m4.lookAt(v1.set(...from), v2.set(...to), up.set(ux, uy, uz)));
}

/** Boneco articulado: pés no chão, joelhos e cotovelos por cinemática inversa, molas no corpo todo. */
export class Figure {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly pelvis: THREE.Mesh;
  private readonly chest = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly gunRig = new THREE.Group();
  private readonly gun: THREE.Mesh;
  private readonly mag: THREE.Mesh;
  private readonly thighs: THREE.Mesh[] = [];
  private readonly shins: THREE.Mesh[] = [];
  private readonly arms: THREE.Mesh[] = [];
  private readonly forearms: THREE.Mesh[] = [];
  private readonly helmet: THREE.Mesh;
  private readonly hair: THREE.Mesh;
  private readonly vest: THREE.Mesh;
  private readonly tag: THREE.Sprite | null;
  private readonly blob: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly plastics: THREE.Mesh[] = [];
  private readonly pieces: Piece[];
  private readonly own: { dispose(): void }[] = [];
  private held = -99;
  private phase = 0;
  private clock = Math.random() * 9;
  private pace = 0;
  private vx = 0;
  private vz = 0;
  private vy = 0;
  private air = 0;
  private hipYaw = 0;
  private reload = -1;
  private raise = 0;
  private struckFor = 0;
  private fallen = -1;
  private swingFor = 0;
  private push = { x: 0, z: 0 };
  private readonly recoil = new Spring(260, 20);
  private readonly squash = new Spring(210, 15);
  private readonly leanX = new Spring(90, 13);
  private readonly leanZ = new Spring(90, 13);
  private readonly flinch = new Spring(240, 17);
  walked = 0;
  /** Aterrissou neste quadro: velocidade da queda, para a poeira. */
  landed = 0;

  constructor(
    private readonly kit: FigureKit,
    readonly look: FigureLook,
    shadows: boolean,
  ) {
    const part = (g: THREE.BufferGeometry, parent: THREE.Object3D, mine = true) => {
      const m = new THREE.Mesh(g, kit.skin);
      m.castShadow = shadows;
      m.receiveShadow = shadows;
      parent.add(m);
      this.plastics.push(m);
      if (mine) this.own.push(g);
      return m;
    };
    this.pelvis = part(pelvisGeometry(look.dark), this.body);
    const shin = shinGeometry(look.dark);
    const arm = upperArmGeometry(look.color);
    const fore = forearmGeometry(look.color);
    for (const s of [0, 1]) {
      this.thighs.push(part(thighGeometry(look.dark, s === 1), this.body));
      this.shins.push(part(shin, this.body, s === 0));
      this.arms.push(part(arm, this.body, s === 0));
      this.forearms.push(part(fore, this.body, s === 0));
    }
    part(chestGeometry(look.color, look.dark), this.chest);
    this.vest = part(kit.vest, this.chest, false);
    const skull = new THREE.Mesh(kit.head, kit.faces[look.kind % 5]);
    skull.castShadow = shadows;
    this.head.add(skull);
    this.hair = part(hairGeometry(look.kind, look.color), this.head);
    this.helmet = part(kit.helmet, this.head, false);
    this.gun = part(gunGeometry('pino', ['body', 'bolt']), this.gunRig, false);
    this.mag = part(gunGeometry('pino', ['mag']), this.gunRig, false);
    this.gunRig.scale.setScalar(GUN_SCALE);
    this.body.add(this.chest, this.head, this.gunRig);
    this.root.add(this.body);
    this.blob = new THREE.Mesh(
      kit.blobPlane,
      new THREE.MeshBasicMaterial({
        map: kit.blob,
        transparent: true,
        depthWrite: false,
        opacity: shadows ? 0.6 : 1,
      }),
    );
    this.own.push(this.blob.material);
    this.root.add(this.blob);
    this.tag = look.name ? this.addName(look.name, look.color) : null;
    this.root.visible = false;
    const piece = (o: THREE.Object3D, r: number): Piece => ({
      o,
      r,
      v: new THREE.Vector3(),
      spin: new THREE.Vector3(),
    });
    this.pieces = [
      piece(this.pelvis, 0.1),
      piece(this.chest, 0.17),
      piece(this.head, 0.19),
      piece(this.gunRig, 0.04),
      ...[...this.thighs, ...this.shins].map((o) => piece(o, 0.11)),
      ...[...this.arms, ...this.forearms].map((o) => piece(o, 0.08)),
    ];
  }

  private addName(name: string, color: string): THREE.Sprite {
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
    const mat = new THREE.SpriteMaterial({
      map,
      depthTest: false,
      depthWrite: false,
      fog: false,
      sizeAttenuation: false,
      toneMapped: false,
    });
    const s = new THREE.Sprite(mat);
    s.scale.set(0.2, 0.0375, 1);
    s.position.y = 2.2;
    s.renderOrder = 5;
    this.root.add(s);
    this.own.push(map, mat);
    return s;
  }

  get standing(): boolean {
    return this.root.visible && this.fallen < 0;
  }

  kick(): void {
    const w = TIJO_WEAPONS[this.held];
    if (w?.kind === 'knife') this.swingFor = 1;
    else this.recoil.hit(5 + (w?.kick ?? 0.01) * 130);
  }

  /** Levou um tiro vindo da direção (x, z): pisca, encolhe e, se cair, voa para lá. */
  hurt(x: number, z: number): void {
    this.struckFor = 0.09;
    this.flinch.hit(5);
    this.push = { x, z };
  }

  /** Boca do cano no mundo. */
  muzzle(out: THREE.Vector3): THREE.Vector3 {
    const [x, y, z] = muzzleOf(heldId(this.held));
    this.root.updateWorldMatrix(true, true);
    return this.gun.localToWorld(out.set(x / 100, y / 100, z / 100));
  }

  update(a: Actor, dt: number, floor: number): void {
    this.landed = 0;
    this.struckFor -= dt;
    if (!a.alive) {
      if (this.root.visible) this.fall(dt, floor);
      return;
    }
    const fresh = !this.standing;
    if (fresh) this.rise(a);
    const from = this.root.position;
    const step = Math.max(dt, 1 / 240);
    const jump = Math.hypot(a.x - from.x, a.z - from.z) > 1.5;
    const nx = fresh || jump ? 0 : (a.x - from.x) / step;
    const nz = fresh || jump ? 0 : (a.z - from.z) / step;
    const ny = fresh || jump ? 0 : (a.y - from.y) / step;
    const [ox, oz] = [this.vx, this.vz];
    this.vx = follow(this.vx, nx, 14, dt);
    this.vz = follow(this.vz, nz, 14, dt);
    from.set(a.x, a.y, a.z);
    this.root.rotation.y = a.yaw;
    this.clock += dt;

    const ground = (a.flags & TijoFlag.GROUND) !== 0;
    if (ground && this.air > 0.12) {
      this.landed = Math.min(9, Math.max(1, -this.vy));
      this.squash.hit(-1.1 - this.landed * 0.32);
    }
    if (!ground && this.air === 0 && ny > 1) this.squash.hit(2.2);
    this.air = ground ? 0 : this.air + dt;
    this.vy = follow(this.vy, ny, 25, dt);

    // Movimento visto de quem anda: para a frente é -Z, direita é +X.
    const [sin, cos] = [Math.sin(a.yaw), Math.cos(a.yaw)];
    const fwd = -this.vx * sin - this.vz * cos;
    const right = this.vx * cos - this.vz * sin;
    const speed = Math.hypot(fwd, right);
    this.pace = follow(this.pace, ground ? clamp(speed / 5, 0, 1) : 0, 12, dt);
    const back = fwd < -0.4 ? -1 : 1;
    const wantYaw = speed > 0.5 ? clamp(Math.atan2(-right * back, Math.abs(fwd) + 0.001), -0.95, 0.95) : 0;
    this.hipYaw = follow(this.hipYaw, wantYaw, 10, dt);
    if (ground) {
      this.phase += speed * dt * 3.3;
      this.walked += speed * dt;
    }

    const ax = ((this.vx - ox) * cos - (this.vz - oz) * sin) / step;
    const az = (-(this.vx - ox) * sin - (this.vz - oz) * cos) / step;
    const leanF = this.leanX.to(clamp(fwd * 0.026 + az * 0.006, -0.28, 0.28), dt);
    const leanS = this.leanZ.to(clamp(-right * 0.022 - ax * 0.005, -0.24, 0.24), dt);
    const squash = clamp(this.squash.to(0, dt), -0.24, 0.16);
    this.body.scale.set(1 - squash * 0.5, 1 + squash, 1 - squash * 0.5);

    this.pose(a, dt, ground, leanF, leanS);
    this.dress(a, floor);
  }

  private pose(a: Actor, dt: number, ground: boolean, leanF: number, leanS: number): void {
    const { pace, phase, hipYaw } = this;
    const w = TIJO_WEAPONS[a.held];
    const kind = w?.kind ?? 'grenade';
    const long = w !== undefined && kind !== 'pistol' && kind !== 'knife';
    if (a.held !== this.held) {
      this.held = a.held;
      this.raise = 1;
      this.reload = -1;
      this.gun.geometry = gunGeometry(heldId(a.held), ['body', 'bolt']);
      this.mag.geometry = gunGeometry(heldId(a.held), ['mag']);
      this.mag.visible = this.mag.geometry.attributes.position !== undefined;
    }
    this.raise = Math.max(0, this.raise - dt * 3.6);
    if (!(a.flags & TijoFlag.RELOADING)) this.reload = -1;
    else this.reload = Math.min(1, Math.max(0, this.reload) + dt / (w?.reload || 2));
    const r = reloadPose(Math.max(0, this.reload));
    const recoil = clamp(this.recoil.to(0, dt), -0.4, 1.4);
    const flinch = this.flinch.to(0, dt);
    this.swingFor = Math.max(0, this.swingFor - dt * 3.4);
    const cut = Math.sin(this.swingFor * Math.PI);
    const breath = Math.sin(this.clock * 1.9) * (1 - pace);

    // Quadril: sobe e desce com a passada, abaixa agachado.
    const crouch = a.crouch;
    const pelvisY = HIP - 0.045 - crouch * 0.36 - pace * 0.03 + Math.cos(phase * 2) * 0.026 * pace + breath * 0.004;
    const sway = Math.sin(phase) * 0.02 * pace;
    const pz = crouch * 0.05;
    this.pelvis.position.set(sway, pelvisY, pz);
    this.pelvis.rotation.set(-leanF * 0.4, hipYaw * 0.8 + Math.cos(phase) * 0.1 * pace, Math.sin(phase) * 0.05 * pace);

    // Pernas: o pé anda na direção do movimento, o joelho dobra para a frente.
    const [hs, hc] = [Math.sin(hipYaw), Math.cos(hipYaw)];
    const along = this.vx * -Math.sin(a.yaw) - this.vz * Math.cos(a.yaw) < -0.4 ? -1 : 1;
    for (const s of [0, 1]) {
      const sideX = s ? 0.125 : -0.125;
      const foot = footAt(phase + (s ? Math.PI : 0), 0.05 + 0.27 * pace, 0.2 * pace);
      const reach = foot.along * along * (pace > 0.03 ? 1 : 0);
      let z = -reach * hc + (s ? 0.05 : -0.05) * (1 - pace) + crouch * (s ? 0.2 : -0.17) * (1 - pace * 0.6);
      let y = 0.06 + foot.up;
      if (!ground) [y, z] = [0.06 + (s ? 0.2 : 0.09) * Math.min(1, this.air * 6), z + (s ? 0.14 : -0.12)];
      const x = sideX * (1 + 0.18 * (1 - pace)) * hc - reach * hs + sway * 0.4;
      const hip: V3 = [sway + sideX * hc, pelvisY - 0.03, pz - sideX * hs];
      const leg = bend(hip, [x, y + SHIN * 0.02, z], THIGH, SHIN - 0.03, [-hs * 0.8 + sideX * 0.6, 0.1, -hc]);
      this.bone(this.thighs[s], hip, leg.mid, hipYaw);
      this.bone(this.shins[s], leg.mid, leg.end, hipYaw);
    }

    // Tronco: ombro esquerdo avança para segurar arma longa; gira contra as pernas.
    const twist = (long ? -0.5 : kind === 'pistol' ? -0.12 : 0.1) - Math.cos(phase) * 0.12 * pace + cut * 0.5 + r.tilt * 0.12;
    const pitch = -leanF - crouch * 0.16 - 0.05 + a.pitch * 0.22 + recoil * 0.05 + flinch * 0.16;
    this.chest.position.set(sway, pelvisY + 0.055, pz);
    this.chest.rotation.set(pitch, twist, leanS - Math.sin(phase) * 0.035 * pace, 'YXZ');
    this.chest.scale.set(1, 1 + breath * 0.008, 1 + breath * 0.014);
    this.chest.updateMatrix();

    v1.set(0, 0.6, 0).applyMatrix4(this.chest.matrix);
    this.head.position.copy(v1);
    this.head.rotation.set(a.pitch * 0.62 - leanF * 0.15 - crouch * 0.05 + flinch * 0.3 - (long ? 0.05 : 0), long ? -0.07 : 0, leanS * 0.35 - (long ? 0.09 : 0), 'YXZ');

    // Arma: apoia no ombro direito e segue a mira; o resto é mola.
    v1.set(long ? 0.13 : 0.02, long ? 0.42 : 0.44, 0).applyMatrix4(this.chest.matrix);
    const aim = a.pitch - this.raise * 0.9 - r.tilt * (long ? 0.12 : -0.18) + recoil * (long ? 0.09 : 0.24) + flinch * 0.1;
    const ahead = (long ? 0.27 : kind === 'knife' ? 0.34 : 0.43) - recoil * 0.075 + cut * 0.2;
    this.gunRig.position.set(
      (long ? 0.1 : 0.05) - cut * 0.22 + sway * 0.5,
      v1.y + Math.sin(aim) * ahead - this.raise * 0.12 - r.tilt * 0.05 + Math.cos(phase * 2) * 0.01 * pace,
      v1.z - Math.cos(aim) * ahead,
    );
    this.gunRig.rotation.set(aim - cut * 0.7, cut * 1.1 + (kind === 'knife' ? 0.25 : 0) + r.tilt * 0.14, r.tilt * (long ? 0.42 : 0.3) + leanS * 0.4, 'YXZ');
    this.gunRig.updateMatrix();

    // Mãos: a direita no punho; a esquerda no guarda-mão ou carregando o pente.
    const model = modelOf(heldId(this.held));
    const drop = r.mag;
    this.mag.position.set(-drop * 0.05, -drop * 0.26, drop * 0.06);
    this.mag.rotation.x = drop * 0.5;
    if (this.mag.geometry.attributes.position) this.mag.visible = drop < 0.93;
    const grip = v1.set(0, -0.045, 0.045).applyMatrix4(this.gunRig.matrix);
    this.arm(1, [grip.x, grip.y, grip.z], [0.75, -0.8, 0.25], 0, 1, 0);
    if (model.fore) {
      const [fy, fz] = model.fore;
      const [my, mz] = model.mag;
      const h = r.hand;
      const at = v1
        .set(-0.012 - drop * 0.05, (fy + (my - 5 - fy) * h) / 100 - drop * 0.26 - 0.01, (Math.max(fz, -26) + (mz - Math.max(fz, -26)) * h) / 100 + drop * 0.06)
        .applyMatrix4(this.gunRig.matrix);
      this.arm(0, [at.x, at.y, at.z], [-0.55, -1, 0.1], 0, long ? 0.25 : 1, long ? -1 : 0);
    } else {
      // Mão livre balança com a corrida.
      const s = Math.cos(phase) * pace;
      this.arm(0, [-0.31, pelvisY + 0.17 + Math.abs(s) * 0.06, -0.14 - s * 0.2], [-0.5, -0.3, 1], 0, 1, 0);
    }
  }

  private bone(o: THREE.Mesh, from: V3, to: V3, yaw: number): void {
    // Perna é modelada para baixo: vira -Y para o osso, com a frente para onde o quadril aponta.
    aimBone(o, from, to, -Math.sin(yaw), 0.0001, -Math.cos(yaw));
    o.quaternion.multiply(dq.setFromAxisAngle(X, Math.PI / 2));
  }

  private arm(s: number, hand: V3, pole: V3, ux: number, uy: number, uz: number): void {
    const sh = v1.set(s ? 0.27 : -0.27, 0.455, 0).applyMatrix4(this.chest.matrix);
    const { mid, end } = bend([sh.x, sh.y, sh.z], hand, ARM, FOREARM, pole);
    aimBone(this.arms[s], [sh.x, sh.y, sh.z], mid, 0, 1, 0);
    aimBone(this.forearms[s], mid, end, ux, uy, uz);
  }

  private dress(a: Actor, floor: number): void {
    this.helmet.visible = (a.flags & TijoFlag.HELMET) !== 0;
    this.hair.visible = !this.helmet.visible;
    this.vest.visible = (a.flags & TijoFlag.ARMOR) !== 0;
    this.paintAs(this.struckFor > 0 ? this.kit.struck : a.flags & TijoFlag.PROTECTED ? this.kit.ghost : this.kit.skin);
    this.ground(a.y - floor);
  }

  /** Sombra no chão: menor e mais fraca quanto mais alto. */
  private ground(height: number): void {
    const k = clamp(1 - height / 2.4, 0, 1);
    this.blob.position.y = 0.025 - height;
    this.blob.scale.setScalar(0.55 + k * 0.45);
    this.blob.visible = k > 0;
    this.blob.material.opacity = k * (this.gun.castShadow ? 0.6 : 1);
  }

  private paintAs(mat: THREE.Material): void {
    if (this.plastics[0].material !== mat) for (const m of this.plastics) m.material = mat;
  }

  private rise(a: Actor): void {
    this.fallen = -1;
    this.root.visible = true;
    this.root.position.set(a.x, a.y, a.z);
    this.vx = this.vz = this.vy = this.air = this.pace = 0;
    for (const p of this.pieces) p.o.scale.setScalar(p.o === this.gunRig ? GUN_SCALE : 1);
    for (const s of [this.recoil, this.leanX, this.leanZ, this.flinch]) s.set(0);
    // Nasce esticando, como se caísse encaixado no chão.
    this.squash.set(-0.2);
    if (this.tag) this.tag.visible = true;
  }

  /** Caiu: congela um instante e desmonta nas próprias peças, que quicam e param no chão. */
  private fall(dt: number, floor: number): void {
    if (this.fallen < 0) {
      this.fallen = 0;
      if (this.tag) this.tag.visible = false;
      this.paintAs(this.kit.struck);
      this.body.scale.setScalar(1);
      const [sin, cos] = [Math.sin(this.root.rotation.y), Math.cos(this.root.rotation.y)];
      const px = this.push.x * cos - this.push.z * sin;
      const pz = this.push.x * sin + this.push.z * cos;
      const rnd = (n: number) => (Math.random() * 2 - 1) * n;
      for (const p of this.pieces) {
        const high = p.o.position.y;
        p.v.set(px * (1.3 + high) + rnd(1.1) + p.o.position.x * 3, 1.2 + high * 1.5 + Math.random() * 1.4, pz * (1.3 + high) + rnd(1.1));
        p.spin.set(rnd(9), rnd(6), rnd(9));
      }
      return;
    }
    this.fallen += dt;
    // Três quadros parado: o golpe aparece antes de voar tudo.
    if (this.fallen < 0.05) return;
    this.paintAs(this.kit.skin);
    this.ground(this.root.position.y - floor + this.fallen * 3);
    if (this.fallen > FALL) {
      this.root.visible = false;
      this.push = { x: 0, z: 0 };
      return;
    }
    const base = floor - this.root.position.y;
    const fade = 1 - smooth(FALL - 0.45, FALL, this.fallen);
    for (const p of this.pieces) {
      p.v.y -= 13 * dt;
      p.o.position.addScaledVector(p.v, dt);
      const low = base + p.r;
      if (p.o.position.y < low) {
        p.o.position.y = low;
        if (p.v.y < -1) p.v.y *= -0.36;
        else p.v.y = 0;
        p.v.x *= 0.62;
        p.v.z *= 0.62;
        p.spin.multiplyScalar(0.5);
      }
      const turn = p.spin.length();
      if (turn > 0.05) p.o.quaternion.premultiply(dq.setFromAxisAngle(v1.copy(p.spin).divideScalar(turn), turn * dt));
      p.o.scale.setScalar(Math.max(0.001, fade * (p.o === this.gunRig ? GUN_SCALE : 1)));
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const o of this.own) o.dispose();
  }
}
