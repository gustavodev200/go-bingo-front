import type { Stage } from './stage';

export interface PointerHandlers {
  tap(x: number, y: number, px: number, py: number): void;
  /** true = o gesto é da cena (arrastar construção, soltar tropas), não da câmera. */
  grab?(x: number, y: number): boolean;
  /** Dedo parado por um instante: true = o gesto passa a ser da cena. */
  hold?(x: number, y: number): boolean;
  drag?(x: number, y: number): void;
  drop?(): void;
}
const SLOP = 9;
const HOLD_MS = 240;

/** Toque/mouse: um dedo move, dois aproximam, toque curto seleciona, roda do mouse dá zoom. */
export function attachPointer(canvas: HTMLCanvasElement, stage: Stage, handlers: PointerHandlers): () => void {
  const points = new Map<number, { x: number; y: number }>();
  let start: { x: number; y: number } | null = null;
  let moved = false;
  let held = false;
  let pinch = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const at = (e: PointerEvent | WheelEvent) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const spread = () => {
    const [a, b] = [...points.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };
  const down = (e: PointerEvent) => {
    if (e.button > 0) return;
    const p = at(e);
    canvas.setPointerCapture?.(e.pointerId);
    points.set(e.pointerId, p);
    if (points.size === 1) {
      start = p;
      moved = false;
      held = handlers.grab?.(...stage.cam.toTile(p.x, p.y)) ?? false;
      clearTimeout(timer);
      if (!held)
        timer = setTimeout(() => {
          if (!moved && points.size === 1) held = handlers.hold?.(...stage.cam.toTile(p.x, p.y)) ?? false;
        }, HOLD_MS);
    } else {
      clearTimeout(timer);
      if (held) handlers.drop?.();
      held = false;
      moved = true;
      pinch = spread().d;
    }
  };
  const move = (e: PointerEvent) => {
    const old = points.get(e.pointerId);
    if (!old) return;
    const p = at(e);
    points.set(e.pointerId, p);
    if (points.size === 2) {
      const s = spread();
      stage.cam.zoomAt(s.d / Math.max(1, pinch), s.x, s.y);
      stage.cam.pan((p.x - old.x) / 2, (p.y - old.y) / 2);
      pinch = s.d;
      return;
    }
    if (!moved && start && Math.hypot(p.x - start.x, p.y - start.y) > SLOP) moved = true;
    if (held) handlers.drag?.(...stage.cam.toTile(p.x, p.y));
    else if (moved) stage.cam.pan(p.x - old.x, p.y - old.y);
  };
  const up = (e: PointerEvent) => {
    if (!points.delete(e.pointerId)) return;
    if (points.size > 0) return;
    clearTimeout(timer);
    const p = at(e);
    if (held) handlers.drop?.();
    else if (!moved && e.type === 'pointerup') handlers.tap(...stage.cam.toTile(p.x, p.y), p.x, p.y);
    held = false;
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = at(e);
    stage.cam.zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, p.x, p.y);
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  return () => {
    clearTimeout(timer);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('wheel', wheel);
  };
}
