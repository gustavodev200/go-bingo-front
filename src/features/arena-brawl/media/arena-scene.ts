import * as THREE from 'three';
import type {
  BrawlEvent,
  BrawlHeroConfig,
  BrawlHeroId,
  BrawlMatchStart,
  BrawlPlayerSnap,
  BrawlSlot,
} from '@/contracts';
import type { AimPreview, InterpolatedSnapshot } from '../bus';
import { playSfx, type ArenaSfx } from './audio';
import {
  createHeroMesh,
  createTurretMesh,
  type HeroRig,
  type Relation,
  type TurretRig,
} from './hero-models';
import { ArenaMapVisual } from './map-builder';
import {
  AimTelegraph,
  FloatingNumbers,
  ParticleSystem,
  ProjectilePool,
} from './vfx';

export interface ArenaSceneOptions {
  canvas: HTMLCanvasElement;
  overlayCanvas: HTMLCanvasElement | null;
  matchStart: BrawlMatchStart;
  roomSlots: BrawlSlot[];
}

interface HeroEntry {
  rig: HeroRig;
  heroId: BrawlHeroId;
  name: string;
}

const ATTACK_SFX: Record<BrawlHeroId, ArenaSfx> = {
  titan: 'titan_attack',
  blaster: 'blaster_attack',
  spark: 'spark_attack',
  bard: 'bard_attack',
};

