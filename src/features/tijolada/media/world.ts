import * as THREE from 'three';
import { TIJO_BOXES, TIJO_COLORS, TIJO_HALF_X, TIJO_HALF_Z, TIJO_WALL_H, type TijoBox } from '@/contracts';
import { canvasTexture } from './kit';

const STUD = 0.4;
const SKY = '#8fd0f5';

type Face = { pos: number[]; nor: number[]; uv: number[]; col: number[] };
const face = (): Face => ({ pos: [], nor: [], uv: [], col: [] });

/** Quantos pinos cabem no lado: a textura e os pinos de verdade usam a mesma conta. */
const studs = (len: number) => Math.max(1, Math.round(len / STUD));

function quad(f: Face, a: number[], b: number[], c: number[], d: number[], n: number[], u: number, v: number, color: THREE.Color): void {
  f.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  f.uv.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v);
  for (let i = 0; i < 6; i++) {
    f.nor.push(...n);
    f.col.push(color.r, color.g, color.b);
  }
}

function addBox(sides: Face, tops: Face, b: TijoBox, color: THREE.Color): void {
  const { x0, y0, z0, x1, y1, z1 } = b;
  const h = (y1 - y0) / STUD;
  const w = studs(x1 - x0) / 2;
  const d = studs(z1 - z0) / 2;
  quad(sides, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], w, h, color);
  quad(sides, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], w, h, color);
  quad(sides, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], d, h, color);
  quad(sides, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], d, h, color);
  if (y0 > 0) quad(sides, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], w, d, color);
  quad(tops, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], studs(x1 - x0), studs(z1 - z0), color);
}

function meshOf(f: Face, map: THREE.Texture): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(f.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(f.col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map, vertexColors: true }));
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

const tiled = (t: THREE.Texture) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};

/** Um bloco 2x1 visto de lado: friso claro em cima, sombra embaixo e nas emendas. */
const brickTexture = () =>
  tiled(
    canvasTexture(128, 128, (g) => {
      g.fillStyle = '#f2f2f2';
      g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 128, 10);
      g.fillStyle = 'rgb(0 0 0 / .26)';
      g.fillRect(0, 122, 128, 6);
      g.fillStyle = 'rgb(0 0 0 / .18)';
      g.fillRect(124, 0, 4, 128);
      g.fillStyle = 'rgb(255 255 255 / .6)';
      g.fillRect(0, 0, 4, 122);
    }),
  );

/** Um pino visto de cima. */
const studTexture = () =>
  tiled(
    canvasTexture(64, 64, (g) => {
      g.fillStyle = '#ececec';
      g.fillRect(0, 0, 64, 64);
      const ring = (dx: number, dy: number, r: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(32 + dx, 32 + dy, r, 0, Math.PI * 2);
        g.fill();
      };
      ring(4, 5, 20, 'rgb(0 0 0 / .22)');
      ring(0, 0, 19, '#d2d2d2');
      ring(-1, -1, 17, '#ffffff');
    }),
  );

export interface World {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  /** Pinos de verdade em cima dos caixotes: só na qualidade alta. */
  studs: THREE.InstancedMesh;
}

