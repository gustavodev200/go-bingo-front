import * as THREE from 'three';
import {
  TIJO_COLORS,
  TIJO_BOXES,
  TIJO_SEAT_COLORS,
  TIJO_SMOKE_RADIUS,
  TIJO_TEAMS,
  TIJO_TICK_MS,
  TIJO_WEAPONS,
  tijoDir,
  tijoEye,
  tijoHas,
  tijoHeld,
  tijoHeldIndex,
  tijoPunch,
  tijoRange,
  tijoRayBody,
  tijoRayWorld,
  tijoShotDirs,
  tijoSpread,
  tijoTeamOf,
  type TijoBody,
  type TijoCommand,
  type TijoFrame,
  type TijoFrameMessage,
  type TijoInput,
  type TijoMe,
  type TijoMeEvent,
  type TijoMode,
} from '@/contracts';
import type { TijoInputs } from '../input';
import { Predictor, Timeline, type Actor, type FrameBus } from '../netcode';
import { placeOf, sfx, shotSound } from './audio';
import { Figure, FigureKit } from './figure';
import { Fx } from './fx';
import { disposeTree } from './kit';
import { ViewModel } from './viewmodel';
import { buildWorld, type World } from './world';

export type Quality = 'auto' | 'low' | 'high';

export interface GameSeat {
  seat: number;
  nickname: string;
}

/** O que o jogo pergunta à tela a cada quadro. */
export interface GameHost {
  mySeat: number;
  mode: TijoMode;
  seats(): GameSeat[];
  send(input: TijoInput): void;
  /** Tiro automático ligado (só faz sentido no toque). */
  autoFire(): boolean;
  touch(): boolean;
  /** A cada desenho: abertura da mira em pixels, luneta, cegueira e fumaça (0 a 1). */
  onView(v: { gap: number; scope: boolean; blind: number; smoke: number; target: boolean }): void;
  /** Dez vezes por segundo, para o placar e a vida. */
  onHud(frame: TijoFrameMessage, body: TijoBody): void;
  onEvent(e: TijoMeEvent, me: TijoMe): void;
}

const FROZEN: ReadonlySet<TijoFrame['phase']> = new Set(['countdown']);
const rad = THREE.MathUtils.degToRad;

export const colorsOf = (seat: number, mode: TijoMode): { color: string; dark: string } => {
  if (mode === 'team') return TIJO_TEAMS[tijoTeamOf(seat)];
  const color = TIJO_SEAT_COLORS[seat];
  return { color, dark: `#${new THREE.Color(color).multiplyScalar(0.35).getHexString()}` };
};

