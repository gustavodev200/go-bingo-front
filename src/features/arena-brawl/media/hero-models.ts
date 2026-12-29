import * as THREE from 'three';
import type { BrawlHeroId, BrawlPlayerSnap, BrawlTurretSnap } from '@/contracts';

export type Relation = 'self' | 'ally' | 'enemy';

export interface HeroRig {
  root: THREE.Group;
  body: THREE.Group;
  weapon: THREE.Group;
  ring: THREE.Mesh;
  shadow: THREE.Mesh;
  label: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
  lastLabelKey: string;
  flashUntil: number;
  swingTime: number;
  runPhase: number;
  updateLabel(
    hp: number,
    maxHp: number,
    ammo: number | undefined,
    cubes: number,
    alive: boolean,
  ): void;
  setRelation(r: Relation): void;
  setDamageFlash(now: number): void;
  triggerAttack(): void;
  update(
    snap: BrawlPlayerSnap,
    dt: number,
    now: number,
    localInBush: boolean,
  ): void;
  dispose(): void;
}

export interface TurretRig {
  root: THREE.Group;
  head: THREE.Group;
  label: THREE.Sprite;
  update(snap: BrawlTurretSnap, dt: number): void;
  dispose(): void;
}

const RELATION_COLOR: Record<Relation, string> = {
  self: '#facc15',
  ally: '#38bdf8',
  enemy: '#ef4444',
};

const RELATION_HEX: Record<Relation, number> = {
  self: 0xfacc15,
  ally: 0x38bdf8,
  enemy: 0xef4444,
};

let sharedShadowTex: THREE.CanvasTexture | null = null;

function getShadowTexture(): THREE.CanvasTexture {
  if (sharedShadowTex) return sharedShadowTex;
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.08,
      size / 2,
      size / 2,
      size * 0.48,
    );
    grad.addColorStop(0, 'rgba(10, 4, 24, 0.56)');
    grad.addColorStop(0.65, 'rgba(10, 4, 24, 0.25)');
    grad.addColorStop(1, 'rgba(10, 4, 24, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  sharedShadowTex = new THREE.CanvasTexture(canvas);
  sharedShadowTex.colorSpace = THREE.SRGBColorSpace;
  return sharedShadowTex;
}

function makeMat(
  color: number,
  opts?: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
  },
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts?.roughness ?? 0.55,
    metalness: opts?.metalness ?? 0.15,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
    transparent: true,
    opacity: 1,
  });
}

