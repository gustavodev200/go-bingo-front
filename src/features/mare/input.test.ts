import { MareBit } from '@/contracts';
import { MareInputs } from './input';

function setup() {
  const surface = document.createElement('div');
  document.body.append(surface);
  const lock = vi.fn(() => Promise.resolve());
  surface.requestPointerLock = lock;
  const input = new MareInputs();
  const actions: string[] = [];
  input.onAction = (a) => actions.push(a);
  const stop = input.attach(window, surface);
  const key = (code: string, type = 'keydown', extra: KeyboardEventInit = {}) => {
    const e = new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...extra });
    window.dispatchEvent(e);
    return e;
  };
  return { surface, lock, input, actions, stop, key };
}
const lockOn = (el: Element | null) => Object.defineProperty(document, 'pointerLockElement', { configurable: true, value: el });

afterEach(() => {
  lockOn(null);
  document.body.innerHTML = '';
});

describe('MareInputs', () => {
  it('walks, runs, jumps and crouches with the keyboard', () => {
    const { input, key, stop } = setup();
    for (const k of ['KeyW', 'KeyD', 'ShiftLeft', 'Space', 'KeyC']) key(k);
    expect(input.command()).toEqual([1, 1, 0, MareBit.RUN | MareBit.JUMP | MareBit.CROUCH]);
    key('KeyW', 'keyup');
    key('KeyC');
    expect(input.command()).toEqual([1, 0, 0, MareBit.RUN | MareBit.JUMP]);
    window.dispatchEvent(new Event('blur'));
    expect(input.command()).toEqual([0, 0, 0, 0]);
    stop();
    key('KeyW');
    expect(input.command()[1]).toBe(0);
  });

  it('turns keys into actions once, without typing the letter in the field that opens', () => {
    const { actions, key } = setup();
    expect(key('KeyT').defaultPrevented).toBe(true);
    key('KeyT', 'keydown', { repeat: true });
    key('Digit3');
    key('Escape');
    key('KeyE', 'keydown', { ctrlKey: true });
    expect(actions).toEqual(['chat', 'slot2', 'escape']);
  });

  it('ignores the keyboard while the player types', () => {
    const { actions, input } = setup();
    const field = document.createElement('input');
    document.body.append(field);
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
    field.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', bubbles: true }));
    expect(actions).toEqual([]);
    expect(input.command()[1]).toBe(0);
  });

  it('asks for the mouse first and only then attacks and looks', () => {
    const { surface, lock, input, actions } = setup();
    const mouse = (type: string, init: MouseEventInit = {}) => surface.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
    mouse('mousedown');
    expect(lock).toHaveBeenCalled();
    expect(input.firing).toBe(false);
    lockOn(surface);
    mouse('mousedown');
    expect([input.firing, input.presses]).toEqual([true, 1]);
    mouse('mouseup');
    mouse('mousedown', { button: 2 });
    expect([input.firing, input.zoom]).toEqual([false, true]);
    mouse('mouseup', { button: 2 });
    surface.dispatchEvent(new WheelEvent('wheel', { deltaY: 5 }));
    surface.dispatchEvent(new WheelEvent('wheel', { deltaY: -5 }));
    expect(actions).toEqual(['next', 'prev']);
    input.blocked = true;
    mouse('mousedown');
    expect(input.firing).toBe(false);
  });

  it('looks around within the limits and wraps the turn', () => {
    const input = new MareInputs();
    input.look(0, 10_000, 0.01);
    expect(input.pitch).toBe(-1.5);
    input.invertY = true;
    input.look(0, 10_000, 0.01);
    expect(input.pitch).toBe(1.5);
    input.look(400, 0, 0.01);
    expect(Math.abs(input.yaw)).toBeLessThanOrEqual(Math.PI);
  });

  it('runs when the stick is pushed all the way and stops while a panel is open', () => {
    const input = new MareInputs();
    input.setStick(0, 0.5);
    expect(input.command()).toEqual([0, 0.5, 0, 0]);
    input.setStick(0, 1);
    input.setJump(true);
    expect(input.command()[3]).toBe(MareBit.RUN | MareBit.JUMP);
    input.blocked = true;
    expect(input.command()).toEqual([0, 0, 0, 0]);
  });
});
