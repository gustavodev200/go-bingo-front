'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Crosshair,
  Flame,
  Heart,
  Music,
  Zap,
} from 'lucide-react';
import type { BrawlHeroId } from '@/contracts';
import {
  JOYSTICK_MAX_RADIUS,
  TAP_THRESHOLD_PX,
  type AimKind,
  type ArenaInputController,
} from './input';

export interface ArenaControlsProps {
  controller: ArenaInputController;
  superCharge: number; // 0 to 100
  holdingBall: boolean;
  heroId: BrawlHeroId;
  flip: 1 | -1;
  onFirstInteraction?: () => void;
}

interface MovePointerState {
  pointerId: number | null;
  originX: number;
  originY: number;
}

interface AimPointerState {
  pointerId: number | null;
  startX: number;
  startY: number;
  dragged: boolean;
  kind: AimKind;
}

const SUPER_RING_SIZE = 78;
const SUPER_RING_RADIUS = 34;
const SUPER_RING_CIRCUMFERENCE = 2 * Math.PI * SUPER_RING_RADIUS;

function clampVector(dx: number, dy: number, maxR: number) {
  const dist = Math.hypot(dx, dy);
  if (dist <= maxR || dist === 0) {
    return { x: dx, y: dy, dist };
  }
  const scale = maxR / dist;
  return { x: dx * scale, y: dy * scale, dist };
}

function SoccerBallIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="9.5" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="2" />
      <polygon
        points="12,7.2 16,10.1 14.5,14.8 9.5,14.8 8,10.1"
        fill="currentColor"
      />
      <path
        d="M12 7.2V2.8M16 10.1l4.4-1.4M14.5 14.8l2.7 4.1M9.5 14.8l-2.7 4.1M8 10.1 3.6 8.7"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SuperHeroIcon({ heroId, holdingBall }: { heroId: BrawlHeroId; holdingBall: boolean }) {
  if (holdingBall) {
    return <SoccerBallIcon className="h-5 w-5" />;
  }
  switch (heroId) {
    case 'titan':
      return <Flame className="h-5 w-5" />;
    case 'blaster':
      return <Zap className="h-5 w-5" />;
    case 'spark':
      return <Zap className="h-5 w-5" />;
    case 'bard':
      return (
        <span className="inline-flex items-center gap-0.5">
          <Heart className="h-4 w-4" />
          <Music className="h-3.5 w-3.5" />
        </span>
      );
  }
}

