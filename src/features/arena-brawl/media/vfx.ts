import * as THREE from 'three';
import type {
  BrawlHeroConfig,
  BrawlProjectileKind,
  BrawlProjectileSnap,
} from '@/contracts';
import type { AimPreview } from '../bus';

function makeConeShape(range: number, angleDeg: number): THREE.Shape {
  const halfRad = ((angleDeg / 2) * Math.PI) / 180;
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  const segs = 20;
  // Desenhado em -Y para que rotation.x = -Math.PI/2 aponte para +Z com normal +Y
  for (let i = segs; i >= 0; i--) {
    const a = -halfRad + (i / segs) * (halfRad * 2);
    shape.lineTo(Math.sin(a) * range, -Math.cos(a) * range);
  }
  shape.closePath();
  return shape;
}

function makeLaneShape(range: number, halfWidth: number): THREE.Shape {
  const shape = new THREE.Shape();
  const arrowLen = Math.min(0.65, range * 0.25);
  const shaftEnd = Math.max(0.2, range - arrowLen);
  const headHalf = halfWidth * 1.45;
  shape.moveTo(-halfWidth, 0);
  shape.lineTo(halfWidth, 0);
  shape.lineTo(halfWidth, -shaftEnd);
  shape.lineTo(headHalf, -shaftEnd);
  shape.lineTo(0, -range);
  shape.lineTo(-headHalf, -shaftEnd);
  shape.lineTo(-halfWidth, -shaftEnd);
  shape.closePath();
  return shape;
}

export class AimTelegraph {
  readonly group = new THREE.Group();

  private readonly mainMesh: THREE.Mesh;
  private readonly mainMat: THREE.MeshBasicMaterial;
  private readonly ringMesh: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly fillCircle: THREE.Mesh;
  private readonly fillMat: THREE.MeshBasicMaterial;
  private readonly arcLine: THREE.Line;
  private readonly arcMat: THREE.LineBasicMaterial;
  private readonly rangePreview: THREE.Mesh;
  private readonly rangePreviewMat: THREE.MeshBasicMaterial;

  private lastShapeKey = '';