function addPart(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawHeroLabel(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  name: string,
  relation: Relation,
  hp: number,
  maxHp: number,
  ammo: number | undefined,
  cubes: number,
  alive: boolean,
): void {
  ctx.clearRect(0, 0, width, height);
  if (!alive) return;

  const cx = width / 2;
  const barW = 166;
  const barX = cx - barW / 2;

  // Nome do jogador
  const shortName = name.length > 13 ? `${name.slice(0, 12)}…` : name;
  ctx.font = '800 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(15, 6, 30, 0.92)';
  ctx.strokeText(shortName, cx, 22);
  ctx.fillStyle = relation === 'self' ? '#fef08a' : '#f8fafc';
  ctx.fillText(shortName, cx, 22);

  // Emblema de cubos de energia
  if (cubes > 0) {
    const badgeText = `⚡${cubes}`;
    ctx.font = '800 18px system-ui, -apple-system, sans-serif';
    const bw = Math.max(44, ctx.measureText(badgeText).width + 14);
    const bx = barX - bw - 6;
    const by = 36;
    if (bx >= 2) {
      drawRoundedRect(ctx, bx, by, bw, 24, 7);
      ctx.fillStyle = 'rgba(20, 12, 34, 0.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, bx + bw / 2, by + 13);
    }
  }

  // Barra de HP
  const hpY = 37;
  const hpH = 22;
  const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;

  drawRoundedRect(ctx, barX - 2, hpY - 2, barW + 4, hpH + 4, 7);
  ctx.fillStyle = 'rgba(14, 6, 28, 0.94)';
  ctx.fill();

  if (ratio > 0) {
    drawRoundedRect(ctx, barX, hpY, barW * ratio, hpH, 5);
    ctx.fillStyle =
      relation === 'self'
        ? '#22c55e'
        : relation === 'ally'
          ? '#38bdf8'
          : '#ef4444';
    ctx.fill();

    // Brilho superior
    drawRoundedRect(ctx, barX + 2, hpY + 2, Math.max(0, barW * ratio - 4), 6, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fill();
  }

  ctx.font = '800 15px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = 'rgba(10, 4, 24, 0.9)';
  const hpLabel = `${Math.max(0, Math.round(hp))}`;
  ctx.strokeText(hpLabel, cx, hpY + hpH / 2 + 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(hpLabel, cx, hpY + hpH / 2 + 1);

  // 3 barras de munição (somente self/ally quando servidor envia)
  if (ammo !== undefined) {
    const segs = 3;
    const gap = 5;
    const segW = (barW - gap * (segs - 1)) / segs;
    const segY = hpY + hpH + 5;
    const segH = 10;

    for (let i = 0; i < segs; i++) {
      const sx = barX + i * (segW + gap);
      drawRoundedRect(ctx, sx, segY, segW, segH, 4);
      ctx.fillStyle = 'rgba(15, 6, 30, 0.9)';
      ctx.fill();

      const fill = Math.max(0, Math.min(1, ammo - i));
      if (fill > 0) {
        drawRoundedRect(ctx, sx + 1, segY + 1, (segW - 2) * fill, segH - 2, 3);
        ctx.fillStyle = fill >= 0.99 ? '#f59e0b' : 'rgba(251, 191, 36, 0.58)';
        ctx.fill();
      }
    }
  }
}

interface BuiltModel {
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  weapon: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  baseEmissive: Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>;
  teamAccentMaterials: THREE.MeshStandardMaterial[];
}

function buildTitan(body: THREE.Group, accentColor: number): BuiltModel {
  const armor = makeMat(0x475569, { roughness: 0.35, metalness: 0.55 });
  const armorDark = makeMat(0x1e293b, { roughness: 0.45, metalness: 0.5 });
  const gold = makeMat(0xf59e0b, { roughness: 0.28, metalness: 0.65 });
  const accent = makeMat(accentColor, { roughness: 0.4, metalness: 0.3 });
  const visor = makeMat(0x38bdf8, {
    roughness: 0.15,
    metalness: 0.1,
    emissive: 0x22d3ee,
    emissiveIntensity: 1.4,
  });

  // Pernas / botas pesadas
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.22, 0.35, 0);
  addPart(leftLeg, new THREE.BoxGeometry(0.28, 0.38, 0.3), armorDark, 0, -0.1, 0);
  addPart(leftLeg, new THREE.BoxGeometry(0.32, 0.16, 0.38), gold, 0, -0.26, 0.04);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.22, 0.35, 0);
  addPart(rightLeg, new THREE.BoxGeometry(0.28, 0.38, 0.3), armorDark, 0, -0.1, 0);
  addPart(rightLeg, new THREE.BoxGeometry(0.32, 0.16, 0.38), gold, 0, -0.26, 0.04);
  body.add(rightLeg);

  // Tronco largo
  addPart(body, new THREE.BoxGeometry(0.84, 0.66, 0.56), armor, 0, 0.68, 0);
  addPart(body, new THREE.BoxGeometry(0.56, 0.32, 0.6), gold, 0, 0.72, 0.01);
  addPart(body, new THREE.BoxGeometry(0.3, 0.18, 0.63), accent, 0, 0.54, 0.01);

  // Ombreiras douradas
  addPart(body, new THREE.BoxGeometry(0.36, 0.34, 0.52), gold, -0.54, 0.88, 0);
  addPart(body, new THREE.BoxGeometry(0.36, 0.34, 0.52), gold, 0.54, 0.88, 0);

  // Capacete + visor ciano brilhante
  addPart(body, new THREE.BoxGeometry(0.56, 0.46, 0.5), armor, 0, 1.22, 0.02);
  addPart(body, new THREE.BoxGeometry(0.42, 0.14, 0.12), visor, 0, 1.23, 0.26);
  addPart(body, new THREE.BoxGeometry(0.14, 0.16, 0.46), gold, 0, 1.48, 0.0);

  // Escudo/manopla pesada à esquerda
  addPart(body, new THREE.BoxGeometry(0.24, 0.58, 0.48), armorDark, -0.62, 0.62, 0.24);
  addPart(body, new THREE.BoxGeometry(0.14, 0.44, 0.36), accent, -0.71, 0.62, 0.26);

  // Arma / punho de impacto à direita (apontando para +Z)
  const weapon = new THREE.Group();
  weapon.position.set(0.58, 0.64, 0.2);
  addPart(weapon, new THREE.BoxGeometry(0.34, 0.32, 0.46), armor, 0, 0, 0.16);
  addPart(weapon, new THREE.BoxGeometry(0.38, 0.22, 0.16), visor, 0, 0.02, 0.39);
  body.add(weapon);

  const materials = [armor, armorDark, gold, accent, visor];
  const baseEmissive = new Map(
    materials.map((m) => [m, { color: m.emissive.getHex(), intensity: m.emissiveIntensity }]),
  );
  return { leftLeg, rightLeg, weapon, materials, baseEmissive, teamAccentMaterials: [accent] };
}

function buildBlaster(body: THREE.Group, accentColor: number): BuiltModel {
  const skin = makeMat(0xf5c39c, { roughness: 0.72, metalness: 0.02 });
  const jacket = makeMat(accentColor, { roughness: 0.5, metalness: 0.12 });
  const dark = makeMat(0x1f2937, { roughness: 0.6, metalness: 0.25 });
  const hair = makeMat(0x271b2f, { roughness: 0.8, metalness: 0.05 });
  const gunMetal = makeMat(0x64748b, { roughness: 0.35, metalness: 0.65 });
  const gold = makeMat(0xfbbf24, { roughness: 0.32, metalness: 0.55 });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.16, 0.34, 0);
  addPart(leftLeg, new THREE.CylinderGeometry(0.11, 0.12, 0.34, 8), dark, 0, -0.14, 0);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.16, 0.34, 0);
  addPart(rightLeg, new THREE.CylinderGeometry(0.11, 0.12, 0.34, 8), dark, 0, -0.14, 0);
  body.add(rightLeg);

  // Jaqueta
  addPart(body, new THREE.BoxGeometry(0.58, 0.56, 0.38), jacket, 0, 0.62, 0);
  addPart(body, new THREE.BoxGeometry(0.24, 0.54, 0.4), dark, 0, 0.62, 0.01);
  addPart(body, new THREE.BoxGeometry(0.62, 0.12, 0.41), gold, 0, 0.4, 0);

  // Cabeça e cabelo espetado
  addPart(body, new THREE.SphereGeometry(0.27, 12, 10), skin, 0, 1.12, 0);
  addPart(body, new THREE.BoxGeometry(0.52, 0.26, 0.46), hair, 0, 1.24, -0.04);
  addPart(body, new THREE.ConeGeometry(0.16, 0.3, 6), hair, -0.12, 1.4, -0.02);
  addPart(body, new THREE.ConeGeometry(0.16, 0.32, 6), hair, 0.12, 1.42, -0.04);
  // Olhos
  addPart(body, new THREE.BoxGeometry(0.07, 0.08, 0.06), dark, -0.1, 1.11, 0.24);
  addPart(body, new THREE.BoxGeometry(0.07, 0.08, 0.06), dark, 0.1, 1.11, 0.24);

  // Braços
  addPart(body, new THREE.BoxGeometry(0.2, 0.22, 0.38), jacket, -0.34, 0.66, 0.14);
  addPart(body, new THREE.BoxGeometry(0.2, 0.22, 0.34), jacket, 0.34, 0.66, 0.12);

  // Espingarda de cano largo apontando para +Z
  const weapon = new THREE.Group();
  weapon.position.set(0.24, 0.64, 0.24);
  addPart(weapon, new THREE.BoxGeometry(0.16, 0.18, 0.56), dark, 0, -0.02, 0.12);
  const barrel = addPart(
    weapon,
    new THREE.CylinderGeometry(0.13, 0.1, 0.48, 10),
    gunMetal,
    0,
    0.04,
    0.34,
  );
  barrel.rotation.x = Math.PI / 2;
  addPart(weapon, new THREE.BoxGeometry(0.22, 0.2, 0.08), gold, 0, 0.04, 0.56);
  body.add(weapon);

  const materials = [skin, jacket, dark, hair, gunMetal, gold];
  const baseEmissive = new Map(
    materials.map((m) => [m, { color: m.emissive.getHex(), intensity: m.emissiveIntensity }]),
  );
  return { leftLeg, rightLeg, weapon, materials, baseEmissive, teamAccentMaterials: [jacket] };
}

