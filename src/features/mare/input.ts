import { MareBit } from '@/contracts';

export type Action = 'use' | 'reload' | 'bag' | 'craft' | 'map' | 'team' | 'chat' | 'hammer' | 'turn' | 'escape' | `slot${number}` | 'next' | 'prev';

const KEYS: Record<string, Action> = {
  KeyE: 'use',
  KeyR: 'reload',
  Tab: 'bag',
  KeyI: 'bag',
  KeyF: 'craft',
  KeyM: 'map',
  KeyG: 'map',
  KeyK: 'team',
  KeyT: 'chat',
  Enter: 'chat',
  KeyQ: 'hammer',
  KeyZ: 'turn',
};

/** Pushing the stick this far means running. */
export const RUN_PUSH = 0.93;
const PITCH_MAX = 1.5;

const typing = (e: Event) => e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);

/** Movement and look from keyboard, mouse (pointer lock) and the on-screen controls. */
export class MareInputs {
  yaw = 0;
  pitch = 0;
  firing = false;
  /** Rises on every press, so quick taps between frames are not lost. */
  presses = 0;
  zoom = false;
  crouch = false;
  sensitivity = 1;
  invertY = false;
  /** Panels open: the world ignores keys and mouse. */
  blocked = false;
  onAction: (a: Action) => void = () => {};
  private readonly keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private jumping = false;

  attach(target: Window, surface: HTMLElement): () => void {
    const doc = target.document;
    const locked = () => doc.pointerLockElement === surface;
    const listeners: [EventTarget, string, (e: never) => void][] = [
      [
        target,
        'keydown',
        (e: KeyboardEvent) => {
          if (typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
          const action = KEYS[e.code] ?? (/^Digit[1-6]$/.test(e.code) ? (`slot${Number(e.code[5]) - 1}` as const) : e.code === 'Escape' ? 'escape' : null);
          if (action) {
            // Tab would move the focus, and the letter would land in the field that just opened.
            e.preventDefault();
            if (!e.repeat) this.onAction(action);
            return;
          }
          if (e.code === 'Space') e.preventDefault();
          if (e.code === 'KeyC' && !e.repeat && !this.blocked) this.crouch = !this.crouch;
          this.keys.add(e.code);
        },
      ],
      [target, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code)],
      [target, 'blur', () => this.release()],
      [
        surface,
        'mousedown',
        (e: MouseEvent) => {
          if (this.blocked) return;
          if (!locked()) {
            // Refused right after Esc: the next click tries again.
            void Promise.resolve(surface.requestPointerLock()).catch(() => {});
            return;
          }
          if (e.button === 0) this.fire(true);
          if (e.button === 2) this.zoom = true;
        },
      ],
      [
        target,
        'mouseup',
        (e: MouseEvent) => {
          if (e.button === 0) this.fire(false);
          if (e.button === 2) this.zoom = false;
        },
      ],
      [target, 'mousemove', (e: MouseEvent) => locked() && this.look(e.movementX, e.movementY, 0.0022)],
      [surface, 'wheel', (e: WheelEvent) => !this.blocked && e.deltaY && this.onAction(e.deltaY > 0 ? 'next' : 'prev')],
      [surface, 'contextmenu', (e: Event) => e.preventDefault()],
    ];
    for (const [el, name, fn] of listeners) el.addEventListener(name, fn as EventListener, { passive: name === 'wheel' });
    return () => {
      for (const [el, name, fn] of listeners) el.removeEventListener(name, fn as EventListener);
      if (locked()) doc.exitPointerLock();
    };
  }

  look(dx: number, dy: number, scale: number): void {
    const k = scale * this.sensitivity * (this.zoom ? 0.55 : 1);
    this.yaw -= dx * k;
    // Keeps the number small on the wire after hours of spinning.
    if (Math.abs(this.yaw) > Math.PI) this.yaw -= Math.sign(this.yaw) * Math.PI * 2;
    this.pitch = Math.min(PITCH_MAX, Math.max(-PITCH_MAX, this.pitch - dy * k * (this.invertY ? -1 : 1)));
  }

  setStick(x: number, y: number): void {
    this.stick = { x, y };
  }

  toggleCrouch(): boolean {
    return (this.crouch = !this.crouch);
  }

  setJump(on: boolean): void {
    this.jumping = on;
  }

  fire(on: boolean): void {
    if (on && !this.firing) this.presses++;
    this.firing = on;
  }

  release(): void {
    this.keys.clear();
    this.stick = { x: 0, y: 0 };
    this.jumping = this.firing = this.zoom = false;
  }

  /** The command for one movement step. */
  command(): [number, number, number, number] {
    const has = (...codes: string[]) => codes.some((c) => this.keys.has(c));
    let mx = 0;
    let mz = 0;
    let bits = this.crouch ? MareBit.CROUCH : 0;
    if (!this.blocked) {
      mx = Number(has('KeyD', 'ArrowRight')) - Number(has('KeyA', 'ArrowLeft')) || this.stick.x;
      mz = Number(has('KeyW', 'ArrowUp')) - Number(has('KeyS', 'ArrowDown')) || this.stick.y;
      if (has('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > RUN_PUSH) bits |= MareBit.RUN;
      if (has('Space') || this.jumping) bits |= MareBit.JUMP;
    }
    const r = (v: number) => Math.round(v * 100) / 100;
    // The prediction must use exactly the numbers that travel.
    return [r(mx), r(mz), Math.round(this.yaw * 10000) / 10000, bits];
  }
}
