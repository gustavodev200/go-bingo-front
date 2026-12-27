'use client';

import { ArrowBigUp, ChevronsDown, Hammer, MessageCircle, RefreshCw, RotateCw, Backpack, Map as MapIcon } from 'lucide-react';
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { MARE_ITEMS } from '@/contracts';
import { cn } from '@/lib/utils';
import type { Game } from './scene/game';
import { ItemIcon } from './item-icon';
import { useMareStore } from './store';

const R = 52;

function Stick({ game }: { game: Game }) {
  const [at, setAt] = useState<{ id: number; x: number; y: number; dx: number; dy: number } | null>(null);
  const move = (e: PointerEvent) => {
    if (!at || e.pointerId !== at.id) return;
    const dx = e.clientX - at.x;
    const dy = e.clientY - at.y;
    const k = Math.min(1, R / (Math.hypot(dx, dy) || 1));
    setAt({ ...at, dx: dx * k, dy: dy * k });
    game.input.setStick((dx * k) / R, (-dy * k) / R);
  };
  const end = (e: PointerEvent) => {
    if (e.pointerId !== at?.id) return;
    setAt(null);
    game.input.setStick(0, 0);
  };
  return (
    <div
      aria-label="Andar"
      role="presentation"
      data-testid="stick"
      className="absolute bottom-0 left-0 h-[70%] w-[42%] touch-none"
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
        className={cn('pointer-events-none size-[104px] -translate-1/2 rounded-full border-2 border-[#f3e3bd]/35 bg-[#0a2429]/25', at ? 'fixed' : 'absolute bottom-[calc(1rem+env(safe-area-inset-bottom))] opacity-60 portrait:bottom-[calc(5.6rem+env(safe-area-inset-bottom))]')}
        style={at ? { left: at.x, top: at.y } : { left: 'calc(5.5rem + env(safe-area-inset-left))', transform: 'translate(-50%, 0)' }}
      >
        <div className="absolute top-1/2 left-1/2 size-12 rounded-full bg-[#f3e3bd]/75 shadow-lg" style={{ transform: `translate(calc(-50% + ${at?.dx ?? 0}px), calc(-50% + ${at?.dy ?? 0}px))` }} />
      </div>
    </div>
  );
}

/** Drag anywhere on the right to look around. */
function useLook(game: Game, onDown?: () => void, onUp?: () => void) {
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
      game.input.look(e.clientX - l.x, e.clientY - l.y, 0.0055);
      last.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

function Round({ label, children, className, onPress, active }: { label: string; children: ReactNode; className?: string; onPress(): void; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress();
      }}
      className={cn('grid size-12 touch-none place-items-center rounded-full border border-[#f3e3bd]/40 bg-[#0a2429]/55 text-[#f3e3bd] active:bg-[#e8743c]/80', active && 'bg-[#e8743c]/70', className)}
    >
      {children}
    </button>
  );
}

export function TouchControls({ game }: { game: Game }) {
  const held = useMareStore((s) => s.me?.bag[s.me.held]?.i ?? '');
  const focus = useMareStore((s) => s.focus);
  const [crouch, setCrouch] = useState(false);
  const look = useLook(game);
  const attack = useLook(
    game,
    () => game.input.fire(true),
    () => game.input.fire(false),
  );
  const def = MARE_ITEMS[held];
  const turnable = held === 'hammer' || !!def?.deploy;
  return (
    <div className="absolute inset-0 z-10 select-none">
      <div role="presentation" data-testid="look" className="absolute inset-y-0 right-0 w-[58%] touch-none" {...look} />
      <Stick game={game} />
      <div className="pointer-events-none absolute right-[calc(1rem+env(safe-area-inset-right))] bottom-[calc(1rem+env(safe-area-inset-bottom))] size-[184px] *:pointer-events-auto portrait:bottom-[calc(5.2rem+env(safe-area-inset-bottom))]">
        <button type="button" aria-label="Agir" {...attack} className="absolute right-0 bottom-0 grid size-[84px] touch-none place-items-center rounded-full border-2 border-[#f3e3bd]/60 bg-[#e8743c]/60 text-4xl active:bg-[#e8743c]">
          {held ? <ItemIcon id={held} /> : <span aria-hidden>✊</span>}
        </button>
        <button
          type="button"
          aria-label="Pular"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture?.(e.pointerId);
            game.input.setJump(true);
          }}
          onPointerUp={() => game.input.setJump(false)}
          onPointerCancel={() => game.input.setJump(false)}
          className="absolute right-[92px] bottom-1 grid size-14 touch-none place-items-center rounded-full border border-[#f3e3bd]/40 bg-[#0a2429]/55 text-[#f3e3bd] active:bg-[#e8743c]/80"
        >
          <ArrowBigUp aria-hidden className="size-7" />
        </button>
        <Round
          label="Agachar"
          active={crouch}
          className="absolute right-[84px] bottom-[68px]"
          onPress={() => {
            setCrouch(game.input.toggleCrouch());
          }}
        >
          <ChevronsDown aria-hidden className="size-6" />
        </Round>
        {!!def?.gun?.magazine && (
          <Round label="Recarregar" className="absolute right-6 bottom-[94px]" onPress={() => game.reload()}>
            <RefreshCw aria-hidden className="size-5" />
          </Round>
        )}
        {turnable && (
          <Round label="Girar peça" className="absolute right-6 bottom-[94px]" onPress={() => useMareStore.setState((s) => ({ turn: s.turn + 1 }))}>
            <RotateCw aria-hidden className="size-5" />
          </Round>
        )}
        {held === 'hammer' && (
          <Round label="Escolher peça" className="absolute right-[84px] bottom-[126px]" onPress={() => game.show('hammer')}>
            <Hammer aria-hidden className="size-5" />
          </Round>
        )}
      </div>
      {focus?.verb && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            game.interact();
          }}
          className="absolute top-1/2 left-1/2 mt-8 ml-10 min-h-11 touch-none rounded-full border border-[#f3e3bd]/60 bg-[#123c42]/85 px-5 font-bold text-[#fff4dc] active:bg-[#e8743c]"
        >
          {focus.verb}
        </button>
      )}
      <div className="absolute top-[calc(0.6rem+env(safe-area-inset-top))] right-[calc(0.7rem+env(safe-area-inset-right))] flex gap-2">
        <Round label="Chat" onPress={() => game.show('chat')}>
          <MessageCircle aria-hidden className="size-5" />
        </Round>
        <Round label="Mapa" onPress={() => game.show('map')}>
          <MapIcon aria-hidden className="size-5" />
        </Round>
        <Round label="Mochila" onPress={() => game.show('bag')}>
          <Backpack aria-hidden className="size-5" />
        </Round>
      </div>
    </div>
  );
}
