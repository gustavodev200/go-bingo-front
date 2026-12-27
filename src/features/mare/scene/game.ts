import * as THREE from 'three';
import {
  MARE_CREATURE_KINDS,
  MARE_HOTBAR,
  MARE_ITEMS,
  MARE_SIZE,
  MARE_HALF,
  MARE_STEP_DT,
  MARE_TIERS,
  MARE_EYE,
  MARE_EYE_CROUCH,
  MareFlag,
  type MareAct,
  type MareDelta,
  type MareFrameMsg,
  type MareFx,
  type MareInput,
  type MareSnapshot,
} from '@/contracts';
import { MareInputs, type Action } from '../input';
import { useMareStore, type HammerMode } from '../store';
import { buildAct, ClientWorld, type BuildSpot } from '../world';
import { Beast } from './beasts';
import { bagMesh, buildBase, buildPlace, crateMesh, cropGeometry, deployGeometry, gateLeaf, ghostDeploy, ghostPiece, paintGhost, PIECE_FACES } from './builds';
import { Effects } from './fx';
import { Flora } from './flora';
import { itemPictures } from './icons';
import { isGunModel } from './items';
import { solidMaterial } from './kit';
import { Person } from './people';
import { Sky } from './sky';
import { Sound, type Cue } from './sound';
import { disposeGroup } from './surfaces';
import { buildTerrain, groundColor } from './terrain';
import { ViewModel } from './viewmodel';

type Quality = 'low' | 'medium' | 'high';
const LEVELS: Record<Quality, { ratio: number; range: number; grass: number; shadows: boolean; clouds: boolean }> = {
  low: { ratio: 1, range: 115, grass: 0, shadows: false, clouds: false },
  medium: { ratio: 1.5, range: 165, grass: 22, shadows: false, clouds: true },
  high: { ratio: 2, range: 240, grass: 30, shadows: true, clouds: true },
};

const isPiece = (m: HammerMode): m is keyof typeof PIECE_FACES => m in PIECE_FACES;
const seconds = () => performance.now() / 1000;

function guessQuality(): Quality {
  const touch = matchMedia('(pointer: coarse)').matches;
  const cores = navigator.hardwareConcurrency || 4;
  return touch ? (cores >= 8 ? 'medium' : 'low') : cores >= 8 ? 'high' : 'medium';
}

function nameTag(text: string, mate: boolean): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const c = canvas.getContext('2d')!;
  c.font = '600 28px system-ui, sans-serif';
  c.textAlign = 'center';
  c.lineWidth = 6;
  c.strokeStyle = 'rgba(8,20,24,.75)';
  c.strokeText(text, 128, 34, 240);
  c.fillStyle = mate ? '#7ef0c2' : '#fff4dc';
  c.fillText(text, 128, 34, 240);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: !mate, transparent: true }));
  s.scale.set(1.5, 0.28, 1);
  return s;
}

export interface Feedback {
  /** Direction the wound came from, relative to the view; null = no direction. */
  hurt(angle: number | null): void;
  mark(kill: boolean, head: boolean): void;
}

interface Mate {
  person: Person;
  tag: THREE.Sprite;
  label: string;
  blob: THREE.Mesh;
}

const blobGeometry = new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2);
const blobMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });

/** One running island: owns the renderer, the loop and the bridge between input, network and interface. */
export class Game {
  readonly world: ClientWorld;
  readonly input = new MareInputs();
  readonly sound = new Sound();
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(74, 1, 0.08, 1000);
  private readonly sky: Sky;
  private readonly flora: Flora;
  private readonly fx: Effects;
  private readonly hands = new ViewModel();
  private readonly people = new Map<string, Mate>();
  private readonly beasts = new Map<string, { beast: Beast; blob: THREE.Mesh }>();
  private readonly bases = new Map<number, THREE.Group>();
  private readonly props = new THREE.Group();
  private readonly loot = new THREE.Group();
  private readonly crates = new THREE.Group();
  private readonly places: { group: THREE.Group; x: number; z: number; r: number }[] = [];
  private readonly lamps = [new THREE.PointLight(0xffa550, 0, 14, 1.6), new THREE.PointLight(0xffa550, 0, 14, 1.6)];
  private readonly fires: { x: number; y: number; z: number }[] = [];
  private readonly cleanups: (() => void)[] = [];
  private ghost: { key: string; mesh: THREE.Object3D } | null = null;
  private build: BuildSpot | null = null;
  private quality: Quality = 'medium';
  private ratio = 1;
  private raf = 0;
  private last = seconds();
  private lag = 0;
  private sent = 0;
  private nextUse = 0;
  private presses = 0;
  private focusAt = 0;
  private stride = 0;
  private eyeY = NaN;
  private crouchEye = MARE_EYE;
  private slow = 0;
  private fast = 0;
  private hurtAt = -10;
  private frames = 0;
  private stopped = false;
  private feedback: Feedback | null = null;

