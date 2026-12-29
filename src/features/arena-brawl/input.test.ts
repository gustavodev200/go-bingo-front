import { ArenaInputController } from './input';

describe('ArenaInputController', () => {
  it('combines WASD movement and applies team flip for Team B', () => {
    const controller = new ArenaInputController();
    const detach = controller.attachDesktop(window);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    const teamA = controller.sample(1, 1);
    expect(teamA.moveX).toBe(0);
    expect(teamA.moveZ).toBe(-1);

    const teamB = controller.sample(2, -1);
    expect(teamB.moveX).toBe(0);
    expect(teamB.moveZ).toBe(1);

    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    const idle = controller.sample(3, 1);
    expect(idle.moveZ).toBe(0);

    detach();
  });

  it('ignores keyboard input inside editable inputs', () => {
    const controller = new ArenaInputController();
    const detach = controller.attachDesktop(window);
    const input = document.createElement('input');
    document.body.appendChild(input);

    input.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }));
    expect(controller.sample(1, 1).moveZ).toBe(0);

    document.body.removeChild(input);
    detach();
  });

  it('distinguishes quick tap (autoAim) from dragged aim release', () => {
    const controller = new ArenaInputController();

    // Quick tap -> autoAim: true
    controller.beginAim('attack');
    controller.releaseAim('attack', false, 0, 0, 0, 1);
    const tap = controller.sample(1, 1);
    expect(tap.fire).toBe(true);
    expect(tap.autoAim).toBe(true);

    // Drag -> updates aimPreview in world space and fires with autoAim: false
    controller.beginAim('attack');
    controller.updateAim('attack', 1, 0, 0.8, -1);
    expect(controller.aimPreview).toEqual({
      active: true,
      kind: 'attack',
      dx: -1,
      dz: 0,
      mag: 0.8,
    });

    controller.releaseAim('attack', true, 1, 0, 0.8, -1);
    expect(controller.aimPreview.active).toBe(false);
    const dragged = controller.sample(2, -1);
    expect(dragged.fire).toBe(true);
    expect(dragged.super).toBe(false);
    expect(dragged.autoAim).toBe(false);
    expect(dragged.aimX).toBeCloseTo(-0.8, 3);
    expect(dragged.aimZ).toBeCloseTo(0, 3);
  });

  it('handles Super button quick tap and Space/E/right-click triggers', () => {
    const controller = new ArenaInputController();
    const detach = controller.attachDesktop(window);

    controller.beginAim('super');
    controller.releaseAim('super', false, 0, 0, 0, 1);
    const touchSuper = controller.sample(1, 1);
    expect(touchSuper.super).toBe(true);
    expect(touchSuper.autoAim).toBe(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' }));
    const kbSuper = controller.sample(2, 1, { dx: 0, dz: -1, mag: 1 });
    expect(kbSuper.super).toBe(true);
    expect(kbSuper.autoAim).toBe(false);
    expect(kbSuper.aimZ).toBe(-1);

    // One-shot consumed on next tick
    expect(controller.sample(3, 1).super).toBe(false);

    controller.reset();
    detach();
  });

  it('cancels dragged shot when released inside deadzone', () => {
    const controller = new ArenaInputController();
    controller.beginAim('attack');
    controller.releaseAim('attack', true, 0.01, 0.01, 0.01, 1);
    const sample = controller.sample(1, 1);
    expect(sample.fire).toBe(false);
    expect(controller.aimPreview.active).toBe(false);
  });

  it('fires a click that starts and ends between two samples, only once', () => {
    const controller = new ArenaInputController();
    const detach = controller.attachDesktop(window);
    window.dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    window.dispatchEvent(new MouseEvent('mouseup', { button: 0 }));
    expect(controller.sample(1, 1).fire).toBe(true);
    expect(controller.sample(2, 1).fire).toBe(false);
    detach();
  });
});
