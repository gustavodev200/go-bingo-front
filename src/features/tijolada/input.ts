import { TIJO_SLOTS, TijoBit, type TijoCommand } from '@/contracts';

/** O que não é movimento: quem trata é a tela da partida. */
export type Action = 'buy' | 'rebuy' | 'menu' | 'mute';

const ACTIONS: Record<string, Action> = { KeyB: 'buy', KeyF: 'rebuy', KeyM: 'mute' };
const PITCH_MAX = 1.5;

const typing = (e: Event) => e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);

/** Teclado, mouse (com a mira presa) e controles na tela viram um comando por passo. */
export class TijoInputs {
  yaw = 0;
  pitch = 0;
  /** Slot que quero na mão. */
  want = 1;
  zoom = false;
  crouch = false;
  sensitivity = 1;
  /** Freio da mira perto de um inimigo (só no toque) e com a luneta. */
  drag = 1;
  scoreboard = false;
  /** Menu aberto: o boneco fica parado. */
  blocked = false;
  /** Disparo automático pediu um tiro neste passo. */
  auto = false;
  /** O que tenho, para a roda do mouse pular o que falta. */
  owned: (slot: number) => boolean = () => true;
  onAction: (a: Action) => void = () => {};
  private readonly keys = new Set<string>();
  private stick = { x: 0, z: 0 };
  private jump = false;
  private reload = false;
  private firing = false;
  /** Toque rápido entre dois passos não se perde. */
  private tapped = false;

  attach(target: Window, surface: HTMLElement): () => void {
    const doc = target.document;
    const locked = () => doc.pointerLockElement === surface;
    const list: [EventTarget, string, (e: never) => void][] = [
      [target, 'keydown', (e: KeyboardEvent) => this.keyDown(e)],
      [
        target,
        'keyup',
        (e: KeyboardEvent) => {
          this.keys.delete(e.code);
          if (e.code === 'Tab') this.scoreboard = false;
        },
      ],
      [target, 'blur', () => this.release()],
      [
        surface,
        'mousedown',
        (e: MouseEvent) => {
          if (this.blocked) return;
          if (!locked()) {
            // Logo depois do Esc o navegador recusa; o próximo clique tenta de novo.
            void Promise.resolve(surface.requestPointerLock?.()).catch(() => {});
            return;
          }
          if (e.button === 0) this.fire(true);
          if (e.button === 2) this.zoom = !this.zoom;
        },
      ],
      [target, 'mouseup', (e: MouseEvent) => e.button === 0 && this.fire(false)],
      [target, 'mousemove', (e: MouseEvent) => locked() && this.look(e.movementX, e.movementY, 0.0022)],
      [surface, 'wheel', (e: WheelEvent) => !this.blocked && e.deltaY && this.cycle(e.deltaY > 0 ? 1 : -1)],
      [surface, 'contextmenu', (e: Event) => e.preventDefault()],
      [
        doc,
        'pointerlockchange',
        () => {
          if (!locked()) this.release();
        },
      ],
    ];
    for (const [el, name, fn] of list) el.addEventListener(name, fn as EventListener, { passive: name === 'wheel' });
    return () => {
      for (const [el, name, fn] of list) el.removeEventListener(name, fn as EventListener);
      if (locked()) doc.exitPointerLock();
    };
  }

  private keyDown(e: KeyboardEvent): void {
    if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab') {
      e.preventDefault();
      this.scoreboard = true;
      return;
    }
    const action = ACTIONS[e.code];
    if (action) {
      if (!e.repeat) this.onAction(action);
      return;
    }
    if (this.blocked) return;
    if (e.code === 'Space') e.preventDefault();
    const digit = /^Digit([1-6])$/.exec(e.code);
    if (digit && !e.repeat) this.pick(Number(digit[1]) - 1);
    if (e.code === 'KeyG' && !e.repeat) this.grenade();
    if (e.code === 'KeyQ' && !e.repeat) this.pick(this.want === 2 ? 0 : 2);
    this.keys.add(e.code);
  }

  pick(slot: number): void {
    const s = slot === 0 && !this.owned(0) ? 1 : slot;
    if (!this.owned(s)) return;
    this.want = s;
    this.zoom = false;
  }

  /** Próxima granada que eu tiver. */
  grenade(): void {
    const from = this.want >= 3 ? this.want - 3 : 2;
    for (let i = 1; i <= 3; i++) {
      const s = 3 + ((from + i) % 3);
      if (this.owned(s)) return this.pick(s);
    }
  }

  cycle(dir: number): void {
    for (let i = 1; i < TIJO_SLOTS; i++) {
      const s = (this.want + dir * i + TIJO_SLOTS * TIJO_SLOTS) % TIJO_SLOTS;
      if (this.owned(s)) return this.pick(s);
    }
  }

  look(dx: number, dy: number, scale: number): void {
    const k = scale * this.sensitivity * this.drag;
    this.yaw -= dx * k;
    if (Math.abs(this.yaw) > Math.PI) this.yaw -= Math.sign(this.yaw) * Math.PI * 2;
    this.pitch = Math.min(PITCH_MAX, Math.max(-PITCH_MAX, this.pitch - dy * k));
  }

  /** Menu aberto ou fechado. */
  block(on: boolean): void {
    this.blocked = on;
    if (on) this.release();
  }
  setSensitivity(k: number): void {
    this.sensitivity = k;
  }
  onActions(fn: (a: Action) => void): void {
    this.onAction = fn;
  }
  /** Pede o slot sem conferir se já tenho: a compra ainda está a caminho. */
  expect(slot: number): void {
    this.want = slot;
    this.zoom = false;
  }
  toggleCrouch(): boolean {
    return (this.crouch = !this.crouch);
  }
  toggleZoom(): boolean {
    return (this.zoom = !this.zoom);
  }
  setStick(x: number, z: number): void {
    this.stick = { x, z };
  }
  setJump(on: boolean): void {
    this.jump = on;
  }
  tapReload(): void {
    this.reload = true;
  }
  fire(on: boolean): void {
    if (on) this.tapped = true;
    this.firing = on;
  }

  release(): void {
    this.keys.clear();
    this.stick = { x: 0, z: 0 };
    this.jump = this.firing = this.tapped = this.scoreboard = false;
  }

  /** Comando deste passo, já com os números exatos que vão viajar (a previsão usa os mesmos). */
  command(): Omit<TijoCommand, 's'> {
    const has = (...codes: string[]) => codes.some((c) => this.keys.has(c));
    let mx = 0;
    let mz = 0;
    let b = 0;
    if (!this.blocked) {
      mx = Number(has('KeyD', 'ArrowRight')) - Number(has('KeyA', 'ArrowLeft')) || this.stick.x;
      mz = Number(has('KeyW', 'ArrowUp')) - Number(has('KeyS', 'ArrowDown')) || this.stick.z;
      if (has('Space') || this.jump) b |= TijoBit.JUMP;
      if (this.crouch || has('KeyC')) b |= TijoBit.CROUCH;
      if (has('ShiftLeft', 'ShiftRight')) b |= TijoBit.WALK;
      if (this.firing || this.tapped || this.auto) b |= TijoBit.FIRE;
      if (has('KeyR') || this.reload) b |= TijoBit.RELOAD;
      if (this.zoom) b |= TijoBit.ZOOM;
    }
    this.tapped = this.reload = false;
    const r = (v: number, n: number) => Math.round(v * n) / n;
    return { mx: r(mx, 100), mz: r(mz, 100), yaw: r(this.yaw, 1e4), pitch: r(this.pitch, 1e4), b, w: this.want };
  }
}