  constructor() {
    this.mainMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mainMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mainMat);
    this.mainMesh.position.y = 0.06;

    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 36), this.ringMat);
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.position.y = 0.07;

    this.fillMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.fillCircle = new THREE.Mesh(new THREE.CircleGeometry(1, 36), this.fillMat);
    this.fillCircle.rotation.x = -Math.PI / 2;
    this.fillCircle.position.y = 0.055;

    this.rangePreviewMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.rangePreview = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1, 48),
      this.rangePreviewMat,
    );
    this.rangePreview.rotation.x = -Math.PI / 2;
    this.rangePreview.position.y = 0.05;

    const arcPoints = Array.from({ length: 21 }, () => new THREE.Vector3());
    this.arcMat = new THREE.LineBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.9,
    });
    this.arcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPoints),
      this.arcMat,
    );

    this.group.add(
      this.mainMesh,
      this.fillCircle,
      this.ringMesh,
      this.rangePreview,
      this.arcLine,
    );
    this.group.visible = false;
  }

  private setMainShape(key: string, shape: THREE.Shape, color: number, opacity: number): void {
    this.mainMat.color.setHex(color);
    this.mainMat.opacity = opacity;
    if (key === this.lastShapeKey) return;
    this.lastShapeKey = key;
    const old = this.mainMesh.geometry;
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    this.mainMesh.geometry = geo;
    old.dispose();
  }

  update(
    pos: { x: number; z: number } | null,
    hero: BrawlHeroConfig | null,
    aim: AimPreview,
  ): void {
    if (!pos || !hero || !aim.active) {
      this.group.visible = false;
      return;
    }

    this.group.visible = true;
    this.group.position.set(pos.x, 0, pos.z);
    const rot = Math.atan2(aim.dx, aim.dz);
    const mag = Math.max(0, Math.min(1, aim.mag));

    this.mainMesh.visible = false;
    this.ringMesh.visible = false;
    this.fillCircle.visible = false;
    this.rangePreview.visible = false;
    this.arcLine.visible = false;

    if (aim.kind === 'kick' || aim.kind === 'super_kick') {
      const isPower = aim.kind === 'super_kick';
      this.mainMesh.visible = true;
      this.mainMesh.rotation.y = rot;
      this.setMainShape(
        `kick:${isPower}`,
        makeLaneShape(isPower ? 9.0 : 6.0, isPower ? 0.34 : 0.24),
        isPower ? 0xf97316 : 0xfef08a,
        isPower ? 0.42 : 0.34,
      );
      return;
    }

    if (aim.kind === 'super') {
      const sup = hero.super;
      if (sup.type === 'leap') {
        const dist = mag * sup.range;
        const tx = Math.sin(rot) * dist;
        const tz = Math.cos(rot) * dist;

        this.ringMesh.visible = true;
        this.ringMesh.position.set(tx, 0.07, tz);
        this.ringMesh.scale.setScalar(sup.radius);
        this.ringMat.color.setHex(0xfacc15);

        this.fillCircle.visible = true;
        this.fillCircle.position.set(tx, 0.055, tz);
        this.fillCircle.scale.setScalar(sup.radius);
        this.fillMat.color.setHex(0xf59e0b);
        this.fillMat.opacity = 0.24;

        // Arco parabólico do salto
        const attr = this.arcLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        const count = attr.count;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          attr.setXYZ(i, tx * t, Math.sin(t * Math.PI) * 3.8 + 0.15, tz * t);
        }
        attr.needsUpdate = true;
        this.arcMat.color.setHex(0xfef08a);
        this.arcLine.visible = true;
        return;
      }

      if (sup.type === 'blast') {
        this.mainMesh.visible = true;
        this.mainMesh.rotation.y = rot;
        this.setMainShape(
          `super:blast:${hero.id}`,
          makeConeShape(sup.range, sup.angle),
          0xf97316,
          0.38,
        );
        return;
      }

      if (sup.type === 'turret') {
        const dist = mag * sup.castRange;
        const tx = Math.sin(rot) * dist;
        const tz = Math.cos(rot) * dist;

        this.ringMesh.visible = true;
        this.ringMesh.position.set(tx, 0.07, tz);
        this.ringMesh.scale.setScalar(0.85);
        this.ringMat.color.setHex(0x38bdf8);

        this.fillCircle.visible = true;
        this.fillCircle.position.set(tx, 0.055, tz);
        this.fillCircle.scale.setScalar(0.85);
        this.fillMat.color.setHex(0x38bdf8);
        this.fillMat.opacity = 0.24;

        this.rangePreview.visible = true;
        this.rangePreview.position.set(tx, 0.05, tz);
        this.rangePreview.scale.setScalar(sup.range);

        const attr = this.arcLine.geometry.getAttribute('position') as THREE.BufferAttribute;
        const count = attr.count;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          attr.setXYZ(i, tx * t, Math.sin(t * Math.PI) * 1.8 + 0.15, tz * t);
        }
        attr.needsUpdate = true;
        this.arcMat.color.setHex(0x7dd3fc);
        this.arcLine.visible = true;
        return;
      }

      if (sup.type === 'heal') {
        this.ringMesh.visible = true;
        this.ringMesh.position.set(0, 0.07, 0);
        this.ringMesh.scale.setScalar(sup.radius);
        this.ringMat.color.setHex(0x4ade80);

        this.fillCircle.visible = true;
        this.fillCircle.position.set(0, 0.055, 0);
        this.fillCircle.scale.setScalar(sup.radius);
        this.fillMat.color.setHex(0x22c55e);
        this.fillMat.opacity = 0.2;
        return;
      }
    }

    // Ataque principal
    const atk = hero.attack;
    this.mainMesh.visible = true;
    this.mainMesh.rotation.y = rot;
    if (atk.type === 'cone') {
      this.setMainShape(
        `atk:cone:${hero.id}`,
        makeConeShape(atk.range, atk.angle),
        0xfef08a,
        0.32,
      );
    } else if (atk.type === 'spread') {
      this.setMainShape(
        `atk:spread:${hero.id}`,
        makeConeShape(atk.range, atk.angle),
        0xfef08a,
        0.3,
      );
    } else if (atk.type === 'bounce') {
      this.setMainShape(
        `atk:bounce:${hero.id}`,
        makeLaneShape(atk.range, 0.26),
        0x7dd3fc,
        0.34,
      );
    } else if (atk.type === 'wave') {
      this.setMainShape(
        `atk:wave:${hero.id}`,
        makeLaneShape(atk.range, atk.radius),
        0x5eead4,
        0.28,
      );
    }
  }

  dispose(): void {
    this.mainMesh.geometry.dispose();
    this.mainMat.dispose();
    this.ringMesh.geometry.dispose();
    this.ringMat.dispose();
    this.fillCircle.geometry.dispose();
    this.fillMat.dispose();
    this.rangePreview.geometry.dispose();
    this.rangePreviewMat.dispose();
    this.arcLine.geometry.dispose();
    this.arcMat.dispose();
  }
}