function buildSpark(body: THREE.Group, accentColor: number): BuiltModel {
  const skin = makeMat(0xf7c9a6, { roughness: 0.72, metalness: 0.02 });
  const overalls = makeMat(0x2563eb, { roughness: 0.55, metalness: 0.1 });
  const accent = makeMat(accentColor, { roughness: 0.45, metalness: 0.2 });
  const hat = makeMat(0xfacc15, { roughness: 0.32, metalness: 0.2 });
  const dark = makeMat(0x1e293b, { roughness: 0.5, metalness: 0.35 });
  const plasma = makeMat(0x38bdf8, {
    roughness: 0.12,
    metalness: 0.15,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.5,
  });

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.32, 0);
  addPart(leftLeg, new THREE.CylinderGeometry(0.1, 0.12, 0.32, 8), dark, 0, -0.14, 0);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.32, 0);
  addPart(rightLeg, new THREE.CylinderGeometry(0.1, 0.12, 0.32, 8), dark, 0, -0.14, 0);
  body.add(rightLeg);

  // Macacão azul + mochila elétrica
  addPart(body, new THREE.BoxGeometry(0.54, 0.52, 0.38), overalls, 0, 0.58, 0);
  addPart(body, new THREE.BoxGeometry(0.46, 0.14, 0.42), accent, 0, 0.42, 0);
  addPart(body, new THREE.BoxGeometry(0.38, 0.44, 0.24), dark, 0, 0.68, -0.28);
  addPart(body, new THREE.CylinderGeometry(0.08, 0.08, 0.36, 8), plasma, 0, 0.96, -0.28);

  // Cabeça + capacete dourado + óculos brilhantes
  addPart(body, new THREE.SphereGeometry(0.25, 12, 10), skin, 0, 1.05, 0);
  addPart(
    body,
    new THREE.SphereGeometry(0.29, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hat,
    0,
    1.09,
    0,
  );
  addPart(body, new THREE.CylinderGeometry(0.34, 0.34, 0.06, 12), hat, 0, 1.11, 0.03);
  addPart(body, new THREE.BoxGeometry(0.38, 0.14, 0.12), dark, 0, 1.15, 0.24);
  addPart(body, new THREE.BoxGeometry(0.12, 0.09, 0.14), plasma, -0.1, 1.15, 0.26);
  addPart(body, new THREE.BoxGeometry(0.12, 0.09, 0.14), plasma, 0.1, 1.15, 0.26);

  // Braços
  addPart(body, new THREE.BoxGeometry(0.18, 0.2, 0.3), overalls, -0.34, 0.64, 0.12);
  addPart(body, new THREE.BoxGeometry(0.18, 0.2, 0.3), overalls, 0.34, 0.64, 0.12);

  // Chave/blaster de plasma
  const weapon = new THREE.Group();
  weapon.position.set(0.34, 0.62, 0.24);
  addPart(weapon, new THREE.BoxGeometry(0.15, 0.16, 0.44), dark, 0, 0, 0.16);
  addPart(weapon, new THREE.OctahedronGeometry(0.14, 0), plasma, 0, 0.03, 0.42);
  body.add(weapon);

  const materials = [skin, overalls, accent, hat, dark, plasma];
  const baseEmissive = new Map(
    materials.map((m) => [m, { color: m.emissive.getHex(), intensity: m.emissiveIntensity }]),
  );
  return { leftLeg, rightLeg, weapon, materials, baseEmissive, teamAccentMaterials: [accent] };
}

