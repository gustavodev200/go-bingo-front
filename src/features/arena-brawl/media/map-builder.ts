import * as THREE from 'three';
import {
  BRAWL_TILE,
  type BrawlBallSnap,
  type BrawlMapData,
  type BrawlMapId,
  type BrawlPlayerSnap,
} from '@/contracts';

interface MapPalette {
  floorA: string;
  floorB: string;
  floorLine: string;
  wallTop: number;
  wallSide: number;
  trim: number;
  bushDark: number;
  bushLight: number;
  crateWood: string;
  crateBrace: string;
  isPitch?: boolean;
}

const PALETTES: Record<BrawlMapId, MapPalette> = {
  clareira: {
    floorA: '#7ea850',
    floorB: '#6d9644',
    floorLine: 'rgba(255,255,255,0.08)',
    wallTop: 0x6b5b7b,
    wallSide: 0x4b3d5c,
    trim: 0xfacc15,
    bushDark: 0x1e6b34,
    bushLight: 0x2fb04f,
    crateWood: '#c07a3d',
    crateBrace: '#7a441a',
  },
  ruinas: {
    floorA: '#9a8467',
    floorB: '#897358',
    floorLine: 'rgba(255,244,214,0.09)',
    wallTop: 0x6b6085,
    wallSide: 0x473d5e,
    trim: 0xf59e0b,
    bushDark: 0x1b6e49,
    bushLight: 0x2cb577,
    crateWood: '#b56e35',
    crateBrace: '#6f3e19',
  },
  canion: {
    floorA: '#b8724e',
    floorB: '#a66241',
    floorLine: 'rgba(255,230,190,0.09)',
    wallTop: 0x734252,
    wallSide: 0x512937,
    trim: 0xfbbf24,
    bushDark: 0x3b6e2f,
    bushLight: 0x5aa341,
    crateWood: '#c78342',
    crateBrace: '#75441b',
  },
  trincheira: {
    floorA: '#5f527a',
    floorB: '#52466b',
    floorLine: 'rgba(250,204,21,0.08)',
    wallTop: 0x3d2e5c,
    wallSide: 0x281c40,
    trim: 0xfacc15,
    bushDark: 0x186e43,
    bushLight: 0x22c55e,
    crateWood: '#bd763c',
    crateBrace: '#6b3a17',
  },
  campinho: {
    floorA: '#3e9c53',
    floorB: '#348947',
    floorLine: 'rgba(255,255,255,0.72)',
    wallTop: 0x462d68,
    wallSide: 0x2d1a47,
    trim: 0xfacc15,
    bushDark: 0x166534,
    bushLight: 0x22c55e,
    crateWood: '#b87338',
    crateBrace: '#6e3d16',
    isPitch: true,
  },
  beco: {
    floorA: '#395a6e',
    floorB: '#2f4d60',
    floorLine: 'rgba(224,242,254,0.68)',
    wallTop: 0x523163,
    wallSide: 0x361e45,
    trim: 0x38bdf8,
    bushDark: 0x156c4e,
    bushLight: 0x2dd4bf,
    crateWood: '#c27b3a',
    crateBrace: '#713f18',
    isPitch: true,
  },
};

