import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { modelOf, MATS, type Group, type Part } from './gun-parts';
import { FINISH, type Finish } from './materials';

const tmpColor = new THREE.Color();

/** Deixa a geometria pronta para juntar: sem índice nem UV, com cor e acabamento em cada vértice. */
export function paint(geo: THREE.BufferGeometry, color: string, finish: Finish): THREE.BufferGeometry {
  let g = geo;
  if (geo.index) {
    g = geo.toNonIndexed();
    geo.dispose();
  }
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  tmpColor.set(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const surf = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    tmpColor.toArray(col, i * 3);
    surf.set(FINISH[finish], i * 2);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 2));
  return g;
}

export function rbox(w: number, h: number, d: number, x: number, y: number, z: number, color: string, finish: Finish = 'plastic', r = 0.02, seg = 2): THREE.BufferGeometry {
  return paint(new RoundedBoxGeometry(w, h, d, seg, r).translate(x, y, z), color, finish);
}

/** Tubo de pé, com raios diferentes embaixo e em cima se precisar. */
export function tube(r: number, h: number, x: number, y: number, z: number, color: string, finish: Finish = 'plastic', top = r, sides = 20): THREE.BufferGeometry {
  return paint(new THREE.CylinderGeometry(top, r, h, sides).translate(x, y, z), color, finish);
}

/** Desenho no plano XY com espessura em Z e quinas chanfradas. */
export function plate(points: readonly (readonly [number, number])[], depth: number, bevel: number, color: string, finish: Finish = 'plastic', segments = 2): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const thick = Math.max(0.0001, depth - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: segments,
    steps: 1,
  });
  g.translate(0, 0, -thick / 2);
  const soft = toCreasedNormals(g, 0.62);
  if (soft !== g) g.dispose();
  return paint(soft, color, finish);
}

/** Perfil lateral em (z, y) com largura em X. */
export function side(points: readonly (readonly [number, number])[], width: number, bevel: number, color: string, finish: Finish = 'plastic', segments = 2): THREE.BufferGeometry {
  return plate(points, width, bevel, color, finish, segments).rotateY(-Math.PI / 2);
}

export function arc(cx: number, cy: number, r: number, from: number, to: number, n = 8): [number, number][] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const out = mergeGeometries(list);
  for (const g of list) g.dispose();
  return out;
}

function partGeometry(p: Part): THREE.BufferGeometry {
  const [color, finish] = MATS[p.m];
  if (p.s === 'poly') return side(p.p, p.w, p.b ?? 0.3, color, finish, 1).translate(p.x ?? 0, 0, 0);
  if (p.s === 'box') return paint(new THREE.BoxGeometry(...p.size).translate(...p.at), color, finish);
  const [z0, z1] = p.z;
  return paint(new THREE.CylinderGeometry(p.r, p.r2 ?? p.r, z1 - z0, 14).rotateX(Math.PI / 2).translate(p.x ?? 0, p.y, (z0 + z1) / 2), color, finish);
}

const guns = new Map<string, THREE.BufferGeometry>();
/** Modelo da arma, em metros, com o cano para -Z. Fica guardado: há uma dúzia deles no jogo inteiro. */
export function gunGeometry(id: string, groups: readonly Group[] = ['body', 'bolt', 'mag']): THREE.BufferGeometry {
  const key = `${id}:${groups.join()}`;
  let g = guns.get(key);
  if (!g) {
    const list = modelOf(id)
      .parts.filter((p) => groups.includes(p.g ?? 'body'))
      .map(partGeometry);
    g = list.length ? merge(list).scale(0.01, 0.01, 0.01) : new THREE.BufferGeometry();
    guns.set(key, g);
  }
  return g;
}