/** O mapa inteiro em duas malhas (lados e topos), mais os pinos. */
export function buildWorld(): World {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 38, 110);
  const sides = face();
  const tops = face();
  const c = new THREE.Color();
  const paint = (i: number) => c.set(TIJO_COLORS[i]);

  // Chão em placas, com as cores dos times perto das bases.
  const [ground, ...solid] = TIJO_BOXES;
  const P = 4;
  for (let x = ground.x0; x < ground.x1; x += P)
    for (let z = ground.z0; z < ground.z1; z += P) {
      const x1 = Math.min(ground.x1, x + P);
      const z1 = Math.min(ground.z1, z + P);
      const mid = (x + x1) / 2;
      if (Math.abs(mid) > 16) c.set(mid < 0 ? '#e39a86' : '#8fb3e3');
      else paint(ground.c);
      c.offsetHSL(0, 0, ((Math.round(x / P) + Math.round(z / P)) & 1 ? 1 : -1) * 0.022);
      quad(tops, [x, 0, z1], [x1, 0, z1], [x1, 0, z], [x, 0, z], [0, 1, 0], studs(x1 - x), studs(z1 - z), c);
    }
  for (const b of solid) addBox(sides, tops, b, paint(b.c));

  // Cidade de blocos do lado de fora, só enfeite.
  const far: [number, number, number, number, number, string][] = [
    [-30, -24, 7, 7, 11, '#e98a7f'],
    [-14, -25, 9, 6, 8, '#f3d36b'],
    [2, -27, 7, 8, 14, '#9ec5ee'],
    [17, -25, 9, 6, 9, '#8fce97'],
    [32, -20, 7, 9, 12, '#f0b07a'],
    [36, 4, 8, 10, 9, '#d9dde2'],
    [30, 23, 8, 7, 13, '#e98a7f'],
    [12, 26, 9, 7, 9, '#9ec5ee'],
    [-5, 26, 8, 7, 12, '#f0b07a'],
    [-22, 25, 9, 6, 8, '#8fce97'],
    [-36, 6, 8, 11, 10, '#f3d36b'],
  ];
  for (const [x, z, w, d, h, color] of far) {
    addBox(sides, tops, { x0: x - w / 2, x1: x + w / 2, y0: -2, y1: h, z0: z - d / 2, z1: z + d / 2, c: 0 }, c.set(color));
    addBox(sides, tops, { x0: x - w / 4, x1: x + w / 4, y0: h, y1: h + 1.6, z0: z - d / 4, z1: z + d / 4, c: 0 }, c.set(color).multiplyScalar(0.88));
  }
  scene.add(meshOf(sides, brickTexture()), meshOf(tops, studTexture()));

  const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -2, 0), new THREE.MeshLambertMaterial({ color: '#8cc97a' }));
  scene.add(base);

  // Nuvens de blocos.
  const clouds = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false }), 18);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 18; i++) {
    const a = Math.floor(i / 3) * 1.05 + 0.4;
    const k = i % 3;
    m.makeScale(k === 1 ? 14 : 8, k === 1 ? 4 : 2.6, 6);
    m.setPosition(Math.cos(a) * 85 + (k - 1) * 8, 34 + (k === 1 ? 1 : 0), Math.sin(a) * 85);
    clouds.setMatrixAt(i, m);
  }
  scene.add(clouds);

  // Pinos em relevo nos topos que dão para ver de perto.
  const spots: [number, number, number, number][] = [];
  for (const b of solid) {
    if (b.y1 > 3.3 || b.y1 >= TIJO_WALL_H) continue;
    const nx = studs(b.x1 - b.x0);
    const nz = studs(b.z1 - b.z0);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) spots.push([b.x0 + ((i + 0.5) * (b.x1 - b.x0)) / nx, b.y1, b.z0 + ((j + 0.5) * (b.z1 - b.z0)) / nz, b.c]);
  }
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 8).translate(0, 0.035, 0), new THREE.MeshLambertMaterial(), spots.length);
  spots.forEach(([x, y, z, i], n) => {
    pins.setMatrixAt(n, m.makeTranslation(x, y, z));
    pins.setColorAt(n, paint(i));
  });
  pins.receiveShadow = true;
  scene.add(pins);

  scene.add(new THREE.HemisphereLight('#eaf6ff', '#b9a98a', 2.1));
  const sun = new THREE.DirectionalLight('#fff3d6', 2.3);
  sun.position.set(-16, 30, 11);
  const s = sun.shadow.camera;
  s.left = -TIJO_HALF_X - 6;
  s.right = TIJO_HALF_X + 6;
  s.top = TIJO_HALF_Z + 8;
  s.bottom = -TIJO_HALF_Z - 8;
  s.near = 1;
  s.far = 80;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.04;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  return { scene, sun, studs: pins };
}