function buildBard(body: THREE.Group, accentColor: number): BuiltModel {
  const robe = makeMat(0xf1f5f9, { roughness: 0.62, metalness: 0.05 });
  const teal = makeMat(0x0d9488, { roughness: 0.5, metalness: 0.15 });
  const accent = makeMat(accentColor, { roughness: 0.45, metalness: 0.25 });
  const gold = makeMat(0xfbbf24, { roughness: 0.28, metalness: 0.6 });
  const shadowVoid = makeMat(0x0f172a, { roughness: 0.9, metalness: 0.05 });
  const eyeGlow = makeMat(0x22d3ee, {
    roughness: 0.1,
    metalness: 0.1,
    emissive: 0x22d3ee,
    emissiveIntensity: 2.0,
  });

  // Base do manto (simula pernas leves)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.14, 0.22, 0);
  addPart(leftLeg, new THREE.BoxGeometry(0.16, 0.22, 0.22), teal, 0, -0.06, 0);
  body.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.14, 0.22, 0);
  addPart(rightLeg, new THREE.BoxGeometry(0.16, 0.22, 0.22), teal, 0, -0.06, 0);
  body.add(rightLeg);

  // Túnica fluida
  addPart(body, new THREE.CylinderGeometry(0.28, 0.46, 0.86, 10), robe, 0, 0.54, 0);
  addPart(body, new THREE.CylinderGeometry(0.32, 0.36, 0.14, 10), gold, 0, 0.88, 0);
  addPart(body, new THREE.BoxGeometry(0.22, 0.58, 0.14), teal, 0, 0.48, 0.26);
  addPart(body, new THREE.BoxGeometry(0.46, 0.1, 0.38), accent, 0, 0.34, 0.04);

  // Capuz branco/teal com rosto sombreado e olhos luminosos
  addPart(body, new THREE.SphereGeometry(0.28, 12, 10), shadowVoid, 0, 1.12, 0.02);
  addPart(body, new THREE.ConeGeometry(0.38, 0.62, 10), robe, 0, 1.24, -0.05);
  addPart(body, new THREE.BoxGeometry(0.08, 0.08, 0.06), eyeGlow, -0.1, 1.12, 0.26);
  addPart(body, new THREE.BoxGeometry(0.08, 0.08, 0.06), eyeGlow, 0.1, 1.12, 0.26);

  // Cajado/alaúde dourado com orbe brilhante
  const weapon = new THREE.Group();
  weapon.position.set(0.36, 0.66, 0.22);
  const shaft = addPart(
    weapon,
    new THREE.CylinderGeometry(0.045, 0.055, 1.05, 8),
    gold,
    0,
    0.1,
    0.2,
  );
  shaft.rotation.x = Math.PI * 0.28;
  addPart(weapon, new THREE.TorusGeometry(0.16, 0.04, 8, 16), gold, 0, 0.44, 0.44);
  addPart(weapon, new THREE.OctahedronGeometry(0.12, 0), eyeGlow, 0, 0.44, 0.44);
  body.add(weapon);

  const materials = [robe, teal, accent, gold, shadowVoid, eyeGlow];
  const baseEmissive = new Map(
    materials.map((m) => [m, { color: m.emissive.getHex(), intensity: m.emissiveIntensity }]),
  );
  return { leftLeg, rightLeg, weapon, materials, baseEmissive, teamAccentMaterials: [accent] };
}