export function ArenaControls({
  controller,
  superCharge,
  holdingBall,
  heroId,
  flip,
  onFirstInteraction,
}: ArenaControlsProps) {
  const safeSuper = Number.isFinite(superCharge)
    ? Math.max(0, Math.min(100, superCharge))
    : 0;
  const superReady = safeSuper >= 100;
  const dashOffset = SUPER_RING_CIRCUMFERENCE * (1 - safeSuper / 100);

  const [moveActive, setMoveActive] = useState(false);
  const [attackActive, setAttackActive] = useState(false);
  const [attackDragging, setAttackDragging] = useState(false);
  const [attackCancelling, setAttackCancelling] = useState(false);
  const [superActive, setSuperActive] = useState(false);
  const [superDragging, setSuperDragging] = useState(false);
  const [superCancelling, setSuperCancelling] = useState(false);

  const moveZoneRef = useRef<HTMLDivElement>(null);
  const floatingRingRef = useRef<HTMLDivElement>(null);
  const moveKnobRef = useRef<HTMLDivElement>(null);
  const attackKnobRef = useRef<HTMLDivElement>(null);
  const superKnobRef = useRef<HTMLDivElement>(null);

  const moveStateRef = useRef<MovePointerState>({
    pointerId: null,
    originX: 0,
    originY: 0,
  });
  const attackStateRef = useRef<AimPointerState>({
    pointerId: null,
    startX: 0,
    startY: 0,
    dragged: false,
    kind: 'attack',
  });
  const superStateRef = useRef<AimPointerState>({
    pointerId: null,
    startX: 0,
    startY: 0,
    dragged: false,
    kind: 'super',
  });

  useEffect(() => {
    return () => {
      if (moveStateRef.current.pointerId !== null) {
        moveStateRef.current.pointerId = null;
        controller.setTouchMove(0, 0);
      }
      if (attackStateRef.current.pointerId !== null || superStateRef.current.pointerId !== null) {
        attackStateRef.current.pointerId = null;
        superStateRef.current.pointerId = null;
        controller.cancelAim();
      }
    };
  }, [controller]);

  const setKnobOffset = (el: HTMLDivElement | null, x: number, y: number) => {
    if (!el) return;
    el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  };

  // --- Left floating movement joystick ---
  const handleMoveDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (moveStateRef.current.pointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    onFirstInteraction?.();

    const zoneRect = moveZoneRef.current?.getBoundingClientRect();
    const localX = zoneRect ? e.clientX - zoneRect.left : e.clientX;
    const localY = zoneRect ? e.clientY - zoneRect.top : e.clientY;

    moveStateRef.current = {
      pointerId: e.pointerId,
      originX: e.clientX,
      originY: e.clientY,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Alguns navegadores móveis falham se o ponteiro já estiver encerrado.
    }

    if (floatingRingRef.current) {
      floatingRingRef.current.style.transform = `translate3d(${localX - 56}px, ${localY - 56}px, 0)`;
    }
    setKnobOffset(moveKnobRef.current, 0, 0);
    setMoveActive(true);
    controller.setTouchMove(0, 0);
    navigator.vibrate?.(6);
  };

  const handleMoveMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = moveStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();

    const dx = e.clientX - state.originX;
    const dy = e.clientY - state.originY;
    const clamped = clampVector(dx, dy, JOYSTICK_MAX_RADIUS);

    setKnobOffset(moveKnobRef.current, clamped.x, clamped.y);
    controller.setTouchMove(
      clamped.x / JOYSTICK_MAX_RADIUS,
      clamped.y / JOYSTICK_MAX_RADIUS,
    );
  };

  const finishMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = moveStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    state.pointerId = null;

    setKnobOffset(moveKnobRef.current, 0, 0);
    setMoveActive(false);
    controller.setTouchMove(0, 0);
  };

  // --- Right attack joystick ---
  const handleAttackDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (attackStateRef.current.pointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();
    onFirstInteraction?.();

    const kind: AimKind = holdingBall ? 'kick' : 'attack';
    attackStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dragged: false,
      kind,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignora se a captura já não estiver disponível.
    }

    setKnobOffset(attackKnobRef.current, 0, 0);
    setAttackActive(true);
    setAttackDragging(false);
    setAttackCancelling(false);
    controller.beginAim(kind);
    navigator.vibrate?.(6);
  };

  const handleAttackMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = attackStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const clamped = clampVector(dx, dy, JOYSTICK_MAX_RADIUS);
    setKnobOffset(attackKnobRef.current, clamped.x, clamped.y);

    if (!state.dragged && clamped.dist >= TAP_THRESHOLD_PX) {
      state.dragged = true;
      setAttackDragging(true);
    }

    const screenDx = clamped.x / JOYSTICK_MAX_RADIUS;
    const screenDz = clamped.y / JOYSTICK_MAX_RADIUS;
    const mag = Math.min(1, Math.hypot(screenDx, screenDz));

    if (state.dragged) {
      setAttackCancelling(mag <= 0.05);
      controller.updateAim(state.kind, screenDx, screenDz, mag, flip);
    }
  };

  const handleAttackUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = attackStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const clamped = clampVector(dx, dy, JOYSTICK_MAX_RADIUS);
    const screenDx = clamped.x / JOYSTICK_MAX_RADIUS;
    const screenDz = clamped.y / JOYSTICK_MAX_RADIUS;
    const mag = Math.min(1, Math.hypot(screenDx, screenDz));
    const { dragged, kind } = state;

    state.pointerId = null;
    state.dragged = false;
    setKnobOffset(attackKnobRef.current, 0, 0);
    setAttackActive(false);
    setAttackDragging(false);
    setAttackCancelling(false);

    controller.releaseAim(kind, dragged, screenDx, screenDz, mag, flip);
  };

  const handleAttackCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = attackStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    state.pointerId = null;
    state.dragged = false;
    setKnobOffset(attackKnobRef.current, 0, 0);
    setAttackActive(false);
    setAttackDragging(false);
    setAttackCancelling(false);
    controller.cancelAim();
  };

  // --- Right dedicated SUPER button ---
  const handleSuperDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (superStateRef.current.pointerId !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    e.stopPropagation();
    onFirstInteraction?.();

    if (!superReady) return;

    const kind: AimKind = holdingBall ? 'super_kick' : 'super';
    superStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dragged: false,
      kind,
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignora se a captura já não estiver disponível.
    }

    setKnobOffset(superKnobRef.current, 0, 0);
    setSuperActive(true);
    setSuperDragging(false);
    setSuperCancelling(false);
    controller.beginAim(kind);
    navigator.vibrate?.(10);
  };

  const handleSuperMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = superStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const clamped = clampVector(dx, dy, JOYSTICK_MAX_RADIUS);
    setKnobOffset(superKnobRef.current, clamped.x, clamped.y);

    if (!state.dragged && clamped.dist >= TAP_THRESHOLD_PX) {
      state.dragged = true;
      setSuperDragging(true);
    }

    const screenDx = clamped.x / JOYSTICK_MAX_RADIUS;
    const screenDz = clamped.y / JOYSTICK_MAX_RADIUS;
    const mag = Math.min(1, Math.hypot(screenDx, screenDz));

    if (state.dragged) {
      setSuperCancelling(mag <= 0.05);
      controller.updateAim(state.kind, screenDx, screenDz, mag, flip);
    }
  };

  const handleSuperUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = superStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    const clamped = clampVector(dx, dy, JOYSTICK_MAX_RADIUS);
    const screenDx = clamped.x / JOYSTICK_MAX_RADIUS;
    const screenDz = clamped.y / JOYSTICK_MAX_RADIUS;
    const mag = Math.min(1, Math.hypot(screenDx, screenDz));
    const { dragged, kind } = state;

    state.pointerId = null;
    state.dragged = false;
    setKnobOffset(superKnobRef.current, 0, 0);
    setSuperActive(false);
    setSuperDragging(false);
    setSuperCancelling(false);

    controller.releaseAim(kind, dragged, screenDx, screenDz, mag, flip);
  };

  const handleSuperCancel = (e: ReactPointerEvent<HTMLDivElement>) => {
    const state = superStateRef.current;
    if (state.pointerId !== e.pointerId) return;
    state.pointerId = null;
    state.dragged = false;
    setKnobOffset(superKnobRef.current, 0, 0);
    setSuperActive(false);
    setSuperDragging(false);
    setSuperCancelling(false);
    controller.cancelAim();
  };

  const superLabel = superReady
    ? holdingBall
      ? 'Super chute com a bola'
      : 'Super pronto'
    : `Super carregando ${Math.floor(safeSuper)}%`;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex touch-none select-none justify-between"
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Left half: floating movement joystick zone */}
      <div
        ref={moveZoneRef}
        onPointerDown={handleMoveDown}
        onPointerMove={handleMoveMove}
        onPointerUp={finishMove}
        onPointerCancel={finishMove}
        onLostPointerCapture={finishMove}
        className="pointer-events-none relative h-full w-[44%] max-w-[360px] touch-none [@media(pointer:coarse)]:pointer-events-auto"
      >
        {/* Subtle idle guide in bottom-left corner */}
        <div
          aria-hidden="true"
          style={{
            left: 'calc(env(safe-area-inset-left, 0px) + 20px)',
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
          }}
          className={`pointer-events-auto fixed flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/25 bg-[oklch(0.22_0.12_295_/_0.35)] backdrop-blur-[2px] transition-opacity duration-150 [@media(max-height:460px)]:origin-bottom-left [@media(max-height:460px)]:scale-90 ${
            moveActive ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <ChevronUp className="absolute top-1.5 h-4 w-4 text-white/45" />
          <ChevronDown className="absolute bottom-1.5 h-4 w-4 text-white/45" />
          <ChevronLeft className="absolute left-1.5 h-4 w-4 text-white/45" />
          <ChevronRight className="absolute right-1.5 h-4 w-4 text-white/45" />
          <div className="h-12 w-12 rounded-full border border-white/45 bg-white/25 shadow-[inset_0_1px_2px_rgba(255,255,255,0.35)]" />
        </div>

        {/* Active floating joystick ring & knob */}
        <div
          ref={floatingRingRef}
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-0 flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/55 bg-[oklch(0.22_0.12_295_/_0.42)] shadow-[0_0_24px_-4px_rgba(192,132,252,0.45)] backdrop-blur-[2px] transition-opacity duration-75 ${
            moveActive ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div
            ref={moveKnobRef}
            className="h-12 w-12 rounded-full border-2 border-white/80 bg-white/75 shadow-[0_4px_14px_rgba(0,0,0,0.4)] will-change-transform"
          />
        </div>
      </div>

      {/* Right half: dedicated SUPER button + attack joystick */}
      <div
        style={{
          right: 'calc(env(safe-area-inset-right, 0px) + 20px)',
          bottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
        }}
        className="pointer-events-none fixed h-[170px] w-[196px] origin-bottom-right [@media(max-height:460px)]:scale-90"
      >
        {/* Dedicated circular SUPER button */}
        <div
          role="button"
          tabIndex={-1}
          aria-label={superLabel}
          aria-disabled={!superReady}
          data-hero={heroId}
          onPointerDown={handleSuperDown}
          onPointerMove={handleSuperMove}
          onPointerUp={handleSuperUp}
          onPointerCancel={handleSuperCancel}
          onLostPointerCapture={handleSuperCancel}
          className={`pointer-events-auto absolute right-[112px] bottom-[88px] flex h-[78px] w-[78px] touch-none items-center justify-center rounded-full transition-transform duration-100 ${
            superActive ? 'scale-105' : ''
          }`}
        >
          {/* Pulse halo when ready */}
          {superReady && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1.5 animate-pulse rounded-full bg-amber-400/35 blur-md"
            />
          )}

          {/* SVG progress ring */}
          <svg
            width={SUPER_RING_SIZE}
            height={SUPER_RING_SIZE}
            viewBox={`0 0 ${SUPER_RING_SIZE} ${SUPER_RING_SIZE}`}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -rotate-90"
          >
            <circle
              cx={SUPER_RING_SIZE / 2}
              cy={SUPER_RING_SIZE / 2}
              r={SUPER_RING_RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="5"
            />
            <circle
              cx={SUPER_RING_SIZE / 2}
              cy={SUPER_RING_SIZE / 2}
              r={SUPER_RING_RADIUS}
              fill="none"
              stroke={
                superCancelling
                  ? 'rgba(248,113,113,0.9)'
                  : superReady
                    ? '#fde047'
                    : '#f59e0b'
              }
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={SUPER_RING_CIRCUMFERENCE}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-150"
            />
          </svg>

          {/* Drag ring feedback */}
          {superDragging && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-3 rounded-full border-2 ${
                superCancelling ? 'border-red-400/80' : 'border-amber-300/70'
              }`}
            />
          )}

          {/* Movable inner button / knob */}
          <div
            ref={superKnobRef}
            className={`relative flex h-[60px] w-[60px] flex-col items-center justify-center rounded-full border-2 will-change-transform ${
              superReady
                ? superCancelling
                  ? 'border-red-200 bg-gradient-to-b from-red-400/90 to-red-700/90 text-white shadow-[0_0_20px_rgba(248,113,113,0.6)]'
                  : 'border-amber-100 bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 text-[oklch(0.22_0.11_295)] shadow-[0_0_22px_rgba(250,204,21,0.75),inset_0_2px_3px_rgba(255,255,255,0.65)]'
                : 'border-white/20 bg-[oklch(0.22_0.12_295_/_0.72)] text-white/60 backdrop-blur-[3px]'
            }`}
          >
            {superReady ? (
              <>
                <SuperHeroIcon heroId={heroId} holdingBall={holdingBall} />
                <span className="mt-0.5 text-[10px] leading-none font-black tracking-wider">
                  {superCancelling ? 'X' : 'SUPER'}
                </span>
              </>
            ) : (
              <>
                <span className="text-[10px] leading-none font-extrabold tracking-wider">
                  SUPER
                </span>
                <span className="mt-0.5 text-[11px] leading-none font-bold tabular-nums text-amber-300/90">
                  {Math.floor(safeSuper)}%
                </span>
              </>
            )}
          </div>
        </div>

        {/* Attack / Kick joystick */}
        <div
          role="button"
          tabIndex={-1}
          aria-label={holdingBall ? 'Chutar bola' : 'Atacar'}
          onPointerDown={handleAttackDown}
          onPointerMove={handleAttackMove}
          onPointerUp={handleAttackUp}
          onPointerCancel={handleAttackCancel}
          onLostPointerCapture={handleAttackCancel}
          className={`pointer-events-auto absolute right-0 bottom-0 flex h-[116px] w-[116px] touch-none items-center justify-center rounded-full border-2 backdrop-blur-[2px] transition-colors ${
            attackCancelling
              ? 'border-white/45 bg-neutral-900/55 shadow-[0_0_20px_-4px_rgba(255,255,255,0.25)]'
              : attackActive
                ? holdingBall
                  ? 'border-amber-200/90 bg-orange-950/50 shadow-[0_0_28px_-2px_rgba(251,191,36,0.7)]'
                  : 'border-orange-300/90 bg-red-950/50 shadow-[0_0_28px_-2px_rgba(249,115,22,0.75)]'
                : holdingBall
                  ? 'border-amber-300/70 bg-amber-950/35 shadow-[0_0_22px_-6px_rgba(251,191,36,0.55)]'
                  : 'border-orange-400/65 bg-red-950/35 shadow-[0_0_22px_-6px_rgba(249,115,22,0.55)]'
          }`}
        >
          {/* Subtle inner guide ring when dragging */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-3 rounded-full border border-dashed transition-opacity ${
              attackDragging ? 'border-white/40 opacity-100' : 'border-white/20 opacity-60'
            }`}
          />

          <div
            ref={attackKnobRef}
            className={`relative flex h-14 w-14 items-center justify-center rounded-full border-2 shadow-[0_4px_14px_rgba(0,0,0,0.45)] will-change-transform ${
              attackCancelling
                ? 'border-white/60 bg-neutral-700/90 text-white/80'
                : holdingBall
                  ? 'border-amber-100/90 bg-gradient-to-b from-amber-300 via-orange-400 to-orange-600 text-[oklch(0.22_0.11_295)]'
                  : 'border-amber-200/80 bg-gradient-to-b from-orange-400 via-red-500 to-red-700 text-white'
            }`}
          >
            {holdingBall ? (
              <SoccerBallIcon className="h-7 w-7" />
            ) : (
              <Crosshair className="h-7 w-7" />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
