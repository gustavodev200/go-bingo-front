import type { BrawlInput } from '@/contracts';
import type { AimPreview } from './bus';

export const TAP_THRESHOLD_PX = 14;
export const JOYSTICK_MAX_RADIUS = 52;

export type AimKind = AimPreview['kind'];

export interface MouseAimVector {
  dx: number;
  dz: number;
  mag: number;
}

interface QueuedTouchAction {
  isSuper: boolean;
  aimX: number;
  aimZ: number;
  autoAim: boolean;
}

const MOVE_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const SUPER_KEYS = new Set(['Space', 'KeyE']);

const DEADZONE = 0.05;

function clampAxis(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.max(-1, Math.min(1, value));
  return clamped === 0 ? 0 : clamped;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

/**
 * Controlador puro de entrada (sem React e sem Three.js).
 * Combina teclado/mouse no desktop e joysticks multi-toque no celular/PWA.
 */
export class ArenaInputController {
  clientX = 0;
  clientY = 0;
  leftDown = false;

  private keys = new Set<string>();
  private queuedDesktopSuper = false;
  /** Clique que começou e terminou entre dois comandos também atira. */
  private queuedDesktopFire = false;
  private touchMoveX = 0;
  private touchMoveZ = 0;
  private queuedTouchActions: QueuedTouchAction[] = [];
  private _aimPreview: AimPreview = {
    active: false,
    kind: 'attack',
    dx: 0,
    dz: 0,
    mag: 0,
  };

  get aimPreview(): AimPreview {
    return this._aimPreview;
  }

  setTouchMove(nx: number, nz: number): void {
    const x = clampAxis(nx);
    const z = clampAxis(nz);
    const len = Math.hypot(x, z);
    if (len > 1) {
      this.touchMoveX = x / len;
      this.touchMoveZ = z / len;
    } else {
      this.touchMoveX = x;
      this.touchMoveZ = z;
    }
  }

  beginAim(kind: AimKind): void {
    this._aimPreview = {
      active: true,
      kind,
      dx: 0,
      dz: 0,
      mag: 0,
    };
  }

  updateAim(
    kind: AimKind,
    screenDx: number,
    screenDz: number,
    mag: number,
    flip: 1 | -1,
  ): void {
    const safeDx = Number.isFinite(screenDx) ? screenDx : 0;
    const safeDz = Number.isFinite(screenDz) ? screenDz : 0;
    this._aimPreview = {
      active: true,
      kind,
      dx: clampAxis(safeDx * flip),
      dz: clampAxis(safeDz * flip),
      mag: clampUnit(mag),
    };
  }

  releaseAim(
    kind: AimKind,
    dragged: boolean,
    screenDx: number,
    screenDz: number,
    mag: number,
    flip: 1 | -1,
  ): void {
    this._aimPreview = {
      active: false,
      kind,
      dx: 0,
      dz: 0,
      mag: 0,
    };

    const isSuper = kind === 'super' || kind === 'super_kick';

    if (!dragged) {
      this.queuedTouchActions.push({
        isSuper,
        aimX: 0,
        aimZ: 0,
        autoAim: true,
      });
      return;
    }

    const safeDx = Number.isFinite(screenDx) ? screenDx : 0;
    const safeDz = Number.isFinite(screenDz) ? screenDz : 0;
    const len = Math.hypot(safeDx, safeDz);
    if (len <= DEADZONE) {
      return;
    }

    const safeMag = clampUnit(mag);
    const nx = safeDx / len;
    const nz = safeDz / len;
    this.queuedTouchActions.push({
      isSuper,
      aimX: clampAxis(nx * safeMag * flip),
      aimZ: clampAxis(nz * safeMag * flip),
      autoAim: false,
    });
  }

  cancelAim(): void {
    this._aimPreview = {
      active: false,
      kind: this._aimPreview.kind,
      dx: 0,
      dz: 0,
      mag: 0,
    };
  }

  attachDesktop(target: Window, canvas?: HTMLElement | null): () => void {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      if (MOVE_KEYS.has(e.code)) {
        if (e.code.startsWith('Arrow')) e.preventDefault();
        this.keys.add(e.code);
        return;
      }
      if (SUPER_KEYS.has(e.code)) {
        if (e.code === 'Space') e.preventDefault();
        if (!e.repeat) {
          this.queuedDesktopSuper = true;
        }
        this.keys.add(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onMouseMove = (e: MouseEvent) => {
      this.clientX = e.clientX;
      this.clientY = e.clientY;
    };

    const onMouseDown = (e: MouseEvent) => {
      if (isEditableElement(e.target)) return;
      this.clientX = e.clientX;
      this.clientY = e.clientY;
      if (e.button === 0) {
        this.leftDown = true;
        this.queuedDesktopFire = true;
      } else if (e.button === 2) {
        this.queuedDesktopSuper = true;
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) {
        this.leftDown = false;
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onBlur = () => {
      this.reset();
    };

    const pointerTarget: Window | HTMLElement = canvas ?? target;

    target.addEventListener('keydown', onKeyDown);
    target.addEventListener('keyup', onKeyUp);
    target.addEventListener('mousemove', onMouseMove);
    target.addEventListener('mouseup', onMouseUp);
    target.addEventListener('blur', onBlur);
    pointerTarget.addEventListener('mousedown', onMouseDown as EventListener);
    pointerTarget.addEventListener('contextmenu', onContextMenu as EventListener);

    return () => {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      target.removeEventListener('mousemove', onMouseMove);
      target.removeEventListener('mouseup', onMouseUp);
      target.removeEventListener('blur', onBlur);
      pointerTarget.removeEventListener('mousedown', onMouseDown as EventListener);
      pointerTarget.removeEventListener('contextmenu', onContextMenu as EventListener);
    };
  }

  sample(
    seq: number,
    flip: 1 | -1,
    mouseAim?: MouseAimVector | null,
  ): BrawlInput {
    let kbX = 0;
    let kbZ = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbZ += 1;

    let rawMoveX = kbX + this.touchMoveX;
    let rawMoveZ = kbZ + this.touchMoveZ;
    const moveLen = Math.hypot(rawMoveX, rawMoveZ);
    if (moveLen > 1) {
      rawMoveX /= moveLen;
      rawMoveZ /= moveLen;
    }

    const moveX = clampAxis(rawMoveX * flip);
    const moveZ = clampAxis(rawMoveZ * flip);

    const touchAction = this.queuedTouchActions.shift();
    if (touchAction) {
      return {
        seq,
        moveX,
        moveZ,
        aimX: clampAxis(touchAction.aimX),
        aimZ: clampAxis(touchAction.aimZ),
        fire: !touchAction.isSuper,
        super: touchAction.isSuper,
        autoAim: touchAction.autoAim,
      };
    }

    const fire = this.leftDown || this.queuedDesktopFire;
    this.queuedDesktopFire = false;
    const useSuper = this.queuedDesktopSuper;
    this.queuedDesktopSuper = false;

    let aimX = 0;
    let aimZ = 0;
    let autoAim = true;

    if (mouseAim) {
      const dx = Number.isFinite(mouseAim.dx) ? mouseAim.dx : 0;
      const dz = Number.isFinite(mouseAim.dz) ? mouseAim.dz : 0;
      const len = Math.hypot(dx, dz);
      const mag = clampUnit(mouseAim.mag);
      if (len > 0.001) {
        aimX = clampAxis((dx / len) * mag);
        aimZ = clampAxis((dz / len) * mag);
      }
      autoAim = false;
    }

    return {
      seq,
      moveX,
      moveZ,
      aimX,
      aimZ,
      fire,
      super: useSuper,
      autoAim,
    };
  }

  reset(): void {
    this.keys.clear();
    this.leftDown = false;
    this.queuedDesktopFire = false;
    this.queuedDesktopSuper = false;
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.queuedTouchActions = [];
    this._aimPreview = {
      active: false,
      kind: 'attack',
      dx: 0,
      dz: 0,
      mag: 0,
    };
  }
}
