'use client';

import { createContext, useContext, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MARE_ITEMS, type MarePlaceName, type MareStack } from '@/contracts';
import { cn } from '@/lib/utils';
import { ItemIcon } from './item-icon';

export interface SlotRef {
  place: MarePlaceName;
  i: number;
}
const same = (a: SlotRef | null, b: SlotRef | null) => a?.place === b?.place && a?.i === b?.i;

interface DragApi {
  selected: SlotRef | null;
  down(e: PointerEvent, ref: SlotRef, stack: MareStack | null): void;
}
const DragContext = createContext<DragApi | null>(null);

const DRAG_PX = 8;
const DOUBLE_MS = 320;

export function slotAt(x: number, y: number): SlotRef | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot-place]');
  return el ? { place: el.dataset.slotPlace as MarePlaceName, i: Number(el.dataset.slotI) } : null;
}

/** Drag and drop for mouse and finger: tap selects, double tap (or Shift) sends, dragging moves. */
export function SlotArea({ selected, onSelect, onMove, onSend, children }: { selected: SlotRef | null; onSelect(ref: SlotRef | null): void; onMove(from: SlotRef, to: SlotRef): void; onSend(ref: SlotRef): void; children: ReactNode }) {
  const [ghost, setGhost] = useState<{ x: number; y: number; stack: MareStack } | null>(null);
  const lastTap = useRef<{ ref: SlotRef; at: number } | null>(null);

  const down: DragApi['down'] = (e, ref, stack) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };
    const { pointerId, shiftKey } = e;
    let dragging = false;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId || !stack) return;
      dragging ||= Math.hypot(ev.clientX - start.x, ev.clientY - start.y) > DRAG_PX;
      if (dragging) setGhost({ x: ev.clientX, y: ev.clientY, stack });
    };
    const finish = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', finish);
      window.removeEventListener('pointercancel', finish);
      setGhost(null);
      if (ev.type === 'pointercancel') return;
      if (dragging) {
        const to = slotAt(ev.clientX, ev.clientY);
        if (to && !same(to, ref)) onMove(ref, to);
        return;
      }
      if (!stack) return onSelect(null);
      const now = performance.now();
      const twice = lastTap.current && same(lastTap.current.ref, ref) && now - lastTap.current.at < DOUBLE_MS;
      lastTap.current = twice ? null : { ref, at: now };
      if (shiftKey || twice) {
        onSelect(null);
        onSend(ref);
      } else onSelect(ref);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  return (
    <DragContext value={{ selected, down }}>
      {children}
      {ghost &&
        createPortal(
          <div aria-hidden className="pointer-events-none fixed z-[90] grid size-14 -translate-1/2 place-items-center rounded-xl border-2 border-[#f3e3bd] bg-[#123c42]/90 text-3xl shadow-xl" style={{ left: ghost.x, top: ghost.y }}>
            <ItemIcon id={ghost.stack.i} />
          </div>,
          document.body,
        )}
    </DragContext>
  );
}

export function StackFace({ stack }: { stack: MareStack }) {
  const def = MARE_ITEMS[stack.i];
  const worn = def.durability && stack.d !== undefined ? stack.d / def.durability : null;
  return (
    <>
      <span aria-hidden className="text-[clamp(1.1rem,5.4vmin,1.75rem)] leading-none">
        <ItemIcon id={stack.i} />
      </span>
      {(stack.n > 1 || stack.a !== undefined) && <span className="absolute right-1 bottom-0.5 text-[10px] font-bold text-[#fff4dc] tabular-nums [text-shadow:0_1px_2px_#000]">{stack.a ?? stack.n}</span>}
      {worn !== null && (
        <span aria-hidden className="absolute inset-x-1.5 bottom-0.5 h-[3px] overflow-hidden rounded-full bg-black/50">
          <span className={cn('block h-full', worn > 0.35 ? 'bg-[#63e6be]' : 'bg-[#ff8a5c]')} style={{ width: `${worn * 100}%` }} />
        </span>
      )}
    </>
  );
}

export function Slot({ place, i, stack, hint, marked, className }: { place: MarePlaceName; i: number; stack: MareStack | null; hint?: ReactNode; marked?: boolean; className?: string }) {
  const drag = useContext(DragContext);
  const chosen = same(drag?.selected ?? null, { place, i }) && !!stack;
  return (
    <button
      type="button"
      data-slot-place={place}
      data-slot-i={i}
      aria-label={stack ? `${MARE_ITEMS[stack.i].name}, ${stack.n}` : 'Espaço vazio'}
      aria-pressed={chosen}
      onPointerDown={(e) => drag?.down(e, { place, i }, stack)}
      className={cn(
        'relative grid aspect-square w-full touch-none place-items-center rounded-lg border bg-[#0a2429]/70 select-none',
        marked ? 'border-[#e8a04c]/60' : 'border-[#8fd0c8]/20',
        chosen && 'border-[#f3e3bd] bg-[#1b5058] ring-2 ring-[#f3e3bd]/60',
        className,
      )}
    >
      {stack ? <StackFace stack={stack} /> : <span className="text-xs text-[#8fd0c8]/40">{hint}</span>}
    </button>
  );
}
