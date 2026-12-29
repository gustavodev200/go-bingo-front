import * as THREE from 'three';
import { TIJO_SMOKE_RADIUS, TIJO_SMOKE_TIME, type TijoFrameSmoke } from '@/contracts';

const m4 = new THREE.Matrix4();
const v = new THREE.Vector3();
const s = new THREE.Vector3();
const dq = new THREE.Quaternion();
const color = new THREE.Color();
const AXIS = new THREE.Vector3(0.6, 0.64, 0.48);
const FWD = new THREE.Vector3(0, 0, 1);
const rnd = (a: number) => (Math.random() * 2 - 1) * a;

interface Bit {
  live: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  sx: number;
  sy: number;
  sz: number;
  q: THREE.Quaternion;
  spin: number;
  age: number;
  life: number;
  gravity: number;
  floor: number;
}
type Spec = Partial<Omit<Bit, 'live' | 'q' | 'age'>> & Pick<Bit, 'x' | 'y' | 'z' | 'life'>;
const REST: Omit<Bit, 'live' | 'q' | 'age'> = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  sx: 0.06,
  sy: 0.06,
  sz: 0.06,
  spin: 0,
  life: 1,
  gravity: 0,
  floor: 0,
};

/** Peças sólidas numa malha só. Os objetos nascem todos aqui: em jogo nada é alocado. */
class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly bits: Bit[];
  private next = 0;
  private live = 0;

  constructor(size: number, geometry: THREE.BufferGeometry, material: THREE.Material) {
    this.mesh = new THREE.InstancedMesh(geometry, material, size);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.bits = Array.from({ length: size }, () => ({
      ...REST,
      live: false,
      age: 0,
      q: new THREE.Quaternion(),
    }));
    m4.makeScale(0, 0, 0);
    for (let i = 0; i < size; i++) {
      this.mesh.setMatrixAt(i, m4);
      this.mesh.setColorAt(i, color.set('#fff'));
    }
    this.mesh.visible = false;
  }

  add(c: string, power: number, spec: Spec, face?: THREE.Vector3): void {
    const i = this.next;
    this.next = (i + 1) % this.bits.length;
    const b = this.bits[i];
    if (!b.live) this.live++;
    Object.assign(b, REST, spec);
    b.live = true;
    b.age = 0;
    if (face) b.q.setFromUnitVectors(FWD, face);
    else b.q.setFromAxisAngle(AXIS, Math.random() * 6);
    this.mesh.setColorAt(i, color.set(c).multiplyScalar(power));
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    this.mesh.visible = this.live > 0;
    if (!this.live) return;
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i];
      if (!b.live) continue;
      b.age += dt;
      if (b.age >= b.life) {
        b.live = false;
        this.live--;
        this.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0));
        continue;
      }
      b.vy -= b.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const low = b.floor + b.sy / 2;
      if (b.gravity && b.y < low) {
        b.y = low;
        b.vy *= -0.4;
        b.vx *= 0.6;
        b.vz *= 0.6;
        b.spin *= 0.5;
      }
      if (b.spin) b.q.premultiply(dq.setFromAxisAngle(AXIS, b.spin * dt));
      const k = Math.min(1, (1 - b.age / b.life) * 4);
      this.mesh.setMatrixAt(i, m4.compose(v.set(b.x, b.y, b.z), b.q, s.set(b.sx * k, b.sy * k, b.sz * k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

interface Puff {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Tamanho no começo e no fim, em metros. */
  from: number;
  to: number;
  alpha: number;
  life: number;
  gravity: number;
  /** Atrito com o ar. */
  drag: number;
  /** 1 = luz (soma), 0 = fumaça (cobre). */
  light: number;
}
const CALM: Puff = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  from: 0.1,
  to: 0.3,
  alpha: 0.5,
  life: 0.5,
  gravity: 0,
  drag: 2,
  light: 0,
};
const F = 13;

/** Partículas macias (poeira, fumaça, faísca, fogo): quadradinhos virados para a câmera, num desenho só. */
class Soft {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  /** Por partícula: posição, velocidade, idade, vida, tamanhos, opacidade, gravidade e atrito. */
  private readonly data: Float32Array;
  private readonly spot: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly tone: THREE.InstancedBufferAttribute;
  private next = 0;
  private live = 0;

  constructor(private readonly size: number) {
    this.data = new Float32Array(size * F);
    const plane = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    g.setAttribute('uv', plane.attributes.uv);
    const attr = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(size * n), n).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    // `spot`: posição e tamanho; `look`: opacidade, giro e luz; `tone`: cor.
    g.setAttribute('spot', (this.spot = attr(4)));
    g.setAttribute('look', (this.look = attr(3)));
    g.setAttribute('tone', (this.tone = attr(3)));
    g.instanceCount = size;
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 spot; attribute vec3 look; attribute vec3 tone;
        varying vec2 vUv; varying vec3 vTone; varying vec2 vLook;
        void main(){
          vUv = uv - .5; vTone = tone; vLook = look.xz;
          float c = cos(look.y), n = sin(look.y);
          vec4 mv = viewMatrix * vec4(spot.xyz, 1.);
          mv.xy += mat2(c, n, -n, c) * position.xy * spot.w;
          gl_Position = spot.w > 0. ? projectionMatrix * mv : vec4(2., 2., 2., 1.);
        }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vTone; varying vec2 vLook;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
        void main(){
          float d = length(vUv) * 2.;
          float body = smoothstep(1., .15, d + (noise(vUv * 5. + vTone.xy * 3.) - .5) * .7 * (1. - vLook.y));
          float a = body * vLook.x;
          if (a < .004) discard;
          // Fumaça ganha um lado claro e outro escuro.
          vec3 col = vTone * mix(.78 + .44 * smoothstep(-.4, .4, vUv.y), 1., vLook.y);
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - vLook.y));
        }`,
    });
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  add(c: string, power: number, spec: Partial<Puff>): void {
    const i = this.next;
    this.next = (i + 1) % this.size;
    const o = i * F;
    const d = this.data;
    if (d[o + 7] <= 0) this.live++;
    const p = Object.assign(shared, CALM, spec);
    d[o] = p.x;
    d[o + 1] = p.y;
    d[o + 2] = p.z;
    d[o + 3] = p.vx;
    d[o + 4] = p.vy;
    d[o + 5] = p.vz;
    d[o + 6] = 0;
    d[o + 7] = p.life;
    d[o + 8] = p.from;
    d[o + 9] = p.to;
    d[o + 10] = p.alpha;
    d[o + 11] = p.gravity;
    d[o + 12] = p.drag;
    this.look.setXYZ(i, 0, Math.random() * 6, p.light);
    color.set(c).multiplyScalar(power);
    this.tone.setXYZ(i, color.r, color.g, color.b);
    this.tone.needsUpdate = true;
  }

  update(dt: number): void {
    this.mesh.visible = this.live > 0;
    if (!this.live) return;
    const d = this.data;
    for (let i = 0; i < this.size; i++) {
      const o = i * F;
      if (d[o + 7] <= 0) continue;
      d[o + 6] += dt;
      const k = d[o + 6] / d[o + 7];
      if (k >= 1) {
        d[o + 7] = 0;
        this.live--;
        this.spot.setW(i, 0);
        continue;
      }
      const slow = Math.exp(-d[o + 12] * dt);
      d[o + 3] *= slow;
      d[o + 4] = d[o + 4] * slow - d[o + 11] * dt;
      d[o + 5] *= slow;
      d[o] += d[o + 3] * dt;
      d[o + 1] += d[o + 4] * dt;
      d[o + 2] += d[o + 5] * dt;
      const grow = 1 - (1 - k) * (1 - k);
      this.spot.setXYZW(i, d[o], d[o + 1], d[o + 2], d[o + 8] + (d[o + 9] - d[o + 8]) * grow);
      // Aparece rápido, some devagar.
      this.look.setX(i, d[o + 10] * Math.min(1, k * 12) * (1 - k) * (2 - (1 - k)));
    }
    this.spot.needsUpdate = this.look.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
const shared: Puff = { ...CALM };

const LUMPS = 34;
const MAX_SMOKES = 6;

/** Bola de fumaça amassada: superfície fechada, para ninguém ver através dela. */
function lumpGeometry(detail: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.62, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.09 * Math.sin(v.x * 9 + 1) * Math.cos(v.y * 8) + 0.07 * Math.sin(v.z * 11 + v.x * 5);
    p.setXYZ(i, v.x * k, v.y * k, v.z * k);
    v.normalize();
    g.attributes.normal.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Riscos de tiro, lascas, faíscas, poeira, explosões e fumaça. */
export class Fx {
  readonly group = new THREE.Group();
  private readonly solid: Pool;
  private readonly brass: Pool;
  private readonly glow: Pool;
  private readonly soft: Soft;
  private readonly smoke: THREE.InstancedMesh;
  private readonly lumps: [number, number, number, number][];
  private readonly flare: THREE.PointLight | null;
  private readonly trail = new Map<number, number>();

  constructor(
    private readonly few: boolean,
    lights: boolean,
  ) {
    this.solid = new Pool(few ? 90 : 200, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.4 }));
    this.brass = new Pool(few ? 16 : 40, new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.9 }));
    this.glow = new Pool(
      60,
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.soft = new Soft(few ? 160 : 420);
    this.solid.mesh.castShadow = lights;
    this.smoke = new THREE.InstancedMesh(
      lumpGeometry(few ? 1 : 3),
      new THREE.MeshLambertMaterial({
        emissive: '#59616b',
        emissiveIntensity: 0.62,
      }),
      LUMPS * MAX_SMOKES,
    );
    this.smoke.frustumCulled = false;
    this.smoke.visible = false;
    // Espalha as bolas por dentro da esfera (espiral), para tampar a visão de qualquer lado.
    this.lumps = Array.from({ length: LUMPS }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / LUMPS;
      const r = Math.sqrt(1 - y * y);
      const a = i * 2.39996;
      const k = i % 3 === 0 ? 0.4 : 0.78;
      return [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k, 1.4 + (i % 4) * 0.16];
    });
    for (let i = 0; i < LUMPS * MAX_SMOKES; i++) this.smoke.setColorAt(i, color.setScalar(0.34 + (i % 5) * 0.008));
    this.flare = lights ? new THREE.PointLight('#ffa94a', 0, 9, 1.8) : null;
    this.group.add(this.solid.mesh, this.brass.mesh, this.glow.mesh, this.smoke, this.soft.mesh);
    if (this.flare) this.group.add(this.flare);
  }

  private shine(x: number, y: number, z: number, power: number): void {
    if (!this.flare || this.flare.intensity > power) return;
    this.flare.position.set(x, y, z);
    this.flare.intensity = power;
  }

  tracer(from: THREE.Vector3, x: number, y: number, z: number): void {
    v.set(x - from.x, y - from.y, z - from.z);
    const len = v.length();
    if (len < 1.5) return;
    v.divideScalar(len);
    // Pedaço do caminho, voando: deixa ver de onde veio sem virar um laser.
    const part = Math.min(len * 0.6, 4.5);
    const speed = Math.max(70, (len - part) / 0.07);
    this.glow.add(
      '#ffcf70',
      2.4,
      {
        x: from.x + v.x * (part / 2 + 0.3),
        y: from.y + v.y * (part / 2 + 0.3),
        z: from.z + v.z * (part / 2 + 0.3),
        vx: v.x * speed,
        vy: v.y * speed,
        vz: v.z * speed,
        sx: 0.014,
        sy: 0.014,
        sz: part,
        life: Math.max(0.03, (len - part) / speed),
      },
      v,
    );
  }

  flash(p: THREE.Vector3): void {
    this.soft.add('#ffc258', 3.5, {
      x: p.x,
      y: p.y,
      z: p.z,
      from: 0.34,
      to: 0.5,
      alpha: 1,
      life: 0.055,
      light: 1,
    });
    this.soft.add('#d9dade', 0.8, {
      x: p.x,
      y: p.y,
      z: p.z,
      vy: 0.5,
      from: 0.08,
      to: 0.42,
      alpha: 0.28,
      life: 0.5,
    });
    this.shine(p.x, p.y, p.z, 5);
  }

  /** Bala na parede: faísca, lasca da cor do bloco e uma nuvem de pó. */
  impact(x: number, y: number, z: number, c: string, n = 4): void {
    const count = this.few ? Math.ceil(n / 2) : n;
    for (let i = 0; i < count; i++) {
      const a = 0.02 + Math.random() * 0.035;
      this.solid.add(c, 1, {
        x,
        y,
        z,
        vx: rnd(1.9),
        vy: 1 + Math.random() * 2.2,
        vz: rnd(1.9),
        sx: a,
        sy: a * 0.7,
        sz: a * 1.2,
        spin: rnd(16),
        gravity: 12,
        life: 0.6 + Math.random() * 0.4,
      });
      this.soft.add('#ffb347', 4, {
        x,
        y,
        z,
        vx: rnd(3.4),
        vy: rnd(2.4) + 1.2,
        vz: rnd(3.4),
        from: 0.035,
        to: 0.01,
        alpha: 1,
        life: 0.16 + Math.random() * 0.16,
        gravity: 9,
        drag: 1,
        light: 1,
      });
    }
    this.soft.add(c, 0.95, {
      x,
      y,
      z,
      vx: rnd(0.4),
      vy: 0.35,
      vz: rnd(0.4),
      from: 0.07,
      to: 0.5,
      alpha: 0.42,
      life: 0.55,
    });
  }

  /** Bala no boneco: lascas de plástico e um estalo claro. */
  strike(x: number, y: number, z: number, c: string): void {
    this.soft.add('#fff1cf', 2.6, {
      x,
      y,
      z,
      from: 0.16,
      to: 0.42,
      alpha: 0.9,
      life: 0.08,
      light: 1,
    });
    for (let i = 0; i < (this.few ? 3 : 7); i++) {
      const a = 0.025 + Math.random() * 0.035;
      this.solid.add(i % 3 ? c : '#f2c230', 1, {
        x,
        y,
        z,
        vx: rnd(2.6),
        vy: 0.8 + Math.random() * 2.4,
        vz: rnd(2.6),
        sx: a,
        sy: a,
        sz: a,
        spin: rnd(18),
        gravity: 12,
        life: 0.7 + Math.random() * 0.4,
      });
    }
  }

  /** Boneco desmontando: as peças grandes são dele mesmo; aqui vão os cacos e o pó. */
  shatter(x: number, y: number, z: number, c: string, dark: string): void {
    for (let i = 0; i < (this.few ? 8 : 20); i++) {
      const a = 0.035 + Math.random() * 0.06;
      this.solid.add([c, dark, '#f2c230'][i % 3], 1, {
        x: x + rnd(0.2),
        y: y + 0.4 + Math.random(),
        z: z + rnd(0.2),
        vx: rnd(3.4),
        vy: 1.5 + Math.random() * 3.4,
        vz: rnd(3.4),
        sx: a,
        sy: a * 0.6,
        sz: a,
        spin: rnd(14),
        gravity: 12,
        life: 1.1 + Math.random() * 0.8,
        floor: y,
      });
    }
    this.dust(x, y + 0.6, z, 1.6, 6);
  }

  /** Poeira no pé: corrida, pulo e queda. */
  dust(x: number, y: number, z: number, size = 0.5, n = 2): void {
    for (let i = 0; i < (this.few ? Math.ceil(n / 2) : n); i++)
      this.soft.add('#d8c3a0', 0.9, {
        x: x + rnd(0.12 * size),
        y: y + 0.06,
        z: z + rnd(0.12 * size),
        vx: rnd(1.1 * size),
        vy: 0.25 + Math.random() * 0.4,
        vz: rnd(1.1 * size),
        from: 0.1 * size,
        to: 0.75 * size,
        alpha: 0.34,
        life: 0.45 + Math.random() * 0.3,
      });
  }

  /** Cápsula vazia saltando da arma. */
  shell(p: THREE.Vector3, rx: number, rz: number, red: boolean): void {
    const k = 1.5 + Math.random() * 0.8;
    this.brass.add(red ? '#c8302a' : '#e0ad4c', 1, {
      x: p.x,
      y: p.y,
      z: p.z,
      vx: rx * k + rnd(0.3),
      vy: 1.5 + Math.random() * 0.7,
      vz: rz * k + rnd(0.3),
      sx: red ? 0.02 : 0.012,
      sy: red ? 0.02 : 0.012,
      sz: red ? 0.055 : 0.032,
      spin: 14 + Math.random() * 14,
      gravity: 11,
      life: 1.4,
    });
  }

  boom(kind: number, x: number, y: number, z: number): void {
    if (kind === 0) {
      const few = this.few;
      this.shine(x, y + 0.8, z, 60);
      this.soft.add('#fff0c0', 5, {
        x,
        y: y + 0.6,
        z,
        from: 1.2,
        to: 4.6,
        alpha: 1,
        life: 0.14,
        light: 1,
      });
      for (let i = 0; i < (few ? 9 : 22); i++)
        this.soft.add(['#ffd27a', '#ff9a2e', '#ff5a1c'][i % 3], 2.6, {
          x: x + rnd(0.3),
          y: y + 0.4 + Math.random() * 0.4,
          z: z + rnd(0.3),
          vx: rnd(9),
          vy: 1 + Math.random() * 6,
          vz: rnd(9),
          from: 0.5,
          to: 1.7,
          alpha: 0.85,
          life: 0.26 + Math.random() * 0.24,
          drag: 6,
          light: 0.8,
        });
      for (let i = 0; i < (few ? 8 : 20); i++)
        this.soft.add(i % 2 ? '#3a3734' : '#6d6863', 0.9, {
          x: x + rnd(0.6),
          y: y + 0.4 + Math.random() * 0.8,
          z: z + rnd(0.6),
          vx: rnd(4),
          vy: 1 + Math.random() * 2.6,
          vz: rnd(4),
          from: 0.6,
          to: 2.6,
          alpha: 0.55,
          life: 1 + Math.random() * 0.9,
          drag: 2.6,
          gravity: -0.5,
        });
      for (let i = 0; i < (few ? 8 : 24); i++)
        this.soft.add('#ffb14a', 5, {
          x,
          y: y + 0.4,
          z,
          vx: rnd(11),
          vy: 2 + Math.random() * 8,
          vz: rnd(11),
          from: 0.09,
          to: 0.02,
          alpha: 1,
          life: 0.5 + Math.random() * 0.5,
          gravity: 14,
          drag: 0.8,
          light: 1,
        });
      for (let i = 0; i < (few ? 8 : 20); i++) {
        const a = 0.07 + Math.random() * 0.12;
        this.solid.add(i % 2 ? '#4a4f57' : '#8b929b', 1, {
          x: x + rnd(0.4),
          y: y + 0.3,
          z: z + rnd(0.4),
          vx: rnd(6),
          vy: 3 + Math.random() * 5,
          vz: rnd(6),
          sx: a,
          sy: a * 0.7,
          sz: a,
          spin: rnd(14),
          gravity: 12,
          life: 1.2 + Math.random() * 0.6,
        });
      }
    } else if (kind === 1) {
      this.shine(x, y + 0.4, z, 90);
      this.soft.add('#ffffff', 6, {
        x,
        y: y + 0.3,
        z,
        from: 2,
        to: 6,
        alpha: 1,
        life: 0.2,
        light: 1,
      });
      for (let i = 0; i < 12; i++)
        this.soft.add('#e8f2ff', 5, {
          x,
          y: y + 0.3,
          z,
          vx: rnd(10),
          vy: rnd(8),
          vz: rnd(10),
          from: 0.12,
          to: 0.02,
          alpha: 1,
          life: 0.4,
          gravity: 8,
          light: 1,
        });
    } else this.dust(x, y, z, 2.4, 8);
  }

  /** Rastro atrás da granada: um sopro a cada 4 centésimos. */
  follow(id: number, x: number, y: number, z: number, now: number): void {
    if (now - (this.trail.get(id) ?? 0) < 40) return;
    if (this.trail.size > 24) this.trail.clear();
    this.trail.set(id, now);
    this.soft.add('#eef1f4', 0.9, {
      x,
      y,
      z,
      from: 0.07,
      to: 0.26,
      alpha: 0.3,
      life: 0.4,
    });
  }

  update(dt: number, now: number, smokes: readonly TijoFrameSmoke[]): void {
    this.solid.update(dt);
    this.brass.update(dt);
    this.glow.update(dt);
    if (this.flare) this.flare.intensity = this.flare.intensity < 0.05 ? 0 : this.flare.intensity * Math.exp(-16 * dt);
    this.smoke.visible = smokes.length > 0;
    if (smokes.length) this.billow(dt, now, smokes);
    this.soft.update(dt);
  }

  private billow(dt: number, now: number, smokes: readonly TijoFrameSmoke[]): void {
    const n = Math.min(MAX_SMOKES, smokes.length);
    this.smoke.count = n * LUMPS;
    for (let j = 0; j < n; j++) {
      const [, cx, cy, cz, left] = smokes[j];
      const age = TIJO_SMOKE_TIME - left;
      const open = Math.min(1, Math.max(0.05, age / 0.7));
      const size = open * (2 - open) * Math.min(1, left / 1.2 + 0.02);
      const r = TIJO_SMOKE_RADIUS * size;
      for (let i = 0; i < LUMPS; i++) {
        const [px, py, pz, k] = this.lumps[i];
        const sway = Math.sin(now / 1100 + i) * 0.07;
        dq.setFromAxisAngle(AXIS, i + now / 7000);
        v.set(cx / 100 + px * r + sway, Math.max(0.2, cy / 100 + py * r), cz / 100 + pz * r);
        this.smoke.setMatrixAt(j * LUMPS + i, m4.compose(v, dq, s.setScalar(k * size * (1 + 0.05 * Math.sin(now / 700 + i * 2)))));
      }
      // Névoa macia por cima da superfície: esconde as emendas das bolas e o contorno.
      if (this.few || left < 0.8) continue;
      for (let i = Math.floor(dt * (70 / n + 15) + Math.random()); i > 0; i--) {
        const a = Math.random() * Math.PI * 2;
        const up = Math.random();
        const flat = Math.sqrt(1 - up * up);
        const [ox, oz] = [Math.cos(a) * flat, Math.sin(a) * flat];
        this.soft.add('#d9dde2', 0.72, {
          x: cx / 100 + ox * (r * 0.78 + 1.15),
          y: 0.35 + up * (r * 0.78 + 1),
          z: cz / 100 + oz * (r * 0.78 + 1.15),
          vx: ox * 0.25,
          vy: 0.22,
          vz: oz * 0.25,
          from: 1.5,
          to: 2.3,
          alpha: 0.8,
          life: 1.4,
        });
      }
    }
    this.smoke.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const p of [this.solid, this.brass, this.glow, this.soft]) p.dispose();
    this.smoke.geometry.dispose();
    (this.smoke.material as THREE.Material).dispose();
    this.smoke.dispose();
    this.flare?.dispose();
  }
}
