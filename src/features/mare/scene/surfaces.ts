import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mareHash } from '@/contracts';

/** Tiling materials painted on small canvases when the game opens; colours come from the vertices. */
export type Surface = 'plank' | 'stone' | 'sheet' | 'plate' | 'concrete' | 'brick' | 'tile' | 'paint';

const SIZE = 128;
/** Metres covered by one repeat of the drawing. */
const SPAN: Record<Surface, number> = { plank: 1.5, stone: 1.5, sheet: 1.2, plate: 1.5, concrete: 3, brick: 1.2, tile: 1.2, paint: 3 };

type Ctx = CanvasRenderingContext2D;
const grey = (v: number) => `rgb(${v},${v},${v})`;

function speckle(c: Ctx, seed: number, amount: number, count = 900) {
  for (let i = 0; i < count; i++) {
    const v = mareHash(i, 3, seed);
    c.fillStyle = v > 0.5 ? `rgba(255,255,255,${amount})` : `rgba(0,0,0,${amount})`;
    const s = 1 + mareHash(i, 4, seed) * 2.5;
    c.fillRect(mareHash(i, 1, seed) * SIZE, mareHash(i, 2, seed) * SIZE, s, s);
  }
}

const PAINT: Record<Surface, (c: Ctx) => void> = {
  plank(c) {
    for (let r = 0; r < 4; r++) {
      const y = r * 32;
      const v = 205 + mareHash(r, 0, 9) * 45;
      c.fillStyle = grey(v);
      c.fillRect(0, y, SIZE, 32);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = `rgba(60,30,10,${0.08 + mareHash(r, i, 7) * 0.14})`;
        c.fillRect(0, y + 3 + mareHash(r, i, 5) * 26, SIZE, 1 + mareHash(r, i, 6) * 1.5);
      }
      c.fillStyle = 'rgba(20,10,5,.75)';
      c.fillRect(0, y, SIZE, 2);
      const x = Math.floor(mareHash(r, 2, 4) * 100) + 10;
      c.fillRect(x, y, 2, 32);
      c.fillStyle = 'rgba(30,20,15,.8)';
      for (const dx of [-5, 6]) for (const dy of [8, 23]) c.fillRect(x + dx, y + dy, 2, 2);
    }
  },
  stone(c) {
    c.fillStyle = grey(120);
    c.fillRect(0, 0, SIZE, SIZE);
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 3; k++) {
        const w = SIZE / 3;
        const x = k * w + (r % 2) * (w / 2);
        c.fillStyle = grey(190 + mareHash(r, k, 12) * 60);
        for (const ox of [0, -SIZE]) {
          c.beginPath();
          c.roundRect(x + ox + 1.5, r * 32 + 1.5, w - 3, 29, 6);
          c.fill();
        }
      }
    speckle(c, 21, 0.09);
  },
  sheet(c) {
    for (let x = 0; x < SIZE; x++) {
      c.fillStyle = grey(200 + Math.sin((x / SIZE) * Math.PI * 16) * 42);
      c.fillRect(x, 0, 1, SIZE);
    }
    for (let i = 0; i < 26; i++) {
      c.fillStyle = `rgba(120,60,25,${mareHash(i, 1, 31) * 0.28})`;
      c.fillRect(mareHash(i, 2, 31) * SIZE, mareHash(i, 3, 31) * SIZE, 3 + mareHash(i, 4, 31) * 9, 8 + mareHash(i, 5, 31) * 40);
    }
    c.fillStyle = 'rgba(0,0,0,.4)';
    c.fillRect(0, 0, SIZE, 2);
  },
  plate(c) {
    c.fillStyle = grey(225);
    c.fillRect(0, 0, SIZE, SIZE);
    speckle(c, 5, 0.05);
    c.strokeStyle = 'rgba(0,0,0,.55)';
    c.lineWidth = 3;
    c.strokeRect(0, 0, SIZE / 2, SIZE);
    c.strokeRect(SIZE / 2, SIZE / 2 - SIZE, SIZE / 2, SIZE);
    c.strokeRect(SIZE / 2, SIZE / 2, SIZE / 2, SIZE);
    c.fillStyle = 'rgba(0,0,0,.45)';
    for (const [x, y] of [[9, 9], [55, 9], [9, 119], [55, 119], [73, 73], [119, 73], [73, 55], [119, 55]]) {
      c.beginPath();
      c.arc(x, y, 3, 0, 7);
      c.fill();
    }
  },
  concrete(c) {
    c.fillStyle = grey(220);
    c.fillRect(0, 0, SIZE, SIZE);
    speckle(c, 8, 0.07, 1600);
    c.strokeStyle = 'rgba(0,0,0,.35)';
    c.lineWidth = 1.5;
    c.strokeRect(0, 0, SIZE, SIZE);
    c.beginPath();
    c.moveTo(20, 0);
    for (const [x, y] of [[32, 26], [24, 48], [44, 70], [40, 92]]) c.lineTo(x, y);
    c.stroke();
  },
  brick(c) {
    c.fillStyle = grey(150);
    c.fillRect(0, 0, SIZE, SIZE);
    for (let r = 0; r < 8; r++)
      for (let k = -1; k < 4; k++) {
        c.fillStyle = grey(180 + mareHash(r, (k + 4) % 4, 17) * 70);
        c.fillRect(k * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14);
      }
    speckle(c, 33, 0.08);
  },
  tile(c) {
    c.fillStyle = grey(110);
    c.fillRect(0, 0, SIZE, SIZE);
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 5; k++) {
        c.fillStyle = grey(180 + mareHash(r, k, 41) * 70);
        c.beginPath();
        c.ellipse(k * 32 + (r % 2) * 16, r * 32 + 10, 15, 21, 0, 0, Math.PI);
        c.rect(k * 32 + (r % 2) * 16 - 15, r * 32, 30, 11);
        c.fill();
      }
  },
  paint(c) {
    c.fillStyle = grey(238);
    c.fillRect(0, 0, SIZE, SIZE);
    speckle(c, 50, 0.05);
    for (let i = 0; i < 12; i++) {
      c.fillStyle = `rgba(110,80,50,${mareHash(i, 9, 52) * 0.25})`;
      c.fillRect(mareHash(i, 8, 52) * SIZE, 0, 2, 20 + mareHash(i, 7, 52) * 80);
    }
  },
};