export class ProjectilePool {
  readonly group = new THREE.Group();

  private readonly active = new Map<number, { mesh: THREE.Mesh; kind: BrawlProjectileKind }>();
  private readonly geos: Record<BrawlProjectileKind, THREE.BufferGeometry>;
  private readonly mats: Record<BrawlProjectileKind, THREE.MeshBasicMaterial>;

  constructor() {
    const waveGeo = new THREE.TorusGeometry(0.85, 0.16, 8, 18, Math.PI * 0.85);
    waveGeo.rotateX(Math.PI / 2);
    waveGeo.rotateY(-Math.PI * 0.075);

    this.geos = {
      pellet: new THREE.SphereGeometry(0.2, 8, 8),
      super_pellet: new THREE.SphereGeometry(0.26, 8, 8),
      spark: new THREE.OctahedronGeometry(0.28, 0),
      wave: waveGeo,
      turret_shot: new THREE.SphereGeometry(0.18, 8, 8),
    };

    this.mats = {
      pellet: new THREE.MeshBasicMaterial({ color: 0xfde047 }),
      super_pellet: new THREE.MeshBasicMaterial({ color: 0xf97316 }),
      spark: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      wave: new THREE.MeshBasicMaterial({
        color: 0x5eead4,
        transparent: true,
        opacity: 0.88,
      }),
      turret_shot: new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
    };
  }

  update(projectiles: BrawlProjectileSnap[], elapsed: number): void {
    const seen = new Set<number>();
    for (const p of projectiles) {
      seen.add(p.id);
      let entry = this.active.get(p.id);
      if (!entry || entry.kind !== p.kind) {
        if (entry) this.group.remove(entry.mesh);
        const mesh = new THREE.Mesh(this.geos[p.kind], this.mats[p.kind]);
        this.group.add(mesh);
        entry = { mesh, kind: p.kind };
        this.active.set(p.id, entry);
      }

      const mesh = entry.mesh;
      mesh.position.set(p.x, p.kind === 'wave' ? 0.55 : 0.65, p.z);
      const rot = Math.atan2(p.vx, p.vz);
      mesh.rotation.y = rot;

      if (p.kind === 'wave') {
        const s = Math.max(0.4, p.r / 0.9);
        mesh.scale.set(s, 1, s * 0.7);
      } else if (p.kind === 'spark') {
        mesh.rotation.z = elapsed * 10 + p.id;
        mesh.scale.setScalar(1);
      } else if (p.kind === 'super_pellet') {
        mesh.scale.set(1, 1, 1.35);
      } else {
        mesh.scale.set(1, 1, 1.15);
      }
    }

    for (const [id, entry] of this.active) {
      if (!seen.has(id)) {
        this.group.remove(entry.mesh);
        this.active.delete(id);
      }
    }
  }

  dispose(): void {
    this.active.clear();
    for (const k of Object.keys(this.geos) as BrawlProjectileKind[]) {
      this.geos[k].dispose();
      this.mats[k].dispose();
    }
  }
}

interface ParticleSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseSize: number;
  gravity: number;
}

interface ShockwaveSlot {
  active: boolean;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  maxRadius: number;
}

export class ParticleSystem {
  readonly group = new THREE.Group();

  private readonly particles: ParticleSlot[] = [];
  private readonly shockwaves: ShockwaveSlot[] = [];
  private readonly cubeGeo: THREE.BoxGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private cursor = 0;

  constructor(maxParticles = 140, maxWaves = 16) {
    this.cubeGeo = new THREE.BoxGeometry(1, 1, 1);
    this.ringGeo = new THREE.RingGeometry(0.76, 1.0, 32);
    this.ringGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < maxParticles; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.cubeGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({
        active: false,
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        baseSize: 0.16,
        gravity: 14,
      });
    }

