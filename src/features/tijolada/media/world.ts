import * as THREE from 'three';
import { TIJO_BOXES, TIJO_COLORS, TIJO_HALF_X, TIJO_HALF_Z, TIJO_WALL_H, type TijoBox } from '@/contracts';
import { canvasTexture } from './kit';
import { brickShader, SUN_DIR } from './materials';

const STUD = 0.4;
const HAZE = '#c4dff0';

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

function meshOf(f: Face, map: THREE.Texture, relief: THREE.Texture | null, side: boolean): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(f.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(f.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(f.uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(f.col, 3));
  const mat = relief
    ? new THREE.MeshStandardMaterial({ map, vertexColors: true, normalMap: relief, roughness: side ? 0.42 : 0.55, envMapIntensity: 0.75 })
    : new THREE.MeshLambertMaterial({ map, vertexColors: true });
  brickShader(mat, side);
  const m = new THREE.Mesh(g, mat);
  m.matrixAutoUpdate = false;
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

const tiled = <T extends THREE.Texture>(t: T): T => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};

/** Um bloco 2x1 visto de lado: friso claro em cima, emenda escura e riscos de uso. */
const brickTexture = () =>
  tiled(
    canvasTexture(256, 256, (g) => {
      g.fillStyle = '#efefef';
      g.fillRect(0, 0, 256, 256);
      const down = g.createLinearGradient(0, 0, 0, 256);
      down.addColorStop(0, 'rgb(255 255 255 / .5)');
      down.addColorStop(1, 'rgb(0 0 0 / .1)');
      g.fillStyle = down;
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 26; i++) {
        g.strokeStyle = `rgb(${i % 2 ? '255 255 255' : '60 50 40'} / .07)`;
        g.beginPath();
        g.moveTo((i * 97) % 256, (i * 61) % 256);
        g.lineTo(((i * 97) % 256) + 30 + (i % 5) * 9, ((i * 61) % 256) + (i % 7) * 4 - 12);
        g.stroke();
      }
      g.fillStyle = 'rgb(0 0 0 / .42)';
      g.fillRect(0, 248, 256, 8);
      g.fillRect(251, 0, 5, 256);
    }),
  );

/** Um pino visto de cima. */
const studTexture = () =>
  tiled(
    canvasTexture(128, 128, (g) => {
      g.fillStyle = '#e4e4e4';
      g.fillRect(0, 0, 128, 128);
      const ring = (dx: number, dy: number, r: number, c: string) => {
        g.fillStyle = c;
        g.beginPath();
        g.arc(64 + dx, 64 + dy, r, 0, Math.PI * 2);
        g.fill();
      };
      ring(9, 11, 40, 'rgb(0 0 0 / .1)');
      ring(5, 6, 40, 'rgb(0 0 0 / .16)');
      ring(0, 0, 38, '#c4c4c4');
      ring(-1, -1, 35, '#f6f6f6');
    }),
  );

/** Relevo a partir de uma altura desenhada por conta: quinas dos blocos e pinos. */
function reliefTexture(height: (u: number, v: number) => number, strength: number): THREE.DataTexture {
  const N = 128;
  const data = new Uint8Array(N * N * 4);
  const at = (x: number, y: number) => height(((x + N) % N) / N, ((y + N) % N) / N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const ny = (at(x, y - 1) - at(x, y + 1)) * strength;
      const len = Math.hypot(nx, ny, 1);
      data.set([(nx / len) * 127 + 128, (ny / len) * 127 + 128, (1 / len) * 127 + 128, 255], (y * N + x) * 4);
    }
  const t = new THREE.DataTexture(data, N, N);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  tiled(t);
  return t;
}
const ramp = (a: number, b: number, v: number) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const brickRelief = () => reliefTexture((u, v) => ramp(0, 0.035, Math.min(u, 1 - u)) * ramp(0, 0.06, Math.min(v, 1 - v)), 1.6);
const studRelief = () => reliefTexture((u, v) => ramp(0.31, 0.27, Math.hypot(u - 0.5, v - 0.5)), 2);