export function createHeroMesh(
  heroId: BrawlHeroId,
  relation: Relation,
  name: string,
): HeroRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  let currentRelation: Relation = relation;

  const built =
    heroId === 'titan'
      ? buildTitan(body, RELATION_HEX[relation])
      : heroId === 'blaster'
        ? buildBlaster(body, RELATION_HEX[relation])
        : heroId === 'spark'
          ? buildSpark(body, RELATION_HEX[relation])
          : buildBard(body, RELATION_HEX[relation]);

  // Sombra suave no chão
  const shadowGeo = new THREE.CircleGeometry(0.62, 20);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: getShadowTexture(),
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.015;
  root.add(shadow);

  // Anel colorido no chão
  const ringGeo = new THREE.RingGeometry(0.56, 0.72, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: RELATION_HEX[relation],
    side: THREE.DoubleSide,
    transparent: true,
    opacity: relation === 'self' ? 0.95 : 0.78,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.03;
  root.add(ring);

  // Sprite overhead com CanvasTexture
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 256;
  labelCanvas.height = 92;
  const labelCtx = labelCanvas.getContext('2d');
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  labelTex.minFilter = THREE.LinearFilter;
  labelTex.magFilter = THREE.LinearFilter;

  const labelMat = new THREE.SpriteMaterial({
    map: labelTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const label = new THREE.Sprite(labelMat);
  label.position.set(0, heroId === 'titan' ? 2.15 : 1.98, 0);
  label.scale.set(2.5, 0.9, 1);
  label.renderOrder = 20;
  root.add(label);

  let prevX: number | null = null;
  let prevZ: number | null = null;
  let deathFade = 0;

  const rig: HeroRig = {
    root,
    body,
    weapon: built.weapon,
    ring,
    shadow,
    label,
    labelCanvas,
    labelTex,
    lastLabelKey: '',
    flashUntil: 0,
    swingTime: 0,
    runPhase: Math.random() * Math.PI * 2,

    updateLabel(hp, maxHp, ammo, cubes, alive) {
      const ammoBucket = ammo === undefined ? 'x' : String(Math.floor(ammo * 10));
      const key = `${currentRelation}|${name}|${Math.round(hp)}|${Math.round(maxHp)}|${ammoBucket}|${cubes}|${alive ? 1 : 0}`;
      if (key === rig.lastLabelKey) return;
      rig.lastLabelKey = key;
      if (labelCtx) {
        drawHeroLabel(
          labelCtx,
          labelCanvas.width,
          labelCanvas.height,
          name,
          currentRelation,
          hp,
          maxHp,
          ammo,
          cubes,
          alive,
        );
      }
      labelTex.needsUpdate = true;
      label.visible = alive;
    },

    setRelation(r) {
      if (r === currentRelation) return;
      currentRelation = r;
      ringMat.color.setHex(RELATION_HEX[r]);
      ringMat.opacity = r === 'self' ? 0.95 : 0.78;
      for (const m of built.teamAccentMaterials) {
        m.color.setHex(RELATION_HEX[r]);
      }
      rig.lastLabelKey = '';
    },

    setDamageFlash(now) {
      rig.flashUntil = now + 130;
    },

    triggerAttack() {
      rig.swingTime = 0.22;
    },

    update(snap, dt, now, localInBush) {
      const safeDt = Math.max(0, Math.min(0.1, dt));
      root.position.set(snap.x, 0, snap.z);
      body.rotation.y = snap.rot;

      // Calcula movimento para o ciclo de corrida
      let speed = 0;
      if (prevX !== null && prevZ !== null && safeDt > 0.0001) {
        const dist = Math.hypot(snap.x - prevX, snap.z - prevZ);
        if (dist < 2.0) speed = dist / safeDt;
      }
      prevX = snap.x;
      prevZ = snap.z;

      if (snap.alive) {
        deathFade = Math.max(0, deathFade - safeDt * 5);
      } else {
        deathFade = Math.min(1, deathFade + safeDt * 3.4);
      }

      const aliveScale = 1 - deathFade * 0.55;
      const leapOffset =
        snap.leap !== null ? Math.sin(Math.max(0, Math.min(1, snap.leap)) * Math.PI) * 4.2 : 0;

      // Bobbing de caminhada
      let bobY = 0;
      if (snap.alive && snap.leap === null && speed > 0.35) {
        rig.runPhase += safeDt * Math.min(18, speed * 3.2);
        bobY = Math.abs(Math.sin(rig.runPhase)) * 0.1;
        const swing = Math.sin(rig.runPhase) * 0.45;
        built.leftLeg.rotation.x = swing;
        built.rightLeg.rotation.x = -swing;
        body.rotation.z = Math.sin(rig.runPhase) * 0.055;
      } else {
        built.leftLeg.rotation.x *= 0.8;
        built.rightLeg.rotation.x *= 0.8;
        body.rotation.z *= 0.8;
      }

      body.position.y = leapOffset + bobY - deathFade * 0.65;
      body.scale.setScalar(aliveScale);

      // Animação de ataque na arma
      if (rig.swingTime > 0) {
        rig.swingTime = Math.max(0, rig.swingTime - safeDt);
        const t = rig.swingTime / 0.22;
        const punch = Math.sin(t * Math.PI);
        built.weapon.position.z = 0.22 + punch * 0.26;
        built.weapon.rotation.x = -punch * 0.28;
      } else {
        built.weapon.position.z = 0.22;
        built.weapon.rotation.x = 0;
      }

      // Sombra permanece no chão e reduz levemente durante o salto
      const shadowScale = Math.max(0.42, 1 - leapOffset * 0.12) * aliveScale;
      shadow.scale.setScalar(shadowScale);
      shadowMat.opacity = Math.max(0, (1 - leapOffset * 0.13) * (1 - deathFade) * 0.9);

      // Anel colorido
      const pulse = currentRelation === 'self' ? 1 + Math.sin(now * 0.006) * 0.06 : 1;
      ring.scale.setScalar(pulse * aliveScale);
      ring.visible = snap.alive;

      // Visibilidade e translucidez em arbustos + fade de morte
      const bushAlpha =
        snap.inBush && (currentRelation !== 'enemy' || localInBush || snap.alive) ? 0.42 : 1;
      const targetOpacity = snap.alive
        ? snap.inBush
          ? bushAlpha
          : 1
        : Math.max(0, 1 - deathFade);

      const isFlashing = now < rig.flashUntil && snap.alive;
      for (const m of built.materials) {
        m.opacity = targetOpacity;
        if (isFlashing) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.85;
        } else {
          const base = built.baseEmissive.get(m);
          if (base) {
            m.emissive.setHex(base.color);
            m.emissiveIntensity = base.intensity;
          }
        }
      }

      root.visible = deathFade < 0.98;
      label.position.y = (heroId === 'titan' ? 2.15 : 1.98) + leapOffset;
      rig.updateLabel(snap.hp, snap.maxHp, snap.ammo, snap.cubes, snap.alive);
    },

    dispose() {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (!disposedGeos.has(obj.geometry)) {
            disposedGeos.add(obj.geometry);
            obj.geometry.dispose();
          }
        }
      });
      for (const m of built.materials) m.dispose();
      ringMat.dispose();
      shadowMat.dispose();
      labelMat.dispose();
      labelTex.dispose();
    },
  };

  // Inicializa rótulo
  rig.updateLabel(1, 1, undefined, 0, true);
  // Referência explícita ao mapa de cores para garantir consistência de tipo
  void RELATION_COLOR[relation];
  return rig;
}