    for (let i = 0; i < maxWaves; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.ringGeo, mat);
      mesh.visible = false;
      mesh.position.y = 0.08;
      this.group.add(mesh);
      this.shockwaves.push({
        active: false,
        mesh,
        mat,
        life: 0,
        maxLife: 0.4,
        maxRadius: 2,
      });
    }
  }

  spawnBurst(
    x: number,
    z: number,
    color: number,
    count: number,
    speed: number,
    y = 0.6,
    size = 0.16,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.particles.length;

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.32 + Math.random() * 0.34;
      slot.baseSize = size * (0.7 + Math.random() * 0.65);
      slot.vx = Math.cos(angle) * spd;
      slot.vz = Math.sin(angle) * spd;
      slot.vy = 2.6 + Math.random() * 4.2;
      slot.gravity = 14;
      slot.mat.color.setHex(color);
      slot.mat.opacity = 1;
      slot.mesh.position.set(x, y, z);
      slot.mesh.scale.setScalar(slot.baseSize);
      slot.mesh.visible = true;
    }
  }

  spawnShockwave(x: number, z: number, color: number, radius: number): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.life = 0;
    slot.maxLife = 0.38;
    slot.maxRadius = Math.max(0.8, radius);
    slot.mat.color.setHex(color);
    slot.mat.opacity = 0.92;
    slot.mesh.position.set(x, 0.08, z);
    slot.mesh.scale.setScalar(0.2);
    slot.mesh.visible = true;
  }

  spawnGoalConfetti(x: number, z: number): void {
    const colors = [0xfacc15, 0x38bdf8, 0xec4899, 0x4ade80, 0xffffff];
    for (let i = 0; i < 42; i++) {
      const slot = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.particles.length;

      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 6.5;
      slot.active = true;
      slot.life = 0;
      slot.maxLife = 0.9 + Math.random() * 0.65;
      slot.baseSize = 0.16 + Math.random() * 0.1;
      slot.vx = Math.cos(angle) * spd;
      slot.vz = Math.sin(angle) * spd;
      slot.vy = 5.5 + Math.random() * 5.0;
      slot.gravity = 9.5;
      slot.mat.color.setHex(colors[i % colors.length]);
      slot.mat.opacity = 1;
      slot.mesh.position.set(x, 1.0, z);
      slot.mesh.scale.set(slot.baseSize, slot.baseSize * 0.35, slot.baseSize * 1.4);
      slot.mesh.visible = true;
    }
  }

  update(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life += safeDt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      const t = p.life / p.maxLife;
      p.vy -= p.gravity * safeDt;
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y = Math.max(0.05, p.mesh.position.y + p.vy * safeDt);
      p.mesh.position.z += p.vz * safeDt;
      p.mesh.rotation.x += safeDt * 7;
      p.mesh.rotation.y += safeDt * 5;
      p.mesh.scale.setScalar(Math.max(0.01, p.baseSize * (1 - t * 0.78)));
      p.mat.opacity = 1 - t;
    }

    for (const s of this.shockwaves) {
      if (!s.active) continue;
      s.life += safeDt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      const t = s.life / s.maxLife;
      const eased = 1 - (1 - t) * (1 - t);
      s.mesh.scale.setScalar(0.2 + eased * s.maxRadius);
      s.mat.opacity = (1 - t) * 0.9;
    }
  }

  dispose(): void {
    this.cubeGeo.dispose();
    this.ringGeo.dispose();
    for (const p of this.particles) p.mat.dispose();
    for (const s of this.shockwaves) s.mat.dispose();
  }
}

export interface FloatingText {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export class FloatingNumbers {
  private readonly items: FloatingText[] = [];
  private readonly projVec = new THREE.Vector3();

  add(x: number, z: number, text: string, color: string, scale = 1): void {
    this.items.push({
      x: x + (Math.random() - 0.5) * 0.45,
      y: 1.9,
      z: z + (Math.random() - 0.5) * 0.3,
      text,
      color,
      life: 0,
      maxLife: scale > 1.2 ? 1.15 : 0.78,
      scale,
    });
    if (this.items.length > 48) {
      this.items.shift();
    }
  }

  clear(): void {
    this.items.length = 0;
  }

  draw(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camera: THREE.Camera,
    dt: number,
  ): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    ctx.clearRect(0, 0, width, height);
    if (this.items.length === 0) return;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.life += safeDt;
      if (item.life >= item.maxLife) {
        this.items.splice(i, 1);
        continue;
      }

      const t = item.life / item.maxLife;
      item.y += safeDt * (1.8 + (1 - t) * 1.1);

      this.projVec.set(item.x, item.y, item.z).project(camera);
      if (this.projVec.z > 1 || this.projVec.z < -1) continue;

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;
      const pop = t < 0.14 ? 0.7 + (t / 0.14) * 0.55 : 1.25 - (t - 0.14) * 0.35;
      const fontSize = Math.round(22 * item.scale * pop);

      ctx.save();
      ctx.globalAlpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      ctx.font = `900 ${fontSize}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = Math.max(3, fontSize * 0.2);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(15, 6, 30, 0.92)';
      ctx.strokeText(item.text, sx, sy);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text, sx, sy);
      ctx.restore();
    }
  }
}