function makeFloorTexture(
  width: number,
  height: number,
  palette: MapPalette,
): THREE.CanvasTexture {
  const px = 48;
  const canvas = document.createElement('canvas');
  canvas.width = width * px;
  canvas.height = height * px;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.floorA : palette.floorB;
        ctx.fillRect(c * px, r * px, px, px);
      }
    }

    // Linhas sutis de rejunte
    ctx.strokeStyle = palette.isPitch ? 'rgba(255,255,255,0.06)' : palette.floorLine;
    ctx.lineWidth = 2;
    for (let r = 0; r <= height; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * px);
      ctx.lineTo(canvas.width, r * px);
      ctx.stroke();
    }
    for (let c = 0; c <= width; c++) {
      ctx.beginPath();
      ctx.moveTo(c * px, 0);
      ctx.lineTo(c * px, canvas.height);
      ctx.stroke();
    }

    // Marcações de campo para brawl_ball
    if (palette.isPitch) {
      const cw = canvas.width;
      const ch = canvas.height;
      ctx.strokeStyle = palette.floorLine;
      ctx.lineWidth = 6;

      // Linha central
      ctx.beginPath();
      ctx.moveTo(px, ch / 2);
      ctx.lineTo(cw - px, ch / 2);
      ctx.stroke();

      // Círculo central
      ctx.beginPath();
      ctx.arc(cw / 2, ch / 2, px * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = palette.floorLine;
      ctx.beginPath();
      ctx.arc(cw / 2, ch / 2, px * 0.22, 0, Math.PI * 2);
      ctx.fill();

      // Pequenas áreas
      const boxW = px * 7;
      const boxH = px * 3.2;
      ctx.strokeRect(cw / 2 - boxW / 2, px, boxW, boxH);
      ctx.strokeRect(cw / 2 - boxW / 2, ch - px - boxH, boxW, boxH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeCrateTexture(wood: string, brace: string, isLoot: boolean): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (isLoot) {
      ctx.fillStyle = '#4c1d95';
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, s - 14, s - 14);
      // Losango brilhante central
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.moveTo(s / 2, 24);
      ctx.lineTo(s - 24, s / 2);
      ctx.lineTo(s / 2, s - 24);
      ctx.lineTo(24, s / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#bbf7d0';
      ctx.beginPath();
      ctx.moveTo(s / 2, 42);
      ctx.lineTo(s - 42, s / 2);
      ctx.lineTo(s / 2, s - 42);
      ctx.lineTo(42, s / 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = wood;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = brace;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, s - 14, s - 14);
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(14, 14);
      ctx.lineTo(s - 14, s - 14);
      ctx.moveTo(s - 14, 14);
      ctx.lineTo(14, s - 14);
      ctx.stroke();
      // Ripas sutis
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(14, 14, s - 28, 16);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBallTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1e1b4b';
    const spots: [number, number][] = [
      [16, 16],
      [48, 44],
      [80, 16],
      [112, 44],
      [64, 6],
      [24, 54],
      [104, 10],
    ];
    for (const [x, y] of spots) {
      ctx.beginPath();
      ctx.arc(x, y, 11, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface BreakableEntry {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  isCrate: boolean;
}

interface BushCluster {
  x: number;
  z: number;
  group: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  opacity: number;
}

interface CubeVisual {
  group: THREE.Group;
  gem: THREE.Mesh;
}

export class ArenaMapVisual {
  readonly group = new THREE.Group();

  private readonly width: number;
  private readonly height: number;
  private readonly palette: MapPalette;

  private readonly dynamicGroup = new THREE.Group();
  private readonly breakables = new Map<number, BreakableEntry>();
  private readonly bushes: BushCluster[] = [];
  private readonly cubeGroup = new THREE.Group();
  private readonly cubeMap = new Map<number, CubeVisual>();

  private readonly wallGeo: THREE.BoxGeometry;
  private readonly wallCapGeo: THREE.BoxGeometry;
  private readonly crateGeo: THREE.BoxGeometry;
  private readonly bushTuftGeo: THREE.DodecahedronGeometry;
  private readonly cubeGemGeo: THREE.OctahedronGeometry;
  private readonly cubeRingGeo: THREE.RingGeometry;

  private readonly wallMat: THREE.MeshStandardMaterial;
  private readonly wallCapMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly lootMat: THREE.MeshStandardMaterial;
  private readonly cubeGemMat: THREE.MeshStandardMaterial;
  private readonly cubeRingMat: THREE.MeshBasicMaterial;

  private readonly floorTex: THREE.CanvasTexture;
  private readonly woodTex: THREE.CanvasTexture;
  private readonly lootTex: THREE.CanvasTexture;
  private readonly ballTex: THREE.CanvasTexture;

  private readonly stormGroup = new THREE.Group();
  private readonly stormRing: THREE.Mesh;
  private readonly stormSheet: THREE.Mesh;
  private readonly stormRingMat: THREE.MeshBasicMaterial;
  private readonly stormSheetMat: THREE.MeshBasicMaterial;
  private readonly stormOuterRadius: number;

  private readonly ballGroup = new THREE.Group();
  private readonly ballMesh: THREE.Mesh;
  private readonly ballShadow: THREE.Mesh;

  private readonly disposables: { dispose(): void }[] = [];

  constructor(mapData: BrawlMapData) {
    this.width = mapData.width;
    this.height = mapData.height;
    this.palette = PALETTES[mapData.id] ?? PALETTES.clareira;

    // Geometrias compartilhadas
    this.wallGeo = new THREE.BoxGeometry(1.0, 1.05, 1.0);
    this.wallCapGeo = new THREE.BoxGeometry(1.04, 0.16, 1.04);
    this.crateGeo = new THREE.BoxGeometry(0.92, 0.9, 0.92);
    this.bushTuftGeo = new THREE.DodecahedronGeometry(0.42, 0);
    this.cubeGemGeo = new THREE.OctahedronGeometry(0.32, 0);
    this.cubeRingGeo = new THREE.RingGeometry(0.34, 0.48, 20);
    this.cubeRingGeo.rotateX(-Math.PI / 2);

    // Texturas procedurais
    this.floorTex = makeFloorTexture(this.width, this.height, this.palette);
    this.woodTex = makeCrateTexture(this.palette.crateWood, this.palette.crateBrace, false);
    this.lootTex = makeCrateTexture(this.palette.crateWood, this.palette.crateBrace, true);
    this.ballTex = makeBallTexture();

    // Materiais compartilhados
    this.wallMat = new THREE.MeshStandardMaterial({
      color: this.palette.wallSide,
      roughness: 0.72,
      metalness: 0.12,
    });
    this.wallCapMat = new THREE.MeshStandardMaterial({
      color: this.palette.wallTop,
      roughness: 0.58,
      metalness: 0.18,
    });
    this.woodMat = new THREE.MeshStandardMaterial({
      map: this.woodTex,
      roughness: 0.65,
      metalness: 0.08,
    });
    this.lootMat = new THREE.MeshStandardMaterial({
      map: this.lootTex,
      roughness: 0.35,
      metalness: 0.3,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.38,
    });
    this.cubeGemMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      roughness: 0.18,
      metalness: 0.35,
      emissive: 0x10b981,
      emissiveIntensity: 0.95,
    });
    this.cubeRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });

    // Piso (1 draw call!)
    const floorGeo = new THREE.PlaneGeometry(this.width, this.height);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.floorTex,
      roughness: 0.88,
      metalness: 0.04,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    this.group.add(floor);
    this.disposables.push(floorGeo, floorMat);

    // Base / borda do salão em volta da arena
    const trimMat = new THREE.MeshBasicMaterial({ color: this.palette.trim });
    const skirtGeo = new THREE.BoxGeometry(this.width + 1.2, 0.5, this.height + 1.2);
    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x24103e,
      roughness: 0.75,
      metalness: 0.25,
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = -0.27;
    this.group.add(skirt);
    this.disposables.push(skirtGeo, skirtMat, trimMat);

    // Moldura luminosa no topo das bordas externas
    const edgeThickness = 0.14;
    const hTrimGeo = new THREE.BoxGeometry(this.width + 0.3, 0.1, edgeThickness);
    const vTrimGeo = new THREE.BoxGeometry(edgeThickness, 0.1, this.height + 0.3);
    const north = new THREE.Mesh(hTrimGeo, trimMat);
    north.position.set(0, 1.15, -this.height / 2 + 0.5);
    const south = new THREE.Mesh(hTrimGeo, trimMat);
    south.position.set(0, 1.15, this.height / 2 - 0.5);
    const west = new THREE.Mesh(vTrimGeo, trimMat);
    west.position.set(-this.width / 2 + 0.5, 1.15, 0);
    const east = new THREE.Mesh(vTrimGeo, trimMat);
    east.position.set(this.width / 2 - 0.5, 1.15, 0);
    this.group.add(north, south, west, east);
    this.disposables.push(hTrimGeo, vTrimGeo);

    // Constrói paredes fixas e gols uma única vez
    this.buildStaticTiles(mapData.rows);

    // Grupo dinâmico (caixas, quebráveis e arbustos)
    this.group.add(this.dynamicGroup);
    this.rebuildRows(mapData.rows);

    // Cubos de energia
    this.group.add(this.cubeGroup);

    // Nuvem tóxica animada (anel + máscara externa translúcida)
    this.stormOuterRadius = Math.hypot(this.width, this.height) * 0.85;
    const stormSheetGeo = new THREE.RingGeometry(1, this.stormOuterRadius, 64);
    stormSheetGeo.rotateX(-Math.PI / 2);
    this.stormSheetMat = new THREE.MeshBasicMaterial({
      color: 0x16a34a,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.stormSheet = new THREE.Mesh(stormSheetGeo, this.stormSheetMat);
    this.stormSheet.position.y = 0.25;

    const stormRingGeo = new THREE.TorusGeometry(1, 0.16, 8, 64);
    stormRingGeo.rotateX(Math.PI / 2);
    this.stormRingMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.stormRing = new THREE.Mesh(stormRingGeo, this.stormRingMat);
    this.stormRing.position.y = 0.55;

    this.stormGroup.add(this.stormSheet, this.stormRing);
    this.stormGroup.visible = false;
    this.group.add(this.stormGroup);
    this.disposables.push(stormSheetGeo, stormRingGeo, this.stormSheetMat, this.stormRingMat);

    // Bola de futebol
    const ballGeo = new THREE.SphereGeometry(0.36, 16, 12);
    const ballMat = new THREE.MeshStandardMaterial({
      map: this.ballTex,
      roughness: 0.38,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(ballGeo, ballMat);
    this.ballMesh.position.y = 0.36;
    this.ballMesh.castShadow = true;

    const bsGeo = new THREE.CircleGeometry(0.38, 16);
    bsGeo.rotateX(-Math.PI / 2);
    const bsMat = new THREE.MeshBasicMaterial({
      color: 0x090418,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.ballShadow = new THREE.Mesh(bsGeo, bsMat);
    this.ballShadow.position.y = 0.02;

    this.ballGroup.add(this.ballShadow, this.ballMesh);
    this.ballGroup.visible = false;
    this.group.add(this.ballGroup);
    this.disposables.push(ballGeo, ballMat, bsGeo, bsMat);
  }

  private tileCenter(row: number, col: number): { x: number; z: number } {
    return {
      x: col - this.width / 2 + 0.5,
      z: row - this.height / 2 + 0.5,
    };
  }

  private buildStaticTiles(rows: string[]): void {
    const goalATiles: { x: number; z: number }[] = [];
    const goalBTiles: { x: number; z: number }[] = [];

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        const { x, z } = this.tileCenter(r, c);
        if (ch === BRAWL_TILE.WALL) {
          const base = new THREE.Mesh(this.wallGeo, this.wallMat);
          base.position.set(x, 0.525, z);
          base.castShadow = true;
          base.receiveShadow = true;
          this.group.add(base);

          const cap = new THREE.Mesh(this.wallCapGeo, this.wallCapMat);
          cap.position.set(x, 1.02, z);
          cap.receiveShadow = true;
          this.group.add(cap);
        } else if (ch === BRAWL_TILE.GOAL_A) {
          goalATiles.push({ x, z });
        } else if (ch === BRAWL_TILE.GOAL_B) {
          goalBTiles.push({ x, z });
        }
      }
    }

    if (goalATiles.length > 0) this.buildGoal(goalATiles, 0x38bdf8, 1);
    if (goalBTiles.length > 0) this.buildGoal(goalBTiles, 0xef4444, -1);
  }

  private buildGoal(
    tiles: { x: number; z: number }[],
    color: number,
    outDirZ: 1 | -1,
  ): void {
    const xs = tiles.map((t) => t.x);
    const minX = Math.min(...xs) - 0.5;
    const maxX = Math.max(...xs) + 0.5;
    const centerX = (minX + maxX) / 2;
    const span = maxX - minX;
    const lineZ = tiles[0].z - outDirZ * 0.45;
    const backZ = tiles[0].z + outDirZ * 0.5;

    const postMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.5,
    });
    const turfMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const netMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
      side: THREE.DoubleSide,
    });

    const turfGeo = new THREE.PlaneGeometry(span, 1.0);
    turfGeo.rotateX(-Math.PI / 2);
    const turf = new THREE.Mesh(turfGeo, turfMat);
    turf.position.set(centerX, 0.025, tiles[0].z);
    this.group.add(turf);

    // Traves laterais + travessão
    const postGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.6, 10);
    const leftPost = new THREE.Mesh(postGeo, postMat);
    leftPost.position.set(minX, 0.8, lineZ);
    const rightPost = new THREE.Mesh(postGeo, postMat);
    rightPost.position.set(maxX, 0.8, lineZ);

    const barGeo = new THREE.CylinderGeometry(0.11, 0.11, span + 0.2, 10);
    barGeo.rotateZ(Math.PI / 2);
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.position.set(centerX, 1.58, lineZ);

    // Rede traseira e superior
    const netBackGeo = new THREE.PlaneGeometry(span, 1.55, 8, 4);
    const netBack = new THREE.Mesh(netBackGeo, netMat);
    netBack.position.set(centerX, 0.78, backZ);

    const netTopGeo = new THREE.PlaneGeometry(span, 1.0, 8, 3);
    netTopGeo.rotateX(-Math.PI / 2);
    const netTop = new THREE.Mesh(netTopGeo, netMat);
    netTop.position.set(centerX, 1.56, tiles[0].z);

    this.group.add(leftPost, rightPost, bar, netBack, netTop);
    this.disposables.push(
      postMat,
      turfMat,
      netMat,
      turfGeo,
      postGeo,
      barGeo,
      netBackGeo,
      netTopGeo,
    );
  }

  private clearDynamic(): void {
    this.breakables.clear();
    for (const b of this.bushes) {
      for (const m of b.materials) m.dispose();
    }
    this.bushes.length = 0;
    while (this.dynamicGroup.children.length > 0) {
      this.dynamicGroup.remove(this.dynamicGroup.children[0]);
    }
  }

  rebuildRows(rows: string[]): void {
    this.clearDynamic();
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        const tileIndex = r * this.width + c;
        const { x, z } = this.tileCenter(r, c);

        if (ch === BRAWL_TILE.BREAKABLE || ch === BRAWL_TILE.CRATE) {
          const isCrate = ch === BRAWL_TILE.CRATE;
          const mesh = new THREE.Mesh(
            this.crateGeo,
            isCrate ? this.lootMat : this.woodMat,
          );
          mesh.position.set(x, 0.45, z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          this.dynamicGroup.add(mesh);
          this.breakables.set(tileIndex, { mesh, x, z, isCrate });
        } else if (ch === BRAWL_TILE.BUSH) {
          const cluster = new THREE.Group();
          cluster.position.set(x, 0, z);
          const mDark = new THREE.MeshStandardMaterial({
            color: this.palette.bushDark,
            roughness: 0.85,
            metalness: 0.02,
            transparent: true,
            opacity: 1,
          });
          const mLight = new THREE.MeshStandardMaterial({
            color: this.palette.bushLight,
            roughness: 0.8,
            metalness: 0.02,
            transparent: true,
            opacity: 1,
          });

          const offsets: [number, number, number, number, boolean][] = [
            [-0.22, 0.32, -0.18, 0.9, false],
            [0.24, 0.34, 0.16, 0.85, false],
            [0.0, 0.48, -0.02, 1.05, true],
            [-0.18, 0.44, 0.2, 0.72, true],
          ];
          for (const [ox, oy, oz, sc, bright] of offsets) {
            const tuft = new THREE.Mesh(this.bushTuftGeo, bright ? mLight : mDark);
            tuft.position.set(ox, oy, oz);
            tuft.scale.set(sc, sc * 0.92, sc);
            tuft.rotation.set(ox * 2, oz * 3, 0);
            tuft.castShadow = true;
            cluster.add(tuft);
          }

          this.dynamicGroup.add(cluster);
          this.bushes.push({
            x,
            z,
            group: cluster,
            materials: [mDark, mLight],
            opacity: 1,
          });
        }
      }
    }
  }

  breakTiles(tiles: number[]): { x: number; z: number; isCrate: boolean }[] {
    const broken: { x: number; z: number; isCrate: boolean }[] = [];
    for (const tile of tiles) {
      const entry = this.breakables.get(tile);
      if (!entry) continue;
      this.dynamicGroup.remove(entry.mesh);
      this.breakables.delete(tile);
      broken.push({ x: entry.x, z: entry.z, isCrate: entry.isCrate });
    }
    return broken;
  }

  updateStorm(radius: number | null, elapsed: number): void {
    if (radius === null) {
      this.stormGroup.visible = false;
      return;
    }
    this.stormGroup.visible = true;
    const clampedR = Math.max(0.25, radius);
    // Anel externo escala mantendo o buraco interno igual a clampedR
    const innerScale = clampedR;
    this.stormRing.scale.set(innerScale, 1, innerScale);
    this.stormRingMat.opacity = 0.78 + Math.sin(elapsed * 4.5) * 0.16;

    // Substitui escala horizontal da folha externa via vértices proporcionais
    // (simples e zero alocação: atualiza geometry somente se variou > 0.08)
    const desiredInner = Math.min(clampedR, this.stormOuterRadius - 0.5);
    const key = Math.round(desiredInner * 10);
    if (this.stormSheet.userData.radiusKey !== key) {
      this.stormSheet.userData.radiusKey = key;
      const oldGeo = this.stormSheet.geometry;
      const nextGeo = new THREE.RingGeometry(desiredInner, this.stormOuterRadius, 64);
      nextGeo.rotateX(-Math.PI / 2);
      this.stormSheet.geometry = nextGeo;
      oldGeo.dispose();
    }
    this.stormSheetMat.opacity = 0.3 + Math.sin(elapsed * 2.5) * 0.06;
  }

  updateBushFade(localPos: { x: number; z: number } | null, dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    const speed = 9 * safeDt;
    for (const bush of this.bushes) {
      const close =
        localPos !== null && Math.hypot(bush.x - localPos.x, bush.z - localPos.z) < 1.85;
      const target = close ? 0.35 : 1.0;
      if (Math.abs(bush.opacity - target) > 0.005) {
        bush.opacity += (target - bush.opacity) * Math.min(1, speed);
        for (const m of bush.materials) {
          m.opacity = bush.opacity;
          m.depthWrite = bush.opacity > 0.9;
        }
      }
    }
  }

  updateCubes(cubes: { id: number; x: number; z: number }[], elapsed: number): void {
    const activeIds = new Set<number>();
    for (const c of cubes) {
      activeIds.add(c.id);
      let vis = this.cubeMap.get(c.id);
      if (!vis) {
        const group = new THREE.Group();
        const gem = new THREE.Mesh(this.cubeGemGeo, this.cubeGemMat);
        gem.position.y = 0.55;
        gem.castShadow = true;
        const ring = new THREE.Mesh(this.cubeRingGeo, this.cubeRingMat);
        ring.position.y = 0.03;
        group.add(ring, gem);
        this.cubeGroup.add(group);
        vis = { group, gem };
        this.cubeMap.set(c.id, vis);
      }
      vis.group.position.set(c.x, 0, c.z);
      vis.gem.position.y = 0.56 + Math.sin(elapsed * 4 + c.id) * 0.14;
      vis.gem.rotation.y = elapsed * 2.4 + c.id;
    }

    for (const [id, vis] of this.cubeMap) {
      if (!activeIds.has(id)) {
        this.cubeGroup.remove(vis.group);
        this.cubeMap.delete(id);
      }
    }
  }

  updateBall(
    ball: BrawlBallSnap | null,
    players: BrawlPlayerSnap[],
    dt: number,
  ): void {
    if (!ball) {
      this.ballGroup.visible = false;
      return;
    }
    this.ballGroup.visible = true;

    let bx = ball.x;
    let bz = ball.z;
    let by = 0.36;

    if (ball.holder !== null) {
      const holder = players.find((p) => p.slot === ball.holder && p.alive);
      if (holder) {
        bx = holder.x + Math.sin(holder.rot) * 0.72;
        bz = holder.z + Math.cos(holder.rot) * 0.72;
        by = 0.42 + Math.abs(Math.sin(performance.now() * 0.008)) * 0.1;
      }
    }

    this.ballGroup.position.set(bx, 0, bz);
    this.ballMesh.position.y = by;

    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed > 0.15 && ball.holder === null) {
      this.ballMesh.rotation.x += (ball.vz * dt) / 0.36;
      this.ballMesh.rotation.z -= (ball.vx * dt) / 0.36;
    }
  }

  dispose(): void {
    this.clearDynamic();
    this.cubeMap.clear();
    this.wallGeo.dispose();
    this.wallCapGeo.dispose();
    this.crateGeo.dispose();
    this.bushTuftGeo.dispose();
    this.cubeGemGeo.dispose();
    this.cubeRingGeo.dispose();
    this.wallMat.dispose();
    this.wallCapMat.dispose();
    this.woodMat.dispose();
    this.lootMat.dispose();
    this.cubeGemMat.dispose();
    this.cubeRingMat.dispose();
    this.floorTex.dispose();
    this.woodTex.dispose();
    this.lootTex.dispose();
    this.ballTex.dispose();
    this.stormSheet.geometry.dispose();
    for (const d of this.disposables) d.dispose();
  }
}
