import * as THREE from 'three';
import { MARE_CELL, MARE_HALF, MARE_SIZE, mareNoise, type MareMap } from '@/contracts';
import { canvasTexture } from './surfaces';

const N = MARE_SIZE / MARE_CELL + 1;
/** Cells per side of a chunk. */
const CHUNK = 25;

const hex = (v: number) => new THREE.Color(v);
const GRASS = hex(0x6f9440);
const JUNGLE = hex(0x47742f);
const SAND = hex(0xe2cb95);
const WET = hex(0xa98f64);
const DRY = hex(0xc48a51);
const CLAY = hex(0xa8623a);
const ROCK = hex(0x85817a);
const PEAK = hex(0xa9ada6);
const PATH = hex(0xa48b61);

const mix = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Colour of the ground, also used by the paper map. */
export function groundColor(map: MareMap, x: number, z: number, h: number, slope: number, out: THREE.Color): THREE.Color {
  const lake = map.lakeAt(x, z);
  const rough = mareNoise(x / 9, z / 9, map.seed + 60);
  const dry = map.dryness(x, z);
  const open = mix(0.48, 0.62, mareNoise(x / 90, z / 90, map.seed + 6));
  out.copy(JUNGLE).lerp(GRASS, open * 0.8 + rough * 0.2);
  out.lerp(rough > 0.55 ? DRY : CLAY, dry * (0.65 + rough * 0.3));
  if (!lake) out.lerp(SAND, 1 - mix(1.8, 3.6, h + rough));
  out.lerp(WET, 1 - mix(lake ? lake.level + 0.1 : 0.1, lake ? lake.level + 0.9 : 0.9, h));
  out.lerp(ROCK, mix(0.55, 0.95, slope + (rough - 0.5) * 0.25));
  out.lerp(PEAK, mix(38, 62, h + rough * 8) * 0.75);
  const place = map.placeAt(x, z, 4);
  if (place) out.lerp(PATH, 0.75 * (1 - mix(place.r * 0.7, place.r + 4, Math.hypot(x - place.x, z - place.z))));
  return out.multiplyScalar(0.88 + rough * 0.24);
}

export function buildTerrain(map: MareMap): THREE.Group {
  const group = new THREE.Group();
  const h = map.heights;
  const at = (i: number, j: number) => h[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
  const detail = canvasTexture(256, (c) => {
    c.fillStyle = 'rgb(228,228,228)';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const light = Math.random() > 0.5;
      c.fillStyle = light ? 'rgba(255,255,255,.22)' : 'rgba(40,40,30,.16)';
      c.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 5);
    }
  });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: detail });
  const tint = new THREE.Color();
  const side = CHUNK + 1;
  const index: number[] = [];
  for (let j = 0; j < CHUNK; j++)
    for (let i = 0; i < CHUNK; i++) {
      const a = j * side + i;
      // Same diagonal as MareMap.height.
      index.push(a, a + side, a + 1, a + 1, a + side, a + side + 1);
    }
  for (let cj = 0; cj < (N - 1) / CHUNK; cj++)
    for (let ci = 0; ci < (N - 1) / CHUNK; ci++) {
      const pos = new Float32Array(side * side * 3);
      const nor = new Float32Array(side * side * 3);
      const col = new Float32Array(side * side * 3);
      const uv = new Float32Array(side * side * 2);
      let top = -Infinity;
      for (let j = 0; j < side; j++)
        for (let i = 0; i < side; i++) {
          const gi = ci * CHUNK + i;
          const gj = cj * CHUNK + j;
          const k = j * side + i;
          const x = gi * MARE_CELL - MARE_HALF;
          const z = gj * MARE_CELL - MARE_HALF;
          const y = at(gi, gj);
          top = Math.max(top, y);
          pos.set([x, y, z], k * 3);
          const nx = at(gi - 1, gj) - at(gi + 1, gj);
          const nz = at(gi, gj - 1) - at(gi, gj + 1);
          const len = Math.hypot(nx, 2 * MARE_CELL, nz);
          nor.set([nx / len, (2 * MARE_CELL) / len, nz / len], k * 3);
          groundColor(map, x, z, y, Math.hypot(nx, nz) / (2 * MARE_CELL), tint);
          col.set([tint.r, tint.g, tint.b], k * 3);
          uv.set([x / 5, z / 5], k * 2);
        }
      // Open sea floor nobody can see.
      if (top < -9) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(index);
      const mesh = new THREE.Mesh(g, material);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  return group;
}