export function canvasTexture(size: number, draw: (c: Ctx) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const materials = new Map<Surface, THREE.MeshLambertMaterial>();
export function surfaceMaterial(s: Surface): THREE.MeshLambertMaterial {
  let m = materials.get(s);
  if (!m) materials.set(s, (m = new THREE.MeshLambertMaterial({ vertexColors: true, map: canvasTexture(SIZE, PAINT[s]) })));
  return m;
}

const tint = new THREE.Color();
const placed = new THREE.Matrix4();

interface Slab {
  x: number;
  /** Bottom. */
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  yaw?: number;
}

/** Collects textured solids and bakes one mesh per surface. */
export class SurfaceBatch {
  private readonly parts = new Map<Surface, THREE.BufferGeometry[]>();

  box(surface: Surface, hex: number, s: Slab): this {
    const g = new THREE.BoxGeometry(s.w, s.h, s.d);
    // Faces come in the order +x -x +y -y +z -z, four corners each: repeat the drawing by real size.
    const uv = g.attributes.uv;
    const sizes = [[s.d, s.h], [s.d, s.h], [s.w, s.d], [s.w, s.d], [s.w, s.h], [s.w, s.h]];
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = sizes[i >> 2];
      uv.setXY(i, (uv.getX(i) * u) / SPAN[surface], (uv.getY(i) * v) / SPAN[surface]);
    }
    return this.push(surface, hex, g, s);
  }

  cylinder(surface: Surface, hex: number, s: Slab, sides = 18): this {
    const g = new THREE.CylinderGeometry(s.w / 2, s.w / 2, s.h, sides);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * Math.round(s.w * 3)) / SPAN[surface], (uv.getY(i) * s.h) / SPAN[surface]);
    return this.push(surface, hex, g, s);
  }

  /** Slope: low at local +z, high at -z. */
  ramp(surface: Surface, hex: number, s: Slab): this {
    const g = new THREE.BoxGeometry(s.w, s.h, s.d);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, -s.h / 2 + 0.04);
    g.computeVertexNormals();
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * s.w) / SPAN[surface], (uv.getY(i) * s.d) / SPAN[surface]);
    return this.push(surface, hex, g, s);
  }

  /** Steps instead of a flat slope. */
  steps(surface: Surface, hex: number, s: Slab, count = 9): this {
    const yaw = s.yaw ?? 0;
    for (let i = 0; i < count; i++) {
      const lz = s.d / 2 - ((i + 0.5) * s.d) / count;
      const h = ((i + 1) * s.h) / count;
      this.box(surface, hex, { x: s.x + lz * Math.sin(yaw), z: s.z + lz * Math.cos(yaw), y: s.y + Math.max(0, h - 0.5), w: s.w, h: Math.min(h, 0.5), d: s.d / count + 0.02, yaw });
    }
    return this;
  }

  private push(surface: Surface, hex: number, geometry: THREE.BufferGeometry, s: Slab): this {
    const g = geometry.toNonIndexed();
    geometry.dispose();
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    tint.setHex(hex);
    for (let i = 0; i < p.count; i++) {
      const k = 0.78 + 0.22 * Math.min(1, (p.getY(i) + s.h / 2) / 1.6);
      colors.set([tint.r * k, tint.g * k, tint.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.applyMatrix4(placed.makeRotationY(s.yaw ?? 0).setPosition(s.x, s.y + s.h / 2, s.z));
    const list = this.parts.get(surface);
    if (list) list.push(g);
    else this.parts.set(surface, [g]);
    return this;
  }

  build(shadow = true): THREE.Group {
    const group = new THREE.Group();
    for (const [surface, parts] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(parts)!, surfaceMaterial(surface));
      for (const p of parts) p.dispose();
      mesh.castShadow = mesh.receiveShadow = shadow;
      group.add(mesh);
    }
    return group;
  }
}

export function disposeGroup(group: THREE.Object3D): void {
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose();
  });
  group.removeFromParent();
}
