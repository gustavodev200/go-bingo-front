import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface Pose {
  at?: [number, number, number];
  rot?: [number, number, number];
  scale?: number | [number, number, number];
}

const matrix = new THREE.Matrix4();
const quaternion = new THREE.Quaternion();
const euler = new THREE.Euler();
const color = new THREE.Color();

/**
 * Sculpts a model out of simple solids, all baked into a single geometry with vertex colours:
 * one draw call per model, no textures and nothing to download.
 */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];

  /** `shade` darkens the bottom of the part, a cheap ambient occlusion. */
  add(geometry: THREE.BufferGeometry, hex: number, { at = [0, 0, 0], rot = [0, 0, 0], scale = 1 }: Pose = {}, shade = 0.18): this {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    geometry.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    color.setHex(hex);
    for (let i = 0; i < pos.count; i++) {
      const t = max.y > min.y ? (pos.getY(i) - min.y) / (max.y - min.y) : 1;
      const k = 1 - shade * (1 - t);
      colors[i * 3] = color.r * k;
      colors[i * 3 + 1] = color.g * k;
      colors[i * 3 + 2] = color.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    quaternion.setFromEuler(euler.set(...rot));
    const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale);
    g.applyMatrix4(matrix.compose(new THREE.Vector3(...at), quaternion, s));
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, hex: number, pose?: Pose, shade?: number) {
    return this.add(new THREE.BoxGeometry(w, h, d), hex, pose, shade);
  }
  /** Cylinder or cone: top and bottom radius. */
  tube(top: number, bottom: number, h: number, hex: number, pose?: Pose, sides = 8, shade?: number) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), hex, pose, shade);
  }
  ball(r: number, hex: number, pose?: Pose, detail = 8, shade?: number) {
    return this.add(new THREE.SphereGeometry(r, detail, Math.max(4, Math.round(detail * 0.7))), hex, pose, shade);
  }
  /** Rounded limb. */
  pill(r: number, len: number, hex: number, pose?: Pose, shade?: number) {
    return this.add(new THREE.CapsuleGeometry(r, len, 3, 8), hex, pose, shade);
  }
  /** Faceted lump: rocks and foliage. `rough` pushes the vertices around. */
  lump(r: number, hex: number, pose?: Pose, rough = 0.18, detail = 1, seed = 1, shade = 0.35) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // Same offset for coincident corners, so the faces stay joined.
      const key = Math.round(p.getX(i) * 97) * 7 + Math.round(p.getY(i) * 97) * 13 + Math.round(p.getZ(i) * 97) * 29 + seed * 101;
      const n = Math.sin(key) * 43758.5453;
      const k = 1 + (n - Math.floor(n) - 0.5) * 2 * rough;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return this.add(g, hex, pose, shade);
  }
  /** Solid of revolution from [radius, height] points. */
  lathe(points: [number, number][], hex: number, pose?: Pose, sides = 10, shade?: number) {
    return this.add(
      new THREE.LatheGeometry(
        points.map(([x, y]) => new THREE.Vector2(x, y)),
        sides,
      ),
      hex,
      pose,
      shade,
    );
  }

  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    if (!merged) throw new Error('empty kit');
    merged.computeBoundingSphere();
    return merged;
  }
}

/** Shared by everything sculpted with a Kit. */
export const solidMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
export const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
