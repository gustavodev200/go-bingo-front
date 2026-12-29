'use client';

import { ArrowBigUp, ChevronsDown, Crosshair, RefreshCw, Table2 } from 'lucide-react';
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { TIJO_WEAPONS } from '@/contracts';
import { cn } from '@/lib/utils';
import type { Hud } from './hud-state';
import { Slots } from './hud';
import type { TijoInputs } from './input';

const R = 50;

function Stick({ input }: { input: TijoInputs }) {
  const [at, setAt] = useState<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const move = (e: PointerEvent) => {
    if (!at || e.pointerId !== at.id) return;
    const dx = e.clientX - at.x;
    const dy = e.clientY - at.y;
    const k = Math.min(1, R / (Math.hypot(dx, dy) || 1));
    setAt({ ...at, dx: dx * k, dy: dy * k });
    input.setStick((dx * k) / R, (-dy * k) / R);
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== at?.id) return;
    setAt(null);
    input.setStick(0, 0);
  };
  return (
    <div
      role="presentation"
      aria-label="Andar"
      className="pointer-events-auto absolute bottom-0 left-0 h-[68%] w-[42%] touch-none"
      onPointerDown={(e) => {
        if (at) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        setAt({ id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 });
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div
        className={cn('pointer-events-none size-[104px] rounded-full border-2 border-white/40 bg-slate-950/25', at ? 'fixed -translate-1/2' : 'absolute bottom-[calc(1.4rem+env(safe-area-inset-bottom))] left-[calc(1.6rem+env(safe-area-inset-left))] opacity-60')}
        style={at ? { left: at.x, top: at.y } : undefined}
      >
        <div className="absolute top-1/2 left-1/2 size-12 rounded-full bg-white/75" style={{ transform: `translate(calc(-50% + ${at?.dx ?? 0}px), calc(-50% + ${at?.dy ?? 0}px))` }} />
      </div>
    </div>
  );
}

/** Arrastar vira a mira; o botão de tiro também mira enquanto segura. */
function useLook(input: TijoInputs, onDown?: () => void, onUp?: () => void) {
  const last = useRef<{ id: number; x: number; y: number } | null>(null);
  const end = (e: PointerEvent) => {
    if (last.current?.id !== e.pointerId) return;
    last.current = null;
    onUp?.();
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (last.current) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      last.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      onDown?.();
    },
    onPointerMove: (e: PointerEvent) => {
      const l = last.current;
      if (l?.id !== e.pointerId) return;
      input.look(e.clientX - l.x, e.clientY - l.y, 0.0058);
      last.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

function Round({ label, children, className, onPress, onRelease, active }: { label: string; children: ReactNode; className?: string; onPress(): void; onRelease?(): void; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onPointerDown={(e) => {
        e.preventDefault();
        if (onRelease) e.currentTarget.setPointerCapture?.(e.pointerId);
        onPress();
      }}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
      className={cn('pointer-events-auto absolute grid size-13 touch-none place-items-center rounded-full border-2 border-white/40 bg-slate-950/50 active:bg-amber-400/70', active && 'border-amber-300 bg-amber-400/50', className)}
    >
      {children}
    </button>
  );
}

export function TouchControls({ input, hud, onBoard }: { input: TijoInputs; hud: Hud; onBoard(on: boolean): void }) {
  const [crouch, setCrouch] = useState(false);
  const [zoom, setZoom] = useState(false);
  const look = useLook(input);
  const fire = useLook(
    input,
    () => input.fire(true),
    () => input.fire(false),
  );
  const scope = (TIJO_WEAPONS[hud.held]?.scope ?? 0) > 0;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <div role="presentation" aria-label="Mirar" className="pointer-events-auto absolute inset-y-0 right-0 w-[58%] touch-none" {...look} />
      <Stick input={input} />
      <div className="absolute right-[calc(0.9rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] size-[190px]">
        <button type="button" aria-label="Atirar" {...fire} onContextMenu={(e) => e.preventDefault()} className="pointer-events-auto absolute right-6 bottom-6 grid size-[84px] touch-none place-items-center rounded-full border-3 border-white/70 bg-red-600/60 active:bg-red-500">
          <Crosshair aria-hidden className="size-9" />
        </button>
        <Round label="Pular" className="right-[-4px] bottom-[118px]" onPress={() => input.setJump(true)} onRelease={() => input.setJump(false)}>
          <ArrowBigUp aria-hidden />
        </Round>
        <Round
          label="Agachar"
          active={crouch}
          className="right-[118px] bottom-0"
          onPress={() => setCrouch(input.toggleCrouch())}
        >
          <ChevronsDown aria-hidden />
        </Round>
        <Round label="Recarregar" className="right-[124px] bottom-[62px]" onPress={() => input.tapReload()}>
          <RefreshCw aria-hidden className="size-5" />
        </Round>
        {scope && (
          <Round
            label="Luneta"
            active={zoom && input.zoom}
            className="right-[68px] bottom-[122px]"
            onPress={() => setZoom(input.toggleZoom())}
          >
            <span aria-hidden className="text-xs font-black">
              ZOOM
            </span>
          </Round>
        )}
      </div>
      <div className="absolute top-[34%] right-[calc(0.5rem+env(safe-area-inset-right))] -translate-y-1/2 landscape:top-[31%]">
        <Slots hud={hud} vertical onPick={(s) => input.pick(s)} />
      </div>
      <Round label="Tabela" className="top-[calc(3.6rem+env(safe-area-inset-top))] left-[calc(0.5rem+env(safe-area-inset-left))] size-11" onPress={() => onBoard(true)} onRelease={() => onBoard(false)}>
        <Table2 aria-hidden className="size-5" />
      </Round>
    </div>
  );
}
