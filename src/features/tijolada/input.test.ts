import { TijoBit } from '@/contracts';
import { TijoInputs } from './input';

let input: TijoInputs;
let surface: HTMLElement;
let detach: () => void;
const key = (type: 'keydown' | 'keyup', code: string, init: KeyboardEventInit = {}) => window.dispatchEvent(new KeyboardEvent(type, { code, cancelable: true, ...init }));
const lock = (el: Element | null) => {
  Object.defineProperty(document, 'pointerLockElement', { value: el, configurable: true });
  document.dispatchEvent(new Event('pointerlockchange'));
};

beforeEach(() => {
  input = new TijoInputs();
  surface = document.createElement('div');
  document.body.append(surface);
  document.exitPointerLock = vi.fn();
  detach = input.attach(window, surface);
});
afterEach(() => {
  detach();
  lock(null);
  surface.remove();
});

it('turns keys into one command per step', () => {
  for (const c of ['KeyW', 'KeyD', 'Space', 'KeyC', 'ShiftLeft', 'KeyR']) key('keydown', c);
  expect(input.command()).toMatchObject({ mx: 1, mz: 1, b: TijoBit.JUMP | TijoBit.CROUCH | TijoBit.WALK | TijoBit.RELOAD });
  key('keyup', 'KeyD');
  expect(input.command().mx).toBe(0);
  window.dispatchEvent(new Event('blur'));
  expect(input.command()).toMatchObject({ mz: 0, b: 0 });
});

it('ignores browser shortcuts and typing', () => {
  key('keydown', 'KeyW', { ctrlKey: true });
  const field = document.createElement('input');
  document.body.append(field);
  field.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', bubbles: true }));
  expect(input.command().mz).toBe(0);
  field.remove();
});

it('aims and shoots only with the mouse captured; a quick click is never lost', () => {
  surface.requestPointerLock = vi.fn().mockRejectedValue(new Error('no'));
  surface.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
  expect(surface.requestPointerLock).toHaveBeenCalled();
  expect(input.command().b).toBe(0);
  lock(surface);
  surface.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
  expect(input.command().b).toBe(TijoBit.FIRE);
  expect(input.command().b).toBe(0);
  surface.dispatchEvent(new MouseEvent('mousedown', { button: 2 }));
  expect(input.command().b).toBe(TijoBit.ZOOM);
  input.look(100, 10_000, 0.002);
  expect(input.yaw).toBeCloseTo(-0.2);
  expect(input.pitch).toBe(-1.5);
  input.look(2_000, 0, 0.002);
  expect(Math.abs(input.yaw)).toBeLessThanOrEqual(Math.PI);
});

it('switches weapons skipping what I do not have', () => {
  const have = new Set([1, 2, 4]);
  input.owned = (s) => have.has(s);
  key('keydown', 'Digit3');
  expect(input.command().w).toBe(2);
  key('keydown', 'Digit1');
  expect(input.command().w).toBe(1);
  key('keydown', 'KeyG');
  expect(input.command().w).toBe(4);
  surface.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }));
  expect(input.command().w).toBe(1);
  key('keydown', 'KeyQ');
  expect(input.command().w).toBe(2);
  input.expect(0);
  expect(input.command().w).toBe(0);
});

it('menus freeze the player but still open and close', () => {
  const onAction = vi.fn();
  input.onActions(onAction);
  key('keydown', 'KeyW');
  input.block(true);
  expect(input.command().mz).toBe(0);
  key('keydown', 'KeyB');
  expect(onAction).toHaveBeenCalledWith('buy');
  key('keydown', 'Tab');
  expect(input.scoreboard).toBe(true);
  key('keyup', 'Tab');
  expect(input.scoreboard).toBe(false);
});

it('touch controls feed the same command', () => {
  input.setStick(0.504, -1);
  input.setJump(true);
  input.tapReload();
  expect(input.toggleCrouch()).toBe(true);
  expect(input.toggleZoom()).toBe(true);
  expect(input.command()).toMatchObject({ mx: 0.5, mz: -1, b: TijoBit.JUMP | TijoBit.RELOAD | TijoBit.CROUCH | TijoBit.ZOOM });
});