export class TijoGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera(65, 1, 0.05, 140);
  private readonly world: World;
  private readonly kit = new FigureKit();
  private readonly fx: Fx;
  private readonly hands: ViewModel;
  private readonly figures = new Map<number, Figure>();
  private readonly predictor = new Predictor();
  private readonly timeline = new Timeline();
  private readonly off: () => void;
  private me: TijoMe | null = null;
  private frame: TijoFrameMessage | null = null;
  private raf = 0;
  private last = 0;
  private acc = 0;
  private hudAt = 0;
  private punch = [0, 0];
  private walked = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private actors: Actor[] = [];
  private target: Actor | null = null;
  private dead = true;
  private readonly fallen = new Set<number>();
  private size = { w: 1, h: 1 };
  private scale = 1;
  private goodRuns = 0;
  private counted = 0;
  private spent = 0;
  private readonly low: boolean;
  private readonly quality: Quality;
  private readonly tmp = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly bus: FrameBus,
    private readonly inputs: TijoInputs,
    private readonly host: GameHost,
    quality: Quality,
  ) {
    this.quality = quality;
    this.low = quality === 'low' || (quality === 'auto' && host.touch());
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.low, powerPreference: 'high-performance', stencil: false });
    this.renderer.autoClear = false;
    this.world = buildWorld();
    this.world.studs.visible = !this.low;
    if (!this.low) {
      // O mapa não se mexe: a sombra é calculada uma vez só.
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.autoUpdate = false;
      this.renderer.shadowMap.needsUpdate = true;
      this.world.sun.castShadow = true;
    }
    this.fx = new Fx(this.low);
    this.world.scene.add(this.fx.group);
    this.camera.rotation.order = 'YXZ';
    this.hands = new ViewModel(colorsOf(host.mySeat, host.mode).color);
    inputs.owned = (slot) => !this.predictor.body || tijoHas(this.predictor.body, slot);
    this.off = bus.subscribe((f) => this.receive(f));
    if (bus.latest) this.receive({ ...bus.latest, ev: [], me: { ...bus.latest.me, ev: [] } });
    this.renderer.compile(this.world.scene, this.camera);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  resize(w: number, h: number): void {
    this.size = { w: Math.max(1, w), h: Math.max(1, h) };
    const cap = this.low ? 1.25 : 1.75;
    this.renderer.setPixelRatio(Math.min(cap, window.devicePixelRatio || 1) * this.scale);
    this.renderer.setSize(this.size.w, this.size.h, false);
    this.camera.aspect = this.hands.camera.aspect = this.size.w / this.size.h;
    // Em pé, abre o ângulo para a arma caber na largura.
    this.hands.camera.fov = Math.max(58, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(31)) / this.camera.aspect)));
    this.hands.camera.updateProjectionMatrix();
  }

  /** Um quadro do servidor. */
  private receive(f: TijoFrameMessage): void {
    const now = performance.now();
    this.timeline.push(f, now);
    this.frame = f;
    this.me = f.me;
    this.predictor.reconcile(f.me, FROZEN.has(f.phase));
    const body = this.predictor.body!;
    const alive = f.me.dead <= 0;
    if (alive && this.dead) this.inputs.want = body.primary >= 0 ? 0 : 1;
    if (!alive && !this.dead) {
      this.inputs.zoom = this.inputs.crouch = false;
      sfx('die');
    }
    this.dead = !alive;
    for (const e of f.me.ev) {
      if (e.k === 'spawn') {
        this.inputs.yaw = Math.atan2(Math.sin(e.yaw), Math.cos(e.yaw));
        this.inputs.pitch = 0;
        sfx('spawn');
      } else if (e.k === 'hurt') sfx('hurt');
      else {
        sfx(e.kill ? 'kill' : e.head ? 'head' : 'hit');
      }
      this.host.onEvent(e, f.me);
    }
    const ear = { x: body.x, z: body.z, yaw: this.inputs.yaw };
    for (const e of f.ev) {
      if (e.k === 'whistle' || e.k === 'end') sfx(e.k);
      else if (e.k === 'boom') {
        const x = e.x / 100;
        const z = e.z / 100;
        this.fx.boom(e.g, x, e.y / 100, z);
        sfx((['boom', 'flash', 'smoke'] as const)[e.g] ?? 'boom', placeOf(x, z, ear, 46));
      } else if (e.p !== this.host.mySeat) this.othersEvent(e, f, ear);
    }
    for (const p of f.p) {
      const dead = (p[7] & 1) === 0;
      if (dead && !this.fallen.has(p[0])) {
        this.fallen.add(p[0]);
        const look = colorsOf(p[0], this.host.mode);
        if (p[0] !== this.host.mySeat && this.figures.get(p[0])?.root.visible) {
          const at = this.figures.get(p[0])!.root.position;
          this.fx.shatter(at.x, at.y, at.z, look.color, look.dark);
          sfx('die', placeOf(at.x, at.z, ear, 24));
        }
      } else if (!dead) this.fallen.delete(p[0]);
    }
  }

  private othersEvent(e: Extract<TijoFrame['ev'][number], { p: number }>, f: TijoFrame, ear: { x: number; z: number; yaw: number }): void {
    const p = f.p.find((o) => o[0] === e.p);
    if (!p) return;
    const place = placeOf(p[1] / 100, p[3] / 100, ear, e.k === 'shot' ? 55 : 16);
    if (e.k !== 'shot') return sfx(e.k, place);
    shotSound(e.w, place);
    const fig = this.figures.get(e.p);
    if (!fig || !fig.root.visible) return;
    fig.kick();
    if (TIJO_WEAPONS[e.w].kind === 'knife') return;
    const from = fig.muzzle(this.tmp);
    this.fx.flash(from);
    for (let i = 0; i < e.e.length; i += 3) {
      const [x, y, z] = [e.e[i] / 100, e.e[i + 1] / 100, e.e[i + 2] / 100];
      this.fx.tracer(from, x, y, z);
      this.fx.impact(x, y, z, e.f & (1 << (i / 3)) ? '#f7cf3d' : '#cfd3d8', 2);
    }
  }

  /** Meu tiro aparece na hora; o servidor confere depois. */
  private ownShot(cmd: TijoCommand, weapon: number, heat: number): void {
    const b = this.predictor.body!;
    const w = TIJO_WEAPONS[weapon];
    shotSound(weapon);
    this.hands.shot();
    const eye: [number, number, number] = [b.x, b.y + tijoEye(b.crouch), b.z];
    const range = tijoRange(weapon);
    const [rx, , rz] = [Math.cos(cmd.yaw), 0, -Math.sin(cmd.yaw)];
    for (const d of tijoShotDirs(b, cmd, weapon, heat, this.host.mySeat)) {
      const wall = tijoRayWorld(eye, d, range);
      let t = wall.t;
      let flesh = false;
      for (const a of this.enemies()) {
        const hit = tijoRayBody(eye, d, a);
        if (hit && hit.t < t) [t, flesh] = [hit.t, true];
      }
      const end = [eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t] as const;
      if (w.kind !== 'knife') this.fx.tracer(this.tmp.set(eye[0] + rx * 0.13 + d[0] * 0.8, eye[1] - 0.12 + d[1] * 0.8, eye[2] + rz * 0.13 + d[2] * 0.8), ...end);
      if (flesh) this.fx.impact(...end, '#f7cf3d', 5);
      else if (wall.axis !== null) this.fx.impact(...end, this.colorAt(end), w.pellets > 1 ? 2 : 5);
    }
  }

  private colorAt([x, y, z]: readonly [number, number, number]): string {
    const e = 0.02;
    const b = TIJO_BOXES.find((o) => x > o.x0 - e && x < o.x1 + e && y > o.y0 - e && y < o.y1 + e && z > o.z0 - e && z < o.z1 + e);
    return TIJO_COLORS[b?.c ?? 0];
  }

  private enemies(): Actor[] {
    const { mySeat, mode } = this.host;
    return this.actors.filter((a) => a.alive && a.seat !== mySeat && (mode === 'ffa' || tijoTeamOf(a.seat) !== tijoTeamOf(mySeat)));
  }

  /** Um passo de 30 Hz: lê os controles, prevê e manda. */
  private step(now: number): void {
    const f = this.frame;
    if (!f || this.dead || f.phase === 'over' || document.hidden) {
      this.inputs.command();
      return;
    }
    const body = this.predictor.body;
    const held = body && tijoHeld(body);
    // Semiautomática precisa soltar o gatilho entre dois tiros.
    this.inputs.auto = !!(this.target && held && body && this.host.touch() && this.host.autoFire() && f.phase === 'play' && (held.auto || !body.trig));
    const slot = body?.slot;
    const r = this.predictor.step(this.inputs.command(), FROZEN.has(f.phase));
    if (!r) return;
    this.host.send({ ...r.cmd, t: Math.round(this.timeline.tickAt(now) * 100) / 100 });
    const b = this.predictor.body!;
    if (b.slot !== slot) sfx('draw');
    for (const a of r.actions) {
      if (a.k === 'shot') this.ownShot(r.cmd, a.weapon, a.heat);
      else if (a.k === 'throw') {
        sfx('throw');
        // A mão volta sozinha para a arma.
        this.inputs.want = b.slot;
      } else sfx(a.k);
    }
    if (b.ground) {
      this.walked += Math.hypot(b.vx, b.vz) / 30;
      if (this.walked > 2.1) {
        this.walked = 0;
        if (Math.hypot(b.vx, b.vz) > 3.2) sfx('step', { gain: 0.4, pan: 0 });
      }
    }
  }

  private readonly loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const elapsed = now - this.last;
    this.last = now;
    const dt = Math.min(0.1, elapsed / 1000);
    this.acc = Math.min(this.acc + elapsed, TIJO_TICK_MS * 6);
    while (this.acc >= TIJO_TICK_MS) {
      this.acc -= TIJO_TICK_MS;
      this.step(now);
    }
    this.draw(now, dt);
    this.adapt(elapsed);
  };

  private draw(now: number, dt: number): void {
    const f = this.frame;
    const me = this.me;
    const body = this.predictor.body;
    if (!f || !me || !body) return;
    this.actors = this.timeline.actors(this.timeline.tickAt(now));
    const eye = this.predictor.view(this.dead ? 1 : this.acc / TIJO_TICK_MS, dt)!;
    const cam = this.camera;
    const held = tijoHeld(body);
    const kick = tijoPunch(held, this.dead ? 0 : body.heat);
    const ease = Math.min(1, dt * 22);
    this.punch[0] += (kick[0] - this.punch[0]) * ease;
    this.punch[1] += (kick[1] - this.punch[1]) * ease;
    cam.position.set(eye.x, eye.y + (this.dead ? 0.45 : tijoEye(body.crouch)), eye.z);
    cam.rotation.set(this.inputs.pitch + this.punch[1], this.inputs.yaw + this.punch[0], this.dead ? 0.5 : 0);

    const scoped = !this.dead && body.zoom === 1 && !!held?.scope;
    // Campo de visão medido na horizontal: em pé não vira um canudo.
    const wide = 2 * Math.atan(Math.tan(rad(92) / 2) / cam.aspect);
    const fov = scoped ? held.scope : THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(wide), 58, 82);
    if (Math.abs(cam.fov - fov) > 0.05) cam.fov += (fov - cam.fov) * Math.min(1, dt * 18);
    cam.updateProjectionMatrix();

    this.syncFigures(dt, now);
    this.fx.update(dt, now, f.sm);
    this.aim(cam, scoped, held?.scope ?? 0);

    const r = this.renderer;
    r.clear();
    r.render(this.world.scene, cam);
    if (!this.dead) {
      this.hands.update(body, tijoHeldIndex(body), dt, { x: this.inputs.yaw - this.lastYaw, y: this.inputs.pitch - this.lastPitch }, held?.reload ?? 0);
      if (!scoped || (held?.scope ?? 0) > 40) {
        r.clearDepth();
        r.render(this.hands.scene, this.hands.camera);
      }
    }
    this.lastYaw = this.inputs.yaw;
    this.lastPitch = this.inputs.pitch;

    let smoke = 0;
    for (const [, x, y, z] of f.sm) smoke = Math.max(smoke, 1 - Math.hypot(x / 100 - cam.position.x, y / 100 - cam.position.y, z / 100 - cam.position.z) / TIJO_SMOKE_RADIUS);
    const gap = (Math.tan(tijoSpread(body)) / Math.tan(rad(cam.fov) / 2)) * (this.size.h / 2);
    this.host.onView({ gap, scope: scoped && (held?.scope ?? 99) < 40, blind: Math.min(1, me.blind / 1.2), smoke: Math.min(1, Math.max(0, smoke) * 2.5), target: !!this.target });
    if (now - this.hudAt > 90) {
      this.hudAt = now;
      this.host.onHud(f, body);
    }
  }

  private syncFigures(dt: number, now: number): void {
    const seats = this.host.seats();
    const { mySeat, mode } = this.host;
    for (const a of this.actors) {
      if (a.seat === mySeat) continue;
      const nickname = seats.find((s) => s.seat === a.seat)?.nickname ?? '';
      const ally = mode === 'team' && tijoTeamOf(a.seat) === tijoTeamOf(mySeat);
      let fig = this.figures.get(a.seat);
      if (!fig || (ally && fig.look.name !== nickname)) {
        fig?.dispose();
        fig = new Figure(this.kit, { ...colorsOf(a.seat, mode), kind: a.seat, name: ally ? nickname : null });
        this.figures.set(a.seat, fig);
        this.world.scene.add(fig.root);
      }
      fig.update(a, dt);
      if (fig.walked > 2.1) {
        fig.walked = 0;
        if (a.alive && a.speed > 3.2) sfx('step', placeOf(a.x, a.z, { x: this.camera.position.x, z: this.camera.position.z, yaw: this.inputs.yaw }, 14));
      }
    }
    for (const [seat, fig] of this.figures)
      if (!this.actors.some((a) => a.seat === seat)) {
        fig.dispose();
        this.figures.delete(seat);
      }
    this.syncGrenades(now);
  }

  private readonly flying: THREE.Mesh[] = [];
  /** Granadas voando: cubinhos girando, na posição do último quadro. */
  private syncGrenades(now: number): void {
    const list = this.frame?.g ?? [];
    while (this.flying.length < list.length) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshLambertMaterial());
      this.flying.push(m);
      this.world.scene.add(m);
    }
    this.flying.forEach((m, i) => {
      const g = list[i];
      m.visible = !!g;
      if (!g) return;
      m.position.lerp(this.tmp.set(g[2] / 100, g[3] / 100, g[4] / 100), m.userData.id === g[0] ? 0.4 : 1);
      m.userData.id = g[0];
      m.rotation.set(now / 130, now / 170, 0);
      (m.material as THREE.MeshLambertMaterial).color.set(['#3da14a', '#f3f1ea', '#ef7f24'][g[1]] ?? '#fff');
    });
  }

  /** Quem está na mira: freia o toque e libera o tiro automático. */
  private aim(cam: THREE.PerspectiveCamera, scoped: boolean, scope: number): void {
    this.target = null;
    let near = false;
    if (!this.dead && this.host.touch()) {
      const o: [number, number, number] = [cam.position.x, cam.position.y, cam.position.z];
      const d = tijoDir(this.inputs.yaw + this.punch[0], this.inputs.pitch + this.punch[1]);
      const held = this.predictor.body && tijoHeldIndex(this.predictor.body);
      const wall = tijoRayWorld(o, d, held != null && held >= 0 ? tijoRange(held) : 0).t;
      for (const a of this.enemies()) {
        const hit = tijoRayBody(o, d, a);
        if (hit && hit.t < wall && !this.smoked(o, d, hit.t)) this.target = a;
        const v = [a.x - o[0], a.y + 1.1 - o[1], a.z - o[2]];
        const len = Math.hypot(...v) || 1;
        if ((v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / len > Math.cos(Math.min(0.2, 0.05 + 0.6 / len)) && len < wall + 1) near = true;
      }
    }
    this.inputs.drag = (scoped ? scope / 72 : 1) * (this.target ? 0.5 : near ? 0.7 : 1);
  }

  /** Fumaça no meio do caminho: o tiro automático não pode ver através dela. */
  private smoked(o: readonly number[], d: readonly number[], t: number): boolean {
    return (this.frame?.sm ?? []).some(([, x, y, z]) => {
      const c = [x / 100 - o[0], y / 100 - o[1], z / 100 - o[2]];
      const k = Math.min(t, Math.max(0, c[0] * d[0] + c[1] * d[1] + c[2] * d[2]));
      return Math.hypot(c[0] - d[0] * k, c[1] - d[1] * k, c[2] - d[2] * k) < TIJO_SMOKE_RADIUS;
    });
  }

  /** Aparelho sofrendo: baixa a resolução aos poucos; sobrando, sobe de volta. */
  private adapt(elapsed: number): void {
    if (this.quality === 'high' || document.hidden || elapsed > 250) return;
    this.counted++;
    this.spent += elapsed;
    if (this.counted < 45) return;
    const avg = this.spent / this.counted;
    this.counted = this.spent = 0;
    let next = this.scale;
    if (avg > 21) next = Math.max(0.5, this.scale - 0.12);
    else if (avg < 17.5 && ++this.goodRuns > 6) {
      this.goodRuns = 0;
      next = Math.min(1, this.scale + 0.08);
    }
    if (next === this.scale) return;
    this.scale = next;
    this.resize(this.size.w, this.size.h);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.off();
    for (const f of this.figures.values()) f.dispose();
    this.world.scene.remove(this.fx.group);
    this.fx.dispose();
    this.hands.dispose();
    this.kit.dispose();
    disposeTree(this.world.scene);
    this.renderer.dispose();
  }
}