  constructor(
    private readonly host: HTMLElement,
    snapshot: MareSnapshot,
    private readonly net: { act(a: MareAct): void; input(m: MareInput): void },
  ) {
    this.world = new ClientWorld(snapshot);
    this.input.yaw = snapshot.yaw;
    this.renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    host.appendChild(this.renderer.domElement);

    useMareStore.setState({ pictures: itemPictures(this.renderer) });
    const { map } = this.world;
    this.sky = new Sky(map, true);
    this.flora = new Flora(map, this.world.gone);
    this.fx = new Effects((x, z) => map.height(x, z));
    this.scene.fog = this.sky.fog;
    this.scene.add(this.sky.group, buildTerrain(map), this.flora.group, this.fx.group, this.props, this.loot, this.crates, ...this.lamps);
    for (const p of map.places) {
      const group = buildPlace(p);
      this.scene.add(group);
      this.places.push({ group, x: p.x, z: p.z, r: p.r });
    }
    const { shadow } = this.sky.sun;
    shadow.mapSize.set(1024, 1024);
    shadow.bias = -0.0008;
    shadow.normalBias = 0.05;
    Object.assign(shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 10, far: 180 });

    this.cleanups.push(this.input.attach(window, this.renderer.domElement));
    this.input.onAction = (a) => this.action(a);
    const resize = new ResizeObserver(() => this.resize());
    resize.observe(host);
    this.cleanups.push(() => resize.disconnect());
    const unlock = () => this.sound.unlock();
    window.addEventListener('pointerdown', unlock);
    this.cleanups.push(() => window.removeEventListener('pointerdown', unlock));
    this.cleanups.push(useMareStore.subscribe((s, old) => s.settings !== old.settings && this.applySettings()));
    this.applySettings();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose(): void {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    for (const fn of this.cleanups) fn();
    this.sound.close();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // --- Settings -------------------------------------------------------------

  private applySettings(): void {
    const { settings } = useMareStore.getState();
    this.input.sensitivity = settings.sensitivity;
    this.input.invertY = settings.invertY;
    this.sound.volume = settings.volume;
    this.setQuality(settings.quality === 'auto' ? guessQuality() : settings.quality);
  }

  private setQuality(q: Quality): void {
    this.quality = q;
    const level = LEVELS[q];
    this.ratio = Math.min(devicePixelRatio, level.ratio);
    this.sky.setRange(level.range);
    this.flora.range = level.range;
    this.flora.grassRange = level.grass;
    this.flora.refresh();
    this.renderer.shadowMap.enabled = this.sky.sun.castShadow = level.shadows;
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) for (const m of [o.material].flat() as THREE.Material[]) m.needsUpdate = true;
    });
    this.camera.far = 1000;
    this.resize();
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.hands.camera.aspect = w / h;
    this.hands.camera.fov = w < h ? 76 : 58;
    this.hands.camera.updateProjectionMatrix();
    this.camera.updateProjectionMatrix();
  }

  /** Trades pixels for smoothness when the device cannot keep up. */
  private adapt(dt: number): void {
    if (dt > 1 / 32) this.slow++;
    else if (dt < 1 / 52) this.fast++;
    if (++this.frames < 90) return;
    const floor = this.quality === 'low' ? 0.6 : 0.8;
    const cap = Math.min(devicePixelRatio, LEVELS[this.quality].ratio);
    let next = this.ratio;
    if (this.slow > 45) next = Math.max(floor, this.ratio * 0.85);
    else if (this.fast > 85) next = Math.min(cap, this.ratio * 1.08);
    this.frames = this.slow = this.fast = 0;
    if (Math.abs(next - this.ratio) < 0.02) return;
    this.ratio = next;
    this.resize();
  }

  // --- Network --------------------------------------------------------------

  onFrame(f: MareFrameMsg): void {
    this.world.onFrame(f, performance.now());
  }

  onWorld(d: MareDelta): void {
    for (const p of d.pieces ?? []) {
      const old = this.world.pieces.get(p.id);
      const at = this.world.frames.get(p.f) ?? d.frames?.find((f) => f.id === p.f);
      if (!at) continue;
      if (!old) this.cue('build', at.x, at.z);
      else if (old.door?.[2] !== p.door?.[2]) this.cue('door', at.x, at.z);
    }
    for (const x of d.deploys ?? []) if (!this.world.deploys.has(x.id)) this.cue('build', x.x, x.z);
    this.world.apply(d);
  }

  onFx(list: MareFx[]): void {
    const now = seconds();
    const me = useMareStore.getState().pid;
    for (const f of list)
      switch (f.k) {
        case 'swing':
          if (f.pid !== me) this.people.get(`0:${f.pid}`)?.person.swing(now);
          break;
        case 'chop': {
          const n = this.world.map.nodes.find((x) => x.id === f.node);
          const rock = n?.kind === 'rock' || n?.kind === 'iron' || n?.kind === 'brim';
          this.fx.burst(f.x, f.y, f.z, rock ? [0x9a9a96, 0xd8d4c8, 0xffd98a] : [0xc79b67, 0x8a5a33, 0x5f9a3c], 9);
          this.flora.hit(f.node, now);
          this.cue(rock ? 'clang' : 'chop', f.x, f.z);
          break;
        }
        case 'fall': {
          const n = this.world.map.nodes.find((x) => x.id === f.node);
          this.flora.fall(f.node, f.yaw);
          if (n) this.cue(n.kind === 'sisal' || n.kind === 'pitanga' ? 'pick' : 'fall', n.x, n.z);
          break;
        }
        case 'hit':
          this.fx.burst(f.x, f.y, f.z, f.flesh ? [0xb8332a, 0x8f2620] : [0xd8d4c8, 0x9a9a96], f.flesh ? 7 : 5);
          this.cue(f.flesh ? 'flesh' : 'thud', f.x, f.z);
          break;
        case 'shot': {
          const from = f.pid === me ? this.hands.muzzle(this.camera) : new THREE.Vector3(...f.from);
          this.fx.tracer(from, new THREE.Vector3(...f.to));
          this.fx.burst(from.x, from.y, from.z, [0xffe9a8], 2, { speed: 1, size: 0.06, life: 0.08, gravity: 0 });
          this.fx.burst(...f.to, [0xd8d4c8, 0xffd98a], 3, { life: 0.35 });
          if (f.pid !== me) this.cue('shot', f.from[0], f.from[2]);
          break;
        }
        case 'arrow':
          this.fx.arrow(f.from, f.v);
          if (f.pid !== me) this.cue('bow', f.from[0], f.from[2]);
          break;
        case 'boom':
          this.fx.boom(f.x, f.y, f.z);
          this.cue('boom', f.x, f.z, 170);
          break;
        case 'fuse':
          this.fx.fuse(f.x, f.y, f.z, f.s, f.item, now);
          this.cue('beep', f.x, f.z);
          break;
        case 'mark':
          this.sound.play('mark');
          this.feedback?.mark(f.kill, f.head);
          break;
        case 'hurt':
          this.hurtAt = now;
          this.sound.play('hurt');
          navigator.vibrate?.(60);
          this.feedback?.hurt(f.from === null ? null : f.from - this.input.yaw);
          break;
        case 'gain':
          this.sound.play('pick', 0.6);
      }
  }

  private cue(cue: Cue, x: number, z: number, reach = 70): void {
    const d = Math.hypot(x - this.world.body.x, z - this.world.body.z);
    this.sound.play(cue, Math.max(0, 1 - d / reach) ** 1.6);
  }

  // --- Player actions -------------------------------------------------------

  private action(a: Action): void {
    const s = useMareStore.getState();
    if (s.dead) return;
    if (a === 'escape') return this.show(null);
    const panel = { bag: 'bag', craft: 'craft', map: 'map', team: 'team', chat: 'chat', hammer: 'hammer' } as const;
    if (a in panel) {
      const p = panel[a as keyof typeof panel];
      return this.show(s.panel === p ? null : p);
    }
    if (s.panel) return;
    if (a === 'use') return this.interact();
    if (a === 'reload') return this.reload();
    if (a === 'turn') return useMareStore.setState({ turn: s.turn + 1 });
    if (a === 'next' || a === 'prev') return this.hold(((s.me?.held ?? 0) + (a === 'next' ? 1 : MARE_HOTBAR - 1)) % MARE_HOTBAR);
    this.hold(Number(a.slice(4)));
  }

  /** Opens a panel (or closes with null), letting go of the mouse and of any open container. */
  show(panel: ReturnType<typeof useMareStore.getState>['panel'], target = 0): void {
    const s = useMareStore.getState();
    if (s.me?.box && panel !== 'bag') {
      this.net.act({ t: 'close' });
      // Forgotten right away: the late answer must not close a backpack reopened meanwhile.
      s.patchMe({ box: null });
    }
    if (panel) {
      document.exitPointerLock?.();
      this.input.release();
    }
    s.open(panel, target);
  }

  /** The HUD listens to wounds and hits; returns how to stop. */
  listen(feedback: Feedback): () => void {
    this.feedback = feedback;
    return () => (this.feedback = null);
  }

  act(action: MareAct): void {
    this.net.act(action);
  }

  hold(slot: number): void {
    const { me } = useMareStore.getState();
    if (!me || me.held === slot) return;
    this.net.act({ t: 'hold', slot });
    useMareStore.setState({ me: { ...me, held: slot } });
    this.hands.stow();
    this.nextUse = seconds() + 0.25;
  }

  interact(): void {
    const { focus } = useMareStore.getState();
    if (!focus) return;
    if (focus.open) return this.show(focus.open === 'bench' ? 'craft' : focus.open, focus.id);
    if (!focus.act) return;
    this.hands.swing(0.6);
    this.net.act(focus.act);
  }

  reload(): void {
    const { me } = useMareStore.getState();
    const held = me?.bag[me.held];
    const gun = held && MARE_ITEMS[held.i].gun;
    if (!me || !held || !gun?.magazine || (held.a ?? 0) >= gun.magazine || !me.bag.some((s) => s?.i === gun.ammo)) return;
    this.net.act({ t: 'reload' });
    this.sound.play('reload');
    this.hands.reload(gun.reload);
    this.nextUse = seconds() + gun.reload;
  }

  /** The main button: hit, shoot, build, place or eat, depending on the hand. */
  private primary(now: number): void {
    const pressed = this.input.presses !== this.presses;
    this.presses = this.input.presses;
    const { me, hammer, turn } = useMareStore.getState();
    if (!me || me.dead || (!pressed && !this.input.firing) || now < this.nextUse) return;
    const { yaw, pitch, crouch } = this.input;
    const held = me.bag[me.held];
    const def = held ? MARE_ITEMS[held.i] : undefined;
    if (held?.i === 'hammer') {
      if (!pressed) return;
      this.nextUse = now + 0.2;
      this.hands.swing(0.3);
      if (isPiece(hammer)) {
        if (this.build) this.net.act(buildAct(this.build));
        else this.sound.play('denied');
        return;
      }
      const { piece, deploy } = this.world.aimedPiece(yaw, pitch, crouch);
      if (hammer === 'demolish') {
        if (piece) this.net.act({ t: 'demolish', kind: 'piece', id: piece.id });
        else if (deploy) this.net.act({ t: 'demolish', kind: 'deploy', id: deploy.id });
      } else if (piece) this.net.act(hammer === 'repair' ? { t: 'repair', piece: piece.id } : { t: 'upgrade', piece: piece.id, tier: Number(hammer[7]) });
      return;
    }
    if (held && def?.deploy) {
      if (!pressed) return;
      const at = this.world.deploySpot(yaw, pitch, crouch, turn);
      this.nextUse = now + 0.3;
      return this.net.act({ t: 'place', slot: me.held, x: at.x, y: at.y, z: at.z, yaw: at.yaw });
    }
    if (held && def?.door !== undefined) {
      if (!pressed) return;
      const piece = this.world.doorway(yaw, pitch, crouch);
      this.nextUse = now + 0.3;
      if (piece) this.net.act({ t: 'door', slot: me.held, piece: piece.id });
      else this.sound.play('denied');
      return;
    }
    if (held && (def?.use || def?.equip)) {
      if (!pressed) return;
      this.nextUse = now + 0.5;
      this.hands.swing(0.5);
      this.sound.play('eat');
      return this.net.act({ t: 'consume', slot: me.held });
    }
    const gun = def?.gun;
    if (gun && held) {
      if (!gun.auto && !pressed) return;
      if (gun.magazine && !held.a) return pressed ? this.reload() : undefined;
      if (!gun.magazine && !me.bag.some((s) => s?.i === gun.ammo)) return this.sound.play('denied');
      this.hands.kick(gun.projectile ? 0.4 : 1);
      this.input.pitch = Math.min(1.5, this.input.pitch + (gun.projectile ? 0 : gun.auto ? 0.012 : 0.03));
      this.sound.play(gun.projectile ? 'bow' : 'shot', gun.projectile ? 1 : 0.8);
    } else {
      this.hands.swing(def?.melee?.cooldown ?? 0.6);
      this.sound.play('swing');
    }
    this.nextUse = now + (gun?.cooldown ?? def?.melee?.cooldown ?? (def?.explosive ? 1 : 0.6));
    this.net.act({ t: 'attack', yaw, pitch, at: this.world.seenAt(performance.now()) });
  }

  // --- Loop -----------------------------------------------------------------

  private readonly loop = () => {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(this.loop);
    const now = seconds();
    const dt = Math.min(0.25, now - this.last);
    this.last = now;
    this.adapt(dt);
    this.simulate(now, dt);
    this.draw(now, Math.min(dt, 0.1));
  };

  private simulate(now: number, dt: number): void {
    const { me, panel, connection } = useMareStore.getState();
    this.input.blocked = !!panel || !!me?.dead;
    if (me?.dead || connection !== 'online') {
      this.lag = 0;
      return;
    }
    this.lag += dt;
    while (this.lag >= MARE_STEP_DT) {
      this.lag -= MARE_STEP_DT;
      const wasGround = this.world.body.ground;
      const impact = this.world.step(this.input.command());
      if (!wasGround && impact > 4) this.sound.play('thud', Math.min(1, impact / 14));
      if (++this.sent % 2 === 0) {
        const msg = this.world.flush(Math.round(this.input.pitch * 1000) / 1000);
        if (msg) this.net.input(msg);
      }
    }
    if (!this.input.blocked) this.primary(now);
    else this.presses = this.input.presses;
    const { body } = this.world;
    const speed = Math.hypot(body.vx, body.vz);
    this.stride += body.ground ? speed * dt : 0;
    if (this.stride > (speed > 4.8 ? 2.5 : 1.9)) {
      this.stride = 0;
      if (!this.input.crouch) this.sound.play(body.swim || body.y < this.world.map.water(body.x, body.z) ? 'splash' : 'step');
    }
  }

  private draw(now: number, dt: number): void {
    const { world, input, camera } = this;
    const local = performance.now();
    const store = useMareStore.getState();
    const dead = !!store.me?.dead;
    world.settle(dt);
    const k = this.lag / MARE_STEP_DT;
    const { body, prev, drift } = world;
    const x = prev.x + (body.x - prev.x) * k + drift.x;
    const z = prev.z + (body.z - prev.z) * k + drift.z;
    const y = prev.y + (body.y - prev.y) * k + drift.y;
    // Steps and stairs rise smoothly; teleports do not.
    this.eyeY = Number.isNaN(this.eyeY) || Math.abs(y - this.eyeY) > 2 ? y : this.eyeY + (y - this.eyeY) * Math.min(1, dt * (body.ground ? 16 : 40));
    const lens = dead ? 0.35 : input.crouch ? MARE_EYE_CROUCH : MARE_EYE;
    this.crouchEye += (lens - this.crouchEye) * Math.min(1, dt * 10);
    const speed = dead ? 0 : Math.hypot(body.vx, body.vz);
    const bob = body.ground && !body.swim ? Math.min(1, speed / 5) : 0;
    const pace = (this.stride / 1.9) * Math.PI;
    camera.position.set(x, this.eyeY + this.crouchEye + Math.abs(Math.sin(pace)) * 0.035 * bob, z);
    const shake = Math.max(0, 1 - (now - this.hurtAt) / 0.25) * 0.03;
    camera.rotation.set(input.pitch + shake, input.yaw, dead ? 0.9 : shake * Math.sin(now * 60), 'YXZ');
    const fov = input.zoom ? 48 : speed > 5.2 ? 79 : 74;
    if (Math.abs(camera.fov - fov) > 0.1) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 9);
      camera.updateProjectionMatrix();
    }

    const clock = world.clock(local);
    this.sky.update(clock, now, camera.position, false);
    const range = LEVELS[this.quality].range;
    for (const p of this.places) p.group.visible = Math.hypot(p.x - x, p.z - z) < range + p.r;
    this.syncWorld(x, z, range);
    this.flora.update(x, z, now, dt);
    this.syncCreatures(local, now, dt);
    this.burnFires(x, y, z, now, dt);
    this.fx.update(now, dt, (ax, ay, az) => world.space.grid.near(ax, az).some((b) => ay > b.y0 && ay < b.y1 && Math.hypot(ax - b.x, az - b.z) < (b.r ?? Math.min(b.hx, b.hz) + 0.15)));
    this.aim(now);
    const height = body.y;
    this.sound.ambience(now, Math.max(0, 1 - height / 12), height, this.sky.light);

    const held = store.me?.bag[store.me.held]?.i ?? '';
    this.hands.update(held, { now, dt, bob, pace, light: this.sky.light, swim: body.swim, hidden: dead || (input.zoom && isGunModel(held)), yaw: input.yaw, pitch: input.pitch, sun: this.sky.sun.color });

    this.renderer.clear();
    this.renderer.render(this.scene, camera);
    this.renderer.clearDepth();
    this.renderer.render(this.hands.scene, this.hands.camera);
  }

  /** Rebuilds only what changed since the last frame. */
  private syncWorld(x: number, z: number, range: number): void {
    const { changed } = this.world;
    for (const id of changed.frames) {
      const old = this.bases.get(id);
      if (old) disposeGroup(old);
      this.bases.delete(id);
      const pieces = this.world.piecesOf(id);
      const frame = this.world.frames.get(id);
      if (!frame || !pieces.length) continue;
      const group = buildBase(frame, pieces, (tier) => MARE_TIERS[tier].hp);
      this.scene.add(group);
      this.bases.set(id, group);
    }
    changed.frames.clear();
    for (const [id, group] of this.bases) {
      const f = this.world.frames.get(id)!;
      group.visible = Math.hypot(f.x - x, f.z - z) < range + 25;
    }
    if (changed.deploys) {
      changed.deploys = false;
      this.syncProps();
    }
    if (changed.bags) {
      changed.bags = false;
      this.loot.clear();
      for (const b of this.world.bags.values()) {
        const m = bagMesh(b.kind);
        m.position.set(b.x, b.y, b.z);
        m.rotation.y = b.id;
        this.loot.add(m);
      }
    }
    if (changed.crates) {
      changed.crates = false;
      this.crates.clear();
      for (const c of this.world.crates.values()) if (!this.world.empty.has(c.id)) this.crates.add(crateMesh(c));
    }
    if (changed.nodes) {
      changed.nodes = false;
      this.flora.refresh();
    }
    for (const group of [this.props, this.loot, this.crates]) for (const o of group.children) o.visible = Math.hypot(o.position.x - x, o.position.z - z) < 95;
  }

  private syncProps(): void {
    this.props.clear();
    this.fires.length = 0;
    for (const d of this.world.deploys.values()) {
      const m = new THREE.Mesh(deployGeometry(d.k), solidMaterial);
      m.position.set(d.x, d.y, d.z);
      m.rotation.y = d.yaw;
      m.castShadow = m.receiveShadow = true;
      if (d.k === 'gate')
        for (const s of [1, -1]) {
          const leaf = new THREE.Mesh(gateLeaf(), solidMaterial);
          leaf.position.x = -s * 1.42;
          leaf.scale.x = s;
          leaf.rotation.y = d.on ? s * 1.5 : 0;
          leaf.castShadow = true;
          m.add(leaf);
        }
      if (d.k === 'planter' && d.crop) {
        const grow = d.grow ?? 0;
        const plants = new THREE.Mesh(cropGeometry(d.crop, grow >= 1), solidMaterial);
        plants.position.y = 0.36;
        plants.scale.set(1, 0.2 + grow * 0.8, 1);
        m.add(plants);
      }
      if (d.on && (d.k === 'campfire' || d.k === 'furnace')) {
        const front = d.k === 'furnace' ? 0.62 : 0;
        this.fires.push({ x: d.x + Math.sin(d.yaw) * front, y: d.y + (front ? 0.45 : 0.25), z: d.z + Math.cos(d.yaw) * front });
      }
      this.props.add(m);
    }
  }

  private syncCreatures(local: number, now: number, dt: number): void {
    const { players, me } = useMareStore.getState();
    const seen = new Set<string>();
    for (const s of this.world.others(local)) {
      seen.add(s.key);
      if (s.e[0] === 1) {
        const kind = MARE_CREATURE_KINDS[s.e[6]];
        let b = this.beasts.get(s.key);
        if (!b) {
          b = { beast: new Beast(kind), blob: new THREE.Mesh(blobGeometry, blobMaterial) };
          this.beasts.set(s.key, b);
          this.scene.add(b.beast.root, b.blob);
        }
        b.beast.root.position.set(s.x, s.y, s.z);
        b.beast.root.rotation.y = s.yaw;
        b.beast.animate(s.e[7], s.speed, now, dt);
        b.blob.position.set(s.x, s.y + 0.04, s.z);
        continue;
      }
      const [, pid, , , , , , flags, , held, armour, hat] = s.e;
      const mate = !!me?.team?.members.includes(pid);
      const label = `${players.get(pid)?.name ?? '?'}|${mate}`;
      let p = this.people.get(s.key);
      if (!p) {
        p = { person: new Person(Person.variantOf(pid)), tag: nameTag('', false), label: '', blob: new THREE.Mesh(blobGeometry, blobMaterial) };
        this.people.set(s.key, p);
        this.scene.add(p.person.root, p.tag, p.blob);
      }
      if (p.label !== label) {
        const tag = nameTag(players.get(pid)?.name ?? '?', mate);
        this.dropTag(p.tag);
        this.scene.add(tag);
        p.tag = tag;
        p.label = label;
      }
      p.person.root.position.set(s.x, s.y, s.z);
      p.person.root.rotation.y = s.yaw;
      p.person.wear(armour, hat);
      p.person.hold(held);
      p.person.animate({ speed: s.speed, flags, pitch: s.pitch }, now, dt);
      if (held === 'torch' && Math.random() < dt * 24) {
        const reach = s.yaw - 0.55;
        this.fx.burst(s.x - Math.sin(reach) * 0.55, s.y + 1.62, s.z - Math.cos(reach) * 0.55, [0xffd98a, 0xff9a3c], 1, { speed: 0.25, size: 0.09, life: 0.4, gravity: -2 });
      }
      const lying = (flags & MareFlag.SLEEP) > 0;
      p.tag.position.set(s.x, s.y + (lying ? 0.7 : 2.05), s.z);
      p.tag.visible = this.camera.position.distanceTo(p.tag.position) < (mate ? 200 : 22);
      p.blob.position.set(s.x, s.y + 0.04, s.z);
    }
    for (const [key, b] of this.beasts)
      if (!seen.has(key)) {
        b.beast.root.removeFromParent();
        b.blob.removeFromParent();
        this.beasts.delete(key);
      }
    for (const [key, p] of this.people)
      if (!seen.has(key)) {
        p.person.root.removeFromParent();
        p.blob.removeFromParent();
        this.dropTag(p.tag);
        this.people.delete(key);
      }
  }

  private dropTag(tag: THREE.Sprite): void {
    tag.removeFromParent();
    tag.material.map?.dispose();
    tag.material.dispose();
  }

  private burnFires(x: number, y: number, z: number, now: number, dt: number): void {
    const { me } = useMareStore.getState();
    const lights = this.fires.filter((f) => Math.hypot(f.x - x, f.z - z) < 45);
    for (const f of lights) if (Math.random() < dt * 26) this.fx.burst(f.x, f.y, f.z, [0xffd98a, 0xff9a3c, 0xff5a2c], 1, { speed: 0.35, size: 0.1, life: 0.55, gravity: -2.4 });
    lights.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    if (me?.bag[me.held]?.i === 'torch' && !me.dead) lights.unshift({ x: x - Math.sin(this.input.yaw - 0.5) * 0.6, y: y + 1.5, z: z - Math.cos(this.input.yaw - 0.5) * 0.6 });
    this.lamps.forEach((lamp, i) => {
      const f = lights[i];
      lamp.intensity = f ? (16 + Math.sin(now * 11 + i) * 1.5 + Math.sin(now * 23) * 1.2) * (1.25 - this.sky.light * 0.9) : 0;
      if (f) lamp.position.set(f.x, f.y + 0.4, f.z);
    });
  }

  /** Crosshair target and building ghost, a few times per second. */
  private aim(now: number): void {
    const s = useMareStore.getState();
    const { yaw, pitch, crouch } = this.input;
    const held = s.me?.bag[s.me.held];
    const def = held ? MARE_ITEMS[held.i] : undefined;
    let ghost: { key: string; make: () => THREE.Object3D; ok: boolean; at?: { x: number; y: number; z: number; yaw: number } } | null = null;
    this.build = null;
    if (!s.me?.dead && !s.panel && held) {
      if (held.i === 'hammer' && isPiece(s.hammer)) {
        const b = (this.build = this.world.buildSpot(s.hammer, yaw, pitch, crouch, s.turn));
        if (b) {
          const { x, y, z, yaw: fy } = b.frame;
          const key = JSON.stringify([b.spot, b.frameId ?? [x.toFixed(1), y.toFixed(1), z.toFixed(1), fy.toFixed(1)]]);
          ghost = { key, ok: b.ok, make: () => ghostPiece(b.frame, b.spot) };
        }
      } else if (def?.deploy) {
        const at = this.world.deploySpot(yaw, pitch, crouch, s.turn);
        const kind = def.deploy;
        ghost = { key: kind, ok: at.ok, at, make: () => ghostDeploy(kind) };
      }
    }
    if (this.ghost && this.ghost.key !== ghost?.key) {
      // Deploy ghosts share the cached model: only the pieces' own geometry is thrown away.
      if (this.ghost.mesh instanceof THREE.Group) disposeGroup(this.ghost.mesh);
      else this.ghost.mesh.removeFromParent();
      this.ghost = null;
    }
    if (ghost) {
      if (!this.ghost) {
        this.ghost = { key: ghost.key, mesh: ghost.make() };
        this.scene.add(this.ghost.mesh);
      }
      paintGhost(ghost.ok);
      if (ghost.at) {
        this.ghost.mesh.position.set(ghost.at.x, ghost.at.y, ghost.at.z);
        this.ghost.mesh.rotation.y = ghost.at.yaw;
      }
    }
    if (now < this.focusAt) return;
    this.focusAt = now + 0.1;
    const focus = s.me?.dead || s.panel ? null : this.world.focus(yaw, pitch, crouch);
    if (focus?.key !== s.focus?.key || focus?.verb !== s.focus?.verb || focus?.label !== s.focus?.label) useMareStore.setState({ focus });
  }

  // --- For the interface ----------------------------------------------------

  /** Paper map of the island, painted once per opening. */
  paintMap(canvas: HTMLCanvasElement): void {
    const n = 350;
    canvas.width = canvas.height = n;
    const c = canvas.getContext('2d')!;
    const img = c.createImageData(n, n);
    const tint = new THREE.Color();
    const { map } = this.world;
    const step = MARE_SIZE / n;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = i * step - MARE_HALF;
        const z = j * step - MARE_HALF;
        const h = map.height(x, z);
        const water = map.water(x, z);
        const o = (j * n + i) * 4;
        if (h < water) {
          const deep = Math.min(1, (water - h) / 9);
          img.data.set([60 - deep * 38, 150 - deep * 78, 158 - deep * 62, 255], o);
          continue;
        }
        const slope = (map.height(x + step, z + step) - h) / step;
        groundColor(map, x, z, h, Math.abs(slope), tint);
        const light = 1.05 - slope * 0.55;
        const srgb = (v: number) => Math.min(255, Math.pow(v, 1 / 2.2) * 255 * light);
        img.data.set([srgb(tint.r), srgb(tint.g), srgb(tint.b), 255], o);
      }
    c.putImageData(img, 0, 0);
  }
}