/** Mão em garra no fim de um antebraço que aponta para -Z; a garra abraça o eixo Y. */
export function handGeometry(skin: string): THREE.BufferGeometry[] {
  const claw = new THREE.TorusGeometry(0.043, 0.0175, 10, 18, 4.5).rotateZ(-Math.PI / 2 + (Math.PI * 2 - 4.5) / 2 + Math.PI);
  // Altura da garra: estica no eixo dela, como um pedaço de cano cortado.
  claw.scale(1, 1, 2.1).rotateX(Math.PI / 2);
  claw.computeVertexNormals();
  return [paint(claw, skin, 'skin'), paint(new THREE.CylinderGeometry(0.03, 0.033, 0.06, 14).rotateX(Math.PI / 2).translate(0, 0, 0.07), skin, 'skin')];
}

/**
 * Mão de luva para a primeira pessoa, no mesmo encaixe da garra: antebraço em -Z, dedos fechados em volta do eixo Y.
 * `s` = 1 para a direita e -1 para a esquerda; `r` é o raio do que ela segura.
 * `under`: palma por baixo, dedos subindo pelo outro lado (apoio de arma longa).
 */
export function gloveGeometry(s: number, r: number, color: string, pad: string, under = false): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const thick = 0.0098;
  const ring = r + thick * 0.8;
  const [from, arcLen] = [-0.5, 3.5];
  for (let i = 0; i < 4; i++) {
    const y = 0.031 - i * 0.0205;
    const t = thick * (i === 3 ? 0.88 : 1);
    const reach = arcLen - (i === 3 ? 0.3 : i === 0 ? 0.15 : 0);
    const finger = new THREE.TorusGeometry(ring, t, 10, 20, reach).rotateZ(from).rotateX(-Math.PI / 2);
    out.push(paint(finger.scale(s, 1, 1).translate(0, y, 0), color, 'cloth'));
    const tip = from + reach;
    out.push(paint(new THREE.SphereGeometry(t, 10, 8).translate(Math.cos(tip) * ring * s, y, -Math.sin(tip) * ring), color, 'cloth'));
    // Proteção em cima da junta.
    const k = 0.55;
    out.push(paint(new RoundedBoxGeometry(0.009, 0.015, 0.02, 2, 0.004).rotateY(k * s).translate(Math.cos(k) * (ring + t) * s, y, -Math.sin(k) * (ring + t)), pad, 'rubber'));
  }
  out.push(paint(new RoundedBoxGeometry(0.03, 0.088, 0.066, 3, 0.014).rotateY(-0.35 * s).translate((ring + 0.001) * s * 0.86, 0, ring * 0.72 + 0.012), color, 'cloth'));
  out.push(
    paint(
      new THREE.CapsuleGeometry(0.0118, 0.044, 4, 10)
        .rotateX(-1.15)
        .rotateY(0.2 * s)
        .translate(-ring * 0.72 * s, 0.036, ring * 0.35),
      color,
      'cloth',
    ),
  );
  if (under) for (const g of out) g.rotateY(-1.05 * s);
  const wrist = under ? 0 : ring * 0.55 * s;
  out.push(paint(new THREE.CylinderGeometry(0.03, 0.034, 0.075, 18).rotateX(-Math.PI / 2).translate(wrist, 0, ring + 0.065), color, 'cloth'));
  out.push(paint(new THREE.TorusGeometry(0.0335, 0.0065, 8, 22).translate(wrist, 0, ring + 0.095), pad, 'rubber'));
  for (const g of out) if (s < 0 && g.attributes.position) flipIfMirrored(g);
  return out;
}

/** Escala negativa vira as faces do avesso: troca a ordem dos vértices das que ficaram ao contrário. */
function flipIfMirrored(g: THREE.BufferGeometry): void {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const [a, b, c, m] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    m.fromBufferAttribute(n, i);
    if (b.clone().sub(a).cross(c.clone().sub(a)).dot(m) >= 0) continue;
    for (const attr of [p, n])
      for (let k = 0; k < 3; k++) {
        const keep = attr.array[(i + 1) * 3 + k];
        attr.array[(i + 1) * 3 + k] = attr.array[(i + 2) * 3 + k];
        attr.array[(i + 2) * 3 + k] = keep;
      }
  }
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