export function createTurretMesh(relation: Relation): TurretRig {
  const root = new THREE.Group();
  const head = new THREE.Group();
  head.position.y = 0.56;
  root.add(head);

  const metal = makeMat(0x475569, { roughness: 0.35, metalness: 0.65 });
  const dark = makeMat(0x1e293b, { roughness: 0.5, metalness: 0.5 });
  const accent = makeMat(RELATION_HEX[relation], {
    roughness: 0.35,
    metalness: 0.25,
    emissive: RELATION_HEX[relation],
    emissiveIntensity: 0.25,
  });
  const optic = makeMat(0xfef08a, {
    roughness: 0.1,
    metalness: 0.1,
    emissive: relation === 'enemy' ? 0xf87171 : 0x38bdf8,
    emissiveIntensity: 1.6,
  });

  // Base em tripé
  addPart(root, new THREE.CylinderGeometry(0.24, 0.32, 0.22, 8), dark, 0, 0.3, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    const leg = addPart(root, new THREE.BoxGeometry(0.12, 0.42, 0.12), metal, 0, 0.2, 0);
    leg.position.set(Math.sin(a) * 0.26, 0.18, Math.cos(a) * 0.26);
    leg.rotation.order = 'YXZ';
    leg.rotation.y = a;
    leg.rotation.x = 0.48;
  }

  // Anel da equipe no chão
  const ringGeo = new THREE.RingGeometry(0.45, 0.56, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: RELATION_HEX[relation],
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.y = 0.03;
  root.add(ring);

  // Cabeça rotativa e canos duplos apontando para +Z
  addPart(head, new THREE.BoxGeometry(0.56, 0.38, 0.54), accent, 0, 0, 0);
  addPart(head, new THREE.BoxGeometry(0.46, 0.26, 0.44), metal, 0, 0.2, -0.02);
  addPart(head, new THREE.BoxGeometry(0.26, 0.12, 0.1), optic, 0, 0.22, 0.22);

  const b1 = addPart(head, new THREE.CylinderGeometry(0.065, 0.075, 0.46, 8), dark, -0.14, 0, 0.38);
  b1.rotation.x = Math.PI / 2;
  const b2 = addPart(head, new THREE.CylinderGeometry(0.065, 0.075, 0.46, 8), dark, 0.14, 0, 0.38);
  b2.rotation.x = Math.PI / 2;

  // Mini barra de HP
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const label = new THREE.Sprite(labelMat);
  label.position.set(0, 1.38, 0);
  label.scale.set(1.45, 0.36, 1);
  label.renderOrder = 19;
  root.add(label);

  let lastKey = '';

  const redrawHp = (hp: number, maxHp: number) => {
    const key = `${Math.round(hp)}|${Math.round(maxHp)}`;
    if (key === lastKey) return;
    lastKey = key;
    if (!ctx) return;
    ctx.clearRect(0, 0, 128, 32);
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;
    drawRoundedRect(ctx, 10, 8, 108, 16, 6);
    ctx.fillStyle = 'rgba(14, 6, 28, 0.92)';
    ctx.fill();
    if (ratio > 0) {
      drawRoundedRect(ctx, 12, 10, 104 * ratio, 12, 4);
      ctx.fillStyle = relation === 'enemy' ? '#ef4444' : '#38bdf8';
      ctx.fill();
    }
    tex.needsUpdate = true;
  };

  let spin = 0;

  return {
    root,
    head,
    label,
    update(snap, dt) {
      spin += dt;
      root.position.set(snap.x, 0, snap.z);
      head.rotation.y = snap.rot;
      head.position.y = 0.56 + Math.sin(spin * 5) * 0.02;
      redrawHp(snap.hp, snap.maxHp);
    },
    dispose() {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
      });
      metal.dispose();
      dark.dispose();
      accent.dispose();
      optic.dispose();
      ringMat.dispose();
      labelMat.dispose();
      tex.dispose();
    },
  };
}
