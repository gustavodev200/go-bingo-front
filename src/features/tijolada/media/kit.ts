import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partsOf } from './gun-parts';

const tmpColor = new THREE.Color();

/** Pinta a geometria inteira com uma cor nos vértices: peças de várias cores viram uma malha só. */
export function tint<T extends THREE.BufferGeometry>(geo: T, color: string): T {
  tmpColor.set(color);
  const n = geo.attributes.position.count;
  const data = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) tmpColor.toArray(data, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(data, 3));
  return geo;
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number, color: string): THREE.BufferGeometry {
  return tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
}

export function tube(r: number, h: number, x: number, y: number, z: number, color: string, sides = 10, top = r): THREE.BufferGeometry {
  return tint(new THREE.CylinderGeometry(top, r, h, sides).translate(x, y, z), color);
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(list);
  for (const g of list) g.dispose();
  return out;
}

const guns = new Map<string, THREE.BufferGeometry>();
/** Modelo da arma, em metros, com o cano para -Z. Fica guardado: há uma dúzia deles no jogo inteiro. */
export function gunGeometry(id: string): THREE.BufferGeometry {
  let g = guns.get(id);
  if (!g) {
    g = merge(
      // Cada peça um fio maior que a anterior: faces no mesmo plano ficariam cintilando.
      partsOf(id).map(([x, y, z, w0, h0, d0, color, shape], i) => {
        const [w, h, d] = [w0 + i * 0.05, h0 + i * 0.05, d0 + i * 0.05];
        return shape === 'tube' ? tint(d > h ? new THREE.CylinderGeometry(w / 2, w / 2, d, 8).rotateX(Math.PI / 2).translate(x, y, z) : new THREE.CylinderGeometry(w / 2, w / 2, h, 8).translate(x, y, z), color) : box(w, h, d, x, y, z, color);
      }),
    ).scale(0.01, 0.01, 0.01);
    guns.set(id, g);
  }
  return g;
}

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  if (g) draw(g);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Solta da placa de vídeo tudo que está pendurado em `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
