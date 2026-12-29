'use client';

import { Maximize2, Skull, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  BRAWL,
  BRAWL_HEROES,
  BRAWL_TICK_MS,
  type BrawlEvent,
  type BrawlHeroId,
  type BrawlMatchStart,
  type BrawlPhase,
  type BrawlRoomState,
} from '@/contracts';
import { cn } from '@/lib/utils';
import { HeroAvatar } from './arena-brawl-art';
import { ArenaControls } from './arena-controls';
import type { ArenaBrawlBus } from './bus';
import type { ArenaBrawlActions } from './connection';
import { ArenaInputController, type MouseAimVector } from './input';
import type { ArenaScene } from './media/arena-scene';
import { isMuted, toggleMute, unlockAudio } from './media/audio';
import type { ArenaConnection } from './store';

interface HudState {
  timer: number;
  score: [number, number];
  phase: BrawlPhase;
  overtime: boolean;
  round: number;
  superCharge: number;
  holdingBall: boolean;
  cubes: number;
  aliveBySlot: Record<number, boolean>;
  survivors: number;
}

interface BannerState {
  text: string;
  tone: 'gold' | 'go' | 'goal' | 'bad' | 'overtime';
  id: number;
}

interface KillFeedItem {
  id: number;
  text: string;
  highlight: boolean;
}

const formatClock = (seconds: number): string => {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
};

const buildAliveMap = (
  room: BrawlRoomState,
  deadSlots: Set<number>,
): { aliveBySlot: Record<number, boolean>; survivors: number } => {
  const aliveBySlot: Record<number, boolean> = {};
  let survivors = 0;
  for (const slot of room.slots) {
    if (!slot.player) continue;
    const alive = !deadSlots.has(slot.slotIndex);
    aliveBySlot[slot.slotIndex] = alive;
    if (alive) survivors += 1;
  }
  return { aliveBySlot, survivors };
};

const initialHudFrom = (
  room: BrawlRoomState,
  mySlot: number,
  matchStart: BrawlMatchStart,
): HudState => {
  const snap = matchStart.initialSnapshot;
  const me = snap.players.find((p) => p.slot === mySlot);
  const dead = new Set<number>();
  for (const p of snap.players) {
    if (!p.alive) dead.add(p.slot);
  }
  const { aliveBySlot, survivors } = buildAliveMap(room, dead);
  return {
    timer: Math.ceil(Math.max(0, snap.timer)),
    score: [snap.score[0], snap.score[1]],
    phase: snap.phase,
    overtime: snap.overtime,
    round: snap.round,
    superCharge: Math.round(me?.super ?? 0),
    holdingBall: snap.ball?.holder === mySlot,
    cubes: me?.cubes ?? 0,
    aliveBySlot,
    survivors,
  };
};

const BANNER_STYLE: Record<BannerState['tone'], string> = {
  gold: 'text-marquee drop-shadow-[0_4px_20px_rgb(0_0_0/0.85)]',
  go: 'text-lime-300 drop-shadow-[0_4px_24px_rgb(132_204_22/0.65)]',
  goal: 'text-amber-300 drop-shadow-[0_4px_28px_rgb(251_191_36/0.75)]',
  bad: 'text-rose-400 drop-shadow-[0_4px_20px_rgb(244_63_94/0.6)]',
  overtime: 'text-orange-300 drop-shadow-[0_4px_26px_rgb(251_146_60/0.75)]',
};

const HUD_SYNC_INTERVAL_MS = 120;
const MAX_FRAME_DT = 0.1;
const MAX_ACCUM_MS = BRAWL_TICK_MS * 4;
const KILL_FEED_TTL_MS = 4000;
const KILL_FEED_MAX = 3;

