import { fireEvent, render, screen } from '@testing-library/react';
import { ArenaControls } from './arena-controls';
import { ArenaInputController } from './input';

describe('ArenaControls', () => {
  it('moves with the left floating joystick and resets on release', () => {
    const controller = new ArenaInputController();
    const onFirstInteraction = vi.fn();
    const { container } = render(
      <ArenaControls
        controller={controller}
        superCharge={0}
        holdingBall={false}
        heroId="titan"
        flip={1}
        onFirstInteraction={onFirstInteraction}
      />,
    );

    const moveZone = container.firstElementChild!.firstElementChild!;
    fireEvent.pointerDown(moveZone, { pointerId: 1, pointerType: 'touch', clientX: 100, clientY: 100 });
    expect(onFirstInteraction).toHaveBeenCalledTimes(1);

    fireEvent.pointerMove(moveZone, { pointerId: 1, pointerType: 'touch', clientX: 152, clientY: 100 });
    expect(controller.sample(1, 1).moveX).toBeCloseTo(1, 2);

    fireEvent.pointerUp(moveZone, { pointerId: 1, pointerType: 'touch', clientX: 152, clientY: 100 });
    expect(controller.sample(2, 1).moveX).toBe(0);
  });

  it('handles attack joystick quick tap (autoAim) and dragged aim release', () => {
    const controller = new ArenaInputController();
    render(
      <ArenaControls
        controller={controller}
        superCharge={50}
        holdingBall={false}
        heroId="blaster"
        flip={1}
      />,
    );

    const attackBtn = screen.getByRole('button', { name: 'Atacar' });

    // Quick tap (< 14px) -> autoAim: true
    fireEvent.pointerDown(attackBtn, { pointerId: 2, pointerType: 'touch', clientX: 300, clientY: 300 });
    fireEvent.pointerUp(attackBtn, { pointerId: 2, pointerType: 'touch', clientX: 304, clientY: 300 });
    const tap = controller.sample(1, 1);
    expect(tap.fire).toBe(true);
    expect(tap.autoAim).toBe(true);

    // Dragged aim (>= 14px) -> updates aimPreview and fires with autoAim: false
    fireEvent.pointerDown(attackBtn, { pointerId: 3, pointerType: 'touch', clientX: 300, clientY: 300 });
    fireEvent.pointerMove(attackBtn, { pointerId: 3, pointerType: 'touch', clientX: 340, clientY: 300 });
    expect(controller.aimPreview.active).toBe(true);
    expect(controller.aimPreview.kind).toBe('attack');
    fireEvent.pointerUp(attackBtn, { pointerId: 3, pointerType: 'touch', clientX: 340, clientY: 300 });

    const dragged = controller.sample(2, 1);
    expect(dragged.fire).toBe(true);
    expect(dragged.autoAim).toBe(false);
    expect(dragged.aimX).toBeGreaterThan(0.5);

    // Cancel clears aimPreview
    fireEvent.pointerDown(attackBtn, { pointerId: 4, pointerType: 'touch', clientX: 300, clientY: 300 });
    fireEvent.pointerMove(attackBtn, { pointerId: 4, pointerType: 'touch', clientX: 340, clientY: 300 });
    fireEvent.pointerCancel(attackBtn, { pointerId: 4, pointerType: 'touch' });
    expect(controller.aimPreview.active).toBe(false);
  });

  it('ignores SUPER press while charging and supports tap/drag when ready or holding ball', () => {
    const controller = new ArenaInputController();
    const { rerender } = render(
      <ArenaControls
        controller={controller}
        superCharge={40}
        holdingBall={false}
        heroId="bard"
        flip={1}
      />,
    );

    const chargingSuper = screen.getByRole('button', { name: /Super carregando 40%/i });
    expect(chargingSuper).toHaveAttribute('aria-disabled', 'true');
    fireEvent.pointerDown(chargingSuper, { pointerId: 5, pointerType: 'touch', clientX: 250, clientY: 250 });
    expect(controller.aimPreview.active).toBe(false);

    rerender(
      <ArenaControls
        controller={controller}
        superCharge={100}
        holdingBall={true}
        heroId="spark"
        flip={-1}
      />,
    );

    expect(screen.getByRole('button', { name: 'Chutar bola' })).toBeInTheDocument();
    const readySuper = screen.getByRole('button', { name: 'Super chute com a bola' });
    expect(readySuper).toHaveAttribute('aria-disabled', 'false');

    fireEvent.pointerDown(readySuper, { pointerId: 6, pointerType: 'touch', clientX: 250, clientY: 250 });
    fireEvent.pointerMove(readySuper, { pointerId: 6, pointerType: 'touch', clientX: 250, clientY: 200 });
    expect(controller.aimPreview.kind).toBe('super_kick');
    // Flip -1 inverts screen up (-Z) into world down (+Z)
    expect(controller.aimPreview.dz).toBeGreaterThan(0.5);
    fireEvent.pointerUp(readySuper, { pointerId: 6, pointerType: 'touch', clientX: 250, clientY: 200 });

    const superSample = controller.sample(1, -1);
    expect(superSample.super).toBe(true);
    expect(superSample.autoAim).toBe(false);

    // Quick tap + cancel path
    fireEvent.pointerDown(readySuper, { pointerId: 7, pointerType: 'touch', clientX: 250, clientY: 250 });
    fireEvent.pointerCancel(readySuper, { pointerId: 7, pointerType: 'touch' });
    expect(controller.aimPreview.active).toBe(false);
  });

  it('cancels pending touch state cleanly on unmount', () => {
    const controller = new ArenaInputController();
    const { container, unmount } = render(
      <ArenaControls
        controller={controller}
        superCharge={100}
        holdingBall={false}
        heroId="titan"
        flip={1}
      />,
    );
    const moveZone = container.firstElementChild!.firstElementChild!;
    fireEvent.pointerDown(moveZone, { pointerId: 9, pointerType: 'touch', clientX: 100, clientY: 100 });
    fireEvent.pointerMove(moveZone, { pointerId: 9, pointerType: 'touch', clientX: 140, clientY: 100 });
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Atacar' }), { pointerId: 10, pointerType: 'touch', clientX: 300, clientY: 300 });
    unmount();
    expect(controller.sample(1, 1).moveX).toBe(0);
    expect(controller.aimPreview.active).toBe(false);
  });
});