/** Céu com degradê, sol e nuvens macias, desenhado uma vez. */
function skyDome(): THREE.Mesh {
  const map = canvasTexture(2048, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#2f7fd6');
    sky.addColorStop(0.55, '#7cbdf0');
    sky.addColorStop(0.9, '#d3e9f7');
    sky.addColorStop(1, '#e6eef2');
    g.fillStyle = sky;
    g.fillRect(0, 0, 2048, 512);
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let c = 0; c < 15; c++) {
      const [cx, cy, size] = [rand() * 2048, 190 + rand() * 210, 40 + rand() * 70];
      for (const [tone, dy] of [
        ['178 198 220', 0.22],
        ['255 255 255', 0],
      ] as const)
        // prettier-ignore
        for (let i = 0; i < 26; i++) {
          const x = cx + (rand() - 0.5) * size * 4.2;
          const r = size * (0.3 + rand() * 0.45) * (1 - Math.abs(x - cx) / (size * 3.2));
          const y = cy - rand() * r * 0.7 + size * dy;
          // Repete na emenda, para a volta fechar.
          for (const wrap of [-2048, 0, 2048]) {
            const p = g.createRadialGradient(x + wrap, y, 0, x + wrap, y, Math.max(1, r));
            p.addColorStop(0, `rgb(${tone} / .34)`);
            p.addColorStop(1, `rgb(${tone} / 0)`);
            g.fillStyle = p;
            g.fillRect(x + wrap - r, y - r, r * 2, r * 2);
          }
        }
    }
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(118, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.53), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -1;
  return dome;
}

export interface World {
  scene: THREE.Scene;
  sun: THREE.DirectionalLight;
  /** Pinos de verdade em cima dos caixotes: só na qualidade alta. */
  studs: THREE.InstancedMesh;
  sky: THREE.Object3D;
}

/** O mapa inteiro em duas malhas (lados e topos), mais os pinos. */
export function buildWorld(rich: boolean): World {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(HAZE);
  scene.fog = new THREE.Fog(HAZE, 30, 135);
  const sky = skyDome();
  scene.add(sky);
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
      if (Math.abs(mid) > 16) c.set(mid < 0 ? '#cf9a84' : '#8ea8c8');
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
  scene.add(meshOf(sides, brickTexture(), rich ? brickRelief() : null, true), meshOf(tops, studTexture(), rich ? studRelief() : null, false));

  const base = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -2, 0), new THREE.MeshLambertMaterial({ color: '#8cc97a' }));
  scene.add(base);

  const m = new THREE.Matrix4();
  // Pinos em relevo nos topos que dão para ver de perto.
  const spots: [number, number, number, number][] = [];
  for (const b of solid) {
    if (b.y1 > 3.3 || b.y1 >= TIJO_WALL_H) continue;
    const nx = studs(b.x1 - b.x0);
    const nz = studs(b.z1 - b.z0);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) spots.push([b.x0 + ((i + 0.5) * (b.x1 - b.x0)) / nx, b.y1, b.z0 + ((j + 0.5) * (b.z1 - b.z0)) / nz, b.c]);
  }
  const pins = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.112, 0.12, 0.075, 14).translate(0, 0.0375, 0),
    rich ? new THREE.MeshStandardMaterial({ roughness: 0.45, envMapIntensity: 0.75 }) : new THREE.MeshLambertMaterial(),
    spots.length,
  );
  spots.forEach(([x, y, z, i], n) => {
    pins.setMatrixAt(n, m.makeTranslation(x, y, z));
    pins.setColorAt(n, paint(i));
  });
  pins.receiveShadow = true;
  scene.add(pins);

  // Com reflexo de ambiente o céu já ilumina; a luz de preenchimento só completa.
  scene.add(new THREE.HemisphereLight('#dcecff', '#b39a72', rich ? 0.55 : 1.7));
  const sun = new THREE.DirectionalLight('#ffeccb', rich ? 3.1 : 2.6);
  sun.position.copy(SUN_DIR).multiplyScalar(36);
  const s = sun.shadow.camera;
  s.left = -TIJO_HALF_X - 6;
  s.right = TIJO_HALF_X + 6;
  s.top = TIJO_HALF_Z + 8;
  s.bottom = -TIJO_HALF_Z - 8;
  s.near = 1;
  s.far = 80;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 2.4;
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  return { scene, sun, studs: pins, sky };
}