export class ArenaScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly overlayCanvas: HTMLCanvasElement | null;
  private readonly overlayCtx: CanvasRenderingContext2D | null;

  private readonly matchStart: BrawlMatchStart;
  private readonly mySlot: number;
  private readonly heroesConfig: Record<BrawlHeroId, BrawlHeroConfig>;
  private readonly mapWidth: number;
  private readonly mapHeight: number;
  private readonly isTeamMode: boolean;

  private readonly mapVisual: ArenaMapVisual;
  private readonly telegraph: AimTelegraph;
  private readonly projectiles: ProjectilePool;
  private readonly particles: ParticleSystem;
  private readonly floatingNumbers: FloatingNumbers;

  private readonly heroGroup = new THREE.Group();
  private readonly turretGroup = new THREE.Group();
  private readonly heroes = new Map<number, HeroEntry>();
  private readonly turrets = new Map<number, { rig: TurretRig; relation: Relation }>();

  private readonly slotMeta = new Map<number, { team: number; heroId: BrawlHeroId; name: string }>();
  private readonly latestPos = new Map<number, { x: number; z: number }>();

  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly pointerNdc = new THREE.Vector2();
  private readonly hitPoint = new THREE.Vector3();

  private readonly bgGlowGeo: THREE.RingGeometry;
  private readonly bgGlowMat: THREE.MeshBasicMaterial;

  private flipSign: 1 | -1 = 1;
  private camTargetX = 0;
  private camTargetZ = 0;
  private shakeTrauma = 0;
  private elapsed = 0;
  private lastCountdownSec = -1;
  private localPos: { x: number; z: number } | null = null;
  private viewportW = 1;
  private viewportH = 1;
  private disposed = false;

  constructor(options: ArenaSceneOptions) {
    this.canvas = options.canvas;
    this.overlayCanvas = options.overlayCanvas;
    this.overlayCtx = options.overlayCanvas ? options.overlayCanvas.getContext('2d') : null;
    this.matchStart = options.matchStart;
    this.mySlot = options.matchStart.mySlot;
    this.heroesConfig = options.matchStart.heroesConfig;
    this.mapWidth = options.matchStart.mapData.width;
    this.mapHeight = options.matchStart.mapData.height;
    this.isTeamMode = options.matchStart.mode !== 'solo_showdown';

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#190b2e');
    this.scene.fog = new THREE.Fog('#190b2e', 38, 86);

    this.camera = new THREE.PerspectiveCamera(44, 16 / 9, 0.5, 140);

    // Iluminação de salão roxo/dourado com ótima leitura
    const hemi = new THREE.HemisphereLight(0xd8b4fe, 0x2e1065, 1.05);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff4d6, 1.5);
    key.position.set(14, 28, 18);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const d = Math.max(this.mapWidth, this.mapHeight) * 0.65;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.camera.near = 6;
    key.shadow.camera.far = 70;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0xa855f7, 0.58);
    rim.position.set(-16, 12, -20);
    this.scene.add(rim);

    // Anel sutil de palco sob a arena
    const outerR = Math.hypot(this.mapWidth, this.mapHeight) * 0.58;
    this.bgGlowGeo = new THREE.RingGeometry(outerR, outerR + 3.2, 64);
    this.bgGlowGeo.rotateX(-Math.PI / 2);
    this.bgGlowMat = new THREE.MeshBasicMaterial({
      color: 0x581c87,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const bgGlow = new THREE.Mesh(this.bgGlowGeo, this.bgGlowMat);
    bgGlow.position.y = -0.55;
    this.scene.add(bgGlow);

    // Camadas da arena
    this.mapVisual = new ArenaMapVisual(options.matchStart.mapData);
    this.telegraph = new AimTelegraph();
    this.projectiles = new ProjectilePool();
    this.particles = new ParticleSystem();
    this.floatingNumbers = new FloatingNumbers();

    this.scene.add(
      this.mapVisual.group,
      this.telegraph.group,
      this.heroGroup,
      this.turretGroup,
      this.projectiles.group,
      this.particles.group,
    );

    this.updateSlots(options.roomSlots);

    // Posição inicial imediata da câmera
    const me = options.matchStart.initialSnapshot.players.find((p) => p.slot === this.mySlot);
    if (me) {
      this.camTargetX = me.x;
      this.camTargetZ = me.z;
      this.localPos = { x: me.x, z: me.z };
    }

    const rect = this.canvas.getBoundingClientRect();
    this.resize(rect.width || window.innerWidth || 1280, rect.height || window.innerHeight || 720);
  }

  private getRelation(slot: number): Relation {
    if (slot === this.mySlot) return 'self';
    if (!this.isTeamMode) return 'enemy';
    const myTeam = this.slotMeta.get(this.mySlot)?.team ?? 0;
    const otherTeam = this.slotMeta.get(slot)?.team ?? -1;
    return otherTeam === myTeam ? 'ally' : 'enemy';
  }

  updateSlots(slots: BrawlSlot[]): void {
    for (const s of slots) {
      if (!s.player) continue;
      this.slotMeta.set(s.slotIndex, {
        team: s.team,
        heroId: s.player.heroId,
        name: s.player.name,
      });
      const existing = this.heroes.get(s.slotIndex);
      if (existing) {
        existing.rig.setRelation(this.getRelation(s.slotIndex));
      }
    }

    const myTeam = this.slotMeta.get(this.mySlot)?.team ?? 0;
    this.flipSign = this.isTeamMode && myTeam === 1 ? -1 : 1;
  }

  private ensureHeroRig(snap: BrawlPlayerSnap): HeroEntry {
    const meta = this.slotMeta.get(snap.slot);
    const heroId: BrawlHeroId = meta?.heroId ?? 'titan';
    const name = meta?.name ?? `P${snap.slot + 1}`;
    const relation = this.getRelation(snap.slot);

    const existing = this.heroes.get(snap.slot);
    if (existing && existing.heroId === heroId && existing.name === name) {
      existing.rig.setRelation(relation);
      return existing;
    }

    if (existing) {
      this.heroGroup.remove(existing.rig.root);
      existing.rig.dispose();
    }

    const rig = createHeroMesh(heroId, relation, name);
    this.heroGroup.add(rig.root);
    const entry: HeroEntry = { rig, heroId, name };
    this.heroes.set(snap.slot, entry);
    return entry;
  }

  screenToWorld(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this.hitPoint);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  getLocalWorldPos(): { x: number; z: number } | null {
    return this.localPos ? { x: this.localPos.x, z: this.localPos.z } : null;
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    this.viewportW = w;
    this.viewportH = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);

    if (this.overlayCanvas) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.overlayCanvas.width = Math.max(1, Math.floor(w * dpr));
      this.overlayCanvas.height = Math.max(1, Math.floor(h * dpr));
      if (this.overlayCtx) {
        this.overlayCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  }

  private addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private updateCamera(dt: number, target: { x: number; z: number } | null): void {
    const aspect = this.viewportW / Math.max(1, this.viewportH);
    const isPortrait = aspect < 1;

    // Enquadramento adaptativo: portrait afasta um pouco para mostrar largura tática
    const baseDist = isPortrait
      ? Math.min(34, Math.max(24, 24 / Math.max(0.55, aspect)))
      : 21.5;

    const elevRad = (52 * Math.PI) / 180;
    const camY = Math.sin(elevRad) * baseDist;
    const camZOff = Math.cos(elevRad) * baseDist;

    const desiredX = target ? target.x : 0;
    const desiredZ = target ? target.z : 0;

    // Suave clamp para evitar mostrar vazio exagerado fora da arena
    const clampX = Math.max(0, this.mapWidth / 2 - (isPortrait ? 5.5 : 8.5));
    const clampZ = Math.max(0, this.mapHeight / 2 - (isPortrait ? 7.5 : 5.5));
    const clampedX = Math.max(-clampX, Math.min(clampX, desiredX));
    const clampedZ = Math.max(-clampZ, Math.min(clampZ, desiredZ));

    const alpha = Math.min(1, dt * 8.5);
    this.camTargetX += (clampedX - this.camTargetX) * alpha;
    this.camTargetZ += (clampedZ - this.camTargetZ) * alpha;

    // Tremor de câmera
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTrauma > 0.005) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.65;
      shakeX = (Math.random() - 0.5) * 2 * mag;
      shakeY = (Math.random() - 0.5) * 2 * mag;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    } else {
      this.shakeTrauma = 0;
    }

    this.camera.position.set(
      this.camTargetX + shakeX,
      camY + shakeY,
      this.camTargetZ + this.flipSign * camZOff,
    );
    this.camera.lookAt(
      this.camTargetX + shakeX * 0.35,
      0.3,
      this.camTargetZ - this.flipSign * 0.45,
    );
  }

  update(view: InterpolatedSnapshot, dt: number, aim: AimPreview): void {
    if (this.disposed) return;
    const safeDt = Math.max(0, Math.min(0.1, dt));
    this.elapsed += safeDt;
    const now = performance.now();

    // Contagem regressiva sonora
    if (view.phase === 'countdown') {
      const sec = Math.ceil(view.timer);
      if (sec !== this.lastCountdownSec && sec > 0 && sec <= 3) {
        this.lastCountdownSec = sec;
        playSfx('countdown');
      }
    } else if (view.phase === 'playing' && this.lastCountdownSec > 0) {
      this.lastCountdownSec = -1;
      playSfx('go');
    }

    const mySnap = view.players.find((p) => p.slot === this.mySlot) ?? null;
    const localAlive = Boolean(mySnap && mySnap.alive);
    const localInBush = Boolean(mySnap && mySnap.alive && mySnap.inBush);
    this.localPos = localAlive && mySnap ? { x: mySnap.x, z: mySnap.z } : null;

    // Câmera de espectador quando o jogador local está eliminado
    let camFocus: { x: number; z: number } | null = this.localPos;
    if (!camFocus) {
      const aliveAlly = this.isTeamMode
        ? view.players.find((p) => p.alive && this.getRelation(p.slot) === 'ally')
        : undefined;
      const fallbackAlive = aliveAlly ?? view.players.find((p) => p.alive);
      camFocus = fallbackAlive ? { x: fallbackAlive.x, z: fallbackAlive.z } : { x: 0, z: 0 };
    }

    // Atualiza heróis visíveis
    const seenSlots = new Set<number>();
    for (const p of view.players) {
      seenSlots.add(p.slot);
      this.latestPos.set(p.slot, { x: p.x, z: p.z });
      const entry = this.ensureHeroRig(p);
      entry.rig.update(p, safeDt, now, localInBush);
    }

    // Esconde inimigos escondidos em arbustos que saíram do snapshot
    for (const [slot, entry] of this.heroes) {
      if (!seenSlots.has(slot)) {
        entry.rig.root.visible = false;
      }
    }

    // Atualiza torretas
    const seenTurrets = new Set<number>();
    for (const tr of view.turrets) {
      seenTurrets.add(tr.id);
      const relation = this.getRelation(tr.slot);
      let entry = this.turrets.get(tr.id);
      if (!entry || entry.relation !== relation) {
        if (entry) {
          this.turretGroup.remove(entry.rig.root);
          entry.rig.dispose();
        }
        const rig = createTurretMesh(relation);
        this.turretGroup.add(rig.root);
        entry = { rig, relation };
        this.turrets.set(tr.id, entry);
      }
      entry.rig.update(tr, safeDt);
    }
    for (const [id, entry] of this.turrets) {
      if (!seenTurrets.has(id)) {
        this.turretGroup.remove(entry.rig.root);
        entry.rig.dispose();
        this.turrets.delete(id);
      }
    }

    // Mapa: tempestade, fade de arbustos, cubos e bola
    this.mapVisual.updateStorm(view.stormRadius, this.elapsed);
    this.mapVisual.updateBushFade(this.localPos, safeDt);
    this.mapVisual.updateCubes(view.powerCubes, this.elapsed);
    this.mapVisual.updateBall(view.ball, view.players, safeDt);

    // Projéteis e mira
    this.projectiles.update(view.projectiles, this.elapsed);
    const myHeroId = this.slotMeta.get(this.mySlot)?.heroId ?? 'titan';
    const showAim = Boolean(mySnap && mySnap.alive && view.phase === 'playing');
    this.telegraph.update(
      showAim && mySnap ? { x: mySnap.x, z: mySnap.z } : null,
      this.heroesConfig[myHeroId] ?? null,
      aim,
    );

    // Partículas e câmera
    this.particles.update(safeDt);
    this.updateCamera(safeDt, camFocus);

    // Renderiza 3D
    this.renderer.render(this.scene, this.camera);

    // Overlay 2D de números flutuantes
    if (this.overlayCtx && this.overlayCanvas) {
      this.floatingNumbers.draw(
        this.overlayCtx,
        this.viewportW,
        this.viewportH,
        this.camera,
        safeDt,
      );
    }
  }

  handleEvent(ev: BrawlEvent): void {
    if (this.disposed) return;
    const now = performance.now();

    switch (ev.type) {
      case 'attack': {
        const entry = this.heroes.get(ev.slot);
        entry?.rig.triggerAttack();
        if (ev.heroId === 'titan') {
          this.particles.spawnShockwave(
            ev.x + Math.sin(ev.rot) * 1.15,
            ev.z + Math.cos(ev.rot) * 1.15,
            0xfef08a,
            1.65,
          );
        }
        playSfx(ATTACK_SFX[ev.heroId]);
        break;
      }

      case 'hit': {
        const isSelfTarget = ev.target.kind === 'player' && ev.target.slot === this.mySlot;
        const isSelfAttacker = ev.by === this.mySlot;
        if (ev.target.kind === 'player') {
          this.heroes.get(ev.target.slot)?.rig.setDamageFlash(now);
        }
        const dmgColor =
          ev.by === null
            ? '#4ade80'
            : isSelfTarget
              ? '#f87171'
              : '#fde047';
        this.floatingNumbers.add(
          ev.x,
          ev.z,
          `-${Math.round(ev.damage)}`,
          dmgColor,
          ev.damage >= 600 ? 1.15 : 0.96,
        );
        this.particles.spawnBurst(
          ev.x,
          ev.z,
          ev.by === null ? 0x4ade80 : 0xfbbf24,
          isSelfAttacker || isSelfTarget ? 6 : 4,
          3.4,
          0.7,
          0.12,
        );
        if (isSelfTarget) this.addShake(0.22);
        if (isSelfAttacker || isSelfTarget) playSfx('hit');
        break;
      }

      case 'kill': {
        this.particles.spawnBurst(ev.x, ev.z, 0xef4444, 16, 5.5, 0.8, 0.2);
        this.particles.spawnShockwave(ev.x, ev.z, 0xfacc15, 2.3);
        this.floatingNumbers.add(ev.x, ev.z, 'KO!', '#facc15', 1.55);
        this.addShake(ev.slot === this.mySlot || ev.by === this.mySlot ? 0.52 : 0.28);
        playSfx('kill');
        break;
      }

      case 'wall_break': {
        const broken = this.mapVisual.breakTiles(ev.tiles);
        for (const tile of broken) {
          this.particles.spawnBurst(
            tile.x,
            tile.z,
            tile.isCrate ? 0xa855f7 : 0xc07a3d,
            10,
            4.6,
            0.55,
            0.18,
          );
          if (tile.isCrate) {
            this.particles.spawnShockwave(tile.x, tile.z, 0x4ade80, 1.5);
          }
        }
        if (broken.length > 0) {
          this.addShake(0.25);
          playSfx('wall_break');
        }
        break;
      }

      case 'super_used': {
        const entry = this.heroes.get(ev.slot);
        entry?.rig.triggerAttack();
        if (ev.heroId === 'titan') {
          playSfx('super_leap');
        } else if (ev.heroId === 'blaster') {
          this.addShake(0.35);
          this.particles.spawnShockwave(ev.x, ev.z, 0xf97316, 2.6);
          playSfx('super_blast');
        } else if (ev.heroId === 'spark') {
          playSfx('turret_deploy');
        } else if (ev.heroId === 'bard') {
          this.particles.spawnShockwave(ev.x, ev.z, 0x4ade80, 5.5);
          this.particles.spawnBurst(ev.x, ev.z, 0x4ade80, 14, 4.2, 0.8, 0.16);
          playSfx('heal');
        }
        break;
      }

      case 'super_land': {
        this.particles.spawnShockwave(ev.x, ev.z, 0xfacc15, ev.radius);
        this.particles.spawnBurst(ev.x, ev.z, 0xf97316, 18, 6.0, 0.5, 0.2);
        this.addShake(0.55);
        playSfx('super_land');
        break;
      }

      case 'heal': {
        const pos = this.latestPos.get(ev.slot);
        if (pos) {
          this.floatingNumbers.add(pos.x, pos.z, `+${Math.round(ev.amount)}`, '#4ade80', 1.15);
          this.particles.spawnBurst(pos.x, pos.z, 0x4ade80, 8, 2.8, 0.8, 0.14);
        }
        break;
      }

      case 'cube_taken': {
        const pos = this.latestPos.get(ev.slot);
        if (pos) {
          this.floatingNumbers.add(pos.x, pos.z, '⚡+1', '#fde047', 1.1);
          this.particles.spawnBurst(pos.x, pos.z, 0x22c55e, 10, 3.6, 0.65, 0.14);
        }
        if (ev.slot === this.mySlot) playSfx('cube_taken');
        break;
      }

      case 'turret_down': {
        this.particles.spawnBurst(ev.x, ev.z, 0x64748b, 12, 4.4, 0.65, 0.16);
        this.particles.spawnShockwave(ev.x, ev.z, 0xf97316, 1.8);
        playSfx('wall_break');
        break;
      }

      case 'ball_kick': {
        playSfx(ev.power ? 'super_kick' : 'ball_kick');
        if (ev.power) {
          const pos = this.latestPos.get(ev.slot);
          if (pos) {
            this.particles.spawnShockwave(pos.x, pos.z, 0xf97316, 2.2);
          }
          this.addShake(0.32);
        }
        break;
      }

      case 'goal': {
        const goalZ = ev.team === 0 ? -this.mapHeight / 2 + 1 : this.mapHeight / 2 - 1;
        this.particles.spawnGoalConfetti(0, goalZ);
        this.particles.spawnShockwave(0, goalZ, 0xfacc15, 5.2);
        this.floatingNumbers.add(0, goalZ, 'GOL!', '#facc15', 2.0);
        this.addShake(0.75);
        playSfx('goal');
        break;
      }

      case 'round_start': {
        this.mapVisual.rebuildRows(ev.rows);
        this.floatingNumbers.clear();
        this.lastCountdownSec = -1;
        break;
      }

      case 'overtime': {
        this.floatingNumbers.add(0, 0, 'PRORROGAÇÃO!', '#f97316', 1.6);
        playSfx('go');
        break;
      }

      case 'respawn': {
        const pos = this.latestPos.get(ev.slot);
        if (pos) {
          this.particles.spawnShockwave(pos.x, pos.z, 0x38bdf8, 1.8);
        }
        break;
      }

      case 'round_end': {
        const myTeam = this.slotMeta.get(this.mySlot)?.team ?? 0;
        playSfx(ev.winner === myTeam ? 'win' : 'lose');
        break;
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const entry of this.heroes.values()) {
      entry.rig.dispose();
    }
    this.heroes.clear();
    for (const entry of this.turrets.values()) {
      entry.rig.dispose();
    }
    this.turrets.clear();
    this.mapVisual.dispose();
    this.telegraph.dispose();
    this.projectiles.dispose();
    this.particles.dispose();
    this.bgGlowGeo.dispose();
    this.bgGlowMat.dispose();
    this.floatingNumbers.clear();
    this.renderer.dispose();
  }
}