export function ArenaScreen({
  room,
  mySlot,
  matchStart,
  bus,
  connection,
  actions,
}: {
  room: BrawlRoomState;
  mySlot: number;
  matchStart: BrawlMatchStart;
  bus: ArenaBrawlBus;
  connection: ArenaConnection;
  actions: ArenaBrawlActions;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ArenaScene | null>(null);
  const [controller] = useState(() => new ArenaInputController());

  const roomRef = useRef(room);
  const mySlotRef = useRef(mySlot);
  const matchStartRef = useRef(matchStart);
  const actionsRef = useRef(actions);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const desktopAimRef = useRef<MouseAimVector | null>(null);
  const isTouchRef = useRef(false);
  const prevPhaseRef = useRef<BrawlPhase>(matchStart.initialSnapshot.phase);
  const hudKeyRef = useRef('');
  const lastHudAtRef = useRef(0);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerSeqRef = useRef(0);
  const killSeqRef = useRef(0);
  const killTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const [hud, setHud] = useState<HudState>(() => initialHudFrom(room, mySlot, matchStart));
  const [muted, setMuted] = useState<boolean>(() => isMuted());
  const [isTouch, setIsTouch] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [banner, setBanner] = useState<BannerState | null>(null);
  const [killFeed, setKillFeed] = useState<KillFeedItem[]>([]);

  useEffect(() => {
    roomRef.current = room;
    sceneRef.current?.updateSlots(room.slots);
  }, [room]);

  useEffect(() => {
    mySlotRef.current = mySlot;
  }, [mySlot]);

  useEffect(() => {
    matchStartRef.current = matchStart;
  }, [matchStart]);

  useEffect(() => {
    actionsRef.current = actions;
  }, [actions]);

  useEffect(() => {
    isTouchRef.current = isTouch;
  }, [isTouch]);

  // Detecta dispositivo touch e desliga dica do desktop após 7s.
  useEffect(() => {
    const mq = typeof window !== 'undefined' ? window.matchMedia?.('(pointer: coarse)') : undefined;
    const syncCoarse = () => {
      if (mq?.matches) setIsTouch(true);
    };
    const rafId = window.requestAnimationFrame(syncCoarse);
    mq?.addEventListener?.('change', syncCoarse);

    const onPointerDown = (e: PointerEvent) => {
      unlockAudio();
      if (e.pointerType === 'touch') setIsTouch(true);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointerRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const hintTimer = window.setTimeout(() => setShowHint(false), 7000);

    return () => {
      window.cancelAnimationFrame(rafId);
      mq?.removeEventListener?.('change', syncCoarse);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.clearTimeout(hintTimer);
    };
  }, []);

  // Anexa controles desktop e limpa estado ao perder visibilidade da aba.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const detach = controller.attachDesktop(window, canvas);
    const onVisibility = () => {
      controller.reset();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      detach();
      document.removeEventListener('visibilitychange', onVisibility);
      controller.reset();
    };
  }, [controller]);

  // Carrega a cena 3D (three.js) de forma lazy para manter three fora de /, /create e /ranking.
  useEffect(() => {
    const canvas = canvasRef.current;
    const overlayCanvas = overlayRef.current;
    const stage = stageRef.current;
    if (!canvas || !overlayCanvas || !stage) return;

    let cancelled = false;
    let scene: ArenaScene | null = null;

    const resize = () => {
      if (!stage) return;
      const w = Math.max(1, stage.clientWidth);
      const h = Math.max(1, stage.clientHeight);
      scene?.resize(w, h);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(stage);

    void import('./media/arena-scene').then((mod) => {
      if (cancelled) return;
      scene = new mod.ArenaScene({
        canvas,
        overlayCanvas,
        matchStart,
        roomSlots: roomRef.current.slots,
      });
      sceneRef.current = scene;
      resize();
    });

    return () => {
      cancelled = true;
      ro.disconnect();
      if (sceneRef.current === scene) sceneRef.current = null;
      scene?.dispose();
    };
  }, [matchStart]);

  // Assina eventos do bus para encaminhar à cena, banners e kill feed.
  useEffect(() => {
    const showBanner = (text: string, tone: BannerState['tone'], durationMs: number) => {
      bannerSeqRef.current += 1;
      const id = bannerSeqRef.current;
      setBanner({ text, tone, id });
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => {
        setBanner((cur) => (cur?.id === id ? null : cur));
      }, durationMs);
    };

    const pushKill = (text: string, highlight: boolean) => {
      killSeqRef.current += 1;
      const id = killSeqRef.current;
      setKillFeed((prev) => [{ id, text, highlight }, ...prev].slice(0, KILL_FEED_MAX));
      const timer = setTimeout(() => {
        killTimersRef.current.delete(id);
        setKillFeed((prev) => prev.filter((item) => item.id !== id));
      }, KILL_FEED_TTL_MS);
      killTimersRef.current.set(id, timer);
    };

    const slotName = (slotIndex: number | null): string => {
      if (slotIndex === null) return 'Nuvem';
      return roomRef.current.slots[slotIndex]?.player?.name ?? `Jogador ${slotIndex + 1}`;
    };

    const myTeam = (): number => roomRef.current.slots[mySlotRef.current]?.team ?? 0;

    const handleEvent = (ev: BrawlEvent) => {
      sceneRef.current?.handleEvent(ev);

      if (ev.type === 'kill') {
        const victim = slotName(ev.slot);
        const killer = ev.by === null ? null : slotName(ev.by);
        const highlight = ev.by === mySlotRef.current || ev.slot === mySlotRef.current;
        pushKill(killer ? `${killer} eliminou ${victim}` : `${victim} caiu na nuvem`, highlight);
      } else if (ev.type === 'goal') {
        const myGoal = ev.team === myTeam();
        showBanner('GOOOL!', myGoal ? 'goal' : 'bad', 2200);
      } else if (ev.type === 'overtime') {
        showBanner('PRORROGAÇÃO!', 'overtime', 2400);
      } else if (ev.type === 'round_end' && matchStartRef.current.mode === 'knockout') {
        const won = ev.winner === myTeam();
        showBanner(won ? 'RODADA VENCIDA!' : 'RODADA PERDIDA!', won ? 'gold' : 'bad', 2200);
      }
    };

    const unsubscribe = bus.subscribe((msg) => {
      if (msg.type === 'event') {
        handleEvent(msg.payload);
      }
    });

    const timersMap = killTimersRef.current;
    return () => {
      unsubscribe();
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
        bannerTimerRef.current = null;
      }
      for (const timer of timersMap.values()) clearTimeout(timer);
      timersMap.clear();
    };
  }, [bus]);

  // Loop único requestAnimationFrame (100% fora do React state).
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let accumMs = 0;

    const triggerFightBanner = () => {
      bannerSeqRef.current += 1;
      const id = bannerSeqRef.current;
      setBanner({ text: 'LUTEM!', tone: 'go', id });
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => {
        setBanner((cur) => (cur?.id === id ? null : cur));
      }, 1100);
    };

    const frame = (now: number) => {
      const rawDtMs = Math.max(0, now - lastNow);
      lastNow = now;
      const dt = Math.min(MAX_FRAME_DT, rawDtMs / 1000);
      accumMs = Math.min(MAX_ACCUM_MS, accumMs + rawDtMs);

      const ms = matchStartRef.current;
      const currentRoom = roomRef.current;
      const currentMySlot = mySlotRef.current;
      const myTeam = currentRoom.slots[currentMySlot]?.team ?? 0;
      const flip: 1 | -1 = ms.mode !== 'solo_showdown' && myTeam === 1 ? -1 : 1;

      const myHeroIdForTick: BrawlHeroId = currentRoom.slots[currentMySlot]?.player?.heroId ?? 'titan';

      while (accumMs >= BRAWL_TICK_MS) {
        accumMs -= BRAWL_TICK_MS;
        const latest = bus.latest;
        if (latest && latest.phase !== 'match_end') {
          const scene = sceneRef.current;
          let mouseAim: MouseAimVector | null = null;
          if (scene && pointerRef.current) {
            const world = scene.screenToWorld(pointerRef.current.x, pointerRef.current.y);
            const local = scene.getLocalWorldPos();
            if (world && local) {
              const rawDx = world.x - local.x;
              const rawDz = world.z - local.z;
              const dist = Math.hypot(rawDx, rawDz);
              if (dist > 0.001) {
                const heroCfg = ms.heroesConfig[myHeroIdForTick] ?? BRAWL_HEROES[myHeroIdForTick];
                const maxRange =
                  heroCfg.super.type === 'leap'
                    ? heroCfg.super.range
                    : heroCfg.super.type === 'turret'
                      ? heroCfg.super.castRange
                      : 'range' in heroCfg.attack
                        ? heroCfg.attack.range
                        : 6;
                mouseAim = {
                  dx: rawDx / dist,
                  dz: rawDz / dist,
                  mag: Math.min(1, dist / Math.max(1, maxRange)),
                };
              }
            }
          }
          desktopAimRef.current = mouseAim;

          const input = controller.sample(bus.predictor.nextSeq(), flip, mouseAim);
          const me = latest.players.find((p) => p.slot === currentMySlot);
          const canPredict = Boolean(bus.grid && latest.phase === 'playing' && me?.alive && me.leap === null);
          if (canPredict && bus.grid) {
            const baseSpeed = ms.heroesConfig[myHeroIdForTick]?.speed ?? BRAWL_HEROES[myHeroIdForTick].speed;
            const carrying = latest.ball?.holder === currentMySlot;
            const speed = carrying ? baseSpeed * BRAWL.ballCarrySpeed : baseSpeed;
            bus.predictor.recordAndStep(bus.grid, input, speed, true);
          }
          actionsRef.current.sendInput(input);
        }
      }

      bus.aimPreview = controller.aimPreview;

      const view = bus.sampleView(now, dt);
      if (view) {
        const holdingBallNow = view.ball?.holder === currentMySlot;
        const effectiveAim =
          !controller.aimPreview.active && !isTouchRef.current && desktopAimRef.current
            ? {
                active: true,
                kind: (holdingBallNow ? 'kick' : 'attack') as 'kick' | 'attack',
                dx: desktopAimRef.current.dx,
                dz: desktopAimRef.current.dz,
                mag: desktopAimRef.current.mag,
              }
            : controller.aimPreview;
        sceneRef.current?.update(view, dt, effectiveAim);

        if (prevPhaseRef.current === 'countdown' && view.phase === 'playing') {
          triggerFightBanner();
        }
        prevPhaseRef.current = view.phase;

        if (now - lastHudAtRef.current >= HUD_SYNC_INTERVAL_MS) {
          lastHudAtRef.current = now;
          const me = view.players.find((p) => p.slot === currentMySlot);
          const dead = new Set<number>();
          for (const p of view.players) {
            if (!p.alive) dead.add(p.slot);
          }
          const { aliveBySlot, survivors } = buildAliveMap(currentRoom, dead);
          const timer = Math.ceil(Math.max(0, view.timer));
          const superCharge = Math.round(me?.super ?? 0);
          const holdingBall = view.ball?.holder === currentMySlot;
          const cubes = me?.cubes ?? 0;
          const aliveSig = Object.entries(aliveBySlot)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([k, v]) => `${k}:${v ? 1 : 0}`)
            .join(',');
          const nextKey = [
            timer,
            view.score[0],
            view.score[1],
            view.phase,
            view.overtime ? 1 : 0,
            view.round,
            superCharge,
            holdingBall ? 1 : 0,
            cubes,
            survivors,
            aliveSig,
          ].join('|');

          if (nextKey !== hudKeyRef.current) {
            hudKeyRef.current = nextKey;
            setHud({
              timer,
              score: [view.score[0], view.score[1]],
              phase: view.phase,
              overtime: view.overtime,
              round: view.round,
              superCharge,
              holdingBall,
              cubes,
              aliveBySlot,
              survivors,
            });
          }
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [bus, controller]);

  const mySlotData = room.slots[mySlot];
  const myTeam = mySlotData?.team ?? 0;
  const myHeroId: BrawlHeroId = mySlotData?.player?.heroId ?? 'titan';
  const isSolo = matchStart.mode === 'solo_showdown';
  const flip: 1 | -1 = !isSolo && myTeam === 1 ? -1 : 1;

  const teamASlots = room.slots.filter((s) => s.player !== null && s.team === 0);
  const teamBSlots = room.slots.filter((s) => s.player !== null && s.team === 1);

  const handleExit = () => {
    if (window.confirm('Sair da partida agora?')) {
      void actions.leave();
    }
  };

  const handleToggleMute = () => {
    unlockAudio();
    setMuted(toggleMute());
  };

  const handleFullscreenLandscape = async () => {
    unlockAudio();
    const entering = !document.fullscreenElement;
    try {
      if (entering) {
        await document.documentElement.requestFullscreen?.();
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Navegador pode bloquear tela cheia.
    }
    if (entering) {
      try {
        await (screen.orientation as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
      } catch {
        // Nem todos os navegadores suportam lock de orientação.
      }
    }
  };

  const countdownNumber =
    hud.phase === 'countdown' && hud.timer >= 1 && hud.timer <= 3 ? hud.timer : null;

  return (
    <div
      ref={stageRef}
      className="fixed inset-0 z-50 overflow-hidden bg-[#120820] text-white touch-none select-none"
    >
      {/* Palco 3D + overlay 2D de números flutuantes */}
      <div className="relative size-full">
        <canvas ref={canvasRef} className="block size-full" />
        <canvas ref={overlayRef} className="pointer-events-none absolute inset-0 size-full" />
      </div>

      {/* HUD superior */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-start gap-2 pt-[calc(0.5rem+env(safe-area-inset-top))] pr-[calc(0.5rem+env(safe-area-inset-right))] pl-[calc(0.5rem+env(safe-area-inset-left))] sm:pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pr-[calc(1rem+env(safe-area-inset-right))] sm:pl-[calc(1rem+env(safe-area-inset-left))]">
        {/* Botões à esquerda */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExit}
            aria-label="Sair da partida"
            className="flex size-9 items-center justify-center rounded-full bg-[#1d0f32]/80 text-white/90 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-rose-500/80 active:scale-95 [@media(max-height:520px)]:size-8"
          >
            <X aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Ativar som' : 'Silenciar som'}
            className="flex size-9 items-center justify-center rounded-full bg-[#1d0f32]/80 text-white/90 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-white/20 active:scale-95 [@media(max-height:520px)]:size-8"
          >
            {muted ? <VolumeX aria-hidden className="size-4" /> : <Volume2 aria-hidden className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => void handleFullscreenLandscape()}
            aria-label="Tela cheia em paisagem"
            className="flex size-9 items-center justify-center rounded-full bg-[#1d0f32]/80 text-white/90 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-white/20 active:scale-95 [@media(max-height:520px)]:size-8"
          >
            <Maximize2 aria-hidden className="size-4" />
          </button>
        </div>

        {/* Placar / Status central */}
        {isSolo ? (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-[#1b0c2e]/85 px-3.5 py-1.5 shadow-lg ring-1 ring-amber-300/25 backdrop-blur-md sm:gap-4 sm:px-5 [@media(max-height:520px)]:py-1">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-200 sm:text-sm">
              <Skull aria-hidden className="size-3.5 text-rose-300" />
              <span className="tabular-nums">{hud.survivors} vivos</span>
            </div>
            <span className="h-4 w-px bg-white/15" aria-hidden />
            <span
              className={cn(
                'font-display text-sm font-black tracking-wide tabular-nums sm:text-base',
                hud.timer <= 15 ? 'text-rose-300' : 'text-violet-100',
              )}
            >
              {formatClock(hud.timer)}
            </span>
            <span className="h-4 w-px bg-white/15" aria-hidden />
            <div className="flex items-center gap-1 text-xs font-extrabold text-emerald-300 sm:text-sm">
              <Zap aria-hidden className="size-3.5 fill-emerald-300 text-emerald-300" />
              <span className="tabular-nums">{hud.cubes}</span>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-[#1b0c2e]/85 px-2.5 py-1.5 shadow-lg ring-1 ring-white/15 backdrop-blur-md sm:gap-3.5 sm:px-4 [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:py-1">
            {/* Time A */}
            <div className="flex items-center gap-1">
              {teamASlots.map((slot) => {
                const alive = hud.aliveBySlot[slot.slotIndex] ?? true;
                const isMe = slot.slotIndex === mySlot;
                return (
                  <div
                    key={slot.slotIndex}
                    className={cn(
                      'relative rounded-full transition-all',
                      isMe ? 'ring-2 ring-amber-300' : 'ring-1 ring-sky-400/70',
                      !alive && 'opacity-30 grayscale',
                    )}
                  >
                    <HeroAvatar
                      heroId={slot.player!.heroId}
                      className="size-6 rounded-full sm:size-7 [@media(max-height:520px)]:size-6"
                    />
                  </div>
                );
              })}
            </div>

            {/* Placar e cronômetro */}
            <div className="flex flex-col items-center leading-none">
              <div className="flex items-center gap-1.5 font-display text-base font-black tabular-nums sm:text-lg [@media(max-height:520px)]:text-sm">
                <span className="text-sky-300">{hud.score[0]}</span>
                <span className="text-[11px] text-white/40">×</span>
                <span className="text-rose-300">{hud.score[1]}</span>
              </div>
              <span
                className={cn(
                  'mt-0.5 text-[10px] font-bold tracking-wider tabular-nums sm:text-[11px]',
                  hud.overtime ? 'text-amber-300 motion-safe:animate-pulse' : 'text-violet-200/90',
                )}
              >
                {hud.overtime
                  ? `+${formatClock(hud.timer)}`
                  : matchStart.mode === 'knockout'
                    ? `R${hud.round} · ${formatClock(hud.timer)}`
                    : formatClock(hud.timer)}
              </span>
            </div>

            {/* Time B */}
            <div className="flex items-center gap-1">
              {teamBSlots.map((slot) => {
                const alive = hud.aliveBySlot[slot.slotIndex] ?? true;
                const isMe = slot.slotIndex === mySlot;
                return (
                  <div
                    key={slot.slotIndex}
                    className={cn(
                      'relative rounded-full transition-all',
                      isMe ? 'ring-2 ring-amber-300' : 'ring-1 ring-rose-400/70',
                      !alive && 'opacity-30 grayscale',
                    )}
                  >
                    <HeroAvatar
                      heroId={slot.player!.heroId}
                      className="size-6 rounded-full sm:size-7 [@media(max-height:520px)]:size-6"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Coluna direita para kill feed compacto */}
        <div className="flex flex-col items-end gap-1">
          {killFeed.map((item) => (
            <div
              key={item.id}
              className={cn(
                'max-w-[180px] truncate rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md sm:max-w-[240px] sm:text-xs',
                item.highlight
                  ? 'bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/45'
                  : 'bg-black/55 text-white/90 ring-1 ring-white/10',
              )}
            >
              {item.text}
            </div>
          ))}
        </div>
      </header>

      {/* Banners centrais (Contagem 3-2-1 ou eventos) */}
      {(countdownNumber !== null || banner) && (
        <div className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex -translate-y-1/2 justify-center px-4">
          {countdownNumber !== null ? (
            <span
              key={countdownNumber}
              className="font-display text-marquee animate-in zoom-in-75 text-7xl font-black drop-shadow-[0_6px_28px_rgb(0_0_0/0.9)] duration-200 sm:text-8xl [@media(max-height:520px)]:text-6xl"
            >
              {countdownNumber}
            </span>
          ) : banner ? (
            <span
              key={banner.id}
              className={cn(
                'font-display animate-in zoom-in-75 text-center text-4xl font-black tracking-wide uppercase duration-200 sm:text-6xl [@media(max-height:520px)]:text-3xl',
                BANNER_STYLE[banner.tone],
              )}
            >
              {banner.text}
            </span>
          ) : null}
        </div>
      )}

      {/* Controles mobile (touch) ou dica de teclas no desktop */}
      {isTouch ? (
        <ArenaControls
          controller={controller}
          superCharge={hud.superCharge}
          holdingBall={hud.holdingBall}
          heroId={myHeroId}
          flip={flip}
          onFirstInteraction={unlockAudio}
        />
      ) : (
        <div
          className={cn(
            'pointer-events-none absolute inset-x-0 bottom-[calc(0.85rem+env(safe-area-inset-bottom))] z-10 flex justify-center px-4 transition-opacity duration-700',
            showHint ? 'opacity-100' : 'opacity-0',
          )}
        >
          <p className="rounded-full bg-black/55 px-4 py-1.5 text-center text-xs font-medium text-violet-100/90 ring-1 ring-white/10 backdrop-blur-sm">
            WASD mover · Mouse mirar · Clique atirar · Espaço/E/Botão direito Super
          </p>
        </div>
      )}

      {/* Overlay de reconexão */}
      {connection === 'reconnecting' && (
        <div
          role="status"
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/45 backdrop-blur-[2px]"
        >
          <div className="glass flex items-center gap-3 px-5 py-3 text-sm font-bold text-amber-200">
            <span
              aria-hidden
              className="size-4 animate-spin rounded-full border-2 border-amber-300 border-t-transparent"
            />
            Reconectando…
          </div>
        </div>
      )}
    </div>
  );
}
